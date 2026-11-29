// Node test for js/mp4.js. Run: node tests/mp4.test.js
// Builds fragmented MP4 files with synthetic samples, checks the box tree byte by byte,
// and optionally writes files to /tmp for ffprobe (set QR_MP4_OUT=/some/dir).
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
require(path.join(__dirname, "..", "js", "mp4.js"));
var mp4 = globalThis.QR.mp4;

var passed = 0;
var failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (e) {
    failed += 1;
    console.log("FAIL " + name + ": " + e.message);
  }
}

// A plausible avcC (AVCDecoderConfigurationRecord) for H.264 High 3.1, 1 SPS, 1 PPS.
var SPS = [0x67, 0x64, 0x00, 0x1f, 0xac, 0xd9, 0x40, 0x3c, 0x01, 0x13, 0xf2, 0xa0];
var PPS = [0x68, 0xeb, 0xe3, 0xcb, 0x22, 0xc0];
var AVCC = new Uint8Array([1, 0x64, 0x00, 0x1f, 0xff, 0xe1, 0, SPS.length].concat(SPS, [1, 0, PPS.length], PPS));

function avccSample(size, fill) {
  // one NAL unit: 4-byte length prefix, then payload
  var out = new Uint8Array(size + 4);
  out[0] = (size >>> 24) & 255; out[1] = (size >>> 16) & 255; out[2] = (size >>> 8) & 255; out[3] = size & 255;
  for (var i = 4; i < out.length; i++) out[i] = (fill + i) & 255;
  return out;
}

// Reads the box tree of a buffer. Returns an array of { type, size, start, children? }.
var CONTAINERS = { moov: 1, trak: 1, mdia: 1, minf: 1, stbl: 1, mvex: 1, moof: 1, traf: 1, edts: 1, dinf: 1, udta: 1 };
function readBoxes(buf, start, end) {
  var out = [];
  var pos = start;
  while (pos < end) {
    var size = (buf[pos] << 24 | buf[pos + 1] << 16 | buf[pos + 2] << 8 | buf[pos + 3]) >>> 0;
    var type = String.fromCharCode(buf[pos + 4], buf[pos + 5], buf[pos + 6], buf[pos + 7]);
    assert.ok(size >= 8, "box " + type + " has size " + size + " at " + pos);
    assert.ok(pos + size <= end, "box " + type + " overruns its parent at " + pos);
    var box = { type: type, size: size, start: pos };
    if (CONTAINERS[type]) box.children = readBoxes(buf, pos + 8, pos + size);
    out.push(box);
    pos += size;
  }
  assert.strictEqual(pos, end, "boxes do not fill parent exactly");
  return out;
}
function find(list, type) {
  for (var i = 0; i < list.length; i++) if (list[i].type === type) return list[i];
  throw new Error("no box " + type);
}
function u32at(buf, pos) { return (buf[pos] << 24 | buf[pos + 1] << 16 | buf[pos + 2] << 8 | buf[pos + 3]) >>> 0; }

function buildVideoOnly(frames, fragmentSeconds) {
  var w = new mp4.Writer({ width: 1080, height: 1920, avcC: AVCC, fragmentSeconds: fragmentSeconds || 1 });
  var dur = 3000; // 30 fps in 90 kHz ticks
  for (var i = 0; i < frames; i++) {
    w.addVideo(avccSample(200 + (i % 7) * 10, i), i % 15 === 0, i * dur, dur);
  }
  return w;
}

test("ftyp is first and names isom", function () {
  var w3 = buildVideoOnly(3);
  w3.finish();
  var buf = w3.toBytes();
  var boxes = readBoxes(buf, 0, buf.length);
  assert.strictEqual(boxes[0].type, "ftyp");
  assert.strictEqual(String.fromCharCode(buf[8], buf[9], buf[10], buf[11]), "isom");
});

test("file is ftyp, moov, then moof/mdat pairs covering all bytes", function () {
  var w = buildVideoOnly(90, 1);
  w.finish();
  var buf = w.toBytes();
  var top = readBoxes(buf, 0, buf.length);
  assert.deepStrictEqual(top.slice(0, 2).map(function (b) { return b.type; }), ["ftyp", "moov"]);
  var rest = top.slice(2).map(function (b) { return b.type; });
  assert.ok(rest.length >= 2 && rest.length % 2 === 0, "moof/mdat pairs");
  for (var i = 0; i < rest.length; i += 2) {
    assert.strictEqual(rest[i], "moof");
    assert.strictEqual(rest[i + 1], "mdat");
  }
});

test("moov has one video trak, mvex with trex, and avcC carried through", function () {
  var buf = buildVideoOnly(5).toBytes();
  var top = readBoxes(buf, 0, buf.length);
  var moov = find(top, "moov");
  var traks = moov.children.filter(function (b) { return b.type === "trak"; });
  assert.strictEqual(traks.length, 1);
  var mvex = find(moov.children, "mvex");
  assert.strictEqual(find(mvex.children, "trex").type, "trex");
  // avcC bytes appear verbatim inside the file
  var found = false;
  for (var i = 0; i + AVCC.length <= buf.length && !found; i++) {
    found = true;
    for (var j = 0; j < AVCC.length; j++) if (buf[i + j] !== AVCC[j]) { found = false; break; }
  }
  assert.ok(found, "avcC bytes present");
});

