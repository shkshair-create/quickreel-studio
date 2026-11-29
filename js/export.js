/* QuickReel Studio - video export. Draws frames to a canvas, captures them with captureStream,
   mixes music and voice-over with WebAudio, and records with MediaRecorder. Runs in real time. */
(function (root) {
  "use strict";

  var QR = root.QR;

  QR.MSG = {
    noRecorder: "Is browser mein video file banane ki suvidha nahi hai (MediaRecorder nahi hai). Chrome, Edge, Firefox ya Android Chrome mein kholein.",
    noCapture: "Is browser mein canvas se video nahi ban sakta (captureStream nahi hai). Chrome ya Firefox mein try karein.",
    noScene: "Pehle kam se kam ek scene banaiye."
  };

  // Prefers MP4 where the browser can record it, otherwise WebM.
  QR.pickMime = function () {
    if (!root.MediaRecorder || typeof root.MediaRecorder.isTypeSupported !== "function") return "";
    var list = [
      "video/mp4;codecs=avc1,mp4a.40.2",
      "video/mp4",
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm"
    ];
    for (var i = 0; i < list.length; i++) {
      if (root.MediaRecorder.isTypeSupported(list[i])) return list[i];
    }
    return "";
  };

  function decodeAudio(actx, data) {
    return new Promise(function (resolve, reject) {
      var maybe = actx.decodeAudioData(data, resolve, reject);
      if (maybe && typeof maybe.then === "function") maybe.then(resolve, reject);
    });
  }

  // opts: { project, media, syncMedia(t), onStatus(text), onProgress(fraction), onDone(blob, ext, notes), onError(text) }
  // Returns a controller with cancel(), which stops early and still saves what was recorded.
  QR.exportVideo = function (opts) {
    var project = opts.project;
    var tl = QR.timeline(project);
    var total = tl.total;
    var notes = [];
    var ctl = { cancelled: false, cancel: function () { ctl.cancelled = true; } };

    if (!tl.items.length) { opts.onError(QR.MSG.noScene); return ctl; }
    if (typeof root.MediaRecorder !== "function") { opts.onError(QR.MSG.noRecorder); return ctl; }

    var d = QR.dims(project);
    var canvas = document.createElement("canvas");
    canvas.width = d.w;
    canvas.height = d.h;
    if (typeof canvas.captureStream !== "function") { opts.onError(QR.MSG.noCapture); return ctl; }

    var stream;
    try {
      stream = canvas.captureStream(30);
    } catch (e) {
      opts.onError(QR.MSG.noCapture);
      return ctl;
    }
    var ctx = canvas.getContext("2d");
    var mime = QR.pickMime();

    var AC = root.AudioContext || root.webkitAudioContext;
    var actx = null;
    var dest = null;
    if (AC) {
      try {
        actx = new AC();
        dest = actx.createMediaStreamDestination();
        dest.stream.getAudioTracks().forEach(function (track) { stream.addTrack(track); });
      } catch (e) {
        actx = null;
        notes.push("Awaaz mix nahi ho paayi, isliye video bina awaaz ke bana.");
      }
    } else {
      notes.push("Is browser mein awaaz mix nahi hoti, isliye video bina awaaz ke bana.");
    }

    function cleanup() {
      stream.getTracks().forEach(function (t) { t.stop(); });
      if (actx && actx.state !== "closed") actx.close().catch(function () {});
    }

    function loadTrack(entry, kind, volume, loop, offset) {
      return fetch(entry.url)
        .then(function (r) { return r.arrayBuffer(); })
        .then(function (buf) { return decodeAudio(actx, buf); })
        .then(function (audioBuf) {
          return { kind: kind, buffer: audioBuf, volume: volume, loop: loop, offset: offset };
        })
        .catch(function () {
          notes.push((kind === "music" ? "Music" : "Voice-over") + " ki file nahi padh paaye, woh chhod di.");
          return null;
        });
    }

    var jobs = [];
    if (actx) {
      var m = project.music;
      if (m && opts.media[m.mediaId] && opts.media[m.mediaId].url) {
        jobs.push(loadTrack(opts.media[m.mediaId], "music", m.volume, m.loop !== false, 0));
      }
      var v = project.voice;
      if (v && opts.media[v.mediaId] && opts.media[v.mediaId].url) {
        jobs.push(loadTrack(opts.media[v.mediaId], "voice", v.volume, false, v.offset || 0));
      }
    }

    opts.onStatus("Awaaz taiyaar ho rahi hai...");

    Promise.all(jobs).then(function (tracks) {
      if (ctl.cancelled) { cleanup(); opts.onError("Ruk gaya. Koi video nahi bani."); return; }
      start(tracks.filter(Boolean));
    }).catch(function () {
      cleanup();
      opts.onError("Export shuru nahi ho paaya. Dobara try karein.");
    });

    function start(tracks) {
      var chunks = [];
      var rec;
      var recOpts = { videoBitsPerSecond: 6000000, audioBitsPerSecond: 128000 };
      if (mime) recOpts.mimeType = mime;
      try {
        rec = new root.MediaRecorder(stream, recOpts);
      } catch (e) {
        try {
          rec = new root.MediaRecorder(stream);
        } catch (e2) {
          cleanup();
          opts.onError(QR.MSG.noRecorder);
          return;
        }
      }

      rec.ondataavailable = function (e) {
        if (e.data && e.data.size) chunks.push(e.data);
      };
      rec.onerror = function () {
        ctl.cancelled = true;
      };
      rec.onstop = function () {
        var type = rec.mimeType || mime || "video/webm";
        var blob = new Blob(chunks, { type: type.split(";")[0] });
        cleanup();
        if (!blob.size) {
          opts.onError("Video khali bani. Is browser mein recording theek se nahi chali; Chrome ya Firefox try karein.");
          return;
        }
        opts.onDone(blob, /mp4/.test(type) ? "mp4" : "webm", notes);
      };

      var sources = [];
      var lead = actx ? 0.15 : 0;
      if (actx) {
        var startAt = actx.currentTime + lead;
        tracks.forEach(function (tr) {
          var src = actx.createBufferSource();
          src.buffer = tr.buffer;
          src.loop = tr.kind === "music" && tr.loop;
          var gain = actx.createGain();
          gain.gain.value = tr.volume;
          src.connect(gain);
          gain.connect(dest);
          src.start(startAt + tr.offset);
          sources.push(src);
        });
      }

      rec.start(1000);
      var t0 = performance.now() + lead * 1000;
      opts.onStatus("Video bana raha hoon...");

      var timer = setInterval(function () {
        var elapsed = Math.max(0, (performance.now() - t0) / 1000);
        var finished = ctl.cancelled || elapsed >= total;
        var t = Math.min(elapsed, total);
        try {
          opts.syncMedia(t);
          QR.renderFrame(ctx, project, t, { media: opts.media });
        } catch (e) {
          ctl.cancelled = true;
        }
        opts.onProgress(t / total, t, total);
        if (finished) {
          clearInterval(timer);
          sources.forEach(function (s) { try { s.stop(); } catch (e) {} });
          if (rec.state !== "inactive") rec.stop();
          opts.onStatus("Video poori ho rahi hai...");
        }
      }, 1000 / 30);
    }

    return ctl;
  };
})(typeof window !== "undefined" ? window : globalThis);
