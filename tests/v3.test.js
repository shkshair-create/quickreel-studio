"use strict";
// Node tests for QuickReel Studio v3 pure logic: captions, templates, batch, history, render presets.
var assert = require("assert");
var path = require("path");

var root = path.join(__dirname, "..", "js");
var QR = require(path.join(root, "core.js"));
require(path.join(root, "captions.js"));
require(path.join(root, "templates.js"));
require(path.join(root, "batch.js"));
require(path.join(root, "history.js"));
require(path.join(root, "render.js"));

var C = require(path.join(root, "captions.js"));
var T = require(path.join(root, "templates.js"));
var B = require(path.join(root, "batch.js"));
var H = require(path.join(root, "history.js"));
var passed = 0;
function t(name, fn) { fn(); passed++; console.log("ok - " + name); }

t("captions: words are split and grouped by three", function () {
  var g = C.wordGroups("ek do teen char paanch", 0, 5, 3);
  assert.strictEqual(g.length, 2);
  assert.strictEqual(g[0].words.length, 3);
  assert.strictEqual(g[1].words.length, 2);
});

t("captions: group timing covers the scene exactly and is ordered", function () {
  var g = C.wordGroups("alpha beta gamma delta", 2, 4, 2);
  assert.ok(Math.abs(g[0].start - 2) < 1e-9);
  assert.ok(Math.abs(g[g.length - 1].end - 6) < 1e-9);
  assert.ok(g[0].end <= g[1].start + 1e-9);
});

t("captions: active word moves through a group", function () {
  var g = C.wordGroups("ek do teen", 0, 3, 3);
  var a = C.activeAt(g, 0.1);
  assert.deepStrictEqual(a, { group: 0, word: 0 });
  var b = C.activeAt(g, 2.9);
  assert.strictEqual(b.word, 2);
  assert.strictEqual(C.activeAt(g, 3.5), null);
});

t("captions: empty text or zero duration gives no groups", function () {
  assert.deepStrictEqual(C.wordGroups("", 0, 3, 3), []);
  assert.deepStrictEqual(C.wordGroups("hello", 0, 0, 3), []);
});

t("captions: vertical frames keep more room at the bottom than landscape", function () {
  var v = C.safeArea(1080, 1920), l = C.safeArea(1920, 1080);
  assert.ok(v.bottom > l.bottom);
  assert.strictEqual(v.vertical, true);
  assert.strictEqual(l.vertical, false);
});

t("captions: wrapWords keeps order and respects width", function () {
  var lines = C.wrapWords(["aaaa", "bbbb", "cccc"], 8, function (s) { return s.length; });
  assert.deepStrictEqual(lines, ["aaaa", "bbbb", "cccc"]);
  var two = C.wrapWords(["a", "b", "c", "d"], 3, function (s) { return s.length; });
  assert.deepStrictEqual(two, ["a b", "c d"]);
});

t("templates: at least ten templates with unique ids", function () {
  var list = T.list();
  assert.ok(list.length >= 10, "got " + list.length);
  var ids = {};
  list.forEach(function (x) { assert.ok(!ids[x.id]); ids[x.id] = true; });
});

t("templates: every template builds scenes from script lines", function () {
  T.list().forEach(function (x) {
    var specs = T.build(x.id, ["Pehli line", "Dusri line", "Teesri line"]);
    assert.ok(specs.length >= 1, x.id + " gave no scenes");
    specs.forEach(function (s) { assert.ok(s.layout, x.id + " scene without layout"); });
  });
});

t("templates: empty script still gives a placeholder scene", function () {
  var specs = T.build("news", []);
  assert.ok(specs.length >= 1);
});

t("templates: tutorial strips numbering from steps", function () {
  var specs = T.build("tutorial", ["1. Dabaiye", "2) Ghumaiye"]);
  var counters = specs.filter(function (s) { return s.layout === "counter"; });
  assert.strictEqual(counters[0].title, "Dabaiye");
  assert.strictEqual(counters[1].number, "2");
});

t("templates: unknown id gives no scenes", function () {
  assert.deepStrictEqual(T.build("nope", ["x"]), []);
});

t("batch: four sizes in fixed order with 9:16, 16:9, 1:1 and 4:5", function () {
  var proj = QR.projectFromSample(QR.sampleProjects()[0]);
  var jobs = B.plan(proj, ["square", "shorts", "insta45", "yt"]);
  assert.deepStrictEqual(jobs.map(function (j) { return j.size; }), ["shorts", "yt", "square", "insta45"]);
  assert.strictEqual(jobs[0].project.width, 1080);
  assert.strictEqual(jobs[0].project.height, 1920);
  assert.strictEqual(jobs[1].project.width, 1920);
});

t("batch: each job has its own copy of the project", function () {
  var proj = QR.projectFromSample(QR.sampleProjects()[0]);
  var jobs = B.plan(proj, ["shorts", "yt"]);
  jobs[0].project.scenes[0].title = "changed";
  assert.notStrictEqual(proj.scenes[0].title, "changed");
  assert.notStrictEqual(jobs[0].project.scenes[0], jobs[1].project.scenes[0]);
});

t("batch: file names are safe and end in .mp4", function () {
  var name = B.fileName("Meri Video! #1", "9x16");
  assert.ok(/^[a-z0-9ऀ-ॿ-]+-9x16\.mp4$/.test(name), name);
  assert.strictEqual(B.fileName("", "1x1"), "quickreel-1x1.mp4");
});

