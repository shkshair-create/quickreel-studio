/* QuickReel Studio - canvas renderer. Draws one frame of the project at time t (seconds).
   Used by both the live preview and the video export, so what you see is what gets recorded. */
(function (root) {
  "use strict";

  var QR = root.QR;
  var fitCache = {};
  var fitCacheSize = 0;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function easeOut(x) {
    x = clamp(x, 0, 1);
    return 1 - Math.pow(1 - x, 3);
  }

  function easeOutBack(x) {
    x = clamp(x, 0, 1);
    var c1 = 1.70158;
    var c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  // Font stack for the frame being drawn (set from the brand kit in renderFrame).
  var activeStack = null;
  // Motion (Ken Burns) state for the scene being drawn: { zoom, dx, dy } or null.
  var motionNow = null;

  function fontString(size, weight, italic) {
    return (italic ? "italic " : "") + (weight || 700) + " " + Math.max(8, Math.round(size)) + "px " + (activeStack || QR.FONT_STACK);
  }

  // Ken Burns presets at scene progress p (0..1). Returns zoom and pan offsets as fractions of the frame.
  // idx: scene index (alternates direction). amp: 0..1 strength (style intensity). Presets with pans keep zoom >= 1.1 so no edge shows.
  QR.motionAt = function (id, p, idx, amp) {
    p = clamp(p, 0, 1);
    var a = amp == null ? 1 : clamp(amp, 0, 1);
    var side = (Number(idx) || 0) % 2 === 0 ? 1 : -1;
    var e = easeOut(p);
    if (id === "zoom-in") return { zoom: 1 + 0.12 * a * p, dx: 0, dy: 0 };
    if (id === "zoom-out") return { zoom: 1 + 0.12 * a * (1 - p), dx: 0, dy: 0 };
    if (id === "pan-left") return { zoom: 1.12, dx: 0.06 * a * (1 - 2 * p), dy: 0 };
    if (id === "pan-right") return { zoom: 1.12, dx: -0.06 * a * (1 - 2 * p), dy: 0 };
    if (id === "alt-zoom") {
      return side > 0 ? { zoom: 1 + 0.14 * a * p, dx: 0, dy: 0 } : { zoom: 1 + 0.14 * a * (1 - p), dx: 0, dy: 0 };
    }
    if (id === "slow-pan") return { zoom: 1.1, dx: side * 0.04 * a * (1 - 2 * p), dy: 0 };
    if (id === "drift") return { zoom: 1.08, dx: side * 0.025 * a * (p - 0.5) * 2, dy: -0.012 * a * (p - 0.5) * 2 };
    if (id === "push-in") return { zoom: 1 + 0.22 * a * e, dx: 0, dy: 0 };
    return null;
  };

  // Brand kit: accent and text colours override the theme when set.
  // A style palette (bg1, bg2, accent, fg) sits between the theme and the brand kit.
  function brandTheme(project) {
    var t = QR.themeById(project.theme);
    var st = project.style && project.style.palette;
    if (st) t = QR.merge(t, st);
    var b = project.brand || {};
    if (!b.accent && !b.fg) return t;
    return QR.merge(t, { accent: b.accent || t.accent, fg: b.fg || t.fg });
  }

  // Greedy word wrap. Words are split on spaces, so Devanagari text wraps at word boundaries too.
  function wrapParagraph(ctx, text, maxW) {
    var words = String(text).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    var lines = [];
    var cur = "";
    words.forEach(function (w) {
      var test = cur ? cur + " " + w : w;
      if (cur && ctx.measureText(test).width > maxW) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    });
    lines.push(cur);
    return lines;
  }

  function wrapAll(ctx, text, maxW) {
    var out = [];
    String(text || "").split("\n").forEach(function (p) {
      wrapParagraph(ctx, p, maxW).forEach(function (l) { out.push(l); });
    });
    return out;
  }

  // Largest size between o.start and o.min at which the wrapped text fits in maxW x maxH.
  function fitText(ctx, text, o) {
    var key = [text, Math.round(o.maxW), Math.round(o.maxH), Math.round(o.start), Math.round(o.min), o.weight, o.lh, o.italic ? 1 : 0, activeStack || ""].join("|");
    if (fitCache[key]) return fitCache[key];
    var size = o.start;
    var lines = [];
    for (;;) {
      ctx.font = fontString(size, o.weight, o.italic);
      lines = wrapAll(ctx, text, o.maxW);
      var h = lines.length * size * o.lh;
      if (h <= o.maxH || size <= o.min) break;
      size = Math.max(o.min, size - Math.max(2, size * 0.04));
    }
    var result = { size: size, lines: lines, height: lines.length * size * o.lh };
    if (fitCacheSize > 400) { fitCache = {}; fitCacheSize = 0; }
    fitCache[key] = result;
    fitCacheSize += 1;
    return result;
  }

  // Draws wrapped lines with the chosen text animation. lt is the scene's local time in seconds.
  function drawBlock(ctx, lines, o) {
    var size = o.size;
    var lineH = size * o.lh;
    var blockH = lines.length * lineH;
    var anim = o.anim || "fade";
    var total = 0;
    lines.forEach(function (l) { total += l.length; });

    ctx.save();
    ctx.font = fontString(size, o.weight, o.italic);
    ctx.fillStyle = o.color;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    var p = clamp(o.lt / 0.6, 0, 1);
    var e = easeOut(p);
    if (anim === "fade") {
      ctx.globalAlpha = e;
    } else if (anim === "slide") {
      ctx.globalAlpha = e;
      ctx.translate((1 - e) * o.W * 0.15, 0);
    } else if (anim === "rise") {
      ctx.globalAlpha = e;
      ctx.translate(0, (1 - e) * o.W * 0.06);
    } else if (anim === "drop") {
      ctx.globalAlpha = e;
      ctx.translate(0, -(1 - e) * o.W * 0.06);
    } else if (anim === "pop") {
      var cy = o.top + blockH / 2;
      ctx.globalAlpha = clamp(p * 2.5, 0, 1);
      ctx.translate(o.cx, cy);
      ctx.scale(easeOutBack(p), easeOutBack(p));
      ctx.translate(-o.cx, -cy);
    }

    var typeDur = Math.min(3, Math.max(0.8, total * 0.04));
    var shown = anim === "typewriter" ? Math.floor(total * clamp(o.lt / typeDur, 0, 1)) : total;
    var consumed = 0;
    var wordIndex = 0;

    lines.forEach(function (line, i) {
      var y = o.top + (i + 0.5) * lineH;
      var w = ctx.measureText(line).width;
      var x0 = o.align === "left" ? o.x : o.cx - w / 2;
      if (anim === "typewriter") {
        var take = clamp(shown - consumed, 0, line.length);
        consumed += line.length;
        if (take > 0) ctx.fillText(line.substring(0, take), x0, y);
      } else if (anim === "word") {
        var prefix = "";
        line.split(" ").forEach(function (word) {
          var appear = clamp((o.lt - wordIndex * 0.28) / 0.25, 0, 1);
          if (appear > 0) {
            ctx.globalAlpha = appear;
            ctx.fillText(word, x0 + ctx.measureText(prefix).width, y);
          }
          prefix += word + " ";
          wordIndex += 1;
        });
      } else {
        ctx.fillText(line, x0, y);
      }
    });
    ctx.restore();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function coverDraw(ctx, src, sw, sh, x, y, w, h, zoom) {
    var m = motionNow || { zoom: 1, dx: 0, dy: 0 };
    var s = Math.max(w / sw, h / sh) * (zoom || 1) * m.zoom;
    var dw = sw * s;
    var dh = sh * s;
    ctx.drawImage(src, x + (w - dw) / 2 + m.dx * w, y + (h - dh) / 2 + m.dy * h, dw, dh);
  }

  // Returns the drawable source for a media entry, or null if it is not ready yet.
  function readySource(m) {
    if (!m || !m.el) return null;
    if (m.kind === "image" && m.el.complete && m.el.naturalWidth) {
      return { el: m.el, w: m.el.naturalWidth, h: m.el.naturalHeight };
    }
    if (m.kind === "video" && m.el.readyState >= 2 && m.el.videoWidth) {
      return { el: m.el, w: m.el.videoWidth, h: m.el.videoHeight };
    }
    return null;
  }

  function drawBackground(ctx, W, H, scene, index, theme, env) {
    if (scene.bgType === "media") {
      var src = readySource(env.media[scene.mediaId]);
      if (src) {
        coverDraw(ctx, src.el, src.w, src.h, 0, 0, W, H);
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.fillRect(0, 0, W, H);
        return;
      }
    }
    if (scene.bgType === "color") {
      ctx.fillStyle = scene.bg1 || theme.bg1;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    var c1 = scene.bg1 || theme.bg1;
    var c2 = scene.bg2 || theme.bg2;
    if (!scene.bg1 && index % 2 === 1) {
      var tmp = c1;
      c1 = c2;
      c2 = tmp;
    }
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function formatNumber(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function drawAccentBar(ctx, W, H, mn, theme, lt, y) {
    var p = easeOut(clamp(lt / 0.8, 0, 1));
    var w = W * 0.12 * p;
    ctx.fillStyle = theme.accent;
    ctx.fillRect(W / 2 - w / 2, y, w, Math.max(4, mn * 0.012));
  }

  function drawLayout(ctx, W, H, scene, lt, theme, env) {
    var mn = Math.min(W, H);
    var maxW = W * 0.84;
    var anim = scene.anim || "fade";
    var layout = scene.layout;
    var common = { W: W, cx: W / 2, lt: lt, anim: anim, align: "center", color: theme.fg };

    function centred(text, o) {
      var f = fitText(ctx, text, o);
      var blockH = f.lines.length * f.size * o.lh;
      return { f: f, blockH: blockH };
    }

    if (layout === "big") {
      var big = centred(scene.title || " ", { maxW: maxW, maxH: H * 0.6, start: mn * 0.16, min: mn * 0.05, weight: 800, lh: 1.15 });
      var topBig = H / 2 - big.blockH / 2;
      drawBlock(ctx, big.f.lines, QR.merge(common, { top: topBig, size: big.f.size, lh: 1.15, weight: 800 }));
      drawAccentBar(ctx, W, H, mn, theme, lt, topBig + big.blockH + mn * 0.03);
      return;
    }

    if (layout === "title-sub") {
      var t1 = centred(scene.title || " ", { maxW: maxW, maxH: H * 0.42, start: mn * 0.13, min: mn * 0.05, weight: 800, lh: 1.15 });
      var hasSub = !!scene.subtitle;
      var s1 = fitText(ctx, scene.subtitle || " ", { maxW: maxW, maxH: H * 0.25, start: t1.f.size * 0.5, min: mn * 0.03, weight: 500, lh: 1.3 });
      var subH = hasSub ? s1.lines.length * s1.size * 1.3 : 0;
      var gap = hasSub ? mn * 0.03 : 0;
      var top1 = (H - (t1.blockH + gap + subH)) / 2;
      drawBlock(ctx, t1.f.lines, QR.merge(common, { top: top1, size: t1.f.size, lh: 1.15, weight: 800 }));
      if (hasSub) {
        drawBlock(ctx, s1.lines, QR.merge(common, { top: top1 + t1.blockH + gap, size: s1.size, lh: 1.3, weight: 500, color: theme.accent, lt: lt - 0.25 }));
      }
      return;
    }

    if (layout === "photo") {
      var boxX = W * 0.07;
      var boxY = H * 0.06;
      var boxW = W * 0.86;
      var boxH = H * 0.64;
      var reveal = easeOut(clamp(lt / 0.6, 0, 1));
      var src = readySource(env.media[scene.mediaId]);
      ctx.save();
      roundRectPath(ctx, boxX, boxY, boxW, boxH, mn * 0.03);
      ctx.fillStyle = theme.bg2;
      ctx.globalAlpha = reveal;
      ctx.fill();
      ctx.clip();
      if (src) {
        ctx.globalAlpha = reveal;
        coverDraw(ctx, src.el, src.w, src.h, boxX, boxY, boxW, boxH, 1 + 0.06 * (1 - reveal));
      } else {
        ctx.globalAlpha = 1;
        ctx.fillStyle = theme.fg;
        ctx.font = fontString(mn * 0.05, 600);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Photo yahan aayegi", W / 2, boxY + boxH / 2);
      }
      ctx.restore();
      if (scene.title) {
        var cap = centred(scene.title, { maxW: maxW, maxH: H * 0.2, start: mn * 0.07, min: mn * 0.035, weight: 700, lh: 1.2 });
        drawBlock(ctx, cap.f.lines, QR.merge(common, { top: boxY + boxH + mn * 0.04, size: cap.f.size, lh: 1.2, weight: 700 }));
      }
      return;
    }

    if (layout === "quote") {
      var q = centred(scene.title || " ", { maxW: maxW * 0.92, maxH: H * 0.5, start: mn * 0.095, min: mn * 0.04, weight: 600, lh: 1.3, italic: true });
      var markSize = mn * 0.22;
      var topQ = H / 2 - q.blockH / 2;
      ctx.save();
      ctx.font = fontString(markSize, 800);
      ctx.fillStyle = theme.accent;
      ctx.globalAlpha = 0.85;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("“", W / 2, topQ - markSize * 0.15);
      ctx.restore();
      drawBlock(ctx, q.f.lines, QR.merge(common, { top: topQ, size: q.f.size, lh: 1.3, weight: 600, italic: true }));
      if (scene.subtitle) {
        var a = fitText(ctx, "— " + scene.subtitle, { maxW: maxW, maxH: H * 0.12, start: mn * 0.045, min: mn * 0.025, weight: 600, lh: 1.3 });
        drawBlock(ctx, a.lines, QR.merge(common, { top: topQ + q.blockH + mn * 0.04, size: a.size, lh: 1.3, weight: 600, color: theme.accent, lt: lt - 0.3 }));
      }
      return;
    }

    if (layout === "list") {
      var items = String(scene.body || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
      var tl = fitText(ctx, scene.title || " ", { maxW: maxW, maxH: H * 0.2, start: mn * 0.1, min: mn * 0.05, weight: 800, lh: 1.15 });
      var titleBlock = tl.lines.length * tl.size * 1.15;
      var topL = H * 0.1;
      drawBlock(ctx, tl.lines, QR.merge(common, { top: topL, size: tl.size, lh: 1.15, weight: 800 }));

      var listTop = topL + titleBlock + mn * 0.06;
      var availH = H - listTop - H * 0.07;
      var size = mn * 0.075;
      var layoutLines = [];
      var indentFor = function (sz) { return sz * 1.1; };
      for (;;) {
        ctx.font = fontString(size, 500);
        var ind = indentFor(size);
        layoutLines = items.map(function (it) { return wrapAll(ctx, it, maxW - ind); });
        var needH = 0;
        layoutLines.forEach(function (ls) { needH += ls.length * size * 1.3 + size * 0.5; });
        if (needH <= availH || size <= mn * 0.03) break;
        size -= Math.max(1, size * 0.05);
      }
      var x = W * 0.1;
      var y = listTop;
      layoutLines.forEach(function (ls, idx) {
        var appear = easeOut(clamp((lt - idx * 0.35) / 0.4, 0, 1));
        ctx.save();
        ctx.globalAlpha = appear;
        ctx.font = fontString(size, 500);
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = theme.accent;
        ctx.beginPath();
        ctx.arc(x + size * 0.3, y + size * 0.65, size * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.fg;
        ls.forEach(function (line, li) {
          ctx.fillText(line, x + indentFor(size), y + (li + 0.5) * size * 1.3);
        });
        ctx.restore();
        y += ls.length * size * 1.3 + size * 0.5;
      });
      return;
    }

    if (layout === "counter") {
      var m = String(scene.number || "0").match(/^\s*([\d,.]+)\s*(.*)$/);
      var target = m ? Math.round(Number(m[1].replace(/,/g, "")) || 0) : 0;
      var suffix = m ? m[2] : "";
      var value = Math.round(target * easeOut(clamp(lt / 1.8, 0, 1)));
      var numText = formatNumber(value) + suffix;
      var nf = fitText(ctx, numText, { maxW: maxW, maxH: H * 0.4, start: mn * 0.3, min: mn * 0.08, weight: 800, lh: 1.1 });
      var nBlock = nf.lines.length * nf.size * 1.1;
      var topN = H / 2 - nBlock / 2 - (scene.title ? mn * 0.08 : 0);
      drawBlock(ctx, nf.lines, QR.merge(common, { top: topN, size: nf.size, lh: 1.1, weight: 800, anim: "fade" }));
      if (scene.title) {
        var lab = centred(scene.title, { maxW: maxW, maxH: H * 0.2, start: mn * 0.065, min: mn * 0.035, weight: 600, lh: 1.2 });
        drawBlock(ctx, lab.f.lines, QR.merge(common, { top: topN + nBlock + mn * 0.03, size: lab.f.size, lh: 1.2, weight: 600, color: theme.accent, lt: lt - 0.2 }));
      }
      return;
    }

    if (layout === "end") {
      var et = centred(scene.title || " ", { maxW: maxW, maxH: H * 0.3, start: mn * 0.12, min: mn * 0.05, weight: 800, lh: 1.15 });
      var hasS = !!scene.subtitle;
      var es = hasS ? fitText(ctx, scene.subtitle, { maxW: maxW, maxH: H * 0.15, start: mn * 0.05, min: mn * 0.03, weight: 500, lh: 1.3 }) : null;
      var esH = hasS ? es.lines.length * es.size * 1.3 : 0;
      var hasB = !!scene.body;
      var eb = hasB ? fitText(ctx, scene.body, { maxW: maxW, maxH: H * 0.15, start: mn * 0.035, min: mn * 0.025, weight: 400, lh: 1.3 }) : null;
      var ebH = hasB ? eb.lines.length * eb.size * 1.3 : 0;
      var totalH = et.blockH + (hasS ? mn * 0.03 + esH : 0) + (hasB ? mn * 0.04 + ebH : 0);
      var topE = (H - totalH) / 2;
      drawBlock(ctx, et.f.lines, QR.merge(common, { top: topE, size: et.f.size, lh: 1.15, weight: 800 }));
      drawAccentBar(ctx, W, H, mn, theme, lt, topE + et.blockH + mn * 0.02);
      var nextY = topE + et.blockH + mn * 0.06;
      if (hasS) {
        drawBlock(ctx, es.lines, QR.merge(common, { top: nextY, size: es.size, lh: 1.3, weight: 500, color: theme.accent, lt: lt - 0.2 }));
        nextY += esH + mn * 0.03;
      }
      if (hasB) {
        drawBlock(ctx, eb.lines, QR.merge(common, { top: nextY, size: eb.size, lh: 1.3, weight: 400, lt: lt - 0.4 }));
      }
    }
  }

  // Caption looks: "boxed" (dark box), "minimal" (plain text with outline), "karaoke" (bold, current word in accent colour).
  // Position uses the safe-area estimates from QR.captions.
  function drawCaption(ctx, W, H, text, theme, style, lt, dur) {
    var mn = Math.min(W, H);
    var maxW = W * 0.84;
    var sa = QR.captions ? QR.captions.safeArea(W, H) : { bottom: H * 0.08 };
    var baseY = H - sa.bottom;
    var mode = style || "boxed";
    if (mode === "karaoke") {
      var groups = QR.captions ? QR.captions.wordGroups(text, 0, dur || 1, 3) : [];
      var act = QR.captions ? QR.captions.activeAt(groups, clamp(lt, 0, dur || 1)) : null;
      var words = act ? groups[act.group].words : [];
      if (!words.length) return;
      var kSize = mn * 0.055;
      ctx.save();
      ctx.font = fontString(kSize, 800);
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      var gap = kSize * 0.25;
      var total = 0;
      var widths = words.map(function (w) { var x = ctx.measureText(w.text).width; total += x; return x; });
      total += gap * (words.length - 1);
      var x0 = W / 2 - total / 2;
      var yK = baseY - kSize * 0.8;
      var cx = x0;
      words.forEach(function (w, i) {
        ctx.lineWidth = kSize * 0.14;
        ctx.strokeStyle = "rgba(0,0,0,0.85)";
        ctx.strokeText(w.text, cx, yK);
        ctx.fillStyle = i === act.word ? (theme.accent || "#ffd54a") : "#ffffff";
        ctx.fillText(w.text, cx, yK);
        cx += widths[i] + gap;
      });
      ctx.restore();
      return;
    }
    if (mode === "minimal") {
      var mf = fitText(ctx, text, { maxW: maxW, maxH: H * 0.12, start: mn * 0.05, min: mn * 0.028, weight: 700, lh: 1.25 });
      ctx.save();
      ctx.font = fontString(mf.size, 700);
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.lineWidth = mf.size * 0.16;
      ctx.strokeStyle = "rgba(0,0,0,0.75)";
      mf.lines.forEach(function (l, i) {
        var y = baseY - (mf.lines.length - i - 0.5) * mf.size * 1.25;
        ctx.strokeText(l, W / 2, y);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(l, W / 2, y);
      });
      ctx.restore();
      return;
    }
    var f = fitText(ctx, text, { maxW: maxW - mn * 0.04, maxH: H * 0.12, start: mn * 0.05, min: mn * 0.028, weight: 600, lh: 1.25 });
    var pad = f.size * 0.5;
    var boxH = f.lines.length * f.size * 1.25 + pad * 2;
    var widest = 0;
    ctx.font = fontString(f.size, 600);
    f.lines.forEach(function (l) { widest = Math.max(widest, ctx.measureText(l).width); });
    var boxW = Math.min(maxW, widest + pad * 2);
    var boxX = W / 2 - boxW / 2;
    var boxY = baseY - boxH;
    ctx.save();
    roundRectPath(ctx, boxX, boxY, boxW, boxH, pad * 0.6);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fill();
    ctx.restore();
    drawBlock(ctx, f.lines, { cx: W / 2, top: boxY + pad, size: f.size, lh: 1.25, weight: 600, color: "#ffffff", lt: 99, anim: "fade", W: W, align: "center" });
  }

  // Lower third: a coloured bar with a name line, slides in over the first 0.5 s.
  function drawLowerThird(ctx, W, H, text, theme, lt) {
    var mn = Math.min(W, H);
    var p = easeOut(clamp(lt / 0.5, 0, 1));
    var h = mn * 0.11;
    var y = H * 0.7;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate((1 - p) * -W * 0.3, 0);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, y, W * 0.62, h);
    ctx.fillStyle = theme.bg1;
    ctx.font = fontString(h * 0.4, 700);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(text, W * 0.05, y + h / 2);
    ctx.restore();
  }

  // Overlays: progress bar along the bottom, watermark text at the top, plus a shape (bar or frame).
  function drawOverlays(ctx, W, H, project, theme, env) {
    var o = project.overlays || {};
    var mn = Math.min(W, H);
    var sa = QR.captions ? QR.captions.safeArea(W, H) : { top: H * 0.06 };
    if (o.shape === "frame") {
      ctx.save();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = mn * 0.006;
      ctx.strokeRect(mn * 0.03, mn * 0.03, W - mn * 0.06, H - mn * 0.06);
      ctx.restore();
    } else if (o.shape === "bar") {
      ctx.save();
      ctx.fillStyle = theme.accent;
      ctx.fillRect(W * 0.05, sa.top * 0.5, W * 0.18, Math.max(6, mn * 0.012));
      ctx.restore();
    }
    if (o.watermark) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = theme.fg;
      ctx.font = fontString(mn * 0.032, 600);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(o.watermark, W * 0.95, Math.max(sa.top * 0.5, mn * 0.04) + mn * 0.02);
      ctx.restore();
    }
    if (o.progress) {
      var f = clamp(env && env.progress ? env.progress : 0, 0, 1);
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fillRect(0, H - mn * 0.012, W, mn * 0.012);
      ctx.fillStyle = theme.accent;
      ctx.fillRect(0, H - mn * 0.012, W * f, mn * 0.012);
      ctx.restore();
    }
  }

  function drawScene(ctx, project, theme, scene, index, lt, env) {
    var d = QR.dims(project);
    var dur = scene.duration || 1;
    var amp = project.style && project.style.intensity != null ? clamp(Number(project.style.intensity), 0, 1) : 1;
    motionNow = QR.motionAt(scene.motion, lt / dur, index, amp);
    ctx.save();
    drawBackground(ctx, d.w, d.h, scene, index, theme, env);
    drawLayout(ctx, d.w, d.h, scene, lt, theme, env);
    motionNow = null;
    if (scene.lower) drawLowerThird(ctx, d.w, d.h, scene.lower, theme, lt);
    if (project.captions && scene.caption && scene.layout !== "end") {
      drawCaption(ctx, d.w, d.h, scene.caption, theme, project.captionStyle, lt, dur);
    }
    drawOverlays(ctx, d.w, d.h, project, theme, env);
    ctx.restore();
  }

  // ---- Style finish: colour grade, grain, vignette, light leak, ornament, letterbox.
  // All procedural (canvas gradients and shapes). No images, no network, no ctx.filter (Safari safe).
  var grainCanvas = null;
  var grainFailed = false;

  // Fixed noise tile from a seeded xorshift, so every export gives the same grain.
  function grainPattern(ctx) {
    if (grainFailed || typeof document === "undefined" || !ctx.createPattern) return null;
    if (!grainCanvas) {
      var c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      var g = c.getContext && c.getContext("2d");
      if (!g || !g.createImageData) { grainFailed = true; return null; }
      var img = g.createImageData(128, 128);
      var seed = 2463534242;
      for (var i = 0; i < img.data.length; i += 4) {
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        var v = (seed >>> 0) % 256;
        img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      grainCanvas = c;
    }
    return ctx.createPattern(grainCanvas, "repeat");
  }

  function drawGrade(ctx, W, H, g, k) {
    if (g.warm) {
      ctx.save(); ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = clamp(g.warm * k * 0.9, 0, 1);
      ctx.fillStyle = "#ff9a3c"; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    if (g.teal) {
      ctx.save(); ctx.globalCompositeOperation = "soft-light"; ctx.globalAlpha = clamp(g.teal * k * 0.8, 0, 1);
      ctx.fillStyle = "#0a9aa6"; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    if (g.desat) {
      ctx.save(); ctx.globalCompositeOperation = "saturation"; ctx.globalAlpha = clamp(g.desat * k, 0, 1);
      ctx.fillStyle = "#808080"; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
  }

  function drawVignette(ctx, W, H, amt) {
    var r = Math.sqrt(W * W + H * H) / 2;
    var gr = ctx.createRadialGradient(W / 2, H / 2, r * 0.45, W / 2, H / 2, r);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(1, "rgba(0,0,0," + (0.7 * amt).toFixed(3) + ")");
    ctx.save(); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  function drawGrain(ctx, W, H, t, amt) {
    var pat = grainPattern(ctx);
    if (!pat) return;
    var fr = Math.floor((t || 0) * 24);
    var ox = (fr * 37) % 128;
    var oy = (fr * 73) % 128;
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = clamp(0.3 * amt, 0, 1);
    ctx.translate(-ox, -oy);
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, W + 128, H + 128);
    ctx.restore();
  }

  function drawLeak(ctx, W, H, t, amt) {
    var cx = W * (0.15 + 0.1 * Math.sin((t || 0) * 0.6));
    var cy = H * (0.12 + 0.05 * Math.cos((t || 0) * 0.4));
    var r = Math.max(W, H) * 0.6;
    var gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, "rgba(255,150,60," + (0.55 * amt).toFixed(3) + ")");
    gr.addColorStop(1, "rgba(255,150,60,0)");
    ctx.save(); ctx.globalCompositeOperation = "screen"; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.restore();
  }

  // Eight-point star made of 16 vertices; used as the repeated motif of the arabesque border.
  function starShape(ctx, x, y, r, col, alpha) {
    ctx.beginPath();
    for (var i = 0; i < 16; i++) {
      var ang = i * Math.PI / 8 - Math.PI / 2;
      var rad = i % 2 === 0 ? r : r * 0.45;
      var px = x + Math.cos(ang) * rad;
      var py = y + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.globalAlpha = alpha == null ? 0.9 : alpha;
    ctx.fillStyle = col;
    ctx.fill();
  }

  function drawOrnament(ctx, W, H, kind, theme) {
    var acc = theme.accent || "#d4af37";
    var fg = theme.fg || "#f6f0dc";
    var m = Math.min(W, H) * 0.035;
    var lw = Math.max(2, W * 0.004);
    ctx.save();
    ctx.strokeStyle = acc;
    ctx.lineWidth = lw;
    if (kind === "arabesque") {
      ctx.globalAlpha = 1;
      ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
      ctx.lineWidth = Math.max(1, W * 0.002);
      ctx.globalAlpha = 0.6;
      ctx.strokeRect(m * 1.8, m * 1.8, W - 3.6 * m, H - 3.6 * m);
      var step = Math.max(24, W * 0.09);
      var s = Math.max(5, W * 0.014);
      var x;
      var y;
      for (x = m * 2 + step / 2; x < W - m * 2; x += step) {
        starShape(ctx, x, m, s, acc); starShape(ctx, x, H - m, s, acc);
      }
      for (y = m * 2 + step / 2; y < H - m * 2; y += step) {
        starShape(ctx, m, y, s, acc); starShape(ctx, W - m, y, s, acc);
      }
      starShape(ctx, m, m, s * 1.8, fg);
      starShape(ctx, W - m, m, s * 1.8, fg);
      starShape(ctx, m, H - m, s * 1.8, fg);
      starShape(ctx, W - m, H - m, s * 1.8, fg);
    } else if (kind === "corners") {
      var L = W * 0.12;
      var o = m * 1.5;
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.moveTo(o, o + L); ctx.lineTo(o, o); ctx.lineTo(o + L, o);
      ctx.moveTo(W - o - L, o); ctx.lineTo(W - o, o); ctx.lineTo(W - o, o + L);
      ctx.moveTo(o, H - o - L); ctx.lineTo(o, H - o); ctx.lineTo(o + L, H - o);
      ctx.moveTo(W - o, H - o - L); ctx.lineTo(W - o, H - o); ctx.lineTo(W - o - L, H - o);
      ctx.stroke();
    } else if (kind === "filmstrip") {
      var sw = W * 0.06;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, sw, H);
      ctx.fillRect(W - sw, 0, sw, H);
      ctx.fillStyle = "#fff";
      ctx.globalAlpha = 0.5;
      for (y = 12; y < H - 12; y += 40) {
        ctx.fillRect(sw * 0.3, y, sw * 0.4, 14);
        ctx.fillRect(W - sw * 0.7, y, sw * 0.4, 14);
      }
    } else if (kind === "scanlines") {
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = "#000";
      for (y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
    } else if (kind === "neon") {
      ctx.globalAlpha = 0.9;
      ctx.shadowColor = acc;
      ctx.shadowBlur = Math.max(8, W * 0.04);
      ctx.lineWidth = Math.max(3, W * 0.008);
      ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
    } else if (kind === "rules") {
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = acc;
      ctx.fillRect(W * 0.08, H * 0.08, W * 0.84, lw);
      ctx.fillRect(W * 0.08, H * 0.92 - lw, W * 0.84, lw);
    }
    ctx.restore();
  }

  function drawLetterbox(ctx, W, H, amt) {
    var bar = H * 0.07 * amt;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, bar);
    ctx.fillRect(0, H - bar, W, bar);
    ctx.restore();
  }

  function drawFinish(ctx, W, H, project, t, theme) {
    var s = project.style;
    if (!s) return;
    var k = s.intensity == null ? 1 : clamp(Number(s.intensity), 0, 1);
    var g = s.grade || {};
    ctx.save();
    ctx.globalAlpha = 1;
    if (g.warm || g.teal || g.desat) drawGrade(ctx, W, H, g, k);
    if (g.vignette) drawVignette(ctx, W, H, clamp(g.vignette * k, 0, 1));
    if (g.grain) drawGrain(ctx, W, H, t, clamp(g.grain * k, 0, 1));
    if (g.leak) drawLeak(ctx, W, H, t, clamp(g.leak * k, 0, 1));
    if (s.ornament && s.ornament !== "none") drawOrnament(ctx, W, H, s.ornament, theme);
    if (g.letterbox) drawLetterbox(ctx, W, H, clamp(g.letterbox * k, 0, 1));
    ctx.restore();
  }

  // Draws the whole project at time t. ctx must already be scaled to the project size (preview) or full size (export).
  // env: { media: { id: { kind, el } } }
  QR.renderFrame = function (ctx, project, t, env) {
    var d = QR.dims(project);
    var theme = brandTheme(project);
    var tl = QR.timeline(project);
    env = env || { media: {} };
    activeStack = QR.fontStackFor(project);
    env.progress = tl.total ? clamp(t / tl.total, 0, 1) : 0;
    ctx.save();
    ctx.imageSmoothingQuality = "high";
    if (!tl.items.length) {
      ctx.fillStyle = theme.bg1;
      ctx.fillRect(0, 0, d.w, d.h);
      ctx.fillStyle = theme.fg;
      ctx.font = fontString(Math.min(d.w, d.h) * 0.05, 600);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Pehle scene add karein", d.w / 2, d.h / 2);
      ctx.restore();
      return;
    }
    var idx = QR.findAt(tl, t);
    var item = tl.items[idx];
    var lt = clamp(t - item.start, 0, item.dur);
    var tr = Math.min(QR.TRANSITION_SECONDS, item.dur * 0.5);
    var trType = item.scene.transition || "none";
    var W = d.w;
    var H = d.h;

    if (idx > 0 && trType !== "none" && lt < tr) {
      var prev = tl.items[idx - 1];
      var p = easeOut(lt / tr);
      var prevIndex = prev.index;
      if (trType === "slide") {
        ctx.save();
        ctx.translate(-p * W, 0);
        drawScene(ctx, project, theme, prev.scene, prevIndex, prev.dur, env);
        ctx.restore();
        ctx.save();
        ctx.translate((1 - p) * W, 0);
        drawScene(ctx, project, theme, item.scene, idx, lt, env);
        ctx.restore();
      } else if (trType === "zoom") {
        drawScene(ctx, project, theme, prev.scene, prevIndex, prev.dur, env);
        ctx.save();
        ctx.globalAlpha = p;
        ctx.translate(W / 2, H / 2);
        ctx.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
        ctx.translate(-W / 2, -H / 2);
        drawScene(ctx, project, theme, item.scene, idx, lt, env);
        ctx.restore();
      } else if (trType === "slide-up") {
        ctx.save();
        ctx.translate(0, -(1 - p) * H);
        drawScene(ctx, project, theme, item.scene, idx, lt, env);
        ctx.restore();
        ctx.save();
        ctx.translate(0, -p * H);
        drawScene(ctx, project, theme, prev.scene, prevIndex, prev.dur, env);
        ctx.restore();
      } else if (trType === "iris") {
        drawScene(ctx, project, theme, prev.scene, prevIndex, prev.dur, env);
        ctx.save();
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, p * Math.sqrt(W * W + H * H) / 2, 0, Math.PI * 2);
        ctx.clip();
        drawScene(ctx, project, theme, item.scene, idx, lt, env);
        ctx.restore();
      } else if (trType === "wipe") {
        drawScene(ctx, project, theme, prev.scene, prevIndex, prev.dur, env);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W * clamp((lt / tr), 0, 1), H);
        ctx.clip();
        drawScene(ctx, project, theme, item.scene, idx, lt, env);
        ctx.restore();
      } else {
        drawScene(ctx, project, theme, prev.scene, prevIndex, prev.dur, env);
        ctx.save();
        ctx.globalAlpha = p;
        drawScene(ctx, project, theme, item.scene, idx, lt, env);
        ctx.restore();
      }
    } else {
      drawScene(ctx, project, theme, item.scene, idx, lt, env);
    }
    drawFinish(ctx, W, H, project, t, theme);
    ctx.restore();
  };

  // Which scene(s) are on screen at t, with their local times. Used to keep video clips in step.
  QR.activeAt = function (project, t) {
    var tl = QR.timeline(project);
    var idx = QR.findAt(tl, t);
    if (idx < 0) return [];
    var out = [{ scene: tl.items[idx].scene, lt: clamp(t - tl.items[idx].start, 0, tl.items[idx].dur) }];
    var tr = Math.min(QR.TRANSITION_SECONDS, tl.items[idx].dur * 0.5);
    var lt0 = t - tl.items[idx].start;
    if (idx > 0 && lt0 < tr) out.push({ scene: tl.items[idx - 1].scene, lt: tl.items[idx - 1].dur });
    return out;
  };

  QR.merge = function (a, b) {
    var out = {};
    var k;
    for (k in a) { if (Object.prototype.hasOwnProperty.call(a, k)) out[k] = a[k]; }
    for (k in b) { if (Object.prototype.hasOwnProperty.call(b, k)) out[k] = b[k]; }
    return out;
  };

  QR.fontString = fontString;
  QR.brandTheme = brandTheme;
  QR.clamp = clamp;
})(typeof window !== "undefined" ? window : globalThis);
