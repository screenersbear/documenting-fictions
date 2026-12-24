// contact-sheet/components/stay-in-layout.js: a swipe through the browser's
// history doesn't leave a layout, a button does.
// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { stayInLayout, startsAtEdge } from '../../../contact-sheet/components/stay-in-layout.js';

// A window with a history of its own: entries, and where it is among them.
function fakeWindow(hash, state = null) {
  const entries = [{ hash, state }];
  let i = 0;
  const heard = {};
  const win = {
    innerWidth: 390,
    entries,
    location: { get hash() { return entries[i].hash; } },
    document: { addEventListener: (type, fn, how) => { heard[type] = { fn, how }; } },
    history: {
      get state() { return entries[i].state; },
      replaceState(s, _t, url) { entries[i] = { hash: url || entries[i].hash, state: s }; },
      pushState(s, _t, url) { entries.splice(i + 1, Infinity, { hash: url, state: s }); i += 1; },
      go: vi.fn((n) => { i += n; }),
    },
    heard,
    open(url) { entries.splice(i + 1, Infinity, { hash: url, state: null }); i += 1; },
    swipe(n) { i += n; },
    tap() { heard.click.fn(); },
  };
  return win;
}

describe('stayInLayout: moved()', () => {
  let win; let stay;
  beforeEach(() => {
    win = fakeWindow('#/contents');
    stay = stayInLayout(win);
  });

  it('draws a page opened by a button, and numbers it', () => {
    win.open('#/edit/a');
    expect(stay.moved()).toBe(true);
    expect(win.entries.map((e) => e.state)).toEqual([{ dfPlace: 0 }, { dfPlace: 1 }]);
  });

  it('goes back to the layout after a swipe out of it, without drawing it again', () => {
    win.open('#/edit/a');
    stay.moved();
    win.swipe(-1);
    expect(stay.moved()).toBe(false);
    expect(win.history.go).toHaveBeenCalledWith(1);
    expect(win.location.hash).toBe('#/edit/a');
    expect(stay.moved()).toBe(false);
    expect(win.history.go).toHaveBeenCalledTimes(1);
  });

  it('holds swipe after swipe, several pages at once, and forward', () => {
    win.open('#/incoming'); stay.moved();
    win.open('#/edit/a'); stay.moved();
    win.open('#/contents'); stay.moved();
    win.swipe(-1);
    expect(stay.moved()).toBe(true); // from the home page a swipe is fine
    win.swipe(1);
    expect(stay.moved()).toBe(false);
    expect(win.history.go).toHaveBeenLastCalledWith(-1);
    stay.moved();
    win.swipe(-2);
    expect(stay.moved()).toBe(false);
    expect(win.history.go).toHaveBeenLastCalledWith(2);
    expect(win.location.hash).toBe('#/edit/a');
  });

  it('lets the Back button leave, which opens the home page as a new one', () => {
    win.open('#/edit/a'); stay.moved();
    win.open('#/contents');
    expect(stay.moved()).toBe(true);
    expect(win.history.go).not.toHaveBeenCalled();
  });

  it('lets a swipe go between the home page and Incoming', () => {
    win.open('#/incoming'); stay.moved();
    win.swipe(-1);
    expect(stay.moved()).toBe(true);
    expect(win.history.go).not.toHaveBeenCalled();
  });
});

describe('stayInLayout: starting', () => {
  it('keeps the number and the rest of the state after a reload', () => {
    const win = fakeWindow('#/edit/a', { dfPlace: 4, other: 'x' });
    const stay = stayInLayout(win);
    expect(win.history.state).toEqual({ dfPlace: 4, other: 'x' });
    win.open('#/contents');
    stay.moved();
    expect(win.history.state).toEqual({ dfPlace: 5 });
  });

  it('numbers a first page without losing its state', () => {
    const win = fakeWindow('', { other: 'x' });
    stayInLayout(win);
    expect(win.history.state).toEqual({ dfPlace: 0, other: 'x' });
  });

  it('puts the home page behind a layout opened straight away, on the first tap only', () => {
    const win = fakeWindow('#/edit/a');
    const stay = stayInLayout(win);
    expect(win.entries).toHaveLength(1);
    win.tap();
    win.tap();
    expect(win.heard.click.how).toBe(true);
    expect(win.entries).toEqual([
      { hash: '#/contents', state: { dfPlace: 0 } },
      { hash: '#/edit/a', state: { dfPlace: 1 } },
    ]);
    win.swipe(-1);
    expect(stay.moved()).toBe(false);
    expect(win.location.hash).toBe('#/edit/a');
  });

  it('puts nothing behind the home page, or a layout opened from it', () => {
    const win = fakeWindow('#/contents');
    const stay = stayInLayout(win);
    win.tap();
    expect(win.entries).toHaveLength(1);
    win.open('#/edit/a'); stay.moved();
    win.tap();
    expect(win.entries).toHaveLength(2);
  });
});

describe('the edge of the screen', () => {
  const at = (html) => { document.body.innerHTML = html; return document.body.querySelector('.t'); };
  const plain = () => at('<div class="t"></div>');

  it('startsAtEdge: near either side, not between', () => {
    expect([0, 30, 31, 195, 359, 360, 390].map((x) => startsAtEdge(x, 390, plain()))).toEqual([true, true, false, false, false, true, true]);
  });

  it.each(['<button><i class="t"></i></button>', '<a class="t"></a>', '<input class="t">', '<textarea class="t"></textarea>', '<select class="t"></select>', '<label class="t"></label>', '<div data-tray><i class="t"></i></div>'])('startsAtEdge: leaves %s its touch', (html) => {
    expect(startsAtEdge(5, 390, at(html))).toBe(false);
  });

  const touch = (win, over = {}) => {
    const e = { cancelable: true, touches: [{ clientX: 5 }], target: plain(), preventDefault: vi.fn(), ...over };
    win.heard.touchstart.fn(e);
    return e.preventDefault.mock.calls.length;
  };

  it('stops the swipe in a layout, for one finger at the edge', () => {
    const win = fakeWindow('#/edit/a');
    stayInLayout(win);
    expect(win.heard.touchstart.how).toEqual({ passive: false });
    expect(touch(win)).toBe(1);
    expect(touch(win, { touches: [{ clientX: 200 }] })).toBe(0);
    expect(touch(win, { touches: [{ clientX: 5 }, { clientX: 200 }] })).toBe(0);
    expect(touch(win, { cancelable: false })).toBe(0);
  });

  it('leaves the home page alone', () => {
    const win = fakeWindow('#/contents');
    stayInLayout(win);
    expect(touch(win)).toBe(0);
  });
});
