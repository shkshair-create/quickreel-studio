/* QuickReel Studio v3: undo/redo with JSON snapshots and coalescing. Pure, no DOM. */
(function (root) {
  "use strict";

  function create(opts) {
    return {
      limit: (opts && opts.limit) || 60,
      coalesceMs: (opts && opts.coalesceMs) || 800,
      past: [],
      future: [],
      lastAt: 0,
      current: null
    };
  }

  // Record the new state after an edit. Edits within coalesceMs of the last one merge into it.
  function record(h, snapshot, now) {
    var s = JSON.stringify(snapshot);
    if (h.current === null) { h.current = s; h.lastAt = now; return h; }
    if (s === h.current) return h;
    if (now - h.lastAt > h.coalesceMs || !h.past.length && h.lastAt === 0) {
      h.past.push(h.current);
      if (h.past.length > h.limit) h.past.shift();
    }
    h.current = s;
    h.lastAt = now;
    h.future = [];
    return h;
  }

  function undo(h) {
    if (!h.past.length) return null;
    h.future.push(h.current);
    h.current = h.past.pop();
    h.lastAt = 0;
    return JSON.parse(h.current);
  }

  function redo(h) {
    if (!h.future.length) return null;
    h.past.push(h.current);
    h.current = h.future.pop();
    h.lastAt = 0;
    return JSON.parse(h.current);
  }

  // Reset history to a known state (used after loading or applying a project).
  function reset(h, snapshot) {
    h.past = [];
    h.future = [];
    h.current = JSON.stringify(snapshot);
    h.lastAt = 0;
    return h;
  }

  var api = { create: create, record: record, undo: undo, redo: redo, reset: reset };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.QR = root.QR || {};
  root.QR.history = api;
})(typeof window !== "undefined" ? window : globalThis);
