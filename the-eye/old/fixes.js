// Made by tools/join.mjs (tools/old-copy.mjs) from built/: the copy Safari 12 (iOS 12) can read. Never edit it.
window.DF_OLD_CSS = {"aspect":[[".moodboard-thumb",1,null],[".crop-stage",0.8,null],[".crop-stage.crop-stage-talent",0.8,null],[".sun-remove-photo",1,null],[".ref-board-cover",1,null],[".finals-ref-pick",0.8,null],[".ideas-sheet-strip img",0.8,null],[".shoot-mode-idea-photos img",0.8,null]],"touch":[[".tabbar","none"],[".shot-drag-handle","none"],[".pdf-preview-viewport","auto"],[".crop-stage","none"],["#shootWizard","none"],[".stats-carousel","pan-y"],[".nb","auto"],[".nb.closed","none"],[".nb-crop","none"],[".nb-sticker-stage","none"],[".nb-page-num","none"],["#shootWizard","auto"]],"has":[["df-has-1",":root","#bookOverlay:not([hidden])"],["df-has-2",".journal-entry-card",".journal-entry-heading.pg-off"],["df-has-3","html.booting:not(.update-reloading):not(.fitting)","#bookOverlay:not([hidden])"],["df-has-4","#shootModalOverlay","#shootWizard:not([hidden])"],["df-has-5",".shoot-mode-chips",".shoot-mode-chip:not([hidden])"],["df-has-6",":root","#shootModeOverlay.sm-dark:not([hidden])"],["df-has-7",".opt-label.opt-gap","+.opt-rows"],["df-has-8",".shoot-status-group",".shoot-row:nth-child(2)"],["df-has-9",".shoot-status-group.df-has-8",".shoot-row:nth-child(3)"],["df-has-10",".shoot-status-group",".shoot-row:nth-child(3)"],["df-has-11",".shoot-status-group.df-has-10",".shoot-row:nth-child(4)"]],"containers":["#view-journal .journal-toolbar"]};
// Loaded first in a notebook's old copy (old/, for Safari 12: Starky's iPad mini 3 on iOS 12). Today's browsers never
// load it. It adds the few things the notebooks use that Safari 12 lacks, and does in code what the old stylesheet
// couldn't (tools/old-styles.mjs lists those in window.DF_OLD_CSS, written just before this file):
// - small things like Element.replaceChildren, Blob.arrayBuffer, ResizeObserver and Element.animate;
// - aspect-ratio (Safari 15): the height worked out from the width;
// - :has() (Safari 15.4): a class on each element it's true for;
// - container units (cqw, Safari 16): each container's width as --df-cqw.
// Pointer events are tools/old-pointer.js; the note when something still trips is tools/old-note.js.
// Plain ES2017 on purpose: nothing here is changed on its way into the copy.
(function () {
  var W = window;
  var D = document;
  var CSS_LIST = W.DF_OLD_CSS || { aspect: [], touch: [], has: [], containers: [] };
  var define = function (obj, name, value) {
    if (obj && !(name in obj)) Object.defineProperty(obj, name, { value: value, configurable: true, writable: true });
  };

  // ---- Small things Safari 12 lacks ----
  define(Element.prototype, 'replaceChildren', function () {
    while (this.lastChild) this.removeChild(this.lastChild);
    this.append.apply(this, arguments);
  });
  var readBlob = function (blob, how) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      r[how](blob);
    });
  };
  if (W.Blob) {
    define(Blob.prototype, 'arrayBuffer', function () { return readBlob(this, 'readAsArrayBuffer'); });
    define(Blob.prototype, 'text', function () { return readBlob(this, 'readAsText'); });
  }
  define(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  [Array.prototype, String.prototype].forEach(function (p) {
    define(p, 'at', function (i) { var n = Math.trunc(i) || 0; if (n < 0) n += this.length; return this[n]; });
  });
  define(String.prototype, 'matchAll', function (re) {
    var r = new RegExp(re.source, re.flags.indexOf('g') < 0 ? re.flags + 'g' : re.flags);
    var s = String(this);
    var all = [];
    for (var m = r.exec(s); m; m = r.exec(s)) { all.push(m); if (m[0] === '') r.lastIndex += 1; }
    return all[Symbol.iterator]();
  });
  if (W.crypto && crypto.getRandomValues) {
    define(crypto, 'randomUUID', function () {
      var b = crypto.getRandomValues(new Uint8Array(16));
      b[6] = (b[6] & 15) | 64;
      b[8] = (b[8] & 63) | 128;
      var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
      return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    });
  }
  if (!('maxTouchPoints' in navigator)) Object.defineProperty(navigator, 'maxTouchPoints', { get: function () { return 'ontouchstart' in W ? 5 : 0; } });
  if (navigator.share) define(navigator, 'canShare', function (data) { return !(data && data.files && data.files.length); });
  var mql = W.matchMedia && Object.getPrototypeOf(W.matchMedia('all'));
  if (mql && !mql.addEventListener) {
    mql.addEventListener = function (type, fn) { if (type === 'change') this.addListener(fn); };
    mql.removeEventListener = function (type, fn) { if (type === 'change') this.removeListener(fn); };
  }

  // ---- el.animate() (Safari 13.1), from a CSS transition between the first and last frames ----
  var hyphen = function (p) { return p.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }); };
  define(Element.prototype, 'animate', function (frames, opts) {
    var el = this;
    var o = typeof opts === 'number' ? { duration: opts } : (opts || {});
    var list = Array.isArray(frames) ? frames : [];
    if (!Array.isArray(frames) && frames) {
      var first0 = {};
      var last0 = {};
      Object.keys(frames).forEach(function (k) { var v = [].concat(frames[k]); first0[k] = v[0]; last0[k] = v[v.length - 1]; });
      list = [first0, last0];
    }
    var skip = { offset: 1, easing: 1, composite: 1 };
    var first = list[0] || {};
    var last = list[list.length - 1] || {};
    var props = Object.keys(first).concat(Object.keys(last)).filter(function (p, i, a) { return !skip[p] && a.indexOf(p) === i; });
    var before = {};
    props.forEach(function (p) { before[p] = el.style[p]; });
    var transition = el.style.transition;
    var dur = Number(o.duration) || 0;
    var delay = Number(o.delay) || 0;
    var keep = o.fill === 'forwards' || o.fill === 'both';
    var resolve;
    var reject;
    var hooks = { finish: [], cancel: [] };
    var anim = { playState: 'running', onfinish: null, oncancel: null };
    anim.finished = new Promise(function (y, n) { resolve = y; reject = n; });
    anim.finished.catch(function () {});
    var set = function (frame) { props.forEach(function (p) { if (p in frame) el.style[p] = frame[p]; }); };
    var end = function (state) {
      if (anim.playState !== 'running') return;
      clearTimeout(timer);
      anim.playState = state;
      el.style.transition = transition;
      if (state === 'idle' || !keep) props.forEach(function (p) { el.style[p] = before[p]; });
      var ev = { type: state === 'idle' ? 'cancel' : 'finish', target: anim };
      if (state === 'idle') reject(new Error('AbortError')); else resolve(anim);
      var own = state === 'idle' ? anim.oncancel : anim.onfinish;
      if (own) own.call(anim, ev);
      hooks[ev.type].forEach(function (f) { f.call(anim, ev); });
    };
    anim.finish = function () { end('finished'); };
    anim.cancel = function () { end('idle'); };
    anim.addEventListener = function (t, f) { if (hooks[t]) hooks[t].push(f); };
    anim.removeEventListener = function (t, f) { if (hooks[t]) hooks[t] = hooks[t].filter(function (g) { return g !== f; }); };
    anim.pause = anim.play = anim.reverse = function () {};
    anim.commitStyles = function () { set(last); before = {}; props.forEach(function (p) { before[p] = el.style[p]; }); };
    el.style.transition = 'none';
    set(first);
    void el.offsetWidth;
    el.style.transition = props.map(function (p) { return hyphen(p) + ' ' + dur + 'ms ' + (o.easing || 'linear') + ' ' + delay + 'ms'; }).join(',');
    set(last);
    var timer = setTimeout(anim.finish, dur + delay + 20);
    return anim;
  });

  // ---- ResizeObserver (Safari 13.1): sizes checked when the window or the page changes ----
  var watchers = [];
  var checkSizes = function () {
    watchers.forEach(function (w) {
      var changed = [];
      w.els.forEach(function (it) {
        var r = it.el.getBoundingClientRect();
        if (r.width === it.w && r.height === it.h) return;
        it.w = r.width;
        it.h = r.height;
        var box = [{ inlineSize: r.width, blockSize: r.height }];
        changed.push({ target: it.el, contentRect: { x: 0, y: 0, top: 0, left: 0, width: r.width, height: r.height, right: r.width, bottom: r.height }, borderBoxSize: box, contentBoxSize: box });
      });
      if (changed.length) w.cb(changed, w.self);
    });
  };
  if (!W.ResizeObserver) {
    W.ResizeObserver = function (cb) { this._w = { cb: cb, els: [], self: this }; watchers.push(this._w); };
    W.ResizeObserver.prototype.observe = function (el) { this._w.els.push({ el: el, w: -1, h: -1 }); soon(); };
    W.ResizeObserver.prototype.unobserve = function (el) { this._w.els = this._w.els.filter(function (it) { return it.el !== el; }); };
    W.ResizeObserver.prototype.disconnect = function () { this._w.els = []; };
  }

  // ---- What the stylesheet couldn't say: aspect-ratio and :has() ----
  var matches = function (el, sel) { try { return el.matches(sel); } catch (e) { return false; } };
  var all = function (root, sel) { try { return Array.prototype.slice.call(root.querySelectorAll(sel)); } catch (e) { return []; } };
  var sized = [];
  var fitAspect = function () {
    var want = new Map();
    CSS_LIST.aspect.forEach(function (a) {
      if (a[2] && !W.matchMedia(a[2]).matches) return;
      all(D, a[0]).forEach(function (el) { want.set(el, a[1]); });
    });
    sized.forEach(function (el) { if (!want.has(el)) el.style.height = ''; });
    sized = [];
    want.forEach(function (ratio, el) {
      var w = el.getBoundingClientRect().width;
      if (!w) return;
      el.style.height = (w / ratio) + 'px';
      sized.push(el);
    });
  };
  var hasNow = function (el, arg) {
    return arg.split(/,(?![^(]*\))/).some(function (part) {
      var p = part.trim();
      if (p.charAt(0) === '+') { var n = el.nextElementSibling; return !!n && matches(n, p.slice(1).trim()); }
      if (p.charAt(0) === '~') { for (var s = el.nextElementSibling; s; s = s.nextElementSibling) if (matches(s, p.slice(1).trim())) return true; return false; }
      try { return !!el.querySelector(p.charAt(0) === '>' ? ':scope ' + p : p); } catch (e) { return false; }
    });
  };
  var fitHas = function () {
    CSS_LIST.has.forEach(function (h) {
      all(D, '.' + h[0]).forEach(function (el) { if (!matches(el, h[1]) || !hasNow(el, h[2])) el.classList.remove(h[0]); });
      // Only a real change: adding a class it has would still count as a change and wake this again, every frame.
      all(D, h[1]).forEach(function (el) { if (!el.classList.contains(h[0]) && hasNow(el, h[2])) el.classList.add(h[0]); });
    });
  };
  // Container units (cqw, Safari 16): each container's width, a hundredth of it, as --df-cqw for the old stylesheet.
  var fitContainers = function () {
    (CSS_LIST.containers || []).forEach(function (sel) {
      all(D, sel).forEach(function (el) {
        var w = el.getBoundingClientRect().width / 100 + 'px';
        if (el.style.getPropertyValue('--df-cqw') !== w) el.style.setProperty('--df-cqw', w);
      });
    });
  };
  var queued = false;
  function soon() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; fitHas(); fitContainers(); fitAspect(); checkSizes(); });
  }
  W.DFOld = { soon: soon, fitAspect: fitAspect, fitHas: fitHas, fitContainers: fitContainers, hasNow: hasNow };
  var start = function () {
    new MutationObserver(soon).observe(D.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
    soon();
  };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
  W.addEventListener('resize', soon);
  W.addEventListener('orientationchange', soon);
  W.addEventListener('load', soon);
  D.addEventListener('transitionend', soon, true);
})();

