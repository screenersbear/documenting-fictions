// the-eye/components/board-compare.js: Compare with the mood board (Starky,
// 18 Dec): the board's pictures, when to ask, where a strip is, the note.
import { describe, it, expect, vi } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/board-compare.js');

function app() {
  const ed = { isVideoCategory: k => k === 'video' };
  window.EyeParts.addBoardCompare(ed);
  return ed;
}

describe('addBoardCompare', () => {
  it('adds exactly its names, and keeps what is on window.EyeParts', async () => {
    const ed = {};
    window.EyeParts.addBoardCompare(ed);
    expect(Object.keys(ed)).toEqual(['comparePictures', 'compareOfferDue', 'canCompare', 'stripPlace', 'stripIndex', 'compareNoteOf']);
    window.EyeParts.other = 1;
    vi.resetModules();
    await import('../../../the-eye/components/board-compare.js');
    expect(window.EyeParts.other).toBe(1);
  });
});

describe('comparePictures', () => {
  const ed = app();
  it('takes each board\'s pages, then the shoot\'s own photos, each once', () => {
    expect(ed.comparePictures(
      [{ cover: 'c1', pages: ['p1', 'p2'] }, { cover: 'c2', pages: [] }, null, { cover: 'c3', pages: [' ', ''] }],
      [{ src: 'own1' }, { src: 'p1' }, null, { src: '' }, {}],
    )).toEqual(['p1', 'p2', 'c2', 'c3', 'own1']);
  });
  it('is empty with nothing', () => {
    expect(ed.comparePictures(undefined, undefined)).toEqual([]);
    expect(ed.comparePictures([{ cover: '' }], [])).toEqual([]);
  });
});

describe('compareOfferDue', () => {
  const ed = app();
  it('asks once a shoot has a board and finals', () => {
    expect(ed.compareOfferDue({ category: 'headshot' }, 1, 1)).toBe(true);
  });
  it('does not ask again, for video, or with either side empty', () => {
    expect(ed.compareOfferDue({ compareAsked: true }, 3, 3)).toBe(false);
    expect(ed.compareOfferDue({ category: 'video' }, 3, 3)).toBe(false);
    expect(ed.compareOfferDue({}, 0, 3)).toBe(false);
    expect(ed.compareOfferDue({}, 3, 0)).toBe(false);
    expect(ed.compareOfferDue(null, 3, 3)).toBe(false);
  });
});

describe('canCompare', () => {
  const ed = app();
  it('needs pictures on both sides', () => {
    expect(ed.canCompare(1, 1)).toBe(true);
    expect(ed.canCompare(0, 1)).toBe(false);
    expect(ed.canCompare(1, 0)).toBe(false);
  });
});

describe('stripPlace', () => {
  const ed = app();
  it('counts from one', () => {
    expect(ed.stripPlace(0, 6)).toBe('1 of 6');
    expect(ed.stripPlace(3, 6)).toBe('4 of 6');
  });
  it('stays inside the strip', () => {
    expect(ed.stripPlace(9, 6)).toBe('6 of 6');
    expect(ed.stripPlace(-2, 6)).toBe('1 of 6');
    expect(ed.stripPlace('x', 1)).toBe('1 of 1');
    expect(ed.stripPlace(1.6, 6)).toBe('3 of 6');
  });
  it('is empty for an empty strip', () => {
    expect(ed.stripPlace(0, 0)).toBe('');
    expect(ed.stripPlace(0, undefined)).toBe('');
  });
});

describe('stripIndex', () => {
  const ed = app();
  it('is the picture under the left edge, counting the gap', () => {
    expect(ed.stripIndex(0, 236, 8)).toBe(0);
    expect(ed.stripIndex(244, 236, 8)).toBe(1);
    expect(ed.stripIndex(732, 236, 8)).toBe(3);
    expect(ed.stripIndex(130, 236, 8)).toBe(1); // past halfway
    expect(ed.stripIndex(100, 236, 8)).toBe(0);
    expect(ed.stripIndex(2440, 236, 8)).toBe(10);
  });
  it('copes with no gap, no width and odd scrolls', () => {
    expect(ed.stripIndex(472, 236)).toBe(2);
    expect(ed.stripIndex(472, 236, 'x')).toBe(2);
    expect(ed.stripIndex(500, 0, 0)).toBe(0);
    expect(ed.stripIndex(-40, 236, 8)).toBe(0);
    expect(ed.stripIndex(undefined, 236, 8)).toBe(0);
  });
});

describe('compareNoteOf', () => {
  const ed = app();
  it('is the note as kept', () => {
    expect(ed.compareNoteOf({ compareNote: ' Coat read brown. ' })).toBe('Coat read brown.');
    expect(ed.compareNoteOf({})).toBe('');
    expect(ed.compareNoteOf(null)).toBe('');
  });
});
