// shared/data/edge-pull.js: a drag that would only pull the page or a list
// past its end is held still (Starky, 29 Nov: pulling down pulled the band
// away from the top). window.DFEdgePull. Pages and documents here are made
// up, so every size and style is the test's own.
import { describe, it, expect, beforeAll } from 'vitest';

let E;
beforeAll(async () => {
  await import('../../../shared/data/edge-pull.js');
  E = window.DFEdgePull;
});

// A made-up element: its style, sizes and parent.
const box = ({ parent = null, style = {}, sh = 100, ch = 100, sw = 100, cw = 100, top = 0 } = {}) => ({
  nodeType: 1, parentElement: parent, style: { overflowX: 'visible', overflowY: 'visible', touchAction: 'auto', ...style },
  scrollHeight: sh, clientHeight: ch, scrollWidth: sw, clientWidth: cw, scrollTop: top,
});
// A made-up document: html, body and the page that scrolls.
function makeDoc({ page = null, html = {}, body = {}, scale } = {}) {
  const documentElement = box({ style: html });
  const bodyEl = box({ parent: documentElement, style: body });
  const listeners = {};
  const doc = {
    documentElement, body: bodyEl, scrollingElement: page,
    defaultView: { getComputedStyle: (e) => e.style, visualViewport: scale === undefined ? undefined : { scale } },
    addEventListener: (type, fn, opts) => { listeners[type] = { fn, opts }; },
  };
  return { doc, listeners };
}
const tall = (top = 0) => box({ sh: 1000, ch: 500, top });

describe('scrollerOf', () => {
  it('finds the nearest box that scrolls up and down', () => {
    const { doc } = makeDoc();
    const list = box({ parent: doc.body, style: { overflowY: 'auto' }, sh: 900, ch: 400 });
    const inner = box({ parent: list });
    expect(E.scrollerOf(inner, doc)).toBe(list);
    const scroll = box({ parent: doc.body, style: { overflowY: 'scroll' }, sh: 900, ch: 400 });
    expect(E.scrollerOf(scroll, doc)).toBe(scroll);
  });
  it('passes over a box that could scroll but has nothing more to show', () => {
    const { doc } = makeDoc();
    const outer = box({ parent: doc.body, style: { overflowY: 'auto' }, sh: 900, ch: 400 });
    const short = box({ parent: outer, style: { overflowY: 'auto' }, sh: 401, ch: 400 });
    expect(E.scrollerOf(short, doc)).toBe(outer);
    const justOver = box({ parent: outer, style: { overflowY: 'auto' }, sh: 402, ch: 400 });
    expect(E.scrollerOf(justOver, doc)).toBe(justOver);
  });
  it('passes over a box that clips or shows everything', () => {
    const { doc } = makeDoc();
    const hidden = box({ parent: doc.body, style: { overflowY: 'hidden' }, sh: 900, ch: 400 });
    expect(E.scrollerOf(hidden, doc)).toBe(null);
  });
  it('leaves a box that takes its own touches', () => {
    const { doc } = makeDoc();
    const list = box({ parent: doc.body, style: { overflowY: 'auto' }, sh: 900, ch: 400 });
    const canvas = box({ parent: list, style: { touchAction: 'none' } });
    expect(E.scrollerOf(canvas, doc)).toBe(E.LEAVE);
  });
  it('leaves a row that scrolls sideways, but not one with nothing more to show', () => {
    const { doc } = makeDoc();
    const list = box({ parent: doc.body, style: { overflowY: 'auto' }, sh: 900, ch: 400 });
    const row = box({ parent: list, style: { overflowX: 'auto', overflowY: 'hidden' }, sw: 800, cw: 390 });
    expect(E.scrollerOf(box({ parent: row }), doc)).toBe(E.LEAVE);
    const fits = box({ parent: list, style: { overflowX: 'scroll', overflowY: 'hidden' }, sw: 391, cw: 390 });
    expect(E.scrollerOf(fits, doc)).toBe(list);
    const wider = box({ parent: list, style: { overflowX: 'scroll' }, sw: 392, cw: 390 });
    expect(E.scrollerOf(wider, doc)).toBe(E.LEAVE);
  });
  it('is the page when nothing on the way scrolls but the page can', () => {
    const page = tall();
    const { doc } = makeDoc({ page });
    expect(E.scrollerOf(box({ parent: doc.body }), doc)).toBe(page);
    expect(E.scrollerOf(doc.body, doc)).toBe(page);
    expect(E.scrollerOf(doc.documentElement, doc)).toBe(page);
  });
  it('is nothing when the page fits or html or the body clips it', () => {
    expect(E.scrollerOf(null, makeDoc().doc)).toBe(null);
    const fits = makeDoc({ page: box({ sh: 501, ch: 500 }) }).doc;
    expect(E.scrollerOf(fits.body, fits)).toBe(null);
    const over = makeDoc({ page: box({ sh: 502, ch: 500 }) }).doc;
    expect(E.scrollerOf(over.body, over)).toBe(over.scrollingElement);
    for (const clip of ['hidden', 'clip']) {
      const a = makeDoc({ page: tall(), html: { overflowY: clip } }).doc;
      expect(E.scrollerOf(a.body, a)).toBe(null);
      const b = makeDoc({ page: tall(), body: { overflowY: clip } }).doc;
      expect(E.scrollerOf(b.body, b)).toBe(null);
    }
    const noBody = makeDoc({ page: tall() }).doc;
    noBody.body = null;
    expect(E.scrollerOf(null, noBody)).toBe(noBody.scrollingElement);
  });
  it('starts from the page for something that is not an element', () => {
    const page = tall();
    const { doc } = makeDoc({ page });
    expect(E.scrollerOf({ nodeType: 3, parentElement: box({ parent: doc.body, style: { overflowY: 'auto' }, sh: 900, ch: 1 }) }, doc)).toBe(page);
  });
});

