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
