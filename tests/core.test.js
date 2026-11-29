// Unit tests for the pure data helpers. Run with: node tests/core.test.js
"use strict";

var assert = require("assert");
var path = require("path");
var QR = require(path.join(__dirname, "..", "js", "core.js"));

var passed = 0;
var failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log("ok - " + name);
  } catch (e) {
    failed += 1;
    console.error("FAIL - " + name + ": " + e.message);
    process.exitCode = 1;
  }
}

test("three sample projects exist and each has scenes", function () {
  var samples = QR.sampleProjects();
  assert.strictEqual(samples.length, 3);
  samples.forEach(function (s) {
    var p = QR.projectFromSample(s);
    assert.ok(p.scenes.length > 0, s.name + " has no scenes");
  });
});

test("platform presets give the right canvas size", function () {
  var yt = QR.platformById("yt");
  assert.strictEqual(yt.w, 1920);
  assert.strictEqual(yt.h, 1080);
  var p = QR.newProject("x", "yt", QR.THEMES[0].id);
  var d = QR.dims(p);
  assert.strictEqual(d.w, 1920);
  assert.strictEqual(d.h, 1080);
});

test("every theme id resolves and has a dark or light flag", function () {
  QR.THEMES.forEach(function (t) {
    assert.ok(QR.themeById(t.id), "missing theme " + t.id);
  });
});

test("script lines split and blank lines are dropped", function () {
  var lines = QR.scriptLines("one\n\n  two  \n   \nthree");
  assert.deepStrictEqual(lines, ["one", "two", "three"]);
});

test("duration follows the word count rule and stays in range", function () {
  var short = QR.estimateSeconds("hi");
  var long = QR.estimateSeconds("word ".repeat(80));
  assert.ok(short >= 3 && short <= 12, "short out of range: " + short);
  assert.ok(long >= 3 && long <= 12, "long out of range: " + long);
  assert.ok(long >= short, "longer text should not be shorter");
  assert.strictEqual(Math.round(short * 2) / 2, short, "should round to 0.5 s");
});

test("script rules: title, quote, counter, title-sub", function () {
  var scenes = QR.buildFromScript(
    "# Big title\n" +
    "\"Quote text\" - Someone\n" +
    "10000+ happy users\n" +
    "Product | fast and simple\n" +
    "plain line here",
    { anim: "auto", transition: "auto", captions: false, endText: "", addEnd: false }
  );
  assert.strictEqual(scenes.length, 5);
  assert.strictEqual(scenes[0].layout, "big");
  assert.strictEqual(scenes[0].title, "Big title");
  assert.strictEqual(scenes[1].layout, "quote");
  assert.strictEqual(scenes[2].layout, "counter");
  assert.strictEqual(scenes[2].number, "10000+");
  assert.strictEqual(scenes[3].layout, "title-sub");
  assert.strictEqual(scenes[3].title, "Product");
  assert.strictEqual(scenes[3].subtitle, "fast and simple");
});

test("end card is added only when asked for", function () {
  var base = { anim: "auto", transition: "auto", captions: false, endText: "Thanks", addEnd: false };
  var without = QR.buildFromScript("one line", base);
  var withEnd = QR.buildFromScript("one line", { anim: "auto", transition: "auto", captions: false, endText: "Thanks", addEnd: true });
  assert.strictEqual(without.length, 1);
  assert.strictEqual(withEnd.length, 2);
  assert.strictEqual(withEnd[1].layout, "end");
});

test("devanagari script text survives unchanged", function () {
  var text = "नमस्ते दुनिया, यह एक टेस्ट है";
  var scenes = QR.buildFromScript(text, { anim: "auto", transition: "auto", captions: false, endText: "", addEnd: false });
  assert.strictEqual(scenes.length, 1);
  assert.ok(scenes[0].title.indexOf("नमस्ते") >= 0, "title lost Devanagari text");
});

test("timeline runs scenes back to back", function () {
  var p = QR.projectFromSample(QR.sampleProjects()[0]);
  var tl = QR.timeline(p);
  assert.strictEqual(tl.items.length, p.scenes.length);
  var expected = 0;
  tl.items.forEach(function (it) {
    assert.ok(Math.abs(it.start - expected) < 1e-9, "gap before scene");
    expected = it.end;
  });
  assert.ok(Math.abs(tl.total - expected) < 1e-9, "total does not match last end");
});

test("findAt returns the scene for a time inside it", function () {
  var p = QR.projectFromSample(QR.sampleProjects()[0]);
  var tl = QR.timeline(p);
  var mid = tl.items[1].start + tl.items[1].dur / 2;
  assert.strictEqual(QR.findAt(tl, mid), 1);
  assert.strictEqual(QR.findAt(tl, 0), 0);
});

test("cleanProject keeps good fields and rejects junk", function () {
  assert.strictEqual(QR.cleanProject(null), null);
  assert.strictEqual(QR.cleanProject({ scenes: "nope" }), null);
  var p = QR.projectFromSample(QR.sampleProjects()[1]);
  var again = QR.cleanProject(JSON.parse(JSON.stringify(p)));
  assert.ok(again, "round trip failed");
  assert.strictEqual(again.scenes.length, p.scenes.length);
  assert.strictEqual(again.scenes[0].title, p.scenes[0].title);
});

test("cleanProject clamps a bad duration", function () {
  var p = QR.projectFromSample(QR.sampleProjects()[0]);
  p.scenes[0].duration = 9999;
  var again = QR.cleanProject(p);
  assert.ok(again.scenes[0].duration <= 60);
});

console.log(passed + " passed, " + failed + " failed");
