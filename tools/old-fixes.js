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
