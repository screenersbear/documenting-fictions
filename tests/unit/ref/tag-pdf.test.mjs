// ref/data/tag-pdf.js: a PDF of a whole tag. Which photos go in once some
// are taken out, each page's size, the words on the sheet and the file's name.
import { describe, it, expect } from 'vitest';
import { LONG_SIDE, keptPhotos, flipOut, pagePoints, keptWords, pdfName } from '../../../ref/data/tag-pdf.js';

const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('keptPhotos', () => {
  it('keeps every photo, in order, with none taken out', () => {
    expect(keptPhotos(list, new Set())).toEqual(list);
    expect(keptPhotos(list)).toEqual(list);
  });
  it('leaves out the ones taken out and keeps the order of the rest', () => {
    expect(keptPhotos(list, new Set(['b']))).toEqual([{ id: 'a' }, { id: 'c' }]);
    expect(keptPhotos(list, new Set(['a', 'c']))).toEqual([{ id: 'b' }]);
  });
  it('is empty when every one is taken out, or there are none', () => {
    expect(keptPhotos(list, new Set(['a', 'b', 'c']))).toEqual([]);
    expect(keptPhotos([], new Set(['a']))).toEqual([]);
  });
  it('keeps one photo of one', () => {
    expect(keptPhotos([{ id: 'x' }], new Set(['y']))).toEqual([{ id: 'x' }]);
  });
  it('ignores an id taken out that is not in the tag', () => {
    expect(keptPhotos(list, new Set(['zzz']))).toHaveLength(3);
  });
  it('keeps a long tag whole', () => {
    const many = Array.from({ length: 5000 }, (_, i) => ({ id: `p${i}` }));
    expect(keptPhotos(many, new Set(['p0', 'p4999']))).toHaveLength(4998);
  });
  it('is empty for something that is not a list, and skips holes in one', () => {
    expect(keptPhotos(null)).toEqual([]);
    expect(keptPhotos('abc')).toEqual([]);
    expect(keptPhotos([null, { id: 'a' }, undefined])).toEqual([{ id: 'a' }]);
  });
  it('treats something that is not a Set as nothing taken out', () => {
    expect(keptPhotos(list, ['a'])).toEqual(list);
  });
});

describe('flipOut', () => {
  it('takes a photo out, then puts it back', () => {
    const once = flipOut(new Set(), 'a');
    expect([...once]).toEqual(['a']);
    expect([...flipOut(once, 'a')]).toEqual([]);
  });
  it('leaves the Set it was given alone', () => {
    const out = new Set(['a']);
    const next = flipOut(out, 'b');
    expect([...out]).toEqual(['a']);
    expect([...next].sort()).toEqual(['a', 'b']);
    expect(next).not.toBe(out);
  });
  it('starts from nothing taken out when given something that is not a Set', () => {
    expect([...flipOut(null, 'a')]).toEqual(['a']);
    expect([...flipOut(['b'], 'a')]).toEqual(['a']);
  });
});

describe('pagePoints', () => {
  it('makes the long side 11 inches, keeping the photo\'s shape', () => {
    expect(LONG_SIDE).toBe(792);
    expect(pagePoints(3000, 4000)).toEqual({ w: 594, h: 792 });
    expect(pagePoints(4000, 3000)).toEqual({ w: 792, h: 594 });
  });
  it('makes a square photo a square page', () => {
    expect(pagePoints(2400, 2400)).toEqual({ w: 792, h: 792 });
  });
  it('rounds to a hundredth of a point', () => {
    expect(pagePoints(2400, 1601)).toEqual({ w: 792, h: 528.33 });
  });
  it('takes another long side', () => {
    expect(pagePoints(100, 50, 600)).toEqual({ w: 600, h: 300 });
  });
  it('works for a tiny photo and a huge one', () => {
    expect(pagePoints(1, 1)).toEqual({ w: 792, h: 792 });
    expect(pagePoints(40000, 1)).toEqual({ w: 792, h: 0.02 });
  });
  it('is null for a size that is not one', () => {
    for (const [w, h] of [[0, 100], [100, 0], [-1, 100], [100, -1], [NaN, 100], [100, NaN], [Infinity, 100], [100, Infinity], [undefined, 100], ['100', 100]]) {
      expect(pagePoints(w, h)).toBeNull();
    }
  });
});

describe('keptWords', () => {
  it('says All when nothing is taken out', () => {
    expect(keptWords(14, 14)).toBe('All 14 photos');
    expect(keptWords(2, 2)).toBe('All 2 photos');
  });
  it('says just the one for a tag of one', () => {
    expect(keptWords(1, 1)).toBe('1 photo');
  });
  it('says how many of how many once some are out', () => {
    expect(keptWords(12, 14)).toBe('12 of 14 photos');
    expect(keptWords(1, 14)).toBe('1 of 14 photos');
    expect(keptWords(1, 2)).toBe('1 of 2 photos');
  });
  it('says nothing is left with none in', () => {
    expect(keptWords(0, 14)).toBe('Nothing left in');
    expect(keptWords(0, 0)).toBe('Nothing left in');
  });
  it('treats bad numbers as nothing left', () => {
    for (const bad of [-1, 1.5, NaN, undefined, null, '3']) expect(keptWords(bad, 5)).toBe('Nothing left in');
  });
  it('counts a big tag', () => {
    expect(keptWords(5000, 5000)).toBe('All 5000 photos');
  });
});

describe('pdfName', () => {
  it('names the file after the tag', () => {
    expect(pdfName('Beach day!')).toBe('beach-day.pdf');
    expect(pdfName('Incoming')).toBe('incoming.pdf');
  });
  it('still names a tag with no letters in it', () => {
    expect(pdfName('***')).toBe('post.pdf');
    expect(pdfName('')).toBe('post.pdf');
  });
});
