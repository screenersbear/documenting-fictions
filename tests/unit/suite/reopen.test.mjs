// data/reopen.js: back within 45 minutes the app opens straight into the
// notebook you had open; away longer, it opens on the shelf with that notebook
// in front (Starky, 17 Dec). The time is kept in localStorage, on the device.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const MIN = 60 * 1000;
const NOW = Date.UTC(2026, 11, 17, 0, 30); // 17 Dec, 00:30 UTC

async function load() {
  vi.resetModules();
  delete window.DFReopen;
  await import('../../../data/reopen.js');
  return window.DFReopen;
}
let R;
beforeEach(async () => { localStorage.clear(); delete window.DF_SUITE; R = await load(); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); delete window.DF_SUITE; });

const left = (minsAgo, now = NOW) => localStorage.setItem('df-suite-left', String(now - minsAgo * MIN));
const raw = () => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
// A store that can't be read or written (private mode, storage switched off).
const broken = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };

describe('awayLong', () => {
  it('is 45 minutes', () => { expect(R.AWAY_MS).toBe(45 * MIN); });
  it('is false under 45 minutes', () => {
    expect(R.awayLong(String(NOW - 44 * MIN), NOW)).toBe(false);
    expect(R.awayLong(String(NOW - (45 * MIN - 1)), NOW)).toBe(false);
  });
  it('is true at exactly 45 minutes and after', () => {
    expect(R.awayLong(String(NOW - 45 * MIN), NOW)).toBe(true);
    expect(R.awayLong(String(NOW - 3 * 24 * 60 * MIN), NOW)).toBe(true);
  });
  it('is false just now (zero)', () => { expect(R.awayLong(String(NOW), NOW)).toBe(false); });
  it('counts across midnight and the end of a month', () => {
    const newYear = Date.UTC(2027, 0, 1, 0, 20);
    expect(R.awayLong(String(Date.UTC(2026, 11, 31, 23, 40)), newYear)).toBe(false); // 40 min
    expect(R.awayLong(String(Date.UTC(2026, 11, 31, 23, 30)), newYear)).toBe(true); // 50 min
  });
  it('treats no time, an empty one or nonsense as just now', () => {
    expect(R.awayLong(null, NOW)).toBe(false);
    expect(R.awayLong(undefined, NOW)).toBe(false);
    expect(R.awayLong('', NOW)).toBe(false);
    expect(R.awayLong('soon', NOW)).toBe(false);
    expect(R.awayLong('Infinity', NOW)).toBe(false);
  });
  it('treats a clock put back (a time in the future) as just now', () => {
    expect(R.awayLong(String(NOW + 2 * 60 * MIN), NOW)).toBe(false);
  });
});

describe('markLeft and cameBack', () => {
  it('keeps the time it was put away', () => {
    R.markLeft(localStorage, NOW);
    expect(localStorage.getItem('df-suite-left')).toBe(String(NOW));
  });
  it('says how long, then forgets the time', () => {
    left(50);
    expect(R.cameBack(localStorage, NOW)).toBe(true);
    expect(localStorage.getItem('df-suite-left')).toBe(null);
    expect(R.cameBack(localStorage, NOW + 60 * MIN)).toBe(false); // nothing kept now
  });
  it('a short time away is not long', () => {
    left(10);
    expect(R.cameBack(localStorage, NOW)).toBe(false);
    expect(localStorage.getItem('df-suite-left')).toBe(null);
  });
  it('keeps nothing else', () => {
    R.markLeft(localStorage, NOW);
    expect(Object.keys(localStorage)).toEqual(['df-suite-left']);
  });
  it('a store that fails is not long and throws nothing', () => {
    expect(() => R.markLeft(broken, NOW)).not.toThrow();
    expect(R.cameBack(broken, NOW)).toBe(false);
  });
});

describe('putInFront', () => {
  it('puts the notebook in front on the shelf and first in Spread', () => {
    localStorage.setItem('df-suite-recent', JSON.stringify(['rounds', 'ref', 'the-eye']));
    R.putInFront(localStorage, 'the-eye');
    expect(localStorage.getItem('df-suite-front')).toBe('1');
    expect(JSON.parse(localStorage.getItem('df-suite-recent'))).toEqual(['the-eye', 'rounds', 'ref']);
  });
  it('works with nothing kept yet, for each of the four', () => {
    R.IDS.forEach((id, i) => {
      localStorage.clear();
      R.putInFront(localStorage, id);
      expect(raw()).toEqual({ 'df-suite-front': String(i), 'df-suite-recent': JSON.stringify([id]) });
    });
  });
  it('mends a broken or odd list, keeping only names', () => {
    localStorage.setItem('df-suite-recent', '{oops');
    R.putInFront(localStorage, 'rounds');
    expect(localStorage.getItem('df-suite-recent')).toBe('["rounds"]');
    localStorage.setItem('df-suite-recent', '{"a":1}');
    R.putInFront(localStorage, 'ref');
    expect(localStorage.getItem('df-suite-recent')).toBe('["ref"]');
    localStorage.setItem('df-suite-recent', JSON.stringify(['overthoughts', 'ref', 7]));
    R.putInFront(localStorage, 'contact-sheet');
    expect(JSON.parse(localStorage.getItem('df-suite-recent'))).toEqual(['contact-sheet', 'overthoughts', 'ref']);
  });
  it('does nothing for a name that is not a notebook', () => {
    R.putInFront(localStorage, 'overthoughts');
    R.putInFront(localStorage, '');
    expect(raw()).toEqual({});
  });
  it('keeps the same four as the shelf, in its order', async () => {
    delete window.ShelfBooks;
    await import('../../../components/books.js');
    expect(R.IDS).toEqual(window.ShelfBooks.map((b) => b.id));
  });
});

