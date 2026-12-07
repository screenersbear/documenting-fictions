import { describe, it, expect } from 'vitest';
import { pageThumbs, pageOf, trayStart, swipeTurns, swapSpots, pageTiles, dropIndex, movePage } from '../../../ref/data/board-nav.js';

const pg = (...ids) => ({ template: 't', images: ids.map((id) => (id ? { id } : null)) });

describe('pageThumbs', () => {
  it('gives each page its first photo and number, first page first', () => {
    expect(pageThumbs([pg('a'), pg('b', 'c'), pg('d')])).toEqual([{ id: 'a', page: 1 }, { id: 'b', page: 2 }, { id: 'd', page: 3 }]);
  });
  it('skips empty spots and leaves out pages with no photo, keeping the numbers', () => {
    expect(pageThumbs([pg(null), pg(null, 'x'), { images: [] }, pg('y')])).toEqual([{ id: 'x', page: 2 }, { id: 'y', page: 4 }]);
  });
  it('is empty for no pages or bad input', () => {
    expect(pageThumbs([])).toEqual([]);
    expect(pageThumbs(null)).toEqual([]);
    expect(pageThumbs([null, { images: 'no' }, {}, { images: [{}, { id: '' }] }])).toEqual([]);
  });
  it('keeps every page of a long board', () => {
    const pages = Array.from({ length: 300 }, (_, i) => pg(`p${i}`));
    const t = pageThumbs(pages);
    expect(t).toHaveLength(300);
    expect(t[299]).toEqual({ id: 'p299', page: 300 });
  });
});

describe('pageOf', () => {
  const pages = [pg('a'), pg('b'), pg('a', 'c')];
  it('finds the page a photo is on', () => {
    expect(pageOf(pages, 'b')).toBe(1);
    expect(pageOf(pages, 'c')).toBe(2);
  });
  it('takes the next one after the page you are on, then goes round', () => {
    expect(pageOf(pages, 'a', 0)).toBe(2);
    expect(pageOf(pages, 'a', 2)).toBe(0);
    expect(pageOf(pages, 'b', 1)).toBe(1);
  });
  it('is -1 when the photo is on no page or the input is bad', () => {
    expect(pageOf(pages, 'z')).toBe(-1);
    expect(pageOf([], 'a')).toBe(-1);
    expect(pageOf(null, 'a', 3)).toBe(-1);
    expect(pageOf([null, {}, { images: [null, {}] }], 'a')).toBe(-1);
  });
  it('copes with a from past the end', () => {
    expect(pageOf(pages, 'b', 99)).toBe(1);
  });
});

describe('trayStart', () => {
  it('starts a PDF board on its pages', () => { expect(trayStart({ fromPdf: true })).toBe('pages'); });
  it('starts a board brought in as it is on its pages', () => { expect(trayStart({ shape: 'own' })).toBe('pages'); });
  it('starts any other board on All', () => { expect(trayStart({ fromPdf: false })).toBe('all'); expect(trayStart({})).toBe('all'); });
  it('starts on All with no board', () => { expect(trayStart(null)).toBe('all'); expect(trayStart(undefined)).toBe('all'); });
});

describe('swipeTurns', () => {
  it('a big spot (a page on a monitor) a pixel or two over by rounding still turns', () => {
    expect(swipeTurns(-80, 10, 3, 900)).toBe(true);
    expect(swipeTurns(-80, 10, 9, 900)).toBe(true);
    expect(swipeTurns(-80, 10, 9.1, 900)).toBe(false);
    expect(swipeTurns(-80, 10, 20, 900)).toBe(false);
    expect(swipeTurns(-80, 10, 0.6, 20)).toBe(false);
    expect(swipeTurns(-80, 10, 0.5, NaN)).toBe(true);
    expect(swipeTurns(-80, 10, 0.6, 'wide')).toBe(false);
  });
  it('turns on a sideways swipe when the photo cannot move sideways', () => {
    expect(swipeTurns(-80, 10, 0)).toBe(true);
    expect(swipeTurns(80, -5, 0.5)).toBe(true);
  });
  it('crops instead when the photo has room sideways or the drag is up and down', () => {
    expect(swipeTurns(-80, 10, 0.6)).toBe(false);
    expect(swipeTurns(-10, 80, 0)).toBe(false);
    expect(swipeTurns(20, 20, 0)).toBe(false);
    expect(swipeTurns(0, 0, 0)).toBe(false);
  });
  it('never turns on bad numbers', () => {
    expect(swipeTurns(NaN, 0, 0)).toBe(false);
    expect(swipeTurns(80, 0, undefined)).toBe(false);
    expect(swipeTurns('80', 0, 0)).toBe(false);
  });
});