describe('pullsPastEnd', () => {
  it('never holds a drag that is someone else\'s, or a sideways one', () => {
    expect(E.pullsPastEnd(0, 40, E.LEAVE)).toBe(false);
    expect(E.pullsPastEnd(30, 20, null)).toBe(false);
    expect(E.pullsPastEnd(-30, 20, null)).toBe(false);
    expect(E.pullsPastEnd(20, 20, null)).toBe(false);
    expect(E.pullsPastEnd(19, 20, null)).toBe(true);
  });
  it('holds any up or down drag where nothing can scroll', () => {
    expect(E.pullsPastEnd(0, 40, null)).toBe(true);
    expect(E.pullsPastEnd(0, -40, null)).toBe(true);
  });
  it('holds a pull down at the top, not once there is room above', () => {
    expect(E.pullsPastEnd(0, 40, tall(0))).toBe(true);
    expect(E.pullsPastEnd(0, 40, tall(-3))).toBe(true);
    expect(E.pullsPastEnd(0, 40, tall(1))).toBe(false);
    expect(E.pullsPastEnd(0, 40, tall(250))).toBe(false);
  });
  it('holds a pull up at the bottom, not while there is room below', () => {
    expect(E.pullsPastEnd(0, -40, tall(500))).toBe(true);
    expect(E.pullsPastEnd(0, -40, tall(499))).toBe(true);
    expect(E.pullsPastEnd(0, -40, tall(498))).toBe(false);
    expect(E.pullsPastEnd(0, -40, tall(0))).toBe(false);
  });
});

