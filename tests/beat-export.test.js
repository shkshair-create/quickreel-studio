// Node tests for js/beat.js and the export fallback in js/export-fast.js.
// Run: node tests/beat-export.test.js
"use strict";
var assert = require("assert");
var path = require("path");
var root = path.join(__dirname, "..", "js");
require(path.join(root, "core.js"));
require(path.join(root, "export.js"));
var beat = require(path.join(root, "beat.js"));
require(path.join(root, "export-fast.js"));
var QR = globalThis.QR;

var passed = 0;
var failed = 0;
function test(name, fn) {
  try { fn(); passed += 1; } catch (e) { failed += 1; console.log("FAIL " + name + ": " + e.message); }
}

// Click track: a 25 ms decaying 1 kHz burst every `period` seconds, quiet noise-free background.
function clickTrack(seconds, rate, bpm) {
  var n = Math.round(seconds * rate);
  var out = new Float32Array(n);
  var period = 60 / bpm;
  var burst = Math.round(0.025 * rate);
  for (var b = 0; b * period < seconds; b++) {
    var start = Math.round(b * period * rate);
    for (var k = 0; k < burst && start + k < n; k++) {
      out[start + k] = Math.sin(2 * Math.PI * 1000 * k / rate) * Math.exp(-k / (burst / 4)) * 0.9;
    }
  }
  return out;
}

test("click track at 120 BPM gives a tempo near 120 and beats about 0.5 s apart", function () {
  var rate = 22050;
  var res = beat.detectBeats(clickTrack(12, rate, 120), rate);
  assert.ok(res.beats.length >= 10, "beats found: " + res.beats.length);
  assert.ok(Math.abs(res.bpm - 120) <= 3, "bpm " + res.bpm);
  var gaps = [];
  for (var i = 1; i < res.beats.length; i++) gaps.push(res.beats[i] - res.beats[i - 1]);
  gaps.forEach(function (g) { assert.ok(Math.abs(g - 0.5) < 0.05, "gap " + g); });
});

test("silence gives no beats and zero tempo", function () {
  var res = beat.detectBeats(new Float32Array(44100), 44100);
  assert.deepStrictEqual(res.beats, []);
  assert.strictEqual(res.bpm, 0);
});

test("empty or tiny input is handled", function () {
  assert.deepStrictEqual(beat.detectBeats(null, 44100).beats, []);
  assert.deepStrictEqual(beat.detectBeats(new Float32Array(10), 44100).beats, []);
});

test("minimum gap between beats is respected for cut points", function () {
  var cuts = beat.cutPoints([0, 0.5, 1.0, 1.6, 2.2, 3.0], 1.0);
  // 3.0 is only 0.8 s after 2.2, so it is dropped
  assert.deepStrictEqual(cuts, [0, 1.0, 2.2]);
});

test("tempo estimate folds into the allowed range", function () {
  assert.strictEqual(beat.estimateBpm([0, 1, 2, 3], 60, 180), 60);
  assert.strictEqual(beat.estimateBpm([0, 0.25, 0.5, 0.75], 60, 180), 240 / 2);
  assert.strictEqual(beat.estimateBpm([0], 60, 180), 0);
});

test("export falls back to the real-time recorder when WebCodecs is missing", function () {
  assert.strictEqual(QR.webcodecsAvailable(), false, "no VideoEncoder in node");
  var project = QR.sampleProjects()[0];
  var got = null;
  QR.exportFast({
    project: project,
    media: {},
    onDone: function () { got = "done"; },
    onError: function (msg) { got = "error:" + msg; }
  });
  // In node there is no MediaRecorder either, so the v1 path reports a message instead of throwing.
  assert.ok(got && got.indexOf("error:") === 0, "one callback fired: " + got);
});

test("export reports no scenes without throwing", function () {
  var got = null;
  QR.exportFast({ project: { scenes: [] }, media: {}, onDone: function () {}, onError: function (m) { got = m; } });
  assert.ok(got, "error reported");
});

test("quality presets are sane", function () {
  assert.ok(QR.QUALITY.high.video >= QR.QUALITY.low.video);
  assert.ok(QR.QUALITY.high.video <= 10000000);
});

console.log(passed + " passed, " + failed + " failed");
if (failed) process.exitCode = 1;