describe('swapSpots (hold and drag, 7 Dec)', () => {
  const a = { id: 'a', focal: [0.2, 0.8], zoom: 2 }, b = { id: 'b', zoom: 1.5 };
  it('trades two photos, each starting centred in its new spot', () => {
    expect(swapSpots([a, null, b], 0, 2, 3)).toEqual([{ id: 'b' }, null, { id: 'a' }]);
    expect(swapSpots([a, b], 1, 0, 2)).toEqual([{ id: 'b' }, { id: 'a' }]);
  });
  it('moves a photo to an empty spot, even one past the end of the list', () => {
    expect(swapSpots([a, null], 0, 1, 4)).toEqual([null, { id: 'a' }]);
    expect(swapSpots([a], 0, 3, 4)).toEqual([null, null, null, { id: 'a' }]);
  });
  it('leaves the list it was given alone', () => {
    const list = [a, b];
    swapSpots(list, 0, 1, 2);
    expect(list).toEqual([a, b]);
  });
  it('is null for the same spot, an empty one to start from, or a spot not on the page', () => {
    expect(swapSpots([a, b], 0, 0, 2)).toBeNull();
    expect(swapSpots([null, b], 0, 1, 2)).toBeNull();
    expect(swapSpots([a, b], 0, 2, 2)).toBeNull();
    expect(swapSpots([a, b], -1, 0, 2)).toBeNull();
    expect(swapSpots([a, b], 0, -1, 2)).toBeNull();
    expect(swapSpots([a, b], 0.5, 1, 2)).toBeNull();
    expect(swapSpots([a, b], 0, NaN, 2)).toBeNull();
  });
  it('takes nothing, or not a list, as an empty page', () => {
    expect(swapSpots(undefined, 0, 1)).toBeNull();
    expect(swapSpots('ab', 0, 1)).toBeNull();
  });
  it('with no count of spots, any spot from 0 up', () => {
    expect(swapSpots([a, b], 1, 0)).toEqual([{ id: 'b' }, { id: 'a' }]);
  });
});

describe('pageTiles (every page in PAGES, 7 Dec)', () => {
  it('gives every page its first photo, or none, and its number', () => {
    expect(pageTiles([{ images: [null, { id: 'a' }] }, { images: [] }, { images: [{ id: 'b' }] }]))
      .toEqual([{ id: 'a', page: 1 }, { id: null, page: 2 }, { id: 'b', page: 3 }]);
  });
  it('takes a page with no list of photos, or no page, as one with none', () => {
    expect(pageTiles([{}, null, { images: 'x' }])).toEqual([{ id: null, page: 1 }, { id: null, page: 2 }, { id: null, page: 3 }]);
  });
  it('is none for no pages, or not a list', () => {
    expect(pageTiles([])).toEqual([]);
    expect(pageTiles(undefined)).toEqual([]);
    expect(pageTiles('pages')).toEqual([]);
  });
  it('takes a long board', () => {
    const t = pageTiles(Array.from({ length: 300 }, () => ({ images: [] })));
    expect(t).toHaveLength(300);
    expect(t[299].page).toBe(300);
  });
});

describe('dropIndex', () => {
  const C = [50, 110, 170];
  it('is the first tile whose centre is past the finger', () => {
    expect(dropIndex(C, 10)).toBe(0);
    expect(dropIndex(C, 80)).toBe(1);
    expect(dropIndex(C, 169)).toBe(2);
  });
  it('is the last tile past the end, and on a centre the next one', () => {
    expect(dropIndex(C, 500)).toBe(2);
    expect(dropIndex(C, 50)).toBe(1);
  });
  it('is 0 for no tiles, or no finger', () => {
    expect(dropIndex([], 80)).toBe(0);
    expect(dropIndex(undefined, 80)).toBe(0);
    expect(dropIndex(C, NaN)).toBe(0);
    expect(dropIndex([NaN, 'x'], 80)).toBe(0);
  });
});

describe('movePage', () => {
  const P = ['a', 'b', 'c', 'd'];
  it('moves a page later or earlier, the rest keeping their order', () => {
    expect(movePage(P, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(movePage(P, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(movePage(P, 1, 3)).toEqual(['a', 'c', 'd', 'b']);
  });
  it('leaves the list it was given alone', () => {
    const list = [...P];
    movePage(list, 0, 3);
    expect(list).toEqual(P);
  });
  it('is null when nothing moves, or a place is not a page', () => {
    expect(movePage(P, 1, 1)).toBeNull();
    expect(movePage(P, -1, 1)).toBeNull();
    expect(movePage(P, 0, 4)).toBeNull();
    expect(movePage(P, 0.5, 1)).toBeNull();
    expect(movePage(['a'], 0, 0)).toBeNull();
    expect(movePage(undefined, 0, 1)).toBeNull();
    expect(movePage('ab', 0, 1)).toBeNull();
  });
});