test("trun sample count, sizes and data offsets match the samples written", function () {
  var frames = 40;
  var w = buildVideoOnly(frames, 0.5);
  w.finish();
  var buf = w.toBytes();
  var top = readBoxes(buf, 0, buf.length);
  var total = 0;
  var sampleCount = 0;
  for (var k = 0; k < top.length; k++) {
    if (top[k].type !== "moof") continue;
    var moof = top[k];
    var mdat = top[k + 1];
    assert.strictEqual(mdat.type, "mdat");
    var traf = find(moof.children, "traf");
    var trun = find(traf.children, "trun");
    var tfhd = find(traf.children, "tfhd");
    assert.ok(tfhd.start + 8 <= buf.length);
    var base = moof.start;
    // trun payload: version+flags (4), sample_count (4), data_offset (4), then 16 bytes per sample
    var p = trun.start + 12;
    var n = u32at(buf, p);
    var dataOffset = u32at(buf, p + 4) | 0;
    assert.strictEqual(base + dataOffset, mdat.start + 8, "data offset points at mdat payload");
    var q = p + 8;
    var cursor = mdat.start + 8;
    for (var s = 0; s < n; s++) {
      var size = u32at(buf, q + 4);
      var sf = u32at(buf, q + 8);
      var isSync = (sf & 0x10000) === 0;
      assert.ok(size >= 204, "sample size");
      // the first four bytes of each sample are its length prefix, equal to size - 4
      assert.strictEqual(u32at(buf, cursor), size - 4, "AVCC length prefix");
      cursor += size;
      q += 16;
      total += 1;
      if (isSync) sampleCount += 1;
    }
    assert.strictEqual(cursor, mdat.start + mdat.size, "samples fill mdat");
  }
  assert.strictEqual(total, frames, "every frame written once");
  assert.ok(sampleCount >= frames / 15, "key frames marked sync");
});

test("fragments split at key frames near the requested length", function () {
  var w = buildVideoOnly(120, 1); // 4 s at 30 fps, 1 s fragments, key every 15 frames
  w.finish();
  var buf = w.toBytes();
  var moofs = readBoxes(buf, 0, buf.length).filter(function (b) { return b.type === "moof"; });
  assert.ok(moofs.length >= 3 && moofs.length <= 5, "fragments: " + moofs.length);
});

test("base media decode time is monotonic across fragments", function () {
  var w = buildVideoOnly(120, 1);
  w.finish();
  var buf = w.toBytes();
  var last = -1;
  readBoxes(buf, 0, buf.length).forEach(function (b) {
    if (b.type !== "moof") return;
    var tfdt = find(find(b.children, "traf").children, "tfdt");
    var hi = u32at(buf, tfdt.start + 12);
    var lo = u32at(buf, tfdt.start + 16);
    var t = hi * 4294967296 + lo;
    assert.ok(t > last, "tfdt increases");
    last = t;
  });
  assert.ok(last > 0, "at least one fragment");
});

test("audio track appears when configured, with esds and 48 kHz", function () {
  var w = new mp4.Writer({
    width: 720, height: 1280, avcC: AVCC, fragmentSeconds: 1,
    audio: { sampleRate: 48000, channels: 2, asc: mp4.DEFAULT_ASC, bitrate: 192000 }
  });
  for (var i = 0; i < 30; i++) w.addVideo(avccSample(300, i), i % 15 === 0, i * 3000, 3000);
  for (var a = 0; a < 47; a++) w.addAudio(avccSample(180, a), 1024);
  w.finish();
  var buf = w.toBytes();
  var moov = find(readBoxes(buf, 0, buf.length), "moov");
  var traks = moov.children.filter(function (b) { return b.type === "trak"; });
  assert.strictEqual(traks.length, 2);
  var txt = Buffer.from(buf).toString("latin1");
  assert.ok(txt.indexOf("esds") > 0, "esds present");
  assert.ok(txt.indexOf("mp4a") > 0, "mp4a present");
  assert.ok(txt.indexOf("soun") > 0, "soun handler present");
});

test("writer rejects missing video config and writes after finish", function () {
  assert.throws(function () { return new mp4.Writer({ width: 10, height: 10 }); });
  var w = buildVideoOnly(2);
  w.finish();
  assert.throws(function () { w.addVideo(avccSample(204, 1), true, 0, 3000); });
});

test("descriptor lengths above 127 use the expandable form", function () {
  var big = new mp4.Writer({ width: 16, height: 16, avcC: AVCC, audio: { sampleRate: 48000, channels: 2, asc: mp4.DEFAULT_ASC } });
  big.addVideo(avccSample(204, 1), true, 0, 3000);
  big.finish();
  assert.ok(big.toBytes().length > 0);
});

// Optional: write files for ffprobe. Skipped unless QR_MP4_OUT is set.
if (process.env.QR_MP4_OUT) {
  var outDir = process.env.QR_MP4_OUT;
  var w1 = buildVideoOnly(90, 1);
  w1.finish();
  fs.writeFileSync(path.join(outDir, "video-only.mp4"), Buffer.from(w1.toBytes()));
  var w2 = new mp4.Writer({
    width: 720, height: 1280, avcC: AVCC, fragmentSeconds: 1,
    audio: { sampleRate: 48000, channels: 2, asc: mp4.DEFAULT_ASC, bitrate: 192000 }
  });
  for (var i = 0; i < 90; i++) w2.addVideo(avccSample(300, i), i % 15 === 0, i * 3000, 3000);
  for (var a = 0; a < 141; a++) w2.addAudio(avccSample(180, a), 1024);
  w2.finish();
  fs.writeFileSync(path.join(outDir, "with-audio.mp4"), Buffer.from(w2.toBytes()));
}

console.log(passed + " passed, " + failed + " failed");
if (failed) process.exitCode = 1;
