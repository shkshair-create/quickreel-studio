"use strict";
// Node tests for QuickReel Studio v4 style engine: style data, apply and mix, intro/outro, import/export, motion presets, finish pass.
var assert = require("assert");
var path = require("path");

var root = path.join(__dirname, "..", "js");
var QR = require(path.join(root, "core.js"));
require(path.join(root, "render.js"));
require(path.join(root, "styles.js"));
// The browser shares one global QR object; use it so every module's additions are visible.
QR = globalThis.QR;

var passed = 0;
function t(name, fn) { fn(); passed++; console.log("ok - " + name); }

function stubCtx() {
  var target = {};
  return new Proxy(target, {
    get: function (obj, key) {
      if (key in obj) return obj[key];
      if (key === "measureText") return function (s) { return { width: String(s).length * 12 }; };
      if (key === "createLinearGradient" || key === "createRadialGradient") return function () { return { addColorStop: function () {} }; };
      if (key === "createPattern") return function () { return {}; };
      return function () {};
    },
    set: function (obj, key, value) { obj[key] = value; return true; }
  });
}

function baseProject() {
  var p = QR.projectFromSample(QR.sampleProjects()[0]);
  p.scenes.forEach(function (s, i) { s.motion = "none"; s.transition = "fade"; s.anim = "fade"; s.duration = 3; });
  return p;
}

var ids = {
  motion: QR.MOTIONS.map(function (m) { return m.id; }),
  transition: QR.TRANSITIONS.map(function (m) { return m.id; }),
  anim: QR.ANIMS.map(function (m) { return m.id; }),
  theme: QR.THEMES.map(function (m) { return m.id; }),
  caption: QR.CAPTION_STYLES.map(function (m) { return m.id; }),
  font: QR.FONT_CHOICES.map(function (m) { return m.id; }),
  shape: QR.SHAPES.map(function (m) { return m.id; }),
  group: QR.STYLE_GROUPS.map(function (m) { return m.id; })
};

