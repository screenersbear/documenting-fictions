// ref/components/band-gone.js: whether a main section's band has scrolled
// out of sight, so the top of the screen keeps the band's foot.
import { describe, it, expect } from 'vitest';
import { bandGone } from '../../../ref/components/band-gone.js';

describe('bandGone', () => {
  it('is false at the top and while any of the band shows', () => {
    expect(bandGone(0, 92)).toBe(false);
    expect(bandGone(1, 92)).toBe(false);
    expect(bandGone(91.5, 92)).toBe(false);
  });
  it('is true from the moment the band is scrolled its own height, and past it', () => {
    expect(bandGone(92, 92)).toBe(true);
    expect(bandGone(92.4, 92)).toBe(true);
    expect(bandGone(5000000, 92)).toBe(true);
  });
  it('is false with no band to measure (zero, below zero)', () => {
    expect(bandGone(300, 0)).toBe(false);
    expect(bandGone(300, -5)).toBe(false);
  });
  it('is false for a pull past the top', () => {
    expect(bandGone(-40, 92)).toBe(false);
  });
  it('is false for anything that is not a real measure', () => {
    for (const bad of [NaN, Infinity, -Infinity, '200', null, undefined, {}]) {
      expect(bandGone(bad, 92)).toBe(false);
      expect(bandGone(200, bad)).toBe(false);
    }
  });
});
