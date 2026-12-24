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

describe('photosToBring', () => {
  it('the photos chosen for a layout, handed over once', () => {
    const files = [{ name: 'a.jpg' }, { name: 'b.jpg' }];
    m.bringTo('a', files);
    expect(m.photosToBring('a')).toBe(files);
    expect(m.photosToBring('a')).toEqual([]);
  });
  it('another layout gets none, and they are dropped', () => {
    m.bringTo('a', [{ name: 'a.jpg' }]);
    expect(m.photosToBring('b')).toEqual([]);
    expect(m.photosToBring('a')).toEqual([]);
  });
  it('with none chosen, none', () => { expect(m.photosToBring('a')).toEqual([]); });
});