t("styles: ids are unique and every value refers to a known preset", function () {
  var seen = {};
  QR.STYLES.forEach(function (s) {
    assert.ok(!seen[s.id], "duplicate id " + s.id);
    seen[s.id] = true;
    assert.ok(ids.group.indexOf(s.group) !== -1, "group " + s.group);
    var l = s.look || {};
    var m = s.motion || {};
    if (l.theme) assert.ok(ids.theme.indexOf(l.theme) !== -1, s.id + " theme");
    if (l.captionStyle) assert.ok(ids.caption.indexOf(l.captionStyle) !== -1, s.id + " caption");
    if (l.font) assert.ok(ids.font.indexOf(l.font) !== -1, s.id + " font");
    if (l.shape) assert.ok(ids.shape.indexOf(l.shape) !== -1, s.id + " shape");
    if (l.palette) Object.keys(l.palette).forEach(function (k) { assert.ok(/^#[0-9a-f]{6}$/i.test(l.palette[k]), s.id + " hex"); });
    if (m.motion) assert.ok(ids.motion.indexOf(m.motion) !== -1, s.id + " motion");
    if (m.transition) assert.ok(ids.transition.indexOf(m.transition) !== -1, s.id + " transition");
    if (m.anim) assert.ok(ids.anim.indexOf(m.anim) !== -1, s.id + " anim");
  });
});

t("styles: at least 30 looks, every group is used, motion-only styles exist", function () {
  var looks = QR.STYLES.filter(function (s) { return s.group !== "motion"; });
  assert.ok(looks.length >= 30, "looks: " + looks.length);
  ids.group.forEach(function (g) {
    if (g === "custom") return;
    assert.ok(QR.STYLES.some(function (s) { return s.group === g; }), "empty group " + g);
  });
  ["zoom-out-every", "zoom-in-every", "alternate-zoom", "slow-pan"].forEach(function (id) {
    assert.ok(QR.styleById(id), "missing " + id);
  });
});

t("styles: Islamic styles use palette and ornament only, no religious text", function () {
  QR.STYLES.filter(function (s) { return s.group === "islamic"; }).forEach(function (s) {
    assert.strictEqual(s.look.ornament, "arabesque", s.id);
    assert.ok(s.look.palette, s.id + " palette");
    var text = (s.name + " " + s.desc).toLowerCase();
    assert.ok(!/quran|ayat|surah|allah|hadith|dua/.test(text), s.id + " text");
  });
});

t("search: matches name, description and group, and filters by group", function () {
  assert.ok(QR.styleSearch("neon", "all").length >= 2);
  assert.ok(QR.styleSearch("", "islamic").every(function (s) { return s.group === "islamic"; }));
  assert.ok(QR.styleSearch("islamic", "all").some(function (s) { return s.group === "islamic"; }));
  assert.strictEqual(QR.styleSearch("zzzz-nomatch", "all").length, 0);
});

t("apply: input project is never changed", function () {
  var p = baseProject();
  var before = JSON.stringify(p);
  QR.applyStyle(p, QR.styleById("vhs-80s"), { scope: "all", intensity: 0.7 });
  assert.strictEqual(JSON.stringify(p), before);
});

t("apply: look fields and style summary are written", function () {
  var p = baseProject();
  var out = QR.applyStyle(p, QR.styleById("islamic-gold-emerald"), { scope: "all", intensity: 0.5 });
  assert.strictEqual(out.captionStyle, "minimal");
  assert.strictEqual(out.brand.font, "serif");
  assert.strictEqual(out.style.id, "islamic-gold-emerald");
  assert.strictEqual(out.style.ornament, "arabesque");
  assert.strictEqual(out.style.intensity, 0.5);
  assert.strictEqual(out.style.palette.accent, "#d4af37");
});

t("apply: scope selected changes only the chosen scenes", function () {
  var p = baseProject();
  var out = QR.applyStyle(p, QR.styleById("zoom-in-every"), { scope: "selected", indexes: [1, 3] });
  assert.strictEqual(out.scenes[0].motion, "none");
  assert.strictEqual(out.scenes[1].motion, "zoom-in");
  assert.strictEqual(out.scenes[2].motion, "none");
  assert.strictEqual(out.scenes[3].motion, "zoom-in");
});

t("apply: intro and outro are added once and marked", function () {
  var p = baseProject();
  var n = p.scenes.length;
  var once = QR.applyStyle(p, QR.styleById("hollywood-epic"), { scope: "all" });
  assert.strictEqual(once.scenes[0].auto, "intro");
  assert.strictEqual(once.scenes[once.scenes.length - 1].auto, "outro");
  assert.strictEqual(once.scenes.length, n + 2);
  var twice = QR.applyStyle(once, QR.styleById("hollywood-epic"), { scope: "all" });
  assert.strictEqual(twice.scenes.length, n + 2, "intro/outro not doubled");
});

t("apply: pacing scales durations for the chosen scenes only", function () {
  var p = baseProject();
  var out = QR.applyStyle(p, QR.styleById("reel-punch"), { scope: "selected", indexes: [0] });
  assert.ok(Math.abs(out.scenes[0].duration - 3 * 0.7) < 1e-9);
  assert.strictEqual(out.scenes[1].duration, 3);
});

t("apply: music ducking only with music and voice", function () {
  var p = baseProject();
  p.music = { mediaId: "m1", volume: 0.9, loop: true };
  p.voice = null;
  var noVoice = QR.applyStyle(p, QR.styleById("podcast-waves"), { scope: "all" });
  assert.strictEqual(noVoice.music.volume, 0.9);
  p.voice = { mediaId: "v1", offset: 0, volume: 1 };
  var withVoice = QR.applyStyle(p, QR.styleById("podcast-waves"), { scope: "all" });
  assert.ok(withVoice.music.volume <= 0.25 + 1e-9);
});

t("mix: look comes from one style, motion from another", function () {
  var p = baseProject();
  var mix = QR.mixStyles(QR.styleById("vhs-80s"), QR.styleById("slow-pan"));
  var out = QR.applyStyle(p, mix, { scope: "all" });
  assert.strictEqual(out.theme, "sunset");
  assert.strictEqual(out.style.ornament, "scanlines");
  assert.strictEqual(out.scenes[0].motion, "slow-pan");
});

t("capture: saved style reapplies to the same look", function () {
  var p = QR.applyStyle(baseProject(), QR.styleById("neon-cyan"), { scope: "all", intensity: 0.8 });
  var saved = QR.captureStyle(p, "Mera neon");
  var q = QR.applyStyle(baseProject(), saved, { scope: "all" });
  assert.strictEqual(q.captionStyle, p.captionStyle);
  assert.strictEqual(q.overlays.shape, p.overlays.shape);
  assert.strictEqual(q.style.ornament, "neon");
});

t("sanitize: unknown keys and bad colours are dropped, junk returns null", function () {
  var s = QR.sanitizeStyle({ id: "x<y>", name: "A", look: { theme: "nope", palette: { bg1: "red", accent: "#ffaa00" }, grade: { warm: 9, bogus: 1 } }, motion: { motion: "explode", pace: 3 }, evil: "<script>" });
  assert.ok(s);
  assert.ok(!s.look.theme);
  assert.deepStrictEqual(s.look.palette, { accent: "#ffaa00" });
  assert.strictEqual(s.look.grade.warm, 1);
  assert.strictEqual(s.look.grade.bogus, undefined);
  assert.ok(!s.motion.motion);
  assert.ok(!s.motion.pace);
  assert.ok(!/[<>]/.test(s.id));
  assert.strictEqual(QR.sanitizeStyle({ look: { theme: "nope" } }), null);
  assert.strictEqual(QR.sanitizeStyle(null), null);
});

t("export and import: round trip keeps the styles", function () {
  var saved = QR.captureStyle(QR.applyStyle(baseProject(), QR.styleById("vintage-film"), { scope: "all" }), "Roundtrip");
  var text = QR.exportStylesJson([saved]);
  var back = QR.importStylesJson(text);
  assert.strictEqual(back.error, "");
  assert.strictEqual(back.styles.length, 1);
  assert.strictEqual(back.styles[0].name, "Roundtrip");
  assert.strictEqual(back.styles[0].look.ornament, "filmstrip");
});

t("import: bad JSON, wrong shape and oversize text give a message", function () {
  assert.ok(QR.importStylesJson("{not json").error);
  assert.ok(QR.importStylesJson("{\"x\":1}").error);
  assert.ok(QR.importStylesJson(new Array(200005).join("a")).error);
  var mixed = QR.importStylesJson(JSON.stringify({ styles: [{ name: "ok", look: { theme: "mono" } }, 5] }));
  assert.strictEqual(mixed.styles.length, 1);
  assert.strictEqual(mixed.skipped, 1);
});

t("surprise: seeded rng gives valid, repeatable picks", function () {
  var seq = [0.1, 0.9, 0.4, 0.2, 0.7, 0.3];
  var i = 0;
  var rng = function () { var v = seq[i % seq.length]; i++; return v; };
  var a = QR.surpriseStyle(rng);
  var j = 0;
  var rng2 = function () { var v = seq[j % seq.length]; j++; return v; };
  var b = QR.surpriseStyle(rng2);
  assert.strictEqual(a.look.id, b.look.id);
  assert.ok(a.look.group !== "motion");
  assert.ok(a.intensity >= 0.6 && a.intensity <= 1);
  var c = QR.surpriseStyle();
  assert.ok(QR.styleById(c.look.id));
});

t("motion presets: every preset moves and stays zoomed enough to cover the frame", function () {
  QR.MOTIONS.forEach(function (m) {
    if (m.id === "none") { assert.strictEqual(QR.motionAt("none", 0.5), null); return; }
    [0, 0.5, 1].forEach(function (p) {
      var r = QR.motionAt(m.id, p, 0, 1);
      assert.ok(r, m.id);
      assert.ok(r.zoom >= 1 && r.zoom <= 1.3, m.id + " zoom " + r.zoom);
      assert.ok(Math.abs(r.dx) <= 0.06 + 1e-9 && Math.abs(r.dy) <= 0.05, m.id + " pan");
    });
  });
  var a = QR.motionAt("alt-zoom", 0.2, 0, 1);
  var b = QR.motionAt("alt-zoom", 0.2, 1, 1);
  assert.ok(a.zoom < b.zoom, "even scene zooms in, odd scene zooms out");
  var a2 = QR.motionAt("alt-zoom", 0.8, 0, 1);
  var b2 = QR.motionAt("alt-zoom", 0.8, 1, 1);
  assert.ok(a2.zoom > b2.zoom, "directions swap at the end");
  assert.strictEqual(QR.motionAt("zoom-in", 1, 0, 0).zoom, 1);
});

t("clean project: style summary, intro/outro markers survive; junk is dropped", function () {
  var p = QR.applyStyle(baseProject(), QR.styleById("islamic-night-arabesque"), { scope: "all", intensity: 2 });
  p.scenes[0].auto = "evil";
  var raw = JSON.parse(JSON.stringify(p));
  var clean = QR.cleanProject(raw);
  assert.strictEqual(clean.style.ornament, "arabesque");
  assert.strictEqual(clean.style.intensity, 1);
  assert.strictEqual(clean.scenes[0].auto, undefined);
  var intro = QR.applyStyle(baseProject(), QR.styleById("hollywood-epic"), { scope: "all" });
  assert.strictEqual(QR.cleanProject(JSON.parse(JSON.stringify(intro))).scenes[0].auto, "intro");
});

t("render: every style draws frames without errors (stub context)", function () {
  var base = baseProject();
  base.captions = true;
  QR.STYLES.forEach(function (s) {
    var p = QR.applyStyle(base, s, { scope: "all", intensity: 0.8 });
    var tl = QR.timeline(p);
    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      QR.renderFrame(stubCtx(), p, tl.total * f, { media: {} });
    });
  });
});

t("render: a mixed style with grain and letterbox draws without errors", function () {
  var p = QR.applyStyle(baseProject(), QR.mixStyles(QR.styleById("trailer-letterbox"), QR.styleById("alternate-zoom")), { scope: "all" });
  p.style.grade.grain = 1;
  QR.renderFrame(stubCtx(), p, 1.2, { media: {} });
  QR.renderFrame(stubCtx(), p, 1.2, { media: {} });
});

console.log(passed + " style tests passed");
