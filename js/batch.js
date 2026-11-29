/* QuickReel Studio v3: batch export planning. Pure, no DOM. */
(function (root) {
  "use strict";

  var SIZES = [
    { id: "shorts", label: "9:16 (Reels, Shorts)", w: 1080, h: 1920, file: "9x16" },
    { id: "yt", label: "16:9 (YouTube)", w: 1920, h: 1080, file: "16x9" },
    { id: "square", label: "1:1 (square)", w: 1080, h: 1080, file: "1x1" },
    { id: "insta45", label: "4:5 (feed)", w: 1080, h: 1350, file: "4x5" }
  ];

  var api = {
    SIZES: SIZES,
    sizeById: function (id) {
      for (var i = 0; i < SIZES.length; i++) if (SIZES[i].id === id) return SIZES[i];
      return null;
    },
    // Make one job per chosen size, in the order of SIZES. Each job has its own deep-copied project.
    plan: function (project, ids) {
      var jobs = [];
      SIZES.forEach(function (s) {
        if (ids.indexOf(s.id) < 0) return;
        var copy = JSON.parse(JSON.stringify(project));
        copy.platform = s.id;
        copy.width = s.w;
        copy.height = s.h;
        jobs.push({ size: s.id, label: s.label, project: copy, file: api.fileName(project.name, s.file) });
      });
      return jobs;
    },
    fileName: function (name, suffix) {
      var base = String(name || "quickreel").toLowerCase().replace(/[^a-z0-9ऀ-ॿ]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "quickreel";
      return base + "-" + suffix + ".mp4";
    },
    // Progress text for the UI: job index (1-based), total, and fraction within the job (0..1).
    progress: function (jobIndex, total, frac) {
      var f = Math.max(0, Math.min(1, frac || 0));
      var overall = total ? ((jobIndex - 1) + f) / total : 0;
      return { overall: Math.round(overall * 100), text: "Size " + jobIndex + " / " + total + " (" + Math.round(f * 100) + "%)" };
    }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.QR = root.QR || {};
  root.QR.batch = api;
})(typeof window !== "undefined" ? window : globalThis);
