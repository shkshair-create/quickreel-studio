/* QuickReel Studio v3: caption timing, word grouping and safe-area maths. Pure, no DOM. */
(function (root) {
  "use strict";

  var api = {};

  // Split a line into words, keeping Devanagari combining marks attached to their word.
  api.splitWords = function (text) {
    return String(text || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  };

  // Weight a word by its length so longer words get more time.
  function weight(word) {
    return Math.max(1, Math.min(12, word.length));
  }

  // Turn a caption text and its scene duration into timed word groups.
  // perGroup words are shown together; the active word inside a group is highlighted.
  api.wordGroups = function (text, startSec, durSec, perGroup) {
    var words = api.splitWords(text);
    if (!words.length || !(durSec > 0)) return [];
    var per = Math.max(1, perGroup || 3);
    var total = 0;
    words.forEach(function (w) { total += weight(w); });
    var out = [];
    var acc = 0;
    var groups = [];
    for (var i = 0; i < words.length; i += per) {
      groups.push(words.slice(i, i + per));
    }
    var idx = 0;
    groups.forEach(function (g) {
      var items = g.map(function (w) {
        var s = startSec + durSec * (acc / total);
        acc += weight(w);
        var e = startSec + durSec * (acc / total);
        idx++;
        return { text: w, start: s, end: e };
      });
      out.push({ words: items, start: items[0].start, end: items[items.length - 1].end });
    });
    return out;
  };

  // Which group is on screen at time t (or null), and which word inside it is active.
  api.activeAt = function (groups, t) {
    for (var g = 0; g < groups.length; g++) {
      var grp = groups[g];
      if (t < grp.start || t >= grp.end) continue;
      var active = 0;
      for (var w = 0; w < grp.words.length; w++) {
        if (t >= grp.words[w].start) active = w;
      }
      return { group: g, word: active };
    }
    return null;
  };

  // Safe-area estimates for captions, as fractions of frame height.
  // Vertical frames keep captions clear of the top and bottom app UI. These are ESTIMATES, not platform specs.
  api.safeArea = function (W, H) {
    var vertical = H > W;
    return vertical
      ? { top: H * 0.115, bottom: H * 0.25, vertical: true }
      : { top: H * 0.06, bottom: H * 0.08, vertical: false };
  };

  // Where the caption block sits: centred horizontally, placed inside the safe area.
  api.captionBox = function (W, H, lineCount, lineH) {
    var sa = api.safeArea(W, H);
    var h = lineCount * lineH + lineH * 0.6;
    var bottomY = H - sa.bottom;
    return { x: W * 0.05, y: bottomY - h, w: W * 0.9, h: h, safe: sa };
  };

  // Greedy wrap of word groups into lines using a measure(text) function.
  api.wrapWords = function (words, maxW, measure) {
    var lines = [];
    var cur = [];
    words.forEach(function (w) {
      var trial = cur.concat([w]).join(" ");
      if (cur.length && measure(trial) > maxW) {
        lines.push(cur.join(" "));
        cur = [w];
      } else {
        cur.push(w);
      }
    });
    if (cur.length) lines.push(cur.join(" "));
    return lines;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.QR = root.QR || {};
  root.QR.captions = api;
})(typeof window !== "undefined" ? window : globalThis);