describe('launch', () => {
  it('goes straight back into the notebook after a short time away', () => {
    localStorage.setItem('df-suite-in', 'rounds');
    left(44);
    expect(R.launch(localStorage, NOW, '', false)).toBe('rounds/');
    expect(localStorage.getItem('df-suite-in')).toBe('rounds');
    expect(localStorage.getItem('df-suite-left')).toBe(null);
  });
  it('goes straight back when no time was kept (shut without being put away)', () => {
    localStorage.setItem('df-suite-in', 'ref');
    expect(R.launch(localStorage, NOW, '', false)).toBe('ref/');
  });
  it('stays on the shelf after 45 minutes, with that notebook in front', () => {
    localStorage.setItem('df-suite-in', 'contact-sheet');
    localStorage.setItem('df-suite-front', '0');
    localStorage.setItem('df-suite-recent', JSON.stringify(['ref', 'contact-sheet']));
    left(45);
    expect(R.launch(localStorage, NOW, '', false)).toBe(null);
    expect(raw()).toEqual({ 'df-suite-front': '2', 'df-suite-recent': JSON.stringify(['contact-sheet', 'ref']) });
  });
  it('stays on the shelf when no notebook was open', () => {
    left(5);
    expect(R.launch(localStorage, NOW, '', false)).toBe(null);
    expect(raw()).toEqual({});
  });
  it('stays on the shelf coming back from a notebook, to a person, or with back', () => {
    for (const [search, back] of [['?from=rounds', false], ['?still&from=ref', false], ['?person=p1', false], ['', true]]) {
      localStorage.setItem('df-suite-in', 'the-eye');
      expect(R.launch(localStorage, NOW, search, back)).toBe(null);
    }
  });
  it('ignores a notebook that is not on the shelf any more', () => {
    localStorage.setItem('df-suite-in', 'overthoughts');
    expect(R.launch(localStorage, NOW, '', false)).toBe(null);
    left(90);
    expect(R.launch(localStorage, NOW, undefined, false)).toBe(null);
    expect(localStorage.getItem('df-suite-front')).toBe(null);
  });
  it('a store that fails stays on the shelf and throws nothing', () => {
    expect(R.launch(broken, NOW, '', false)).toBe(null);
  });
});

describe('watch (inside a notebook)', () => {
  const setVisible = (v) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
  afterEach(() => { delete document.visibilityState; });

  it('notes the time when put away, and goes home after 45 minutes', () => {
    vi.useFakeTimers(); vi.setSystemTime(NOW);
    const home = vi.fn();
    R.watch(window, localStorage, home);
    setVisible('hidden'); document.dispatchEvent(new Event('visibilitychange'));
    expect(localStorage.getItem('df-suite-left')).toBe(String(NOW));
    vi.setSystemTime(NOW + 46 * MIN);
    setVisible('visible'); document.dispatchEvent(new Event('visibilitychange'));
    expect(home).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('df-suite-left')).toBe(null);
  });
  it('stays in the notebook after a short time away', () => {
    vi.useFakeTimers(); vi.setSystemTime(NOW);
    const home = vi.fn();
    R.watch(window, localStorage, home);
    setVisible('hidden'); document.dispatchEvent(new Event('visibilitychange'));
    vi.setSystemTime(NOW + 20 * MIN);
    setVisible('visible'); document.dispatchEvent(new Event('visibilitychange'));
    expect(home).not.toHaveBeenCalled();
  });
  it('notes the time when the page goes', () => {
    vi.useFakeTimers(); vi.setSystemTime(NOW);
    R.watch(window, localStorage, vi.fn());
    window.dispatchEvent(new Event('pagehide'));
    expect(localStorage.getItem('df-suite-left')).toBe(String(NOW));
  });
  it('goes home at once when the page itself loads after 45 minutes', () => {
    vi.useFakeTimers(); vi.setSystemTime(NOW);
    left(60);
    const home = vi.fn();
    R.watch(window, localStorage, home);
    expect(home).toHaveBeenCalledTimes(1);
  });
  it('starts watching by itself inside a notebook, and not on the shelf', async () => {
    vi.useFakeTimers(); vi.setSystemTime(NOW);
    left(60);
    await load(); // the shelf: no DF_SUITE
    expect(localStorage.getItem('df-suite-left')).toBe(String(NOW - 60 * MIN));
    window.DF_SUITE = { home: vi.fn() };
    await load();
    expect(window.DF_SUITE.home).toHaveBeenCalledWith(true);
  });
});
