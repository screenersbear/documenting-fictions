// contact-sheet/data/open-layout.js: the layout open on screen, for sync.
import { describe, it, expect, beforeEach, vi } from 'vitest';

let m;
beforeEach(async () => { vi.resetModules(); m = await import('../../../contact-sheet/data/open-layout.js'); });

describe('openLayout', () => {
  it('is none until one opens, then that one, then none once it shuts', () => {
    expect(m.openLayout()).toBe(null);
    const a = { id: 'a' };
    m.layoutOpened(a);
    expect(m.openLayout()).toBe(a);
    m.layoutShut(a);
    expect(m.openLayout()).toBe(null);
  });
  it('an old editor shutting late leaves the new one open', () => {
    const [old, next] = [{ id: 'a' }, { id: 'a' }];
    m.layoutOpened(old);
    m.layoutOpened(next);
    m.layoutShut(old);
    expect(m.openLayout()).toBe(next);
  });
  it('shutting when none is open does nothing', () => {
    m.layoutShut({ id: 'a' });
    expect(m.openLayout()).toBe(null);
  });
});

describe('slideToOpen', () => {
  it('a layout drawn again opens at its slide, once', () => {
    m.comeBackTo('a', 3);
    expect(m.slideToOpen('a')).toBe(3);
    expect(m.slideToOpen('a')).toBe(0);
  });
  it('another layout opens at its first slide, and the note is dropped', () => {
    m.comeBackTo('a', 3);
    expect(m.slideToOpen('b')).toBe(0);
    expect(m.slideToOpen('a')).toBe(0);
  });
  it('with no note, the first slide', () => { expect(m.slideToOpen('a')).toBe(0); });
});