describe('holdEnds', () => {
  // A drag on doc: touchstart, then each move; whether each move was held.
  function drag(listeners, target, points, { cancelable = true, startTouches } = {}) {
    const [first, ...moves] = points;
    listeners.touchstart.fn({ touches: startTouches === undefined ? [{ clientX: first[0], clientY: first[1] }] : startTouches, target });
    return moves.map((p) => {
      let held = false;
      const touches = p === 'none' ? undefined : Array.isArray(p[0]) ? p.map(([x, y]) => ({ clientX: x, clientY: y })) : [{ clientX: p[0], clientY: p[1] }];
      listeners.touchmove.fn({ touches, cancelable, preventDefault: () => { held = true; } });
      return held;
    });
  }
  const setup = (opts) => {
    const made = makeDoc(opts);
    E.holdEnds(made.doc);
    return made;
  };

  it('listens without slowing scrolling down where it can', () => {
    const { listeners } = setup();
    expect(listeners.touchstart.opts).toEqual({ passive: true });
    expect(listeners.touchmove.opts).toEqual({ passive: false });
  });
  it('holds a pull down where nothing scrolls, and decides once per drag', () => {
    const { doc, listeners } = setup();
    const band = box({ parent: doc.body });
    expect(drag(listeners, band, [[100, 60], [100, 90], [100, 120]])).toEqual([true, false]);
  });
  it('lets a list scroll back up, and holds it at its top', () => {
    const { doc, listeners } = setup();
    const list = box({ parent: doc.body, style: { overflowY: 'auto' }, sh: 900, ch: 400, top: 120 });
    expect(drag(listeners, box({ parent: list }), [[100, 300], [100, 340]])).toEqual([false]);
    list.scrollTop = 0;
    expect(drag(listeners, box({ parent: list }), [[100, 300], [100, 340]])).toEqual([true]);
  });
  it('waits for the finger to really move', () => {
    const { doc, listeners } = setup();
    expect(drag(listeners, box({ parent: doc.body }), [[100, 60], [100, 60], [100, 61]])).toEqual([false, true]);
    expect(drag(listeners, box({ parent: doc.body }), [[100, 60], [101, 60], [100, 120]])).toEqual([false, false]);
  });
  it('leaves sideways drags, two fingers and drags that cannot be held', () => {
    const { doc, listeners } = setup();
    const band = box({ parent: doc.body });
    expect(drag(listeners, band, [[100, 60], [160, 70]])).toEqual([false]);
    expect(drag(listeners, band, [[100, 60], [100, 120]], { cancelable: false })).toEqual([false]);
    expect(drag(listeners, band, [[100, 60], [[100, 120], [200, 120]], [100, 160]])).toEqual([false, false]);
    expect(drag(listeners, band, [[100, 60], 'none', [100, 160]])).toEqual([false, false]);
    const two = [{ clientX: 1, clientY: 1 }, { clientX: 2, clientY: 2 }];
    expect(drag(listeners, band, [[100, 60], [100, 120]], { startTouches: two })).toEqual([false]);
    expect(drag(listeners, band, [[100, 60], [100, 120]], { startTouches: null })).toEqual([false]);
  });
  it('ignores a move with no drag begun', () => {
    const { listeners } = setup();
    let held = false;
    listeners.touchmove.fn({ touches: [{ clientX: 1, clientY: 9 }], cancelable: true, preventDefault: () => { held = true; } });
    expect(held).toBe(false);
  });
  it('leaves typing alone', () => {
    const { doc, listeners } = setup();
    const field = { ...box({ parent: doc.body }), closest: (sel) => (sel.includes('textarea') ? {} : null) };
    expect(drag(listeners, field, [[100, 60], [100, 120]])).toEqual([false]);
    const button = { ...box({ parent: doc.body }), closest: () => null };
    expect(drag(listeners, button, [[100, 60], [100, 120]])).toEqual([true]);
  });
  it('leaves a zoomed-in page free to move', () => {
    const zoomed = setup({ scale: 1.02 });
    expect(drag(zoomed.listeners, box({ parent: zoomed.doc.body }), [[100, 60], [100, 120]])).toEqual([false]);
    const barely = setup({ scale: 1.01 });
    expect(drag(barely.listeners, box({ parent: barely.doc.body }), [[100, 60], [100, 120]])).toEqual([true]);
  });
  it('is watching the page it was loaded in', () => {
    expect(typeof E.holdEnds).toBe('function');
    const ev = new Event('touchmove', { cancelable: true });
    document.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });
});
