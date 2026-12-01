/* QuickReel Studio - the editor UI. Plain DOM, no libraries, no network calls. */
(function () {
  "use strict";

  var QR = window.QR;
  var STORE_KEY = "quickreel-studio.project.v1";
  var UI_KEY = "quickreel-studio.ui";
  var PREVIEW_MAX_W = 600;
  var PREVIEW_MAX_H = 640;

  var $ = function (id) { return document.getElementById(id); };

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function clearEl(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function noop() {}

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function fmtSec(s) {
    var total = Math.round(s);
    var m = Math.floor(total / 60);
    var r = total - m * 60;
    return m ? m + " min " + r + " sec" : r + " sec";
  }

  function layoutName(id) {
    for (var i = 0; i < QR.LAYOUTS.length; i++) if (QR.LAYOUTS[i].id === id) return QR.LAYOUTS[i].name;
    return id;
  }

  function safeName(name) {
    return String(name || "quickreel-video").replace(/[^a-zA-Z0-9ऀ-ॿ_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "quickreel-video";
  }

  var state = {
    project: null,
    media: {},
    sel: -1,
    t: 0,
    playing: false,
    playT0: 0,
    playWall: 0,
    redrawQueued: false,
    exporting: false,
    exportCtl: null,
    saveTimer: null,
    wakeLock: null,
    recorder: null
  };

  var SAMPLES = QR.sampleProjects();

  var SCENE_FIELDS = [
    { key: "layout", label: "Layout (kaisa dikhe)", type: "select", options: QR.LAYOUTS },
    { key: "title", label: "Main text (title)", type: "textarea" },
    { key: "subtitle", label: "Subtitle / quote ka author", type: "text" },
    { key: "body", label: "List ke points (ek line mein ek point) ya end card ka extra text", type: "textarea" },
    { key: "number", label: "Number (counter ke liye, jaise 10000+)", type: "text" },
    { key: "duration", label: "Kitne second (seconds)", type: "number", min: 0.5, max: 60, step: 0.5 },
    { key: "anim", label: "Text animation", type: "select", options: QR.ANIMS },
    { key: "transition", label: "Pichhle scene se transition", type: "select", options: QR.TRANSITIONS },
    { key: "motion", label: "Photo ki harkat (Ken Burns)", type: "select", options: QR.MOTIONS },
    { key: "lower", label: "Neeche ka naam patti (lower third, khali = nahi)", type: "text" },
    { key: "bgType", label: "Background", type: "select", options: [
      { id: "gradient", name: "Gradient (theme ke rang)" },
      { id: "color", name: "Ek rang" },
      { id: "media", name: "Photo ya video" }
    ] },
    { key: "bg1", label: "Rang 1 (#hex, khali = theme)", type: "text" },
    { key: "bg2", label: "Rang 2 (#hex, khali = theme)", type: "text" },
    { key: "mediaId", label: "Photo / video (background ya photo layout)", type: "media" },
    { key: "caption", label: "Caption (Captions ON ho to dikhega)", type: "text" }
  ];

  // ---------- messages ----------

  function msg(text, kind) {
    var box = $("msg");
    box.textContent = text;
    box.className = "msg" + (kind === "err" ? " err" : (kind === "ok" ? " ok" : ""));
  }

  // ---------- media registry ----------

  function makeEntry(id, kind, name, url, blob) {
    var entry = { id: id, kind: kind, name: name, url: url || null, blob: blob || null, dataUrl: null, el: null, missing: !url };
    if (!url) return entry;
    if (kind === "image") {
      var img = new Image();
      img.onload = requestDraw;
      img.src = url;
      entry.el = img;
    } else if (kind === "video") {
      var v = document.createElement("video");
      v.muted = true;
      v.playsInline = true;
      v.preload = "auto";
      v.loop = true;
      v.onloadeddata = requestDraw;
      v.onseeked = requestDraw;
      v.src = url;
      entry.el = v;
    } else {
      var a = new Audio();
      a.preload = "auto";
      a.src = url;
      entry.el = a;
    }
    return entry;
  }

  function revokeBlobUrls() {
    Object.keys(state.media).forEach(function (k) {
      var m = state.media[k];
      if (m.url && m.url.indexOf("blob:") === 0) {
        try { URL.revokeObjectURL(m.url); } catch (e) {}
      }
    });
  }

  function replaceMedia(list) {
    revokeBlobUrls();
    state.media = {};
    (list || []).forEach(function (item) {
      if (!item || !item.id || ["image", "video", "audio"].indexOf(item.kind) < 0) return;
      var hasData = typeof item.dataUrl === "string" && item.dataUrl.indexOf("data:") === 0;
      var entry = makeEntry(String(item.id), item.kind, String(item.name || "file").slice(0, 120), hasData ? item.dataUrl : null, null);
      if (hasData) entry.dataUrl = item.dataUrl;
      state.media[entry.id] = entry;
    });
  }

  // A file uploaded again with the same name and kind re-links to its missing slot, so a loaded project keeps its scenes.
  function registerMedia(kind, name, blob) {
    var url = URL.createObjectURL(blob);
    var id = null;
    Object.keys(state.media).forEach(function (k) {
      var m = state.media[k];
      if (!id && m.missing && m.kind === kind && m.name === name) id = k;
    });
    var entry = makeEntry(id || QR.uid("m"), kind, name, url, blob);
    state.media[entry.id] = entry;
    return entry;
  }

  function referencedIds(project) {
    var ids = {};
    project.scenes.forEach(function (s) { if (s.mediaId) ids[s.mediaId] = true; });
    if (project.music && project.music.mediaId) ids[project.music.mediaId] = true;
    if (project.voice && project.voice.mediaId) ids[project.voice.mediaId] = true;
    return ids;
  }

  function removeMedia(id) {
    var m = state.media[id];
    if (!m) return;
    if (!window.confirm("\"" + m.name + "\" hata dein? Jahan lagi hai wahan se bhi hat jaayegi.")) return;
    state.project.scenes.forEach(function (s) { if (s.mediaId === id) s.mediaId = ""; });
    if (state.project.music && state.project.music.mediaId === id) state.project.music = null;
    if (state.project.voice && state.project.voice.mediaId === id) state.project.voice = null;
    if (m.el && m.kind !== "image") { try { m.el.pause(); } catch (e) {} }
    if (m.url && m.url.indexOf("blob:") === 0) { try { URL.revokeObjectURL(m.url); } catch (e) {} }
    delete state.media[id];
    markChanged();
  }

  // ---------- preview and playback ----------

  function requestDraw() {
    if (state.redrawQueued) return;
    state.redrawQueued = true;
    requestAnimationFrame(function () {
      state.redrawQueued = false;
      drawPreview();
    });
  }

  function drawPreview() {
    var p = state.stylePreview || state.project;
    var d = QR.dims(p);
    var scale = Math.min(PREVIEW_MAX_W / d.w, PREVIEW_MAX_H / d.h);
    var canvas = $("previewCanvas");
    var pw = Math.round(d.w * scale);
    var ph = Math.round(d.h * scale);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    ctx.setTransform(pw / d.w, 0, 0, ph / d.h, 0, 0);
    QR.renderFrame(ctx, p, state.t, { media: state.media });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if ($("safeZone") && $("safeZone").checked) drawSafeZones(ctx, d, pw, ph);
    else if ($("safeZoneLabel")) $("safeZoneLabel").textContent = "";
    updateTimeLabels();
  }

  // Preview-only guide. The blocked heights (top, bottom in px on a 1920 tall frame) are UNVERIFIED
  // values from a search snippet, not from each platform's creator page. They are not drawn into the export.
  var SAFE_ZONES = [
    { name: "TikTok (anumaan)", top: 220, bottom: 480 },
    { name: "Reels (anumaan)", top: 220, bottom: 450 },
    { name: "Shorts (anumaan)", top: 150, bottom: 400 }
  ];

  function drawSafeZones(ctx, d, pw, ph) {
    if (d.h <= d.w) return; // only for tall (9:16) frames
    var z = SAFE_ZONES[clamp(Number($("safeZoneKind").value) || 0, 0, SAFE_ZONES.length - 1)];
    var k = ph / d.h;
    ctx.save();
    ctx.fillStyle = "rgba(255, 60, 60, 0.18)";
    ctx.fillRect(0, 0, pw, z.top * k);
    ctx.fillRect(0, ph - z.bottom * k, pw, z.bottom * k);
    ctx.restore();
    var label = $("safeZoneLabel");
    if (label) label.textContent = z.name + ": upar " + z.top + " px, neeche " + z.bottom + " px ruk kar dekhiye. Yeh values abhi check nahi hui hain.";
  }

  function updateTimeLabels() {
    var total = QR.timeline(state.project).total;
    $("scrub").value = total > 0 ? String(Math.round(state.t / total * 1000)) : "0";
    $("timeLabel").textContent = state.t.toFixed(1) + " / " + total.toFixed(1) + " s";
  }

  function syncVideo(m, lt, playing) {
    var v = m.el;
    if (!v || !v.duration || !isFinite(v.duration)) return;
    var target = lt % v.duration;
    if (playing) {
      if (v.paused) {
        v.currentTime = target;
        var pr = v.play();
        if (pr && pr.catch) pr.catch(noop);
      } else if (Math.abs(v.currentTime - target) > 0.35) {
        v.currentTime = target;
      }
    } else {
      if (!v.paused) v.pause();
      if (Math.abs(v.currentTime - target) > 0.05) v.currentTime = target;
    }
  }

  function syncAudio(cfg, kind, t, playing) {
    var m = cfg && state.media[cfg.mediaId];
    if (!m || !m.el) return;
    var a = m.el;
    a.volume = clamp(Number(cfg.volume) || 0, 0, 1);
    var dur = a.duration && isFinite(a.duration) ? a.duration : 0;
    var local = kind === "music" ? t : t - (cfg.offset || 0);
    if (playing && local >= 0 && (kind === "music" || local < dur || !dur)) {
      if (a.paused) {
        if (kind === "music") {
          a.currentTime = dur > 0 ? (t % dur) : 0;
        } else {
          a.currentTime = dur > 0 ? Math.min(local, dur) : 0;
        }
        var pr = a.play();
        if (pr && pr.catch) pr.catch(noop);
      }
    } else if (!a.paused) {
      a.pause();
    }
  }

  // Keeps video clips and audio in step with the preview time t.
  function syncMedia(t, playing) {
    var p = state.project;
    var active = QR.activeAt(p, t);
    var keep = {};
    active.forEach(function (a, k) {
      var id = a.scene.mediaId;
      var m = state.media[id];
      if (m && m.kind === "video") {
        keep[id] = true;
        syncVideo(m, a.lt, playing && k === 0);
      }
    });
    Object.keys(state.media).forEach(function (id) {
      var m = state.media[id];
      if (m.kind === "video" && !keep[id] && m.el && !m.el.paused) m.el.pause();
    });
    syncAudio(p.music, "music", t, playing);
    syncAudio(p.voice, "voice", t, playing);
  }

  function pauseAllMedia() {
    Object.keys(state.media).forEach(function (id) {
      var m = state.media[id];
      if (m.el && m.el.pause) m.el.pause();
    });
  }

  function setPlaying(on) {
    var total = QR.timeline(state.project).total;
    if (on) {
      if (!total) { msg("Pehle scene banaiye, phir chalaiye.", "err"); return; }
      if (state.t >= total - 0.01) state.t = 0;
      state.playing = true;
      state.playT0 = state.t;
      state.playWall = performance.now();
      $("playBtn").textContent = "Roko (pause)";
      requestAnimationFrame(tick);
    } else {
      state.playing = false;
      $("playBtn").textContent = "Chalao (play)";
      pauseAllMedia();
      syncMedia(state.t, false);
      drawPreview();
    }
  }

  function tick() {
    if (!state.playing) return;
    var total = QR.timeline(state.project).total;
    var t = state.playT0 + (performance.now() - state.playWall) / 1000;
    if (t >= total) {
      state.t = total;
      drawPreview();
      setPlaying(false);
      return;
    }
    state.t = t;
    syncMedia(t, true);
    drawPreview();
    requestAnimationFrame(tick);
  }

  // ---------- project changes ----------

  function markChanged() {
    if (state.stylePreview) { state.stylePreview = null; styleState.previewStyle = null; updateStylePreviewUi(); }
    if (!state.restoring) QR.history.record(state.hist, state.project, Date.now());
    scheduleAutosave();
    renderSceneList();
    renderSceneForm();
    refreshMediaSelect();
    renderMediaList();
    updateMusicUi();
    updateVoiceUi();
    requestDraw();
    updateQuickEstimate();
  }

  function scheduleAutosave() {
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(function () { saveLocal(true); }, 800);
  }

  function applyProject(project) {
    state.project = project;
    QR.history.reset(state.hist, project);
    state.sel = project.scenes.length ? 0 : -1;
    state.t = 0;
    renderAll();
  }

  function renderAll() {
    var p = state.project;
    $("projName").value = p.name;
    $("platform").value = p.platform;
    $("theme").value = p.theme;
    $("captions").checked = !!p.captions;
    $("captionStyle").value = p.captionStyle || "boxed";
    $("brandFont").value = p.brand.font || "auto";
    $("brandAccent").value = p.brand.accent || "#ff5a5f";
    $("brandFg").value = p.brand.fg || "#ffffff";
    $("brandUsed").checked = !!(p.brand.accent || p.brand.fg);
    $("ovProgress").checked = !!p.overlays.progress;
    $("ovWatermark").value = p.overlays.watermark || "";
    $("ovShape").value = p.overlays.shape || "none";
    markChanged();
    if (state.sel >= 0) state.t = QR.timeline(p).items[state.sel].start;
    requestDraw();
  }

  function selectScene(index) {
    state.sel = index;
    var tl = QR.timeline(state.project);
    if (tl.items[index]) state.t = tl.items[index].start;
    renderSceneList();
    renderSceneForm();
    requestDraw();
  }

  function moveScene(index, dir) {
    var list = state.project.scenes;
    var j = index + dir;
    if (j < 0 || j >= list.length) return;
    var tmp = list[index];
    list[index] = list[j];
    list[j] = tmp;
    state.sel = j;
    markChanged();
  }

  function duplicateScene(index) {
    var copy = QR.newScene(state.project.scenes[index].layout, {});
    var src = state.project.scenes[index];
    Object.keys(src).forEach(function (k) { if (k !== "id") copy[k] = src[k]; });
    copy.id = QR.uid("sc");
    state.project.scenes.splice(index + 1, 0, copy);
    state.sel = index + 1;
    markChanged();
  }

  function deleteScene(index) {
    var s = state.project.scenes[index];
    if (!window.confirm("Scene " + (index + 1) + " (" + (s.title || layoutName(s.layout)) + ") hata dein?")) return;
    state.project.scenes.splice(index, 1);
    state.sel = Math.min(index, state.project.scenes.length - 1);
    markChanged();
  }

  function addScene(layout) {
    state.project.scenes.push(QR.newScene(layout, {}));
    state.sel = state.project.scenes.length - 1;
    markChanged();
  }

  // ---------- scene list and form ----------

  function btn(text, title, onClick) {
    var b = el("button", "ghost small-btn", text);
    b.type = "button";
    b.title = title;
    b.setAttribute("aria-label", title);
    b.addEventListener("click", onClick);
    return b;
  }

  function renderSceneList() {
    var list = $("sceneList");
    clearEl(list);
    var p = state.project;
    var tl = QR.timeline(p);
    if (!p.scenes.length) {
      list.appendChild(el("p", "hint", "Abhi koi scene nahi hai. Upar Quick start se script daalein, ya neeche se scene jodein."));
    }
    p.scenes.forEach(function (s, i) {
      var card = el("div", "scene-card" + (i === state.sel ? " sel" : ""));
      var pick = el("button", "scene-pick", (i + 1) + ". " + layoutName(s.layout) + ": " + (s.title || "(khali)"));
      pick.type = "button";
      pick.addEventListener("click", function () { selectScene(i); });
      card.appendChild(pick);
      var item = tl.items[i];
      card.appendChild(el("div", "scene-meta", item.start.toFixed(1) + " s se " + item.end.toFixed(1) + " s tak (" + item.dur.toFixed(1) + " s)"));
      var acts = el("div", "scene-actions");
      acts.appendChild(btn("Upar", "Upar le jaayein", function () { moveScene(i, -1); }));
      acts.appendChild(btn("Neeche", "Neeche le jaayein", function () { moveScene(i, 1); }));
      acts.appendChild(btn("Copy", "Copy karein", function () { duplicateScene(i); }));
      acts.appendChild(btn("Hatao", "Hatao", function () { deleteScene(i); }));
      card.appendChild(acts);
      list.appendChild(card);
    });
    $("totalLabel").textContent = p.scenes.length
      ? "Kul " + p.scenes.length + " scene, " + tl.total.toFixed(1) + " second (" + fmtSec(tl.total) + ")"
      : "Kul 0 scene";
  }

  function buildSceneForm() {
    var form = $("sceneForm");
    clearEl(form);
    SCENE_FIELDS.forEach(function (f) {
      var wrap = el("label", "field");
      wrap.appendChild(el("span", null, f.label));
      var input;
      if (f.type === "select" || f.type === "media") {
        input = el("select");
      } else if (f.type === "textarea") {
        input = el("textarea");
        input.rows = 3;
      } else {
        input = el("input");
        input.type = f.type === "number" ? "number" : "text";
        if (f.min !== undefined) input.min = String(f.min);
        if (f.max !== undefined) input.max = String(f.max);
        if (f.step !== undefined) input.step = String(f.step);
      }
      if (f.type === "select" && f.options) {
        f.options.forEach(function (o) { input.appendChild(new Option(o.name, o.id)); });
      }
      if (f.key === "bg1" || f.key === "bg2") input.placeholder = "#0b1020";
      input.id = "sf-" + f.key;
      input.setAttribute("data-key", f.key);
      input.setAttribute("data-type", f.type);
      input.addEventListener("input", onSceneField);
      input.addEventListener("change", onSceneField);
      wrap.appendChild(input);
      form.appendChild(wrap);
    });
    var hint = el("p", "hint", "");
    hint.id = "sceneHint";
    form.appendChild(hint);
  }

  function refreshMediaSelect() {
    var sel = $("sf-mediaId");
    if (!sel) return;
    clearEl(sel);
    sel.appendChild(new Option("(koi nahi)", ""));
    Object.keys(state.media).forEach(function (id) {
      var m = state.media[id];
      if (m.kind === "audio") return;
      var label = m.name + (m.kind === "video" ? " (video)" : " (photo)") + (m.missing ? " - dobara upload karein" : "");
      sel.appendChild(new Option(label, id));
    });
    var scene = state.project && state.project.scenes[state.sel];
    sel.value = scene && scene.mediaId ? scene.mediaId : "";
  }

  function renderSceneForm() {
    var scene = state.project.scenes[state.sel];
    var form = $("sceneForm");
    $("sceneNone").hidden = !!scene;
    form.hidden = !scene;
    $("sceneShow").disabled = !scene;
    if (!scene) return;
    SCENE_FIELDS.forEach(function (f) {
      var input = form.querySelector('[data-key="' + f.key + '"]');
      if (!input || document.activeElement === input) return;
      var v = scene[f.key];
      input.value = v === undefined || v === null ? "" : String(v);
    });
    refreshMediaSelect();
  }

  function onSceneField(e) {
    var scene = state.project.scenes[state.sel];
    if (!scene) return;
    var target = e.target;
    var key = target.getAttribute("data-key");
    var value = target.value;
    var hint = $("sceneHint");
    if (key === "duration") {
      value = clamp(Number(value) || 3, 0.5, 60);
    } else if (key === "bg1" || key === "bg2") {
      if (value && !/^#[0-9a-fA-F]{6}$/.test(value)) {
        hint.textContent = "Rang #ff8800 jaisa likhein (6 akshar), ya khali chhod dein.";
        return;
      }
      hint.textContent = "";
    }
    scene[key] = value;
    if (e.type === "change") {
      markChanged();
    } else {
      scheduleAutosave();
      renderSceneList();
      requestDraw();
    }
  }

  // ---------- quick start ----------

  function quickOptions() {
    return {
      anim: $("qsAnim").value,
      transition: $("qsTrans").value,
      endText: $("qsEndText").value,
      addEnd: $("qsEndCard").checked,
      captions: $("qsCaptions").checked,
      projectName: state.project.name
    };
  }

  function updateQuickEstimate() {
    var text = $("qsScript").value;
    var scenes = QR.buildFromScript(text, quickOptions());
    var total = 0;
    scenes.forEach(function (s) { total += s.duration; });
    $("qsEstimate").textContent = scenes.length
      ? "Lagbhag " + scenes.length + " scene, " + total.toFixed(0) + " second ki video banegi."
      : "Script khali hai. Har line ek scene banegi.";
  }

  function quickStart(replace) {
    var text = $("qsScript").value;
    if (!QR.scriptLines(text).length) {
      msg("Script khali hai. Har line mein ek scene likhiye.", "err");
      return;
    }
    if (replace && state.project.scenes.length && !window.confirm("Abhi ke scenes hat jaayenge. Aage badhein?")) return;
    var opts = quickOptions();
    state.project.captions = opts.captions;
    var scenes = QR.buildFromScript(text, opts);
    if (replace) {
      state.project.scenes = scenes;
      state.sel = 0;
    } else {
      state.sel = state.project.scenes.length;
      state.project.scenes = state.project.scenes.concat(scenes);
    }
    $("captions").checked = opts.captions;
    markChanged();
    var tl = QR.timeline(state.project);
    msg(scenes.length + " scene ban gaye. Kul " + tl.total.toFixed(0) + " second. Preview dekhein, phir video banao.", "ok");
  }

  function loadSample(index) {
    var sample = SAMPLES[index];
    if (!sample) return;
    if (state.project.scenes.length && !window.confirm("Abhi ka project is sample se badal jaayega. Aage badhein?")) return;
    $("qsScript").value = sample.script;
    applyProject(QR.projectFromSample(sample));
    msg("Sample khul gaya: " + sample.name + ". Ab isse badal kar apni video banaiye.", "ok");
  }

  // ---------- project fields ----------

  function fillProjectSelects() {
    var platform = $("platform");
    QR.PLATFORMS.forEach(function (p) { platform.appendChild(new Option(p.name, p.id)); });
    var theme = $("theme");
    QR.THEMES.forEach(function (t) { theme.appendChild(new Option(t.name, t.id)); });
    var samples = $("sampleSel");
    SAMPLES.forEach(function (s, i) { samples.appendChild(new Option(s.name, String(i))); });
    var anim = $("qsAnim");
    anim.appendChild(new Option("Auto (mix)", "auto"));
    QR.ANIMS.forEach(function (a) { anim.appendChild(new Option(a.name, a.id)); });
    var trans = $("qsTrans");
    trans.appendChild(new Option("Auto (mix)", "auto"));
    QR.TRANSITIONS.forEach(function (t) { if (t.id !== "none") trans.appendChild(new Option(t.name, t.id)); });
    var add = $("addLayout");
    QR.LAYOUTS.forEach(function (l) { add.appendChild(new Option(l.name, l.id)); });
    var tpl = $("tplSel");
    QR.templates.list().forEach(function (t) { tpl.appendChild(new Option(t.name, t.id)); });
    var cs = $("captionStyle");
    QR.CAPTION_STYLES.forEach(function (c) { cs.appendChild(new Option(c.name, c.id)); });
    var bf = $("brandFont");
    QR.FONT_CHOICES.forEach(function (f) { bf.appendChild(new Option(f.name, f.id)); });
    var sh = $("ovShape");
    QR.SHAPES.forEach(function (x) { sh.appendChild(new Option(x.name, x.id)); });
    var q = $("exportQuality");
    Object.keys(QR.QUALITY).forEach(function (k) { q.appendChild(new Option(QR.QUALITY[k].label, k)); });
    q.value = "high";
  }

  function bindProjectFields() {
    $("projName").addEventListener("input", function () {
      state.project.name = $("projName").value.slice(0, 80) || "Meri video";
      scheduleAutosave();
    });
    $("platform").addEventListener("change", function () {
      var p = QR.platformById($("platform").value);
      state.project.platform = p.id;
      state.project.width = p.w;
      state.project.height = p.h;
      markChanged();
    });
    $("theme").addEventListener("change", function () {
      state.project.theme = $("theme").value;
      markChanged();
    });
    $("captions").addEventListener("change", function () {
      state.project.captions = $("captions").checked;
      $("qsCaptions").checked = state.project.captions;
      markChanged();
    });
    $("captionStyle").addEventListener("change", function () {
      state.project.captionStyle = $("captionStyle").value;
      markChanged();
    });
    ["brandFont", "brandAccent", "brandFg", "brandUsed"].forEach(function (id) {
      $(id).addEventListener("change", function () {
        var b = state.project.brand;
        b.font = $("brandFont").value;
        var on = $("brandUsed").checked;
        b.accent = on ? $("brandAccent").value : "";
        b.fg = on ? $("brandFg").value : "";
        markChanged();
      });
    });
    $("ovProgress").addEventListener("change", function () {
      state.project.overlays.progress = $("ovProgress").checked;
      markChanged();
    });
    $("ovShape").addEventListener("change", function () {
      state.project.overlays.shape = $("ovShape").value;
      markChanged();
    });
    $("ovWatermark").addEventListener("input", function () {
      state.project.overlays.watermark = $("ovWatermark").value.slice(0, 60);
      scheduleAutosave();
      requestDraw();
    });
  }

  // ---------- media lists, music, voice ----------

  function renderMediaList() {
    var list = $("mediaList");
    clearEl(list);
    var ids = Object.keys(state.media).filter(function (id) { return state.media[id].kind !== "audio"; });
    if (!ids.length) {
      list.appendChild(el("p", "hint", "Abhi koi photo ya video nahi hai."));
      return;
    }
    ids.forEach(function (id) {
      var m = state.media[id];
      var row = el("div", "media-row");
      var label = m.name + " (" + (m.kind === "video" ? "video" : "photo") + ")" + (m.missing ? " - dobara upload karein" : "");
      row.appendChild(el("span", null, label));
      row.appendChild(btn("Hatao", "Ye photo ya video hatao", function () { removeMedia(id); }));
      list.appendChild(row);
    });
  }

  function updateMusicUi() {
    var cfg = state.project.music;
    var m = cfg && state.media[cfg.mediaId];
    $("musicInfo").textContent = m ? "Music: " + m.name + (m.missing ? " (dobara upload karein)" : "") : "Music nahi hai.";
    $("musicVol").value = cfg ? String(cfg.volume) : "0.5";
    $("musicVolOut").textContent = Math.round((cfg ? cfg.volume : 0.5) * 100) + "%";
    $("musicLoop").checked = cfg ? cfg.loop !== false : true;
    $("musicVol").disabled = !cfg;
    $("musicLoop").disabled = !cfg;
    $("musicRemove").disabled = !cfg;
  }

  function updateVoiceUi() {
    var cfg = state.project.voice;
    var m = cfg && state.media[cfg.mediaId];
    $("voiceInfo").textContent = m ? "Voice-over: " + m.name + (m.missing ? " (dobara upload karein)" : "") : "Voice-over nahi hai.";
    $("voiceRemove").disabled = !cfg;
    $("voiceOffset").value = cfg ? String(cfg.offset || 0) : "0";
  }

  function addMediaFiles(files) {
    var added = 0;
    Array.prototype.forEach.call(files, function (file) {
      var kind = /^video\//.test(file.type) ? "video" : (/^image\//.test(file.type) ? "image" : null);
      if (!kind) {
        msg("\"" + file.name + "\" photo ya video nahi hai, chhod diya.", "err");
        return;
      }
      var entry = registerMedia(kind, file.name, file);
      var scene = state.project.scenes[state.sel];
      if (scene && !scene.mediaId) scene.mediaId = entry.id;
      added += 1;
    });
    if (added) {
      msg(added + " file add ho gayi. Chuni hui scene mein bhi lag gayi (agar us mein pehle se photo nahi thi).", "ok");
      markChanged();
    }
  }

  function addMusicFile(file) {
    var entry = registerMedia("audio", file.name, file);
    var vol = state.project.music ? state.project.music.volume : 0.5;
    state.project.music = { mediaId: entry.id, volume: vol, loop: true };
    msg("Music laga diya: " + file.name, "ok");
    markChanged();
  }

  var voiceMimes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];

  function toggleVoice() {
    if (state.recorder) {
      state.recorder.stop();
      return;
    }
    if (!window.MediaRecorder) {
      msg(QR.MSG.noRecorder, "err");
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      msg("Is browser mein mic chalu nahi ho sakta. Chrome ya Safari mein https wali site par kholein.", "err");
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mime = "";
      for (var i = 0; i < voiceMimes.length; i++) {
        if (window.MediaRecorder.isTypeSupported && window.MediaRecorder.isTypeSupported(voiceMimes[i])) { mime = voiceMimes[i]; break; }
      }
      var chunks = [];
      var rec;
      try {
        rec = mime ? new window.MediaRecorder(stream, { mimeType: mime }) : new window.MediaRecorder(stream);
      } catch (e) {
        rec = new window.MediaRecorder(stream);
      }
      state.recorder = rec;
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        state.recorder = null;
        $("voiceBtn").textContent = "Awaaz record karein";
        var blob = new Blob(chunks, { type: rec.mimeType || mime || "audio/webm" });
        if (!blob.size) {
          msg("Awaaz record nahi hui. Dobara try karein.", "err");
          return;
        }
        var entry = registerMedia("audio", "Voice-over " + new Date().toLocaleTimeString(), blob);
        state.project.voice = { mediaId: entry.id, offset: Number($("voiceOffset").value) || 0, volume: 1 };
        msg("Voice-over save ho gaya. Preview mein play karke sunein.", "ok");
        markChanged();
      };
      rec.start();
      $("voiceBtn").textContent = "Record roko";
      msg("Ab bolna shuru karein. Rokne ke liye 'Record roko' dabayein.");
    }).catch(function () {
      msg("Mic ki ijaazat nahi mili. Browser ki settings mein mic allow karein.", "err");
    });
  }

  // ---------- save and load ----------

  function metaList() {
    var refs = referencedIds(state.project);
    return Object.keys(state.media).filter(function (id) { return refs[id]; }).map(function (id) {
      var m = state.media[id];
      return { id: id, kind: m.kind, name: m.name };
    });
  }

  function saveLocal(silent) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ project: state.project, mediaMeta: metaList() }));
      if (!silent) msg("Browser mein save ho gaya. Photos aur videos ko dobara upload karna pad sakta hai.", "ok");
    } catch (e) {
      if (!silent) msg("Browser mein jagah nahi bachi. Project file save karke rakhein.", "err");
    }
  }

  function restoreLocal(silent) {
    var raw = null;
    try { raw = localStorage.getItem(STORE_KEY); } catch (e) { raw = null; }
    if (!raw) {
      if (!silent) msg("Browser mein koi save kiya project nahi mila.", "err");
      return null;
    }
    try {
      var data = JSON.parse(raw);
      var project = QR.cleanProject(data.project);
      if (!project) throw new Error("bad");
      replaceMedia(Array.isArray(data.mediaMeta) ? data.mediaMeta : []);
      return project;
    } catch (e) {
      msg("Browser wala project padh nahi paaye.", "err");
      return null;
    }
  }

  function readAsDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsDataURL(blob);
    });
  }

  function buildSaveObject() {
    var refs = referencedIds(state.project);
    var ids = Object.keys(state.media).filter(function (id) { return refs[id]; });
    return Promise.all(ids.map(function (id) {
      var m = state.media[id];
      var base = { id: id, kind: m.kind, name: m.name };
      if (m.missing) return Promise.resolve(base);
      var source = m.dataUrl ? Promise.resolve(m.dataUrl) : readAsDataUrl(m.blob);
      return source.then(function (du) { base.dataUrl = du; return base; });
    })).then(function (items) {
      return {
        format: "quickreel-studio",
        version: 1,
        savedAt: new Date().toISOString(),
        project: state.project,
        media: items
      };
    });
  }

  function downloadProjectFile() {
    msg("Project file bana rahe hain...");
    buildSaveObject().then(function (obj) {
      var blob = new Blob([JSON.stringify(obj)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = safeName(state.project.name) + ".quickreel.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      msg("Project file download ho gayi. Isse baad mein phir se khol sakte hain.", "ok");
    }).catch(function () {
      msg("Project file nahi bani. Dobara try karein.", "err");
    });
  }

  function loadProjectFile(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var data;
      try {
        data = JSON.parse(String(fr.result));
      } catch (e) {
        msg("Yeh file QuickReel project jaisi nahi lagti.", "err");
        return;
      }
      var project = data && QR.cleanProject(data.project);
      if (!project) {
        msg("Yeh file QuickReel project jaisi nahi lagti.", "err");
        return;
      }
      replaceMedia(Array.isArray(data.media) ? data.media : []);
      applyProject(project);
      msg("Project khul gaya. Agar kisi photo par 'dobara upload' likha hai, to woh file phir se chunein.", "ok");
    };
    fr.onerror = function () { msg("File padhne mein dikkat aayi.", "err"); };
    fr.readAsText(file);
  }

  // ---------- export ----------

  function requestWakeLock() {
    try {
      if (navigator.wakeLock && navigator.wakeLock.request) {
        navigator.wakeLock.request("screen").then(function (lock) { state.wakeLock = lock; }).catch(noop);
      }
    } catch (e) {}
  }

  function releaseWakeLock() {
    if (state.wakeLock && state.wakeLock.release) state.wakeLock.release().catch(noop);
    state.wakeLock = null;
  }

  function finishExport() {
    state.exporting = false;
    state.exportCtl = null;
    releaseWakeLock();
    $("exportBtn").disabled = false;
    $("exportStop").disabled = true;
    syncMedia(state.t, false);
  }

  function showResult(blob, ext, notes) {
    var url = URL.createObjectURL(blob);
    var box = $("exportResult");
    clearEl(box);
    var link = el("a", "btn primary", "Video download karein (" + ext.toUpperCase() + ")");
    link.href = url;
    link.download = safeName(state.project.name) + "." + ext;
    box.appendChild(link);
    var video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.className = "result-video";
    video.src = url;
    box.appendChild(video);
    var lines = [];
    if (ext === "webm") {
      lines.push("Yeh WebM file hai. YouTube aur Facebook par chal jaati hai; Instagram ya WhatsApp par dikkat ho to MP4 wale browser (Chrome ya Safari) mein dobara banaiye.");
    } else {
      lines.push("Yeh MP4 file hai, jo zyada tar apps par chal jaati hai.");
    }
    (notes || []).forEach(function (n) { lines.push(n); });
    lines.forEach(function (l) { box.appendChild(el("p", "hint", l)); });
    msg("Video taiyaar hai. Download button dabayein.", "ok");
  }

  function startExport() {
    if (state.exporting) return;
    var p = state.project;
    if (!p.scenes.length) {
      msg(QR.MSG.noScene, "err");
      return;
    }
    if (state.playing) setPlaying(false);
    state.exporting = true;
    $("exportBtn").disabled = true;
    $("exportStop").disabled = false;
    $("exportProgress").value = 0;
    $("exportProgressWrap").hidden = false;
    clearEl($("exportResult"));
    requestWakeLock();
    var ctl = QR.exportFast({
      project: p,
      media: state.media,
      quality: $("exportQuality").value,
      syncMedia: function (t) { syncMedia(t, true); },
      onStatus: function (text) { $("exportStatus").textContent = text; },
      onProgress: function (fraction, t, total) {
        $("exportProgress").value = fraction;
        $("exportStatus").textContent = "Bana raha hoon... " + Math.floor(t) + " / " + Math.ceil(total) + " second";
      },
      onDone: function (blob, ext, notes) {
        finishExport();
        $("exportProgress").value = 1;
        $("exportStatus").textContent = "Ho gaya.";
        showResult(blob, ext, notes);
      },
      onError: function (text) {
        finishExport();
        $("exportProgressWrap").hidden = true;
        msg(text, "err");
      }
    });
    if (state.exporting) state.exportCtl = ctl;
  }

  // ---------- beat-based scene timing (v2) ----------

  // Decodes the music once, finds beats, and sets each scene's length to the gap to the next cut point.
  function beatTimeScenes() {
    var cfg = state.project.music;
    var m = cfg && state.media[cfg.mediaId];
    if (!m || !m.blob) { msg("Pehle music file chuniye, phir beat se scene baantiye.", "err"); return; }
    if (!state.project.scenes.length) { msg(QR.MSG.noScene, "err"); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { msg("Is browser mein beat pehchan nahi hoti. Scene ka time haath se badal dijiye.", "err"); return; }
    msg("Music ke beat dhoondh raha hoon...", "ok");
    var ctx = new AC();
    m.blob.arrayBuffer().then(function (data) {
      return new Promise(function (resolve, reject) {
        var r = ctx.decodeAudioData(data, resolve, reject);
        if (r && r.then) r.then(resolve, reject);
      });
    }).then(function (buf) {
      var samples = buf.getChannelData(0);
      var res = QR.detectBeats(samples, buf.sampleRate);
      var cuts = QR.beatCutPoints(res.beats, 1.0);
      var scenes = state.project.scenes;
      if (cuts.length < 2) { msg("Is music mein saaf beat nahi mile. Scene ka time haath se badal dijiye.", "err"); return; }
      // Scene i starts at cut i; the last scene keeps its own length.
      var used = Math.min(scenes.length, cuts.length);
      for (var i = 0; i < used - 1; i++) {
        scenes[i].duration = Math.max(0.5, Math.min(60, Math.round((cuts[i + 1] - cuts[i]) * 100) / 100));
      }
      markChanged();
      state.sel = clamp(state.sel, 0, scenes.length - 1);
      msg("Beat se " + used + " scene ka time set ho gaya" + (res.bpm ? " (lagbhag " + res.bpm + " BPM)" : "") + ". Ab preview dekhiye.", "ok");
    }).catch(function () {
      msg("Music ki file padh nahi paaya. Dusri file try kariye.", "err");
    }).then(function () {
      if (ctx.close) ctx.close().catch(noop);
    });
  }


  // ---------- undo / redo (v3) ----------

  function undoEdit(dir) {
    if (state.exporting) return;
    var snap = dir < 0 ? QR.history.undo(state.hist) : QR.history.redo(state.hist);
    if (!snap) { msg(dir < 0 ? "Wapas karne ke liye kuch nahi bacha." : "Aage karne ke liye kuch nahi bacha.", "ok"); return; }
    if (state.playing) setPlaying(false);
    state.restoring = true;
    state.project = snap;
    state.sel = snap.scenes.length ? clamp(state.sel, 0, snap.scenes.length - 1) : -1;
    renderAll();
    state.restoring = false;
    msg(dir < 0 ? "Ek badlaav wapas liya." : "Badlaav phir se laaga diya.", "ok");
  }

  // ---------- templates (v3) ----------

  function applyTemplate() {
    var id = $("tplSel").value;
    var lines = QR.scriptLines($("qsScript").value);
    var specs = QR.templates.build(id, lines);
    if (!specs.length) return;
    if (state.project.scenes.length && !window.confirm("Abhi ke scenes hat jaayenge. Template lagayein?")) return;
    var scenes = specs.map(function (spec, i) {
      var extra = {};
      Object.keys(spec).forEach(function (k) { if (k !== "layout") extra[k] = spec[k]; });
      extra.duration = QR.estimateSeconds(spec.title || spec.body || spec.caption || "");
      extra.transition = i === 0 ? "none" : "fade";
      extra.anim = i % 2 ? "slide" : "fade";
      return QR.newScene(spec.layout || "big", extra);
    });
    state.project.scenes = scenes;
    state.sel = 0;
    markChanged();
    msg("Template laga diya: " + scenes.length + " scene. Ab har scene dekh kar badlein.", "ok");
  }

  // ---------- batch export (v3) ----------

  function batchIds() {
    var ids = [];
    document.querySelectorAll(".batch-size").forEach(function (c) { if (c.checked) ids.push(c.value); });
    return ids;
  }

  function startBatch() {
    if (state.exporting) return;
    if (!state.project.scenes.length) { msg(QR.MSG.noScene, "err"); return; }
    var jobs = QR.batch.plan(state.project, batchIds());
    if (!jobs.length) { msg("Kam se kam ek size chuniye.", "err"); return; }
    if (state.playing) setPlaying(false);
    state.exporting = true;
    state.batchAborted = false;
    $("batchBtn").disabled = true;
    $("exportBtn").disabled = true;
    $("exportStop").disabled = false;
    clearEl($("batchResult"));
    $("batchWrap").hidden = false;
    requestWakeLock();
    runBatchJob(jobs, 0);
  }

  function runBatchJob(jobs, i) {
    if (state.batchAborted) return batchFinish("Ruk gaya. Jo sizes ban chuke the, unke download neeche hain.");
    if (i >= jobs.length) return batchFinish("Sab sizes ban gaye.");
    var job = jobs[i];
    $("batchProgress").value = QR.batch.progress(i + 1, jobs.length, 0).overall / 100;
    $("batchStatus").textContent = job.label + ": " + QR.batch.progress(i + 1, jobs.length, 0).text;
    state.exportCtl = QR.exportFast({
      project: job.project,
      media: state.media,
      quality: $("exportQuality").value,
      syncMedia: function (t) { syncMedia(t, true); },
      onStatus: function (text) { $("batchStatus").textContent = job.label + ": " + text; },
      onProgress: function (fraction) {
        var pr = QR.batch.progress(i + 1, jobs.length, fraction);
        $("batchProgress").value = pr.overall / 100;
        $("batchStatus").textContent = job.label + " - " + pr.text;
      },
      onDone: function (blob, ext, notes) {
        var name = ext === "mp4" ? job.file : job.file.replace(/\.mp4$/, "." + ext);
        var url = URL.createObjectURL(blob);
        var a = el("a", "btn primary", "Download: " + job.label + " (" + ext.toUpperCase() + ")");
        a.href = url;
        a.download = name;
        $("batchResult").appendChild(a);
        (notes || []).forEach(function (n) { $("batchResult").appendChild(el("p", "hint", n)); });
        runBatchJob(jobs, i + 1);
      },
      onError: function (text) {
        msg(text, "err");
        batchFinish("Ek size nahi ban paaya. Baaki sizes ke liye dobara chalaiye.");
      }
    });
  }

  function batchFinish(text) {
    state.exporting = false;
    state.exportCtl = null;
    releaseWakeLock();
    $("batchBtn").disabled = false;
    $("exportBtn").disabled = false;
    $("exportStop").disabled = true;
    $("batchStatus").textContent = text;
    $("batchProgress").value = 1;
    syncMedia(state.t, false);
  }

  // ---------- keyboard shortcuts (v3) ----------

  function typingTarget(e) {
    var t = e.target;
    return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  }

  function onKey(e) {
    var mod = e.ctrlKey || e.metaKey;
    var key = String(e.key || "").toLowerCase();
    if (mod && key === "z" && !typingTarget(e)) { e.preventDefault(); undoEdit(e.shiftKey ? 1 : -1); return; }
    if (mod && key === "y" && !typingTarget(e)) { e.preventDefault(); undoEdit(1); return; }
    if (typingTarget(e)) return;
    if (mod && key === "d") { e.preventDefault(); if (state.sel >= 0) duplicateScene(state.sel); return; }
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      if (state.sel >= 0) moveScene(state.sel, e.key === "ArrowUp" ? -1 : 1);
      return;
    }
    if (e.key === " " && !mod) { e.preventDefault(); setPlaying(!state.playing); }
  }

  // ---------- startup ----------

  function applyUiMode(mode) {
    document.body.classList.toggle("light-ui", mode === "light");
  }

  function bindEvents() {
    $("tplApply").addEventListener("click", applyTemplate);
    $("undoBtn").addEventListener("click", function () { undoEdit(-1); });
    $("redoBtn").addEventListener("click", function () { undoEdit(1); });
    $("batchBtn").addEventListener("click", startBatch);
    document.addEventListener("keydown", onKey);
    $("playBtn").addEventListener("click", function () { setPlaying(!state.playing); });
    $("scrub").addEventListener("input", function () {
      if (state.playing) setPlaying(false);
      var total = QR.timeline(state.project).total;
      state.t = Number($("scrub").value) / 1000 * total;
      syncMedia(state.t, false);
      drawPreview();
    });
    $("qsBuild").addEventListener("click", function () { quickStart(true); });
    $("qsAppend").addEventListener("click", function () { quickStart(false); });
    ["qsScript", "qsEndText"].forEach(function (id) {
      $(id).addEventListener("input", updateQuickEstimate);
    });
    ["qsAnim", "qsTrans", "qsEndCard", "qsCaptions"].forEach(function (id) {
      $(id).addEventListener("change", updateQuickEstimate);
    });
    $("sampleLoad").addEventListener("click", function () { loadSample(Number($("sampleSel").value)); });
    $("addScene").addEventListener("click", function () { addScene($("addLayout").value); });
    $("sceneShow").addEventListener("click", function () {
      var tl = QR.timeline(state.project);
      if (tl.items[state.sel]) state.t = tl.items[state.sel].start;
      setPlaying(false);
      requestDraw();
    });
    $("mediaFiles").addEventListener("change", function (e) {
      addMediaFiles(e.target.files);
      e.target.value = "";
    });
    $("musicFile").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) addMusicFile(e.target.files[0]);
      e.target.value = "";
    });
    $("musicVol").addEventListener("input", function () {
      if (!state.project.music) return;
      state.project.music.volume = Number($("musicVol").value);
      $("musicVolOut").textContent = Math.round(state.project.music.volume * 100) + "%";
      scheduleAutosave();
    });
    $("musicLoop").addEventListener("change", function () {
      if (!state.project.music) return;
      state.project.music.loop = $("musicLoop").checked;
      scheduleAutosave();
    });
    $("musicRemove").addEventListener("click", function () {
      if (!state.project.music) return;
      var id = state.project.music.mediaId;
      state.project.music = null;
      if (state.media[id]) {
        var m = state.media[id];
        if (m.url && m.url.indexOf("blob:") === 0) { try { URL.revokeObjectURL(m.url); } catch (e) {} }
        if (m.el) m.el.pause();
        delete state.media[id];
      }
      markChanged();
    });
    $("beatTime").addEventListener("click", beatTimeScenes);
    $("safeZone").addEventListener("change", drawPreview);
    $("safeZoneKind").addEventListener("change", drawPreview);
    $("voiceBtn").addEventListener("click", toggleVoice);
    $("voiceOffset").addEventListener("change", function () {
      if (!state.project.voice) return;
      state.project.voice.offset = Math.max(0, Number($("voiceOffset").value) || 0);
      markChanged();
    });
    $("voiceRemove").addEventListener("click", function () {
      if (!state.project.voice) return;
      var id = state.project.voice.mediaId;
      state.project.voice = null;
      if (state.media[id]) {
        var m = state.media[id];
        if (m.url && m.url.indexOf("blob:") === 0) { try { URL.revokeObjectURL(m.url); } catch (e) {} }
        if (m.el) m.el.pause();
        delete state.media[id];
      }
      markChanged();
    });
    $("saveFile").addEventListener("click", downloadProjectFile);
    $("loadFile").addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) loadProjectFile(e.target.files[0]);
      e.target.value = "";
    });
    $("saveLocal").addEventListener("click", function () { saveLocal(false); });
    $("restoreLocal").addEventListener("click", function () {
      var p = restoreLocal();
      if (p) {
        applyProject(p);
        msg("Browser wala project wapas aa gaya. Photos ko dobara upload karna pad sakta hai.", "ok");
      }
    });
    $("exportBtn").addEventListener("click", startExport);
    $("exportStop").addEventListener("click", function () {
      if (state.exportCtl) {
        state.batchAborted = true;
        state.exportCtl.cancel();
        $("exportStop").disabled = true;
        $("exportStatus").textContent = "Ruk raha hoon, jo ban chuka hai wo save hoga...";
      }
    });
    $("uiToggle").addEventListener("click", function () {
      var next = document.body.classList.contains("light-ui") ? "dark" : "light";
      applyUiMode(next);
      try { localStorage.setItem(UI_KEY, next); } catch (e) {}
    });
    window.addEventListener("resize", requestDraw);
  }

  function init() {
    state.hist = QR.history.create({ limit: 60, coalesceMs: 800 });
    state.restoring = false;
    fillProjectSelects();
    buildSceneForm();
    bindProjectFields();
    bindEvents();
    try { applyUiMode(localStorage.getItem(UI_KEY)); } catch (e) {}

    if (!window.MediaRecorder) {
      msg("Note: is browser mein video file banane ki suvidha nahi hai. Preview chalega. Chrome ya Firefox mein kholein.", "err");
    }

    var restored = restoreLocal(true);
    if (restored) {
      state.project = restored;
      QR.history.reset(state.hist, restored);
      $("qsScript").value = SAMPLES[0].script;
      state.sel = restored.scenes.length ? 0 : -1;
      renderAll();
      msg("Pichhla project wapas load ho gaya.", "ok");
    } else {
      $("qsScript").value = SAMPLES[0].script;
      state.project = QR.projectFromSample(SAMPLES[0]);
      QR.history.reset(state.hist, state.project);
      state.sel = 0;
      renderAll();
    }
    initStyles();
  }

  // ---------- style engine UI (styles are data in js/styles.js; this part only wires the panel) ----------
  var STYLE_KEY = "quickreel-studio.styles.v1";
  var THUMB_W = 108;
  var styleState = { custom: [], thumbs: {}, query: "", group: "all", previewStyle: null, sample: null };

  function loadCustomStyles() {
    try {
      var raw = JSON.parse(localStorage.getItem(STYLE_KEY) || "[]");
      if (Array.isArray(raw)) styleState.custom = raw.map(QR.sanitizeStyle).filter(Boolean).slice(0, 50);
    } catch (e) { styleState.custom = []; }
    styleState.custom.forEach(function (s) { s.group = "custom"; });
  }

  function saveCustomStyles() {
    try { localStorage.setItem(STYLE_KEY, JSON.stringify(styleState.custom)); return true; } catch (e) { return false; }
  }

  function allStyles() { return QR.STYLES.concat(styleState.custom); }

  function findStyle(id) {
    if (!id) return null;
    var list = allStyles();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function groupList() {
    var g = QR.STYLE_GROUPS.slice();
    if (styleState.custom.length) g.push({ id: "custom", name: "Meri styles" });
    return g;
  }

  // Thumbnails use one fixed sample project, so they never change with the member's own work.
  function thumbSample() {
    if (!styleState.sample) styleState.sample = QR.projectFromSample(SAMPLES[0]);
    return styleState.sample;
  }

  function thumbCanvas(style) {
    if (styleState.thumbs[style.id]) {
      var src = styleState.thumbs[style.id];
      var copy = document.createElement("canvas");
      copy.width = src.width; copy.height = src.height;
      copy.className = "style-thumb";
      copy.getContext("2d").drawImage(src, 0, 0);
      return copy;
    }
    var base = thumbSample();
    var p = QR.applyStyle(base, style, { intensity: 1, skipLook: style.group === "motion" });
    var d = QR.dims(p);
    var tw = THUMB_W, th = Math.round(THUMB_W * d.h / d.w);
    var canvas = document.createElement("canvas");
    canvas.width = tw; canvas.height = th;
    canvas.className = "style-thumb";
    var ctx = canvas.getContext("2d");
    var tl = QR.timeline(p);
    var item = tl.items[Math.min(1, tl.items.length - 1)];
    var t = item ? item.start + 0.5 : 0;
    ctx.setTransform(tw / d.w, 0, 0, th / d.h, 0, 0);
    QR.renderFrame(ctx, p, t, { media: {} });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    styleState.thumbs[style.id] = canvas;
    var copy = document.createElement("canvas");
    copy.width = tw; copy.height = th;
    copy.className = "style-thumb";
    copy.getContext("2d").drawImage(canvas, 0, 0);
    return copy;
  }

  function styleOpts(style) {
    var scope = $("styleScope").value === "selected" ? "selected" : "all";
    if (scope === "selected" && state.sel < 0) scope = "all";
    return {
      scope: scope,
      indexes: state.sel >= 0 ? [state.sel] : [],
      intensity: Number($("styleIntensity").value) / 100,
      skipLook: style.group === "motion",
      skipMotion: false
    };
  }

  function commitProject(next, text) {
    if (state.playing) setPlaying(false);
    state.stylePreview = null;
    styleState.previewStyle = null;
    state.project = next;
    state.sel = next.scenes.length ? clamp(state.sel, 0, next.scenes.length - 1) : -1;
    renderAll();
    updateStylePreviewUi();
    drawPreview();
    if (text) msg(text, "ok");
  }

  function applyStyleNow(style) {
    if ($("styleScope").value === "selected" && state.sel < 0) { msg("Pehle koi scene chuniye.", "err"); return; }
    var next = QR.applyStyle(state.project, style, styleOpts(style));
    commitProject(next, "Style lag gayi: " + style.name + ". Wapas (Ctrl+Z) se hat sakte hain.");
  }

  function previewStyle(style) {
    styleState.previewStyle = style;
    state.stylePreview = QR.applyStyle(state.project, style, styleOpts(style));
    updateStylePreviewUi();
    drawPreview();
  }

  function stopPreview() {
    state.stylePreview = null;
    styleState.previewStyle = null;
    updateStylePreviewUi();
    drawPreview();
  }

  function updateStylePreviewUi() {
    var bar = $("stylePreviewBar");
    if (bar) bar.hidden = !state.stylePreview;
    if (bar && state.stylePreview) $("stylePreviewName").textContent = styleState.previewStyle ? styleState.previewStyle.name : "";
  }

  function mixNow() {
    var look = findStyle($("mixLook").value);
    var mot = findStyle($("mixMotion").value);
    if (!look && !mot) { msg("Look ya harkat mein se kuch chuniye.", "err"); return; }
    var next, name;
    if (look && mot) {
      var mixed = QR.mixStyles(look, mot);
      next = QR.applyStyle(state.project, mixed, styleOpts(mixed));
      name = mixed.name;
    } else if (look) {
      next = QR.applyStyle(state.project, look, styleOpts(look));
      name = look.name;
    } else {
      var mo = styleOpts(mot);
      mo.skipLook = true;
      next = QR.applyStyle(state.project, mot, mo);
      name = mot.name;
    }
    commitProject(next, "Mix lag gaya: " + name + ". Wapas (Ctrl+Z) se hat sakta hai.");
  }

  function surpriseNow() {
    var pick = QR.surpriseStyle(Math.random);
    var opts = styleOpts(pick.look);
    opts.intensity = pick.intensity;
    $("styleIntensity").value = String(Math.round(pick.intensity * 100));
    updateIntensityLabel();
    var next = QR.applyStyle(state.project, pick.look, opts);
    var label = pick.look.name;
    if (pick.motion !== pick.look) {
      var mo = { scope: opts.scope, indexes: opts.indexes, intensity: opts.intensity, skipLook: true, skipMotion: false };
      next = QR.applyStyle(next, pick.motion, mo);
      label += " + " + pick.motion.name;
    }
    commitProject(next, "Surprise: " + label + ". Pasand na aaye to Wapas dabayein.");
  }

  function updateIntensityLabel() {
    $("styleIntensityVal").textContent = $("styleIntensity").value + "%";
  }

  function styleCard(style) {
    var card = el("div", "style-card");
    var pick = document.createElement("button");
    pick.type = "button";
    pick.className = "style-pick";
    pick.setAttribute("aria-label", style.name + " lagayein");
    pick.appendChild(thumbCanvas(style));
    pick.appendChild(el("span", "style-name", style.name));
    pick.appendChild(el("span", "style-desc", style.desc || ""));
    pick.addEventListener("click", function () { applyStyleNow(style); });
    var actions = el("div", "style-actions");
    var pv = el("button", "ghost small-btn", "Dekhein");
    pv.type = "button";
    pv.setAttribute("aria-label", style.name + " ka preview dekhein");
    pv.addEventListener("click", function () { previewStyle(style); });
    actions.appendChild(pv);
    if (style.group === "custom") {
      var rm = el("button", "ghost small-btn", "Hatayein");
      rm.type = "button";
      rm.setAttribute("aria-label", style.name + " hatayein");
      rm.addEventListener("click", function () { removeCustom(style.id); });
      actions.appendChild(rm);
    }
    card.appendChild(pick);
    card.appendChild(actions);
    return card;
  }

  function renderStyleGrid() {
    var box = $("styleGrid");
    clearEl(box);
    var total = allStyles().length;
    var list = QR.styleSearch(styleState.query, styleState.group, allStyles());
    $("styleCount").textContent = list.length + " style dikh rahi hain (kul " + total + ")";
    if (!list.length) {
      box.appendChild(el("p", "hint", "Kuch nahi mila. Dusra shabd likhiye, ya group 'Sab' chuniye."));
      return;
    }
    groupList().forEach(function (g) {
      var items = list.filter(function (s) { return s.group === g.id; });
      if (!items.length) return;
      box.appendChild(el("h3", "sub style-group", g.name + " (" + items.length + ")"));
      var grid = el("div", "style-grid");
      items.forEach(function (s) { grid.appendChild(styleCard(s)); });
      box.appendChild(grid);
    });
  }

  function fillStyleControls() {
    var groups = $("styleGroup");
    var keep = groups.value || "all";
    clearEl(groups);
    groups.appendChild(new Option("Sab groups", "all"));
    groupList().forEach(function (g) { groups.appendChild(new Option(g.name, g.id)); });
    groups.value = keep;

    var look = $("mixLook"), mot = $("mixMotion");
    var keepL = look.value, keepM = mot.value;
    clearEl(look); clearEl(mot);
    look.appendChild(new Option("Look: na badlein", ""));
    mot.appendChild(new Option("Harkat: na badlein", ""));
    allStyles().forEach(function (s) {
      if (s.group !== "motion") look.appendChild(new Option(s.name, s.id));
      if (s.motion && s.motion.motion) mot.appendChild(new Option(s.name, s.id));
    });
    look.value = keepL; mot.value = keepM;
  }

  function addCustom(style) {
    styleState.custom.push(style);
    styleState.custom = styleState.custom.slice(0, 50);
    return saveCustomStyles();
  }

  function removeCustom(id) {
    if (!window.confirm("Ye saved style hata dein?")) return;
    styleState.custom = styleState.custom.filter(function (s) { return s.id !== id; });
    delete styleState.thumbs[id];
    saveCustomStyles();
    fillStyleControls();
    renderStyleGrid();
    msg("Style hata di gayi.", "ok");
  }

  function saveMyStyle() {
    var name = $("styleSaveName").value.trim() || "Meri style";
    var s = QR.sanitizeStyle(QR.captureStyle(state.project, name));
    if (!s) { msg("Ye style save nahi ho saki.", "err"); return; }
    s.group = "custom";
    var ok = addCustom(s);
    fillStyleControls();
    renderStyleGrid();
    msg(ok ? "Style save ho gayi: " + s.name + ". Ye is browser mein rahegi." : "Browser mein jagah nahi mili. Style ko JSON mein download karke rakh lijiye.", ok ? "ok" : "err");
  }

  function exportMyStyles() {
    if (!styleState.custom.length) { msg("Pehle koi style save kariye.", "err"); return; }
    var blob = new Blob([QR.exportStylesJson(styleState.custom)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "quickreel-styles.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    msg("Meri styles ki file download ho rahi hai.", "ok");
  }

  function importStyleFile(file) {
    if (!file) return;
    if (file.size > 200000) { msg("File bahut badi hai.", "err"); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var res = QR.importStylesJson(String(reader.result || ""));
      if (res.error) { msg(res.error, "err"); return; }
      var room = 50 - styleState.custom.length;
      var take = res.styles.slice(0, Math.max(0, room));
      take.forEach(function (s) { s.group = "custom"; styleState.custom.push(s); });
      saveCustomStyles();
      fillStyleControls();
      renderStyleGrid();
      var extra = res.skipped ? ", " + res.skipped + " sahi nahi thi" : "";
      msg(take.length + " styles import ho gayi" + extra + ".", "ok");
    };
    reader.onerror = function () { msg("File nahi padh paaye.", "err"); };
    reader.readAsText(file);
  }

  function bindStyleEvents() {
    $("styleSearch").addEventListener("input", function () { styleState.query = $("styleSearch").value; renderStyleGrid(); });
    $("styleGroup").addEventListener("change", function () { styleState.group = $("styleGroup").value; renderStyleGrid(); });
    $("styleIntensity").addEventListener("input", function () {
      updateIntensityLabel();
      if (state.stylePreview && styleState.previewStyle) previewStyle(styleState.previewStyle);
    });
    $("styleSurprise").addEventListener("click", surpriseNow);
    $("styleApplyPreview").addEventListener("click", function () {
      var s = styleState.previewStyle;
      if (s) applyStyleNow(s);
    });
    $("stylePreviewStop").addEventListener("click", stopPreview);
    $("mixApply").addEventListener("click", mixNow);
    $("styleSave").addEventListener("click", saveMyStyle);
    $("styleExport").addEventListener("click", exportMyStyles);
    $("styleImportFile").addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      importStyleFile(f);
      e.target.value = "";
    });
  }

  function initStyles() {
    loadCustomStyles();
    fillStyleControls();
    bindStyleEvents();
    updateIntensityLabel();
    renderStyleGrid();
    updateStylePreviewUi();
  }

  init();
})();
