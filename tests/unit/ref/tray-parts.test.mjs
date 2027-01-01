// The tray's photos a part at a time: how many to draw, and whether the
// photos in it are still the same ones.
import { describe, it, expect } from 'vitest';
import { PART, partsFor, samePhotos } from '../../../ref/data/tray-parts.js';

describe('partsFor', () => {
  it('starts with one part of a big library', () => {
    expect(PART).toBe(120);
    expect(partsFor(5631)).toBe(120);
    expect(partsFor(5631, 0)).toBe(120);
  });
  it('goes up by whole parts', () => {
    expect(partsFor(5631, 120)).toBe(120);
    expect(partsFor(5631, 121)).toBe(240);
    expect(partsFor(5631, 300)).toBe(360);
  });
  it('never more than there are', () => {
    expect(partsFor(0)).toBe(0);
    expect(partsFor(1)).toBe(1);
    expect(partsFor(120, 121)).toBe(120);
    expect(partsFor(130, 121)).toBe(130);
    expect(partsFor(7, 9999)).toBe(7);
  });
  it('takes bad numbers as nothing, or one part', () => {
    expect(partsFor(NaN)).toBe(0);
    expect(partsFor(undefined, 200)).toBe(0);
    expect(partsFor(-4)).toBe(0);
    expect(partsFor(10.9)).toBe(10);
    expect(partsFor(500, NaN)).toBe(120);
    expect(partsFor(500, Infinity)).toBe(120);
    expect(partsFor(500, -300)).toBe(120);
  });
});

describe('samePhotos', () => {
  const list = (...ids) => ids.map((id) => ({ id }));
  it('says yes to the same photos in the same order, even as new records', () => {
    expect(samePhotos(list('a', 'b'), list('a', 'b'))).toBe(true);
    expect(samePhotos([], [])).toBe(true);
  });
  it('says no to one more, one less, another order or another photo', () => {
    expect(samePhotos(list('a', 'b'), list('a'))).toBe(false);
    expect(samePhotos(list('a'), list('a', 'b'))).toBe(false);
    expect(samePhotos(list('a', 'b'), list('b', 'a'))).toBe(false);
    expect(samePhotos(list('a', 'b'), list('a', 'c'))).toBe(false);
  });
  it('says no to anything that is not two lists of photos', () => {
    expect(samePhotos(null, [])).toBe(false);
    expect(samePhotos([], undefined)).toBe(false);
    expect(samePhotos('ab', 'ab')).toBe(false);
    expect(samePhotos([null], list('a'))).toBe(false);
    expect(samePhotos(list('a'), [null])).toBe(false);
    expect(samePhotos([null], [null])).toBe(false);
  });
});
