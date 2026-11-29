/* QuickReel Studio - beat detection (v2, pure function, no audio context needed).
   Input: mono Float32Array samples and their sample rate. Output: beat times in seconds.
   Method: short-window energy, then spectral-flux style onset strength (positive energy rise),
   a moving-average threshold, and a minimum gap between beats. Rough by design: it only
   suggests cut points for scene changes, and the user can always move scenes by hand. */
(function (root) {
  "use strict";

  var QR = root.QR || (root.QR = {});

  // samples: Float32Array (mono). Options: { windowMs: 23, minBpm: 60, maxBpm: 180, sensitivity: 1.5 }
  function detectBeats(samples, sampleRate, options) {
    var o = options || {};
    var windowMs = o.windowMs || 23;
    var minBpm = o.minBpm || 60;
    var maxBpm = o.maxBpm || 180;
    var sensitivity = o.sensitivity || 1.5;
    if (!samples || !samples.length || !sampleRate) return { beats: [], bpm: 0 };

    var win = Math.max(1, Math.round(sampleRate * windowMs / 1000));
    var frames = Math.floor(samples.length / win);
    if (frames < 4) return { beats: [], bpm: 0 };

    // Energy per window.
    var energy = new Float64Array(frames);
    for (var f = 0; f < frames; f++) {
      var s = 0;
      var base = f * win;
      for (var k = 0; k < win; k++) {
        var v = samples[base + k];
        s += v * v;
      }
      energy[f] = s / win;
    }

    // Onset strength: positive rise from the previous window.
    var onset = new Float64Array(frames);
    for (var j = 1; j < frames; j++) {
      var d = energy[j] - energy[j - 1];
      onset[j] = d > 0 ? d : 0;
    }

    // Adaptive threshold: sensitivity times the mean onset over about one second either side.
    var half = Math.max(2, Math.round(1000 / windowMs));
    var peaks = [];
    var lastIdx = -1000000;
    var minGap = Math.round((60 / maxBpm) * 1000 / windowMs);
    for (var i = 1; i < frames - 1; i++) {
      var lo = Math.max(0, i - half);
      var hi = Math.min(frames - 1, i + half);
      var sum = 0;
      for (var m = lo; m <= hi; m++) sum += onset[m];
      var mean = sum / (hi - lo + 1);
      var isPeak = onset[i] > onset[i - 1] && onset[i] >= onset[i + 1];
      if (isPeak && onset[i] > sensitivity * mean && onset[i] > 0) {
        if (i - lastIdx >= minGap) {
          peaks.push(i);
          lastIdx = i;
        }
      }
    }

    var beats = peaks.map(function (idx) { return round3(idx * win / sampleRate); });
    var bpm = estimateBpm(beats, minBpm, maxBpm);
    return { beats: beats, bpm: bpm };
  }

  function round3(x) { return Math.round(x * 1000) / 1000; }

  // Median inter-beat interval, folded into the allowed tempo range.
  function estimateBpm(beats, minBpm, maxBpm) {
    if (beats.length < 3) return 0;
    var gaps = [];
    for (var i = 1; i < beats.length; i++) gaps.push(beats[i] - beats[i - 1]);
    gaps.sort(function (a, b) { return a - b; });
    var med = gaps[Math.floor(gaps.length / 2)];
    if (med <= 0) return 0;
    var bpm = 60 / med;
    while (bpm < minBpm) bpm *= 2;
    while (bpm > maxBpm) bpm /= 2;
    return Math.round(bpm);
  }

  // Scene cut suggestions: beat times, thinned so cuts are at least minGap seconds apart.
  function cutPoints(beats, minGap) {
    var out = [];
    var gap = minGap || 1;
    beats.forEach(function (t) {
      if (!out.length || t - out[out.length - 1] >= gap) out.push(t);
    });
    return out;
  }

  QR.detectBeats = detectBeats;
  QR.beatCutPoints = cutPoints;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { detectBeats: detectBeats, cutPoints: cutPoints, estimateBpm: estimateBpm };
  }
})(typeof window !== "undefined" ? window : globalThis);