t("batch: progress text and overall fraction", function () {
  var p = B.progress(2, 4, 0.5);
  assert.strictEqual(p.overall, 38);
  assert.ok(p.text.indexOf("2 / 4") >= 0);
});

t("history: edits within 800 ms merge into one undo step", function () {
  var h = H.create({ limit: 10, coalesceMs: 800 });
  H.record(h, { v: 0 }, 0);
  H.record(h, { v: 1 }, 100);
  H.record(h, { v: 2 }, 300);
  H.record(h, { v: 3 }, 5000);
  var back = H.undo(h);
  assert.deepStrictEqual(back, { v: 2 });
  assert.deepStrictEqual(H.undo(h), { v: 0 });
  assert.strictEqual(H.undo(h), null);
});

t("history: redo replays and a new edit clears the redo stack", function () {
  var h = H.create({ coalesceMs: 0 });
  H.record(h, { v: 0 }, 0);
  H.record(h, { v: 1 }, 10000);
  H.undo(h);
  assert.deepStrictEqual(H.redo(h), { v: 1 });
  H.undo(h);
  H.record(h, { v: 9 }, 20000);
  assert.strictEqual(H.redo(h), null);
});

t("history: reset clears both stacks", function () {
  var h = H.create({ coalesceMs: 0 });
  H.record(h, { v: 0 }, 0);
  H.record(h, { v: 1 }, 10000);
  H.reset(h, { v: 7 });
  assert.strictEqual(H.undo(h), null);
});

t("history: the limit drops the oldest steps", function () {
  var h = H.create({ limit: 2, coalesceMs: 0 });
  for (var i = 0; i < 6; i++) H.record(h, { v: i }, i * 10000);
  var n = 0;
  while (H.undo(h)) n++;
  assert.strictEqual(n, 2);
});

t("core v3: unknown caption style, font and shape fall back to safe defaults", function () {
  var raw = QR.projectFromSample(QR.sampleProjects()[0]);
  raw.captionStyle = "neon";
  raw.brand = { accent: "#12345", fg: "#abcdef", font: "comic" };
  raw.overlays = { progress: 1, shape: "star", watermark: "x" };
  var c = QR.cleanProject(raw);
  assert.strictEqual(c.captionStyle, "boxed");
  assert.strictEqual(c.brand.accent, "");
  assert.strictEqual(c.brand.fg, "#abcdef");
  assert.strictEqual(c.brand.font, "auto");
  assert.strictEqual(c.overlays.shape, "none");
  assert.strictEqual(c.overlays.progress, true);
});

t("core v3: scenes keep motion and lower third text", function () {
  var raw = QR.projectFromSample(QR.sampleProjects()[0]);
  raw.scenes[0].motion = "zoom-in";
  raw.scenes[0].lower = "Ravi, editor";
  var c = QR.cleanProject(raw);
  assert.strictEqual(c.scenes[0].motion, "zoom-in");
  assert.strictEqual(c.scenes[0].lower, "Ravi, editor");
});

t("core v3: font stack follows the brand kit and falls back", function () {
  var p = QR.projectFromSample(QR.sampleProjects()[0]);
  p.brand.font = "serif";
  assert.ok(QR.fontStackFor(p).indexOf("Georgia") >= 0);
  p.brand.font = "auto";
  assert.strictEqual(QR.fontStackFor(p), QR.FONT_STACK);
});

t("render: motion presets stay inside sensible bounds", function () {
  ["zoom-in", "zoom-out", "pan-left", "pan-right"].forEach(function (id) {
    [0, 0.5, 1].forEach(function (p) {
      var m = globalThis.QR.motionAt(id, p);
      assert.ok(m.zoom >= 1 && m.zoom <= 1.2, id);
      assert.ok(Math.abs(m.dx) <= 0.07);
    });
  });
  assert.strictEqual(globalThis.QR.motionAt("none", 0.5), null);
});

// A canvas context stub that accepts every drawing call, so renderFrame can run in node.
function stubCtx() {
  var target = {};
  return new Proxy(target, {
    get: function (obj, key) {
      if (key in obj) return obj[key];
      if (key === "measureText") return function (s) { return { width: String(s).length * 12 }; };
      if (key === "createLinearGradient") return function () { return { addColorStop: function () {} }; };
      return function () {};
    },
    set: function (obj, key, value) { obj[key] = value; return true; }
  });
}

t("render: every transition and caption style draws without errors", function () {
  var proj = QR.projectFromSample(QR.sampleProjects()[0]);
  proj.captions = true;
  proj.overlays = { progress: true, watermark: "Demo", shape: "frame" };
  proj.brand = { accent: "#ff0066", fg: "", font: "serif", name: "", logoId: "" };
  proj.scenes.forEach(function (s, i) {
    s.lower = i === 0 ? "Naam" : "";
    s.motion = ["zoom-in", "pan-left", "none"][i % 3];
    s.transition = ["slide-up", "iris", "wipe", "zoom", "slide", "fade"][i % 6];
    s.anim = ["rise", "drop", "pop", "word"][i % 4];
  });
  ["karaoke", "boxed", "minimal"].forEach(function (style) {
    proj.captionStyle = style;
    var tl = QR.timeline(proj);
    for (var f = 0; f <= 10; f++) {
      var time = tl.total * f / 10;
      globalThis.QR.renderFrame(stubCtx(), proj, time, { media: {} });
    }
  });
  proj.scenes = [];
  globalThis.QR.renderFrame(stubCtx(), proj, 0, { media: {} });
});

console.log(passed + " v3 tests passed");
