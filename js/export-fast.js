/* QuickReel Studio - fast export (v2).
   Renders every frame on a fixed clock (frame i is at time i / 30 s), encodes it with WebCodecs
   H.264, optionally encodes a mixed AAC track, and muxes both into MP4 with js/mp4.js.
   Runs faster than real time because nothing waits for the playback clock.
   If WebCodecs is missing, it hands over to the v1 real-time recorder (QR.exportVideo).
   Plain ES5 style with promise chains; no external libraries. */
(function (root) {
  "use strict";

  var QR = root.QR || (root.QR = {});
  var FPS = 30;
  var KEY_EVERY = 15;          // a key frame every half second at 30 fps
  var AUDIO_RATE = 48000;
  var AAC_FRAME = 1024;
  var VIDEO_CODECS = ["avc1.640028", "avc1.4d0034", "avc1.42001f"]; // High 4.0, Main 4.0, Baseline 3.1
  var QUALITY = {
    high: { video: 8000000, audio: 192000, label: "Achhi quality" },
    low: { video: 5000000, audio: 128000, label: "Chhoti file" }
  };
  var NO_AUDIO_NOTE = "Is browser mein MP4 ke liye awaaz ka codec nahi hai, isliye video bina awaaz ke bana. Chrome ya Edge par awaaz milti hai.";
  var FAIL_MSG = "Video bana nahi paaya. Dobara koshish karein, ya chhoti quality chunein.";

  QR.QUALITY = QUALITY;

  QR.webcodecsAvailable = function () {
    return typeof root.VideoEncoder === "function" &&
      typeof root.VideoFrame === "function" &&
      typeof root.EncodedVideoChunk === "function";
  };

  function delay0() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  function pickVideoConfig(d, bitrate) {
    var i = 0;
    function next() {
      if (i >= VIDEO_CODECS.length) return Promise.resolve(null);
      var cfg = { codec: VIDEO_CODECS[i], width: d.w, height: d.h, bitrate: bitrate, framerate: FPS, avc: { format: "avc" } };
      i += 1;
      return Promise.resolve()
        .then(function () { return root.VideoEncoder.isConfigSupported(cfg); })
        .then(function (s) { return s && s.supported ? cfg : next(); }, function () { return next(); });
    }
    return next();
  }

  function audioSupported(bitrate) {
    if (typeof root.AudioEncoder !== "function" || typeof root.AudioData !== "function") return Promise.resolve(false);
    return Promise.resolve()
      .then(function () {
        return root.AudioEncoder.isConfigSupported({ codec: "mp4a.40.2", sampleRate: AUDIO_RATE, numberOfChannels: 2, bitrate: bitrate });
      })
      .then(function (s) { return !!(s && s.supported); }, function () { return false; });
  }

  function decodeBuffer(ctx, data) {
    return new Promise(function (resolve, reject) {
      var maybe = ctx.decodeAudioData(data, resolve, reject);
      if (maybe && typeof maybe.then === "function") maybe.then(resolve, reject);
    });
  }

  // Tracks the project plays (music under the whole film, voice-over from an offset).
  function audioJobs(project, media) {
    var jobs = [];
    var m = project.music;
    if (m && media[m.mediaId] && media[m.mediaId].url) {
      jobs.push({ entry: media[m.mediaId], volume: m.volume == null ? 0.5 : m.volume, loop: m.loop !== false, offset: 0 });
    }
    var v = project.voice;
    if (v && media[v.mediaId] && media[v.mediaId].url) {
      jobs.push({ entry: media[v.mediaId], volume: v.volume == null ? 1 : v.volume, loop: false, offset: Number(v.offset) || 0 });
    }
    return jobs;
  }

  // Mixes music and voice-over into one stereo AudioBuffer of the film's length. Resolves null when there is nothing to mix.
  function mixAudio(project, media, seconds, notes) {
    var jobs = audioJobs(project, media);
    if (!jobs.length) return Promise.resolve(null);
    var OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext;
    if (!OAC) return Promise.resolve(null);
    var octx = new OAC(2, Math.max(1, Math.ceil(seconds * AUDIO_RATE)), AUDIO_RATE);
    return Promise.all(jobs.map(function (job) {
      return fetch(job.entry.url)
        .then(function (r) { return r.arrayBuffer(); })
        .then(function (data) { return decodeBuffer(octx, data); })
        .then(function (buf) { return { job: job, buf: buf }; })
        .catch(function () {
          notes.push((job.loop ? "Music" : "Voice-over") + " ki file nahi padh paaye, woh chhod di.");
          return null;
        });
    })).then(function (decoded) {
      var any = false;
      decoded.forEach(function (d) {
        if (!d) return;
        any = true;
        var src = octx.createBufferSource();
        var gain = octx.createGain();
        src.buffer = d.buf;
        src.loop = d.job.loop;
        gain.gain.value = d.job.volume;
        src.connect(gain);
        gain.connect(octx.destination);
        src.start(d.job.offset > 0 ? d.job.offset : 0);
      });
      if (!any) return null;
      return octx.startRendering();
    });
  }

  // Encodes an AudioBuffer to AAC-LC chunks. Resolves { chunks: [Uint8Array], asc: Uint8Array|null }.
  function encodeAudio(buf, bitrate, ctl) {
    var out = { chunks: [], asc: null, error: null };
    var enc = new root.AudioEncoder({
      output: function (chunk, meta) {
        if (!out.asc && meta && meta.decoderConfig && meta.decoderConfig.description) {
          out.asc = QR.mp4.bytesOf(meta.decoderConfig.description);
        }
        var b = new Uint8Array(chunk.byteLength);
        chunk.copyTo(b);
        out.chunks.push(b);
      },
      error: function (e) { out.error = e; }
    });
    enc.configure({ codec: "mp4a.40.2", sampleRate: AUDIO_RATE, numberOfChannels: 2, bitrate: bitrate });
    var left = buf.getChannelData(0);
    var right = buf.getChannelData(buf.numberOfChannels > 1 ? 1 : 0);
    var total = left.length;
    var pos = 0;
    function waitQueue() {
      return enc.encodeQueueSize > 8 ? delay0().then(waitQueue) : Promise.resolve();
    }
    function step() {
      if (ctl.cancelled || pos >= total || out.error) return Promise.resolve();
      var n = Math.min(AAC_FRAME, total - pos);
      var data = new Float32Array(AAC_FRAME * 2); // planar, padded with silence on the last block
      data.set(left.subarray(pos, pos + n), 0);
      data.set(right.subarray(pos, pos + n), AAC_FRAME);
      var ad = new root.AudioData({
        format: "f32-planar", sampleRate: AUDIO_RATE, numberOfFrames: AAC_FRAME, numberOfChannels: 2,
        timestamp: Math.round(pos * 1e6 / AUDIO_RATE), data: data
      });
      enc.encode(ad);
      ad.close();
      pos += AAC_FRAME;
      return waitQueue().then(step);
    }
    return step()
      .then(function () { return enc.flush(); })
      .then(function () {
        enc.close();
        if (out.error) throw out.error;
        return out;
      });
  }

  // opts: { project, media, quality: "high"|"low", syncMedia(t), onStatus(text), onProgress(fraction), onDone(blob, ext, notes), onError(text) }
  // Returns a controller with cancel(). Cancel stops early and still saves the frames done so far.
  QR.exportFast = function (opts) {
    var ctl = { cancelled: false, cancel: function () { ctl.cancelled = true; } };
    var project = opts.project;
    var tl = QR.timeline(project);
    if (!tl.items.length) { opts.onError(QR.MSG.noScene); return ctl; }
    if (!QR.webcodecsAvailable()) {
      // Older browsers: real-time recorder from v1.
      return QR.exportVideo(opts);
    }
    run(opts, ctl, tl).then(function (r) {
      opts.onDone(r.blob, "mp4", r.notes);
    }).catch(function (e) {
      if (root.console && console.error) console.error("export failed:", e && e.name);
      opts.onError(FAIL_MSG);
    });
    return ctl;
  };

  function run(opts, ctl, tl) {
    var project = opts.project;
    var d = QR.dims(project);
    var quality = QUALITY[opts.quality] || QUALITY.high;
    var notes = [];
    var frames = Math.max(1, Math.round(tl.total * FPS));
    var canvas = document.createElement("canvas");
    canvas.width = d.w;
    canvas.height = d.h;
    var ctx = canvas.getContext("2d");
    var env = { media: opts.media || {} };
    var state = { writer: null, outIndex: 0, audio: null, error: null };

    function status(text) { if (opts.onStatus) opts.onStatus(text); }

    return pickVideoConfig(d, quality.video).then(function (vcfg) {
      if (!vcfg) throw new Error("no H.264 config");
      return audioSupported(quality.audio).then(function (canAac) {
        var hasTracks = !!(project.music || project.voice);
        if (!canAac) {
          if (hasTracks) notes.push(NO_AUDIO_NOTE);
          return null;
        }
        if (!hasTracks) return null;
        status("Awaaz mix ho rahi hai...");
        return mixAudio(project, env.media, tl.total, notes).then(function (mixed) {
          if (!mixed) return null;
          return encodeAudio(mixed, quality.audio, ctl).then(function (a) { state.audio = a; return a; });
        });
      }).then(function () {
        return encodeVideo(vcfg, state, notes);
      });
    }).then(function (encoder) {
      status("Frame bana rahe hain...");
      encoder.configure(encoder.cfg);
      var step = function (i) {
        if (i >= frames || ctl.cancelled) return Promise.resolve();
        if (state.error) throw state.error;
        var t = i / FPS;
        if (opts.syncMedia) opts.syncMedia(t);
        QR.renderFrame(ctx, project, t, env);
        var vf = new root.VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
        encoder.encode(vf, { keyFrame: i % KEY_EVERY === 0 });
        vf.close();
        if (i % 10 === 0 && opts.onProgress) opts.onProgress(i / frames);
        var wait = function () {
          return encoder.encodeQueueSize > 4 ? delay0().then(wait) : Promise.resolve();
        };
        return wait().then(delay0).then(function () { return step(i + 1); });
      };
      return step(0)
        .then(function () { return encoder.flush(); })
        .then(function () {
          encoder.close();
          if (state.error) throw state.error;
          if (opts.onProgress) opts.onProgress(1);
          var mp4 = state.writer;
          if (!mp4) throw new Error("no frames");
          var out = mp4.finish();
          return { blob: new Blob(out.pieces, { type: "video/mp4" }), notes: notes };
        });
    });
  }

  // Creates the encoder and the muxer. The muxer is created with the first encoded chunk,
  // because the H.264 config record (avcC) is only known then.
  function encodeVideo(vcfg, state, notes) {
    var encoder = new root.VideoEncoder({
      output: function (chunk, meta) {
        if (!state.writer) {
          var desc = meta && meta.decoderConfig ? QR.mp4.bytesOf(meta.decoderConfig.description) : null;
          if (!desc) { state.error = new Error("no avcC"); return; }
          var a = state.audio;
          state.writer = new QR.mp4.Writer({
            width: vcfg.width, height: vcfg.height, avcC: desc, fragmentSeconds: 1,
            audio: a ? { sampleRate: AUDIO_RATE, channels: 2, asc: a.asc || QR.mp4.DEFAULT_ASC, bitrate: 192000 } : null
          });
          if (a) a.chunks.forEach(function (c) { state.writer.addAudio(c, AAC_FRAME); });
        }
        var bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        var ticksPerFrame = QR.mp4.VIDEO_TIMESCALE / FPS;
        state.writer.addVideo(bytes, chunk.type === "key", state.outIndex * ticksPerFrame, ticksPerFrame);
        state.outIndex += 1;
      },
      error: function (e) { state.error = e; }
    });
    encoder.cfg = vcfg;
    return Promise.resolve(encoder);
  }

  QR.fastExportInternals = { FPS: FPS, KEY_EVERY: KEY_EVERY, QUALITY: QUALITY };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = QR;
  }
})(typeof window !== "undefined" ? window : globalThis);
