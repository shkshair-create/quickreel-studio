/* QuickReel Studio - core data helpers (no DOM, no network, no AI).
   Rule-based: a script line becomes a scene, and its length sets the timing. */
(function (root) {
  "use strict";

  var QR = {};

  QR.FONT_STACK = '"Noto Sans Devanagari", "Nirmala UI", Mangal, "Kohinoor Devanagari", ' +
    '"Segoe UI", Roboto, system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';

  QR.PLATFORMS = [
    { id: "yt", name: "YouTube (16:9) 1920x1080", w: 1920, h: 1080 },
    { id: "shorts", name: "Shorts / Reels / TikTok (9:16) 1080x1920", w: 1080, h: 1920 },
    { id: "insta45", name: "Instagram feed (4:5) 1080x1350", w: 1080, h: 1350 },
    { id: "square", name: "Instagram square (1:1) 1080x1080", w: 1080, h: 1080 },
    { id: "fb", name: "Facebook video (16:9) 1280x720", w: 1280, h: 720 }
  ];

  QR.THEMES = [
    { id: "night", name: "Night (dark)", mode: "dark", bg1: "#0b1020", bg2: "#1e3a5f", fg: "#ffffff", accent: "#ffb703" },
    { id: "clean", name: "Clean (light)", mode: "light", bg1: "#ffffff", bg2: "#dbe4f0", fg: "#111827", accent: "#2563eb" },
    { id: "sunset", name: "Sunset (dark)", mode: "dark", bg1: "#2b0a3d", bg2: "#f75c03", fg: "#fff7ed", accent: "#fde047" },
    { id: "ocean", name: "Ocean (dark)", mode: "dark", bg1: "#03254c", bg2: "#1d7874", fg: "#f0fdfa", accent: "#5eead4" },
    { id: "mint", name: "Mint (light)", mode: "light", bg1: "#ecfdf5", bg2: "#a7f3d0", fg: "#064e3b", accent: "#059669" },
    { id: "brandred", name: "Brand red (dark)", mode: "dark", bg1: "#1a0000", bg2: "#b91c1c", fg: "#ffffff", accent: "#fca5a5" },
    { id: "mono", name: "Mono (dark)", mode: "dark", bg1: "#000000", bg2: "#262626", fg: "#ffffff", accent: "#a3a3a3" }
  ];

  QR.LAYOUTS = [
    { id: "big", name: "Bada title" },
    { id: "title-sub", name: "Title + subtitle" },
    { id: "photo", name: "Photo + caption" },
    { id: "quote", name: "Quote" },
    { id: "list", name: "List (points)" },
    { id: "counter", name: "Number counter" },
    { id: "end", name: "End card" }
  ];

  QR.LAYOUT_SECONDS = { big: 3.5, "title-sub": 4, photo: 4.5, quote: 5, list: 6, counter: 4, end: 3 };

  QR.ANIMS = [
    { id: "fade", name: "Fade in" },
    { id: "slide", name: "Slide in" },
    { id: "pop", name: "Pop" },
    { id: "typewriter", name: "Typewriter" },
    { id: "word", name: "Word by word" },
    { id: "rise", name: "Upar uthkar (rise)" },
    { id: "drop", name: "Upar se girkar (drop)" }
  ];

  QR.TRANSITIONS = [
    { id: "none", name: "Koi nahi" },
    { id: "fade", name: "Fade" },
    { id: "slide", name: "Slide" },
    { id: "zoom", name: "Zoom" },
    { id: "wipe", name: "Wipe" },
    { id: "slide-up", name: "Neeche se upar" },
    { id: "iris", name: "Gol parda (iris)" }
  ];

  // Ken Burns style motion for photos and photo backgrounds. Presets only; no face detection.
  QR.MOTIONS = [
    { id: "none", name: "Sthir (koi harkat nahi)" },
    { id: "zoom-in", name: "Dhire zoom in" },
    { id: "zoom-out", name: "Dhire zoom out" },
    { id: "pan-left", name: "Bayin taraf pan" },
    { id: "pan-right", name: "Daayin taraf pan" },
    { id: "alt-zoom", name: "Ek zoom in, ek zoom out (alternate)" },
    { id: "slow-pan", name: "Dheema pan (dono taraf)" },
    { id: "drift", name: "Halka drift (parallax jaisa)" },
    { id: "push-in", name: "Focus par push-in" }
  ];

  // Font choices for the brand kit. Every stack is a system font list; nothing is downloaded.
  QR.FONT_CHOICES = [
    { id: "auto", name: "Apne aap (Devanagari ke liye sahi)", stack: null },
    { id: "sans", name: "Saaf sans (Arial, Helvetica)", stack: 'Arial, Helvetica, "Helvetica Neue", sans-serif' },
    { id: "serif", name: "Serif (Georgia, Times)", stack: 'Georgia, "Times New Roman", "Noto Serif Devanagari", serif' },
    { id: "mono", name: "Mono (Courier)", stack: '"Courier New", Courier, monospace' },
    { id: "deva", name: "Devanagari (Nirmala, Mangal)", stack: '"Nirmala UI", Mangal, "Noto Sans Devanagari", "Kohinoor Devanagari", sans-serif' }
  ];

  // Caption looks: "karaoke" (bold, current word highlighted), "boxed" (dark box), "minimal" (plain text, no box).
  QR.CAPTION_STYLES = [
    { id: "karaoke", name: "Karaoke (bold, shabd highlight)" },
    { id: "boxed", name: "Dibba (dark box)" },
    { id: "minimal", name: "Saada (bina dibbe ke)" }
  ];

  // Overlay shapes: "none", "bar" (accent stripe at the top of the safe area), "frame" (thin border inside the frame).
  QR.SHAPES = [
    { id: "none", name: "Koi nahi" },
    { id: "bar", name: "Rang ki patti (bar)" },
    { id: "frame", name: "Patla border" }
  ];

  QR.TRANSITION_SECONDS = 0.6;

  var uidCounter = 0;
  QR.uid = function (prefix) {
    uidCounter += 1;
    return (prefix || "id") + Date.now().toString(36) + uidCounter.toString(36) +
      Math.floor(Math.random() * 1e6).toString(36);
  };

  QR.platformById = function (id) {
    for (var i = 0; i < QR.PLATFORMS.length; i++) {
      if (QR.PLATFORMS[i].id === id) return QR.PLATFORMS[i];
    }
    return QR.PLATFORMS[0];
  };

  QR.themeById = function (id) {
    for (var i = 0; i < QR.THEMES.length; i++) {
      if (QR.THEMES[i].id === id) return QR.THEMES[i];
    }
    return QR.THEMES[0];
  };

  QR.newScene = function (layout, extra) {
    var lay = layout || "big";
    var scene = {
      id: QR.uid("sc"),
      layout: lay,
      title: "",
      subtitle: "",
      body: "",
      number: "",
      duration: QR.LAYOUT_SECONDS[lay] || 4,
      bgType: "gradient",
      bg1: "",
      bg2: "",
      mediaId: "",
      anim: "fade",
      transition: "fade",
      caption: "",
      motion: "none",
      lower: ""
    };
    if (extra) {
      for (var k in extra) {
        if (Object.prototype.hasOwnProperty.call(extra, k)) scene[k] = extra[k];
      }
    }
    return scene;
  };

  QR.newProject = function (name, platformId, themeId) {
    var p = QR.platformById(platformId);
    return {
      format: "quickreel-studio",
      version: 3,
      name: name || "Meri video",
      platform: p.id,
      width: p.w,
      height: p.h,
      theme: QR.themeById(themeId).id,
      captions: false,
      captionStyle: "boxed",
      brand: { accent: "", fg: "", font: "auto", name: "", logoId: "" },
      overlays: { progress: false, watermark: "", shape: "none" },
      scenes: [],
      music: null,
      voice: null
    };
  };

  // Returns the project's pixel size, falling back to the platform preset.
  QR.dims = function (project) {
    var p = QR.platformById(project && project.platform);
    var w = Number(project && project.width) || p.w;
    var h = Number(project && project.height) || p.h;
    return { w: Math.max(16, Math.round(w)), h: Math.max(16, Math.round(h)) };
  };

  // Font stack for a project's brand kit choice. Unknown ids fall back to the automatic stack.
  QR.fontStackFor = function (project) {
    var id = project && project.brand ? project.brand.font : "auto";
    for (var i = 0; i < QR.FONT_CHOICES.length; i++) {
      if (QR.FONT_CHOICES[i].id === id && QR.FONT_CHOICES[i].stack) return QR.FONT_CHOICES[i].stack;
    }
    return QR.FONT_STACK;
  };

  // Start/end time of every scene. Transitions overlap nothing: they take the start of the incoming scene.
  QR.timeline = function (project) {
    var items = [];
    var t = 0;
    (project.scenes || []).forEach(function (scene, index) {
      var dur = Math.max(0.5, Number(scene.duration) || 3);
      items.push({ index: index, scene: scene, start: t, end: t + dur, dur: dur });
      t += dur;
    });
    return { items: items, total: t };
  };

  // Index of the timeline item playing at time t (last item when t is past the end), or -1.
  QR.findAt = function (tl, t) {
    var items = tl.items;
    if (!items.length) return -1;
    for (var i = 0; i < items.length; i++) {
      if (t >= items[i].start && t < items[i].end) return i;
    }
    return items.length - 1;
  };

  // Rule of thumb for reading time: about 2 seconds plus 0.45 s per word, kept between 3 and 12 s.
  QR.estimateSeconds = function (text) {
    var clean = String(text || "").replace(/[|#"“”]/g, " ").trim();
    if (!clean) return 3;
    var words = clean.split(/\s+/).length;
    var sec = Math.min(12, Math.max(3, 2 + words * 0.45));
    return Math.round(sec * 2) / 2;
  };

  QR.scriptLines = function (script) {
    return String(script || "")
      .split(/\r?\n/)
      .map(function (l) { return l.trim(); })
      .filter(function (l) { return l.length > 0; });
  };

  // Rules, in order:
  //   "# text"            -> big title
  //   "\"quote\""         -> quote card
  //   "10000+ label"      -> number counter (number + label)
  //   "Title | subtitle"  -> title with subtitle
  //   anything else       -> big title (text shrinks to fit)
  QR.buildFromScript = function (script, opts) {
    opts = opts || {};
    var anims = ["pop", "slide", "fade", "word"];
    var transitions = ["fade", "slide", "zoom", "wipe"];
    var scenes = [];

    QR.scriptLines(script).forEach(function (line, i) {
      var layout = "big";
      var title = line;
      var subtitle = "";
      var number = "";
      var m;

      if (line.charAt(0) === "#") {
        title = line.replace(/^#+\s*/, "");
      } else if (/^["“”]/.test(line)) {
        layout = "quote";
        title = line.replace(/^["“”]+|["“”]+$/g, "").trim();
        subtitle = opts.quoteAuthor || "";
      } else if ((m = line.match(/^(\d[\d,]*)(\+|%)\s*(.*)$/))) {
        layout = "counter";
        number = m[1].replace(/,/g, "") + m[2];
        title = m[3] || "";
      } else if (line.indexOf("|") >= 0) {
        layout = "title-sub";
        var parts = line.split("|");
        title = parts[0].trim();
        subtitle = parts.slice(1).join("|").trim();
      }

      var anim = (opts.anim && opts.anim !== "auto") ? opts.anim : anims[i % anims.length];
      var trans = (opts.transition && opts.transition !== "auto") ? opts.transition : transitions[i % transitions.length];
      var caption = "";
      if (opts.captions) {
        caption = line.replace(/[#|]/g, " ").replace(/\s+/g, " ").trim();
      }

      scenes.push(QR.newScene(layout, {
        title: title,
        subtitle: subtitle,
        number: number,
        duration: layout === "counter" ? Math.max(4, QR.estimateSeconds(title)) : QR.estimateSeconds(line),
        anim: anim,
        transition: i === 0 ? "none" : trans,
        caption: caption
      }));
    });

    if (opts.addEnd !== false && scenes.length) {
      scenes.push(QR.newScene("end", {
        title: opts.endText || "Thanks for watching",
        subtitle: opts.projectName || "",
        duration: 3,
        anim: "pop",
        transition: "fade"
      }));
    }
    return scenes;
  };

  QR.sampleProjects = function () {
    return [
      {
        name: "Shorts: 3 quick tips",
        platform: "shorts",
        theme: "ocean",
        captions: true,
        endText: "Follow for more",
        script: "# 3 quick tips\n" +
          "Pehle 3 second mein hook dijiye\n" +
          "Ek video, ek idea: chhota aur saaf\n" +
          "\"Dekhne wale ko rokna hi asli kaam hai\"\n" +
          "Like aur follow karein"
      },
      {
        name: "YouTube: product intro",
        platform: "yt",
        theme: "night",
        captions: false,
        endText: "Thanks for watching",
        script: "Naya product: QuickReel\n" +
          "Ghanton ka kaam, minuton mein\n" +
          "Script likhiye | scenes apne-aap ban jaayenge\n" +
          "Save karein, export karein, post karein"
      },
      {
        name: "Square: milestone counter",
        platform: "square",
        theme: "sunset",
        captions: false,
        endText: "Shukriya!",
        script: "Shuru karein\n" +
          "10000+ subscribers ka safar\n" +
          "Ek din mein ek video\n" +
          "Aap sabka dhanyavaad"
      }
    ];
  };

  QR.projectFromSample = function (sample) {
    var project = QR.newProject(sample.name, sample.platform, sample.theme);
    project.captions = !!sample.captions;
    project.scenes = QR.buildFromScript(sample.script, {
      anim: "auto",
      transition: "auto",
      captions: project.captions,
      endText: sample.endText,
      projectName: sample.name
    });
    return project;
  };

  // Style summary kept on the project (set by the style engine). Returns null when there is none.
  function cleanProjectStyle(s) {
    if (!s || typeof s !== "object") return null;
    var hex = /^#[0-9a-fA-F]{6}$/;
    var pal = null;
    if (s.palette && typeof s.palette === "object") {
      pal = {};
      ["bg1", "bg2", "accent", "fg"].forEach(function (k) { if (hex.test(s.palette[k])) pal[k] = s.palette[k]; });
      if (!Object.keys(pal).length) pal = null;
    }
    var grade = {};
    if (s.grade && typeof s.grade === "object") {
      ["warm", "teal", "desat", "vignette", "grain", "letterbox", "leak"].forEach(function (k) {
        if (s.grade[k] != null) grade[k] = Math.min(1, Math.max(0, Number(s.grade[k]) || 0));
      });
    }
    var orn = ["none", "arabesque", "corners", "filmstrip", "scanlines", "neon", "rules"];
    return {
      id: String(s.id || "").slice(0, 80),
      name: String(s.name || "").slice(0, 60),
      intensity: s.intensity == null ? 1 : Math.min(1, Math.max(0, Number(s.intensity) || 0)),
      palette: pal,
      grade: grade,
      ornament: orn.indexOf(s.ornament) !== -1 ? s.ornament : "none"
    };
  }

  // Keeps only the fields a saved project needs; drops anything else from older or foreign files.
  QR.cleanProject = function (raw) {
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.scenes)) return null;
    var base = QR.newProject(String(raw.name || "Meri video").slice(0, 80), raw.platform, raw.theme);
    base.width = QR.dims(raw).w;
    base.height = QR.dims(raw).h;
    base.captions = !!raw.captions;
    base.captionStyle = QR.CAPTION_STYLES.some(function (c) { return c.id === raw.captionStyle; }) ? raw.captionStyle : "boxed";
    var b = raw.brand && typeof raw.brand === "object" ? raw.brand : {};
    var hex = /^#[0-9a-fA-F]{6}$/;
    base.brand = {
      accent: hex.test(b.accent) ? b.accent : "",
      fg: hex.test(b.fg) ? b.fg : "",
      font: QR.FONT_CHOICES.some(function (f) { return f.id === b.font; }) ? b.font : "auto",
      name: String(b.name || "").slice(0, 60),
      logoId: String(b.logoId || "").slice(0, 80)
    };
    var o = raw.overlays && typeof raw.overlays === "object" ? raw.overlays : {};
    base.overlays = {
      progress: !!o.progress,
      watermark: String(o.watermark || "").slice(0, 60),
      shape: QR.SHAPES.some(function (x) { return x.id === o.shape; }) ? o.shape : "none"
    };
    base.scenes = raw.scenes.slice(0, 200).map(function (s) {
      var clean = QR.newScene(s.layout, {});
      ["id", "layout", "title", "subtitle", "body", "number", "bgType", "bg1", "bg2", "mediaId", "anim", "transition", "caption", "motion", "lower"]
        .forEach(function (k) { if (typeof s[k] === "string") clean[k] = s[k].slice(0, 2000); });
      clean.duration = Math.min(60, Math.max(0.5, Number(s.duration) || 3));
      // Intro and outro markers added by the style engine. Anything else is dropped.
      if (s.auto === "intro" || s.auto === "outro") clean.auto = s.auto;
      return clean;
    });
    base.style = cleanProjectStyle(raw.style);
    if (raw.music && typeof raw.music === "object") {
      base.music = { mediaId: String(raw.music.mediaId || ""), volume: Math.min(1, Math.max(0, Number(raw.music.volume) || 0.5)), loop: raw.music.loop !== false };
    }
    if (raw.voice && typeof raw.voice === "object") {
      base.voice = { mediaId: String(raw.voice.mediaId || ""), offset: Math.max(0, Number(raw.voice.offset) || 0), volume: Math.min(1, Math.max(0, Number(raw.voice.volume) || 1)) };
    }
    return base;
  };

  var api = QR;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.QR = root.QR || {};
  for (var key in QR) {
    if (Object.prototype.hasOwnProperty.call(QR, key)) root.QR[key] = QR[key];
  }
})(typeof window !== "undefined" ? window : globalThis);