// Pointer events for Safari 12 (they came in Safari 13), in a notebook's old copy only (old/, Starky's iPad mini 3).
// Every drag in the notebooks listens for pointerdown, pointermove and pointerup; here each finger (and the mouse)
// sends them, as today's Safari would:
// - a finger's events go to the element it touched first (or to the one that took it with setPointerCapture);
// - where the stylesheet says touch-action: none, the page doesn't scroll under the finger; pan-y lets it scroll up
//   and down only, pan-x across only (the list is in window.DF_OLD_CSS.touch, from tools/old-styles.mjs);
// - anywhere else, once the finger moves far enough to scroll the page, the drag gets pointercancel and the page
//   scrolls, as it does today.
// A tap still sends its click as before. Plain ES2017: nothing here is changed on its way into the copy.
(function () {
  var W = window;
  var D = document;
  if (W.PointerEvent) return;
  var RULES = (W.DF_OLD_CSS && W.DF_OLD_CSS.touch) || [];
  var SLOP = 8; // how far a finger moves before the page would start to scroll
  var captured = {}; // pointerId -> element
  var fingers = {}; // touch identifier -> { id, target, x, y, action, gone, owned }
  var lastTouch = 0;
  var nextId = 2; // 1 is the mouse
  var mouseDown = false;

  // What a finger may do where it touched: the nearest element the stylesheet gives a touch-action.
  var actionAt = function (el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      var found = null;
      for (var i = 0; i < RULES.length; i += 1) {
        try { if (e.matches(RULES[i][0])) found = RULES[i][1]; } catch (err) { /* a selector Safari 12 can't read */ }
      }
      if (found) return found;
    }
    return 'auto';
  };
  W.DFOldPointer = { actionAt: actionAt };

  var send = function (type, target, src, id, kind, primary, buttons, bubbles) {
    if (!target) return null;
    var ev = new MouseEvent(type, {
      bubbles: bubbles !== false, cancelable: true, view: W, detail: 0,
      screenX: src.screenX, screenY: src.screenY, clientX: src.clientX, clientY: src.clientY,
      ctrlKey: !!src.ctrlKey, altKey: !!src.altKey, shiftKey: !!src.shiftKey, metaKey: !!src.metaKey,
      button: type === 'pointermove' ? -1 : 0, buttons: buttons,
    });
    var props = { pointerId: id, pointerType: kind, isPrimary: primary, width: 1, height: 1, pressure: buttons ? 0.5 : 0, tiltX: 0, tiltY: 0, twist: 0 };
    Object.keys(props).forEach(function (k) { Object.defineProperty(ev, k, { value: props[k] }); });
    ev.getCoalescedEvents = function () { return [ev]; };
    target.dispatchEvent(ev);
    return ev;
  };
  var where = function (f, t) { return captured[f.id] || (f.released ? D.elementFromPoint(t.clientX, t.clientY) : f.target); };
  var primaryId = function () { var ids = Object.keys(fingers).map(function (k) { return fingers[k].id; }); return ids.length ? Math.min.apply(Math, ids) : 0; };
  var finish = function (f, type, t) {
    var to = where(f, t);
    send(type, to, t, f.id, 'touch', f.id === primaryId(), 0);
    send('pointerout', to, t, f.id, 'touch', false, 0);
    send('pointerleave', to, t, f.id, 'touch', false, 0, false);
    delete captured[f.id];
  };

  D.addEventListener('touchstart', function (e) {
    lastTouch = Date.now();
    Array.prototype.forEach.call(e.changedTouches, function (t) {
      var f = { id: nextId, target: t.target, x: t.clientX, y: t.clientY, action: actionAt(t.target), gone: false, owned: false };
      nextId += 1;
      fingers[t.identifier] = f;
      send('pointerover', f.target, t, f.id, 'touch', false, 1);
      send('pointerenter', f.target, t, f.id, 'touch', false, 1, false);
      send('pointerdown', f.target, t, f.id, 'touch', f.id === primaryId(), 1);
    });
  }, { capture: true, passive: true });

  W.addEventListener('touchmove', function (e) {
    lastTouch = Date.now();
    Array.prototype.forEach.call(e.changedTouches, function (t) {
      var f = fingers[t.identifier];
      if (!f || f.gone) return;
      var dx = Math.abs(t.clientX - f.x);
      var dy = Math.abs(t.clientY - f.y);
      if (!f.owned && (dx > SLOP || dy > SLOP)) {
        var mine = f.action === 'none' || (f.action === 'pan-y' && dx > dy) || (f.action === 'pan-x' && dy > dx);
        if (!mine && !e.defaultPrevented) {
          f.gone = true; // the page scrolls: the drag is called off, as today's Safari does
          finish(f, 'pointercancel', t);
          return;
        }
        f.owned = true;
      }
      if (f.owned || f.action === 'none') { if (e.cancelable) e.preventDefault(); }
      send('pointermove', where(f, t), t, f.id, 'touch', f.id === primaryId(), 1);
    });
  }, { passive: false });

  var ended = function (type) {
    return function (e) {
      lastTouch = Date.now();
      Array.prototype.forEach.call(e.changedTouches, function (t) {
        var f = fingers[t.identifier];
        delete fingers[t.identifier];
        if (f && !f.gone) finish(f, type, t);
      });
    };
  };
  D.addEventListener('touchend', ended('pointerup'), { capture: true, passive: true });
  D.addEventListener('touchcancel', ended('pointercancel'), { capture: true, passive: true });

  // The mouse (a Mac's Safari 12, or a mouse on the iPad), skipping the mouse events a tap sends after the touch.
  var fromTouch = function () { return Date.now() - lastTouch < 800; };
  D.addEventListener('mousedown', function (e) {
    if (fromTouch()) return;
    mouseDown = true;
    send('pointerdown', e.target, e, 1, 'mouse', true, e.buttons || 1);
  }, true);
  D.addEventListener('mousemove', function (e) {
    if (fromTouch()) return;
    send('pointermove', captured[1] || e.target, e, 1, 'mouse', true, mouseDown ? (e.buttons || 1) : 0);
  }, true);
  D.addEventListener('mouseup', function (e) {
    if (fromTouch()) return;
    mouseDown = false;
    send('pointerup', captured[1] || e.target, e, 1, 'mouse', true, 0);
    delete captured[1];
  }, true);

  var proto = Element.prototype;
  proto.setPointerCapture = function (id) { captured[id] = this; };
  proto.releasePointerCapture = function (id) {
    if (captured[id] !== this) return;
    delete captured[id];
    Object.keys(fingers).forEach(function (k) { if (fingers[k].id === id) fingers[k].released = true; });
  };
  proto.hasPointerCapture = function (id) { return captured[id] === this; };
})();

// The last of a notebook's old copy's fixes (old/fixes.js, for Safari 12 on Starky's iPad mini 3): if the copy still
// trips, it says what on the page, since iOS 12 has no console to look in, so he can send a picture of it. Today's
// files never start in the copy (the switch in each index.html stops them), so only errors in old/ count.
(function () {
  var said = false;
  var say = function (why) {
    if (said || !document.body) return;
    said = true;
    var box = document.createElement('p');
    box.className = 'df-old-note';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483647;margin:0;padding:12px 14px;'
      + 'background:#fff;border:1px solid #1F1F1C;border-radius:10px;font:15px/1.4 -apple-system,sans-serif;color:#1F1F1C;visibility:visible';
    box.textContent = 'Documenting Fictions tripped on this iPad: ' + why;
    document.body.appendChild(box);
  };
  window.addEventListener('error', function (e) {
    if (String(e.filename || '').indexOf('/old/') >= 0) say((e.message || 'something in old/') + ' (' + String(e.filename).split('/').slice(-2).join('/') + ':' + e.lineno + ')');
  });
})();
