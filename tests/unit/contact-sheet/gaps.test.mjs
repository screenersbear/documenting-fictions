// contact-sheet's data/gaps.js: the space between a grid's photos.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GAPS, DEFAULT_GAP, gapOf, lastGap, keepGap } from '../../../contact-sheet/data/gaps.js';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('GAPS', () => {
  it('is None, Thin and Wide, Thin to start with', () => {
    expect(GAPS).toEqual([{ key: 'none', name: 'None', size: 0 }, { key: 'thin', name: 'Thin', size: 12 }, { key: 'wide', name: 'Wide', size: 60 }]);
    expect(DEFAULT_GAP).toBe('thin');
  });
});

describe('gapOf', () => {
  it('finds each gap by its key', () => {
    expect(GAPS.map((g) => gapOf(g.key))).toEqual(GAPS);
  });
  it('gives Thin for no key', () => {
    expect(gapOf().key).toBe('thin');
    expect(gapOf(null).key).toBe('thin');
  });
  it('gives Thin for a key that does not exist', () => {
    expect(gapOf('huge').key).toBe('thin');
    expect(gapOf('').key).toBe('thin');
  });
});

describe('lastGap and keepGap', () => {
  it('starts on Thin and keeps the last one picked', () => {
    expect(lastGap()).toBe('thin');
    keepGap('none');
    expect(localStorage.getItem('layouts-gap')).toBe('none');
    expect(lastGap()).toBe('none');
    keepGap('wide');
    expect(lastGap()).toBe('wide');
  });
  it('reads something odd as Thin, and never keeps it', () => {
    localStorage.setItem('layouts-gap', '{}');
    expect(lastGap()).toBe('thin');
    keepGap('huge');
    expect(localStorage.getItem('layouts-gap')).toBe('thin');
  });
  it('carries on with Thin when storage is blocked', () => {
    const no = () => { throw new Error('blocked'); };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(no);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(no);
    expect(() => keepGap('none')).not.toThrow();
    expect(lastGap()).toBe('thin');
  });
});
