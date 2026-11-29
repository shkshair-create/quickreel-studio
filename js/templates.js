/* QuickReel Studio v3: template gallery. Each template turns script lines into scene specs in one tap. Pure, no DOM. */
(function (root) {
  "use strict";

  // lines: array of strings from the script (already trimmed, blank lines removed).
  // Returns an array of scene specs: { layout, title, subtitle, body, number, caption, lower }.
  function firstN(lines, n) { return lines.slice(0, n); }
  function rest(lines, n) { return lines.slice(n); }
  function stripNumber(s) { return String(s || "").replace(/^\s*(\d+[\.\)]|[-*])\s*/, ""); }
  function pad(lines, n) { var out = lines.slice(); while (out.length < n) out.push(""); return out; }

  var TEMPLATES = [
    {
      id: "news", name: "Samachar (news)",
      build: function (lines) {
        var head = lines[0] || "Aaj ki khabar";
        var out = [{ layout: "title-sub", title: "Taaza khabar", subtitle: head, caption: head }];
        rest(lines, 1).forEach(function (l) { out.push({ layout: "big", title: l, caption: l }); });
        return out;
      }
    },
    {
      id: "quote", name: "Quote (vichar)",
      build: function (lines) {
        return lines.map(function (l) { return { layout: "quote", title: l, subtitle: "", caption: l }; });
      }
    },
    {
      id: "promo", name: "Product promo",
      build: function (lines) {
        var out = [{ layout: "title-sub", title: lines[0] || "Naya product", subtitle: lines[1] || "", caption: lines[0] || "" }];
        var feats = rest(lines, 2);
        if (feats.length) out.push({ layout: "list", title: "Khasiyat", body: feats.join("\n"), caption: feats.join(". ") });
        out.push({ layout: "end", title: "Abhi dekhein", subtitle: "", caption: "" });
        return out;
      }
    },
    {
      id: "tutorial", name: "Tutorial (steps)",
      build: function (lines) {
        var steps = lines.map(stripNumber).filter(Boolean);
        var out = [{ layout: "title-sub", title: "Kaise karein", subtitle: steps.length + " steps", caption: "" }];
        steps.forEach(function (s, i) { out.push({ layout: "counter", number: String(i + 1), title: s, caption: s }); });
        return out;
      }
    },
    {
      id: "countdown", name: "Countdown",
      build: function (lines) {
        var out = [];
        var n = Math.min(5, Math.max(3, lines.length || 3));
        for (var i = n; i >= 1; i--) out.push({ layout: "counter", number: String(i), title: lines[n - i] || "", caption: "" });
        out.push({ layout: "end", title: lines[n] || "Shuru!", subtitle: "", caption: "" });
        return out;
      }
    },
    {
      id: "before-after", name: "Pehle aur baad mein",
      build: function (lines) {
        var half = Math.ceil(lines.length / 2);
        var before = lines.slice(0, half), after = lines.slice(half);
        return [
          { layout: "title-sub", title: "Pehle", subtitle: before[0] || "", caption: before.join(". ") },
          { layout: "list", title: "Pehle", body: before.join("\n"), caption: "" },
          { layout: "title-sub", title: "Baad mein", subtitle: after[0] || "", caption: after.join(". ") },
          { layout: "list", title: "Baad mein", body: after.join("\n"), caption: "" }
        ];
      }
    },
    {
      id: "listicle", name: "Listicle (top list)",
      build: function (lines) {
        var items = lines.map(stripNumber).filter(Boolean);
        var out = [{ layout: "title-sub", title: "Top " + items.length, subtitle: items[0] || "", caption: "" }];
        items.forEach(function (s, i) { out.push({ layout: "counter", number: String(items.length - i), title: s, caption: s }); });
        return out;
      }
    },
    {
      id: "intro-outro", name: "Intro aur outro",
      build: function (lines) {
        var body = lines.slice(1, -1);
        var out = [{ layout: "title-sub", title: lines[0] || "Swagat hai", subtitle: "", caption: lines[0] || "" }];
        body.forEach(function (l) { out.push({ layout: "big", title: l, caption: l }); });
        out.push({ layout: "end", title: lines.length > 1 ? lines[lines.length - 1] : "Dhanyavaad", subtitle: "", caption: "" });
        return out;
      }
    },
    {
      id: "lower-third", name: "Lower third (naam patti)",
      build: function (lines) {
        return lines.map(function (l, i) {
          return { layout: "big", title: l, lower: i === 0 ? "Speaker ka naam" : "", caption: l };
        });
      }
    },
    {
      id: "story", name: "Kahani (story)",
      build: function (lines) {
        return lines.map(function (l, i) {
          return { layout: i === 0 ? "title-sub" : "photo", title: i === 0 ? l : "", subtitle: i === 0 ? "" : l, caption: l };
        });
      }
    },
    {
      id: "fact-stack", name: "Ek-ek fact",
      build: function (lines) {
        return lines.map(function (l) {
          var m = String(l).match(/^(\S+)\s+(.*)$/);
          return m ? { layout: "counter", number: m[1], title: m[2], caption: l } : { layout: "big", title: l, caption: l };
        });
      }
    }
  ];

  var api = {
    TEMPLATES: TEMPLATES,
    list: function () { return TEMPLATES.map(function (t) { return { id: t.id, name: t.name }; }); },
    byId: function (id) {
      for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].id === id) return TEMPLATES[i];
      return null;
    },
    // Build scene specs from a template and script lines. Empty input gives one placeholder scene.
    build: function (id, scriptLines) {
      var t = api.byId(id);
      if (!t) return [];
      var lines = (scriptLines || []).map(function (s) { return String(s || "").trim(); }).filter(Boolean);
      if (!lines.length) lines = ["Apna pehla line likhein"];
      var specs = t.build(lines);
      return specs.map(function (s) {
        var out = {};
        Object.keys(s).forEach(function (k) { out[k] = typeof s[k] === "string" ? s[k].slice(0, 2000) : s[k]; });
        return out;
      });
    }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.QR = root.QR || {};
  root.QR.templates = api;
})(typeof window !== "undefined" ? window : globalThis);
