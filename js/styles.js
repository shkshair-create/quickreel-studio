/* QuickReel Studio - style presets (v4). Pure data and logic: no DOM, no network, no AI. Plain ES5.
   A style has two parts:
     look   - project-wide: theme, caption look, font, palette, colour grade, ornament, bar/progress overlay
     motion - per scene: photo motion, transition, text animation, pacing, music ducking, intro and outro
   Mixing takes the look from one style and the motion from another. */
(function (root) {
  "use strict";

  var QR = root.QR || (root.QR = {});

  var HEX = /^#[0-9a-fA-F]{6}$/;
  var GRADE_KEYS = ["warm", "teal", "desat", "vignette", "grain", "letterbox", "leak"];
  var PALETTE_KEYS = ["bg1", "bg2", "accent", "fg"];
  var ORNAMENTS = ["none", "arabesque", "corners", "filmstrip", "scanlines", "neon", "rules"];
  var PACES = [0.5, 0.6, 0.7, 0.8, 1, 1.2, 1.4];

  QR.STYLE_GROUPS = [
    { id: "cinematic", name: "Cinematic / Hollywood" },
    { id: "documentary", name: "Documentary" },
    { id: "nature", name: "Nature" },
    { id: "islamic", name: "Islamic (rang aur ornament)" },
    { id: "devotional", name: "Devotional (shant)" },
    { id: "news", name: "News" },
    { id: "vlog", name: "Vlog" },
    { id: "travel", name: "Travel" },
    { id: "reel", name: "Reel / TikTok (fast)" },
    { id: "podcast", name: "Podcast" },
    { id: "motivation", name: "Motivation" },
    { id: "corporate", name: "Corporate" },
    { id: "retro", name: "Retro / VHS" },
    { id: "anime", name: "Anime-ish" },
    { id: "minimal", name: "Minimal" },
    { id: "neon", name: "Neon" },
    { id: "vintage", name: "Vintage film" },
    { id: "wedding", name: "Wedding" },
    { id: "product", name: "Product" },
    { id: "sports", name: "Sports hype" },
    { id: "story", name: "Story / Shayari" },
    { id: "motion", name: "Sirf harkat (motion)" }
  ];

  function st(id, group, name, desc, look, motion) {
    return { id: id, group: group, name: name, desc: desc, look: look || {}, motion: motion || {} };
  }

  // Built-in styles. Every value is a preset id from core.js or a hex colour. No text, no religious wording.
  QR.STYLES = [
    // Cinematic
    st("hollywood-epic", "cinematic", "Hollywood epic", "Gehra rang, letterbox, dheere drift", { theme: "night", captionStyle: "minimal", font: "serif", grade: { warm: 0.3, teal: 0.5, vignette: 0.5, letterbox: 0.7, grain: 0.2 } }, { motion: "drift", transition: "fade", anim: "fade", intro: true, outro: true }),
    st("teal-orange", "cinematic", "Teal and orange", "Blockbuster jaisa teal-orange grade", { theme: "sunset", captionStyle: "boxed", font: "sans", grade: { teal: 0.7, warm: 0.3, vignette: 0.3 } }, { motion: "push-in", transition: "fade", anim: "rise" }),
    st("noir-bw", "cinematic", "Noir black and white", "Kala-safed, grain, andhera kinara", { theme: "mono", captionStyle: "minimal", font: "serif", grade: { desat: 1, vignette: 0.6, grain: 0.4 } }, { motion: "zoom-in", transition: "fade", anim: "fade" }),
    st("trailer-letterbox", "cinematic", "Trailer letterbox", "Patti wale bars, wipe transition", { theme: "night", captionStyle: "minimal", grade: { letterbox: 0.9, teal: 0.4 } }, { motion: "push-in", transition: "wipe", anim: "rise", intro: true }),

    // Documentary
    st("doc-clean", "documentary", "Documentary clean", "Saaf, kam rang, dheema", { theme: "clean", captionStyle: "minimal", font: "sans", grade: { desat: 0.3, vignette: 0.2 } }, { motion: "slow-pan", transition: "fade", anim: "fade" }),
    st("doc-archive", "documentary", "Archive footage", "Purana record jaisa, typewriter text", { theme: "mono", captionStyle: "minimal", font: "serif", grade: { desat: 0.8, grain: 0.5, vignette: 0.4 } }, { motion: "drift", transition: "fade", anim: "typewriter" }),

    // Nature
    st("nature-green", "nature", "Nature green", "Hara, taza, dheere drift", { theme: "mint", captionStyle: "minimal", font: "sans", grade: { warm: 0.2, teal: 0.3, vignette: 0.2 } }, { motion: "drift", transition: "fade", anim: "fade" }),
    st("golden-hour", "nature", "Golden hour", "Sunhari roshni, light leak", { theme: "sunset", captionStyle: "minimal", grade: { warm: 0.8, leak: 0.6, vignette: 0.3 } }, { motion: "alt-zoom", transition: "fade", anim: "fade" }),
    st("ocean-calm", "nature", "Ocean calm", "Samundar jaisa shant", { theme: "ocean", captionStyle: "minimal", font: "sans", grade: { teal: 0.5, vignette: 0.2 } }, { motion: "slow-pan", transition: "fade", anim: "fade" }),

    // Islamic: palette and procedural ornament only. No Quran text, no claims. Text is left to the user.
    st("islamic-gold-emerald", "islamic", "Islamic gold aur emerald", "Gold aur emerald rang, arabesque border", { palette: { bg1: "#06261d", bg2: "#0b4a36", accent: "#d4af37", fg: "#f6f0dc" }, captionStyle: "minimal", font: "serif", ornament: "arabesque", grade: { vignette: 0.4, grain: 0.1 } }, { motion: "drift", transition: "fade", anim: "fade", intro: true, outro: true }),
    st("islamic-cream-calm", "islamic", "Islamic cream calm", "Cream background, emerald border", { palette: { bg1: "#f6f0dc", bg2: "#e8dcb5", accent: "#0b6e4f", fg: "#1d3b2f" }, captionStyle: "minimal", font: "serif", ornament: "arabesque" }, { motion: "slow-pan", transition: "fade", anim: "fade" }),
    st("islamic-night-arabesque", "islamic", "Islamic raat ka arabesque", "Gehri raat, gold border, halki roshni", { palette: { bg1: "#041a14", bg2: "#102f27", accent: "#e0b84f", fg: "#fbf5e4" }, captionStyle: "minimal", font: "serif", ornament: "arabesque", grade: { vignette: 0.6, leak: 0.2 } }, { motion: "zoom-out", transition: "iris", anim: "fade" }),

    // Devotional neutral
    st("calm-devotional", "devotional", "Shant devotional", "Neutral, sukoon wala, dheema", { palette: { bg1: "#1b1a2e", bg2: "#2c2a4a", accent: "#e8c48a", fg: "#f5f1e8" }, captionStyle: "minimal", font: "serif", grade: { vignette: 0.5, leak: 0.3, warm: 0.3 } }, { motion: "drift", transition: "fade", anim: "fade", pace: 1.4 }),
    st("soft-candle", "devotional", "Soft candle", "Diye jaisi garmahat", { palette: { bg1: "#120a05", bg2: "#3a2312", accent: "#f5b35c", fg: "#fff4e0" }, captionStyle: "minimal", font: "serif", grade: { warm: 0.6, vignette: 0.6 } }, { motion: "zoom-in", transition: "fade", anim: "fade" }),

    // News
    st("news-breaking", "news", "Breaking news", "Lal patti, tez text", { theme: "brandred", captionStyle: "boxed", font: "sans", shape: "bar" }, { motion: "none", transition: "slide", anim: "slide", pace: 0.8 }),
    st("news-desk", "news", "News desk", "Saaf news look", { theme: "clean", captionStyle: "boxed", font: "sans", shape: "bar" }, { motion: "pan-left", transition: "wipe", anim: "slide" }),

    // Vlog
    st("vlog-handheld", "vlog", "Vlog handheld", "Thoda grain, hath se shoot jaisa", { theme: "clean", captionStyle: "karaoke", font: "sans", grade: { warm: 0.3, grain: 0.15, vignette: 0.2 } }, { motion: "drift", transition: "slide", anim: "pop" }),
    st("vlog-bright", "vlog", "Vlog bright", "Chamakdaar aur khush", { theme: "mint", captionStyle: "karaoke", font: "sans", grade: { warm: 0.4 } }, { motion: "alt-zoom", transition: "slide", anim: "pop" }),

    // Travel
    st("travel-postcard", "travel", "Travel postcard", "Postcard jaisa border aur dheema pan", { theme: "ocean", captionStyle: "boxed", font: "sans", ornament: "corners", grade: { warm: 0.4, teal: 0.3, vignette: 0.3 } }, { motion: "slow-pan", transition: "slide", anim: "slide" }),
    st("road-trip", "travel", "Road trip", "Sadak ki garmi, tez caption", { theme: "sunset", captionStyle: "karaoke", font: "sans", grade: { warm: 0.6, teal: 0.2, grain: 0.1 } }, { motion: "pan-right", transition: "slide", anim: "drop" }),

    // Reel / TikTok fast
    st("reel-punch", "reel", "Reel punch", "Tez zoom, chhote scene", { theme: "brandred", captionStyle: "karaoke", font: "sans", shape: "frame" }, { motion: "zoom-in", transition: "zoom", anim: "pop", pace: 0.7 }),
    st("reel-glitch", "reel", "Reel glitch", "Tez word text, light leak", { theme: "night", captionStyle: "karaoke", grade: { leak: 0.2, grain: 0.3 } }, { motion: "alt-zoom", transition: "wipe", anim: "word", pace: 0.6 }),
    st("reel-quick-cuts", "reel", "Quick cuts", "Bahut tez, boxed caption", { theme: "mono", captionStyle: "boxed", font: "sans" }, { motion: "zoom-out", transition: "zoom", anim: "pop", pace: 0.6 }),

    // Podcast
    st("podcast-waves", "podcast", "Podcast waves", "Shant, music neeche, saaf text", { theme: "night", captionStyle: "minimal", font: "sans", ornament: "rules", grade: { vignette: 0.3 } }, { motion: "drift", transition: "fade", anim: "fade", musicVolume: 0.25 }),

    // Motivation
    st("motivation-rise", "motivation", "Motivation rise", "Upar uthta text, push-in", { theme: "sunset", captionStyle: "minimal", font: "sans", grade: { vignette: 0.5, teal: 0.3 } }, { motion: "push-in", transition: "fade", anim: "rise", pace: 1 }),
    st("motivation-bold", "motivation", "Motivation bold", "Bold aur tez", { theme: "brandred", captionStyle: "karaoke", font: "sans", grade: { vignette: 0.4, grain: 0.2 } }, { motion: "zoom-in", transition: "zoom", anim: "drop", pace: 0.8 }),

    // Corporate
    st("corp-clean", "corporate", "Corporate clean", "Saaf, rules, progress bar", { theme: "clean", captionStyle: "minimal", font: "sans", ornament: "rules", shape: "bar", progress: true }, { motion: "slow-pan", transition: "fade", anim: "fade" }),
    st("corp-blue", "corporate", "Corporate blue", "Neela, corners, progress bar", { theme: "ocean", captionStyle: "boxed", font: "sans", ornament: "corners", progress: true }, { motion: "drift", transition: "slide", anim: "slide" }),

    // Retro / VHS
    st("vhs-80s", "retro", "VHS 80s", "Scanlines, grain, purana tape", { theme: "sunset", captionStyle: "boxed", font: "mono", ornament: "scanlines", grade: { warm: 0.5, grain: 0.5, vignette: 0.5, desat: 0.2 } }, { motion: "zoom-out", transition: "wipe", anim: "typewriter" }),

    // Anime-ish
    st("anime-pop", "anime", "Anime pop", "Rang bhare, corners, push-in", { palette: { bg1: "#1e1b4b", bg2: "#be185d", accent: "#fde047", fg: "#ffffff" }, captionStyle: "karaoke", font: "sans", ornament: "corners", grade: { leak: 0.3 } }, { motion: "push-in", transition: "zoom", anim: "pop" }),

    // Minimal
    st("minimal-white", "minimal", "Minimal white", "Safed, kam, saaf", { theme: "clean", captionStyle: "minimal", font: "sans" }, { motion: "none", transition: "fade", anim: "fade" }),
    st("minimal-mono-dark", "minimal", "Minimal dark", "Kala, bina shor ke", { theme: "mono", captionStyle: "minimal", font: "sans" }, { motion: "drift", transition: "fade", anim: "fade" }),

    // Neon
    st("neon-night", "neon", "Neon night", "Pink neon border, glow", { palette: { bg1: "#05010f", bg2: "#1a0533", accent: "#ff2bd6", fg: "#e0fbff" }, captionStyle: "karaoke", font: "sans", ornament: "neon", grade: { vignette: 0.4 } }, { motion: "zoom-in", transition: "zoom", anim: "pop" }),
    st("neon-cyan", "neon", "Neon cyan", "Cyan neon, slide", { palette: { bg1: "#001219", bg2: "#003049", accent: "#00f5d4", fg: "#f1faee" }, captionStyle: "boxed", font: "sans", ornament: "neon" }, { motion: "alt-zoom", transition: "slide", anim: "slide" }),

    // Vintage film
    st("vintage-film", "vintage", "Vintage film", "Film strip, grain, warm light leak", { palette: { bg1: "#2a1d12", bg2: "#5c3d22", accent: "#f2c77d", fg: "#fbf1dc" }, captionStyle: "minimal", font: "serif", ornament: "filmstrip", grade: { warm: 0.7, grain: 0.6, vignette: 0.6, desat: 0.3, leak: 0.4 } }, { motion: "drift", transition: "fade", anim: "fade" }),
    st("polaroid-70s", "vintage", "Polaroid 70s", "Purani photo, rules, zoom out", { palette: { bg1: "#f3e9d2", bg2: "#d9c6a0", accent: "#b5562b", fg: "#3b2a1a" }, captionStyle: "minimal", font: "serif", ornament: "rules", grade: { warm: 0.6, grain: 0.4, vignette: 0.3 } }, { motion: "zoom-out", transition: "fade", anim: "pop" }),

    // Wedding
    st("wedding-romance", "wedding", "Wedding romance", "Gulabi cream, corners, dheema", { palette: { bg1: "#fbf4f1", bg2: "#f1dcd6", accent: "#b88a7a", fg: "#4a3432" }, captionStyle: "minimal", font: "serif", ornament: "corners", grade: { warm: 0.4, leak: 0.3, vignette: 0.2 } }, { motion: "slow-pan", transition: "fade", anim: "fade", pace: 1.4 }),
    st("wedding-gold-night", "wedding", "Wedding gold night", "Gold rules, raat ka mahaul", { palette: { bg1: "#14110c", bg2: "#2e2516", accent: "#d4af37", fg: "#fdf6e3" }, captionStyle: "minimal", font: "serif", ornament: "rules", grade: { vignette: 0.5, leak: 0.4, warm: 0.3 } }, { motion: "drift", transition: "fade", anim: "fade" }),

    // Product
    st("product-studio", "product", "Product studio", "Saaf studio, progress bar", { theme: "clean", captionStyle: "minimal", font: "sans", grade: { vignette: 0.2 }, shape: "bar", progress: true }, { motion: "push-in", transition: "fade", anim: "rise" }),
    st("product-spotlight", "product", "Product spotlight", "Andhere mein spotlight", { theme: "mono", captionStyle: "boxed", font: "sans", grade: { vignette: 0.7 } }, { motion: "zoom-in", transition: "iris", anim: "pop" }),

    // Sports
    st("sports-hype", "sports", "Sports hype", "Tez, lal, grain, frame", { theme: "brandred", captionStyle: "karaoke", font: "sans", shape: "frame", grade: { grain: 0.3, vignette: 0.5, teal: 0.2 } }, { motion: "zoom-in", transition: "wipe", anim: "drop", pace: 0.6 }),
    st("sports-scoreboard", "sports", "Scoreboard", "Corners, tez cuts", { theme: "night", captionStyle: "boxed", font: "sans", ornament: "corners" }, { motion: "alt-zoom", transition: "slide", anim: "slide", pace: 0.7 }),

    // Story / Shayari
    st("shayari-moon", "story", "Shayari raat", "Neeli raat, halka glow, dheema text", { palette: { bg1: "#0b0f1f", bg2: "#1f2550", accent: "#c7d2fe", fg: "#eef2ff" }, captionStyle: "minimal", font: "deva", grade: { vignette: 0.6, leak: 0.2 } }, { motion: "drift", transition: "fade", anim: "fade", pace: 1.4 }),
    st("story-warm-page", "story", "Story warm page", "Purana kagaz, typewriter", { palette: { bg1: "#2b1b10", bg2: "#4a2f1a", accent: "#e9c46a", fg: "#fff3d6" }, captionStyle: "minimal", font: "deva", grade: { warm: 0.6, grain: 0.3, vignette: 0.5 } }, { motion: "slow-pan", transition: "fade", anim: "typewriter" }),

    // Motion-only styles: change only the photo movement, keep the look
    st("zoom-out-every", "motion", "Zoom Out Every Image", "Har photo mein zoom out", {}, { motion: "zoom-out" }),
    st("zoom-in-every", "motion", "Zoom In Every Image", "Har photo mein zoom in", {}, { motion: "zoom-in" }),
    st("alternate-zoom", "motion", "Alternate Zoom", "Ek photo zoom in, agli zoom out", {}, { motion: "alt-zoom" }),
    st("slow-pan", "motion", "Slow Pan", "Dheere pan, bari-bari se dono taraf", {}, { motion: "slow-pan" })
  ];

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function clampN(v, a, b) { v = Number(v); if (!isFinite(v)) v = a; return v < a ? a : (v > b ? b : v); }

  QR.styleById = function (id) {
    for (var i = 0; i < QR.STYLES.length; i++) if (QR.STYLES[i].id === id) return QR.STYLES[i];
    return null;
  };

  // Search by name, description or group name. Works for Devanagari too (plain substring match).
  QR.styleSearch = function (query, groupId, list) {
    var q = String(query || "").trim().toLowerCase();
    var src = list || QR.STYLES;
    return src.filter(function (s) {
      if (groupId && groupId !== "all" && s.group !== groupId) return false;
      if (!q) return true;
      var g = QR.STYLE_GROUPS.filter(function (x) { return x.id === s.group; })[0];
      var hay = (s.name + " " + (s.desc || "") + " " + (g ? g.name : "")).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  };

  // Mixing: look from lookStyle, motion from motionStyle.
  QR.mixStyles = function (lookStyle, motionStyle) {
    return {
      id: "mix-" + lookStyle.id + "-" + motionStyle.id,
      group: "mix",
      name: lookStyle.name + " + " + motionStyle.name,
      desc: "Look: " + lookStyle.name + ". Harkat: " + motionStyle.name + ".",
      look: clone(lookStyle.look || {}),
      motion: clone(motionStyle.motion || {})
    };
  };

  // Applies a style (or a mix) to a copy of the project. The input project is never changed.
  // opts: { scope: "all" | "selected", indexes: [..], intensity: 0..1, skipLook, skipMotion }
  // Look is project-wide. Scope limits the scene-level motion, transition, text animation and pacing.
  QR.applyStyle = function (project, style, opts) {
    opts = opts || {};
    var p = clone(project);
    var look = opts.skipLook ? null : (style.look || {});
    var mot = opts.skipMotion ? null : (style.motion || {});
    var intensity = clampN(opts.intensity == null ? 1 : opts.intensity, 0, 1);
    var allIdx = p.scenes.map(function (s, i) { return i; });
    var idxs = opts.scope === "selected"
      ? (opts.indexes || []).filter(function (i) { return i >= 0 && i < p.scenes.length; })
      : allIdx;

    if (look) {
      if (look.theme && QR.themeById(look.theme) && QR.themeById(look.theme).id === look.theme) p.theme = look.theme;
      if (look.captionStyle && QR.CAPTION_STYLES.some(function (c) { return c.id === look.captionStyle; })) p.captionStyle = look.captionStyle;
      if (look.font && QR.FONT_CHOICES.some(function (f) { return f.id === look.font; })) p.brand.font = look.font;
      if (look.shape && QR.SHAPES.some(function (x) { return x.id === look.shape; })) p.overlays.shape = look.shape;
      if (look.progress != null) p.overlays.progress = !!look.progress;
      p.style = {
        id: String(style.id || ""),
        name: String(style.name || "").slice(0, 60),
        intensity: intensity,
        palette: look.palette ? pickPalette(look.palette) : null,
        grade: pickGrade(look.grade),
        ornament: ORNAMENTS.indexOf(look.ornament) !== -1 ? look.ornament : "none"
      };
    } else if (p.style) {
      p.style.intensity = intensity;
    } else if (opts.intensity != null) {
      p.style = { id: "", name: "", intensity: intensity, palette: null, grade: {}, ornament: "none" };
    }

    if (mot) {
      var MOTIONS = QR.MOTIONS.map(function (m) { return m.id; });
      idxs.forEach(function (i) {
        var s = p.scenes[i];
        if (mot.motion && MOTIONS.indexOf(mot.motion) !== -1) s.motion = mot.motion;
        if (mot.transition && i > 0 && QR.TRANSITIONS.some(function (t) { return t.id === mot.transition; })) s.transition = mot.transition;
        if (mot.anim && QR.ANIMS.some(function (a) { return a.id === mot.anim; })) s.anim = mot.anim;
      });
      if (mot.pace && mot.pace !== 1) {
        idxs.forEach(function (i) {
          var s = p.scenes[i];
          s.duration = clampN(s.duration * mot.pace, 0.5, 60);
        });
      }
      // Music ducking: only when there is both music and a voice-over. Music goes down to the style level.
      if (mot.musicVolume != null && p.music && p.voice && p.voice.mediaId) {
        p.music.volume = Math.min(p.music.volume, clampN(mot.musicVolume, 0, 1));
      }
      if (opts.scope !== "selected") {
        if (mot.intro === true && !(p.scenes[0] && p.scenes[0].auto === "intro")) {
          p.scenes = p.scenes.filter(function (s) { return s.auto !== "intro"; });
          var intro = QR.newScene("big", { title: p.name, subtitle: String(style.name || ""), duration: 1.6, anim: "fade", transition: "none", auto: "intro" });
          p.scenes.unshift(intro);
        } else if (mot.intro === false) {
          p.scenes = p.scenes.filter(function (s) { return s.auto !== "intro"; });
        }
        if (mot.outro === true && !(p.scenes.length && p.scenes[p.scenes.length - 1].auto === "outro")) {
          p.scenes = p.scenes.filter(function (s) { return s.auto !== "outro"; });
          p.scenes.push(QR.newScene("end", { title: "Thanks for watching", duration: 2, auto: "outro" }));
        } else if (mot.outro === false) {
          p.scenes = p.scenes.filter(function (s) { return s.auto !== "outro"; });
        }
      }
    }
    return p;
  };

  function pickPalette(pal) {
    var out = {};
    PALETTE_KEYS.forEach(function (k) { if (pal && HEX.test(pal[k])) out[k] = pal[k]; });
    return Object.keys(out).length ? out : null;
  }

  function pickGrade(g) {
    var out = {};
    GRADE_KEYS.forEach(function (k) { if (g && g[k] != null) out[k] = clampN(g[k], 0, 1); });
    return out;
  }

  // Current project settings as a reusable custom style ("Save my style").
  QR.captureStyle = function (project, name) {
    var counts = {};
    project.scenes.forEach(function (s) { counts[s.motion || "none"] = (counts[s.motion || "none"] || 0) + 1; });
    var motion = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0] || "none";
    var s1 = project.scenes[1] || project.scenes[0] || {};
    var s0 = project.scenes[0] || {};
    var ps = project.style || {};
    return {
      id: QR.uid("custom"),
      group: "custom",
      name: String(name || "Meri style").slice(0, 40),
      desc: "Aapki saved style",
      look: {
        theme: project.theme,
        captionStyle: project.captionStyle,
        font: project.brand ? project.brand.font : "auto",
        palette: ps.palette || undefined,
        grade: ps.grade || {},
        ornament: ps.ornament || "none",
        shape: project.overlays ? project.overlays.shape : "none",
        progress: project.overlays ? !!project.overlays.progress : false
      },
      motion: { motion: motion, transition: s1.transition || "fade", anim: s0.anim || "fade" }
    };
  };

  // Checks one style from a file. Unknown keys are dropped. Returns null if nothing usable is left.
  QR.sanitizeStyle = function (raw) {
    if (!raw || typeof raw !== "object") return null;
    var look = {};
    var rl = raw.look && typeof raw.look === "object" ? raw.look : {};
    if (QR.THEMES.some(function (t) { return t.id === rl.theme; })) look.theme = rl.theme;
    if (QR.CAPTION_STYLES.some(function (c) { return c.id === rl.captionStyle; })) look.captionStyle = rl.captionStyle;
    if (QR.FONT_CHOICES.some(function (f) { return f.id === rl.font; })) look.font = rl.font;
    if (QR.SHAPES.some(function (x) { return x.id === rl.shape; })) look.shape = rl.shape;
    if (ORNAMENTS.indexOf(rl.ornament) !== -1) look.ornament = rl.ornament;
    if (rl.progress != null) look.progress = !!rl.progress;
    var pal = pickPalette(rl.palette);
    if (pal) look.palette = pal;
    var gr = pickGrade(rl.grade);
    if (Object.keys(gr).length) look.grade = gr;

    var motion = {};
    var rm = raw.motion && typeof raw.motion === "object" ? raw.motion : {};
    if (QR.MOTIONS.some(function (m) { return m.id === rm.motion; })) motion.motion = rm.motion;
    if (QR.TRANSITIONS.some(function (t) { return t.id === rm.transition; })) motion.transition = rm.transition;
    if (QR.ANIMS.some(function (a) { return a.id === rm.anim; })) motion.anim = rm.anim;
    if (PACES.indexOf(Number(rm.pace)) !== -1) motion.pace = Number(rm.pace);
    if (rm.musicVolume != null) motion.musicVolume = clampN(rm.musicVolume, 0, 1);
    if (rm.intro != null) motion.intro = !!rm.intro;
    if (rm.outro != null) motion.outro = !!rm.outro;

    if (!Object.keys(look).length && !Object.keys(motion).length) return null;
    var base = String(raw.id || "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40);
    var sid = base ? (base.indexOf("custom-") === 0 ? base : "custom-" + base) : QR.uid("custom");
    return {
      id: sid,
      group: "custom",
      name: String(raw.name || "Meri style").slice(0, 40),
      desc: "Import ki hui style",
      look: look,
      motion: motion
    };
  };

  // Export: { format, version, styles: [...] } as JSON text. Only custom styles are written.
  QR.exportStylesJson = function (list) {
    var clean = (list || []).map(QR.sanitizeStyle).filter(Boolean).map(function (s) {
      return { id: s.id, name: s.name, look: s.look, motion: s.motion };
    });
    return JSON.stringify({ format: "quickreel-styles", version: 1, styles: clean }, null, 2);
  };

  // Import: returns { styles, skipped }. Max 200 KB of text and 50 styles.
  QR.importStylesJson = function (text) {
    var out = { styles: [], skipped: 0, error: "" };
    if (String(text || "").length > 200000) { out.error = "File bahut badi hai."; return out; }
    var data;
    try { data = JSON.parse(text); } catch (e) { out.error = "Ye JSON file nahi lag rahi."; return out; }
    var list = Array.isArray(data) ? data : (data && Array.isArray(data.styles) ? data.styles : null);
    if (!list) { out.error = "Style list nahi mili."; return out; }
    list.slice(0, 50).forEach(function (raw) {
      var s = QR.sanitizeStyle(raw);
      if (s) out.styles.push(s); else out.skipped += 1;
    });
    if (!out.styles.length) out.error = "Koi style sahi nahi thi.";
    return out;
  };

  // Rule-based surprise (no AI, no network). rng returns numbers in [0, 1); pass a seeded one in tests.
  QR.surpriseStyle = function (rng) {
    var r = typeof rng === "function" ? rng : Math.random;
    var looks = QR.STYLES.filter(function (s) { return s.group !== "motion"; });
    var motions = QR.STYLES.filter(function (s) { return s.group === "motion"; });
    var look = looks[Math.floor(r() * looks.length)];
    var motion = (look.motion && look.motion.motion && r() < 0.5) ? look : motions[Math.floor(r() * motions.length)];
    var intensity = Math.round((0.6 + 0.4 * r()) * 100) / 100;
    return { look: look, motion: motion, intensity: intensity };
  };

  // Amplitude used by the renderer for motion and grade. 1 = full strength.
  QR.styleIntensity = function (project) {
    var v = project && project.style && project.style.intensity;
    return v == null ? 1 : clampN(v, 0, 1);
  };

  QR.STYLE_ORNAMENTS = ORNAMENTS;

  var api = QR;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
