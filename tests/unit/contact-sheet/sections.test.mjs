// contact-sheet/components/sections.js: Layouts' two sections (Starky,
// 6 Dec; Incoming on the left, 10 Dec), which one an address is, and where a
// swipe goes from each.
import { describe, it, expect } from 'vitest';
import { SECTIONS, sectionOfHash, stepFrom } from '../../../contact-sheet/components/sections.js';

describe('SECTIONS', () => {
  it('is Incoming then Layouts, each with its address', () => {
    expect(SECTIONS).toEqual([
      { key: 'incoming', name: 'Incoming', hash: '#/incoming' },
      { key: 'layouts', name: 'Layouts', hash: '#/contents' },
    ]);
  });
});

describe('sectionOfHash', () => {
  it('knows Incoming', () => {
    expect(sectionOfHash('/incoming')).toBe('incoming');
  });

  it('takes the home page and older addresses as Layouts', () => {
    expect(sectionOfHash('/contents')).toBe('layouts');
    expect(sectionOfHash('/book')).toBe('layouts');
    expect(sectionOfHash('/')).toBe('layouts');
  });

  it('takes nothing or anything else as Layouts', () => {
    expect(sectionOfHash('')).toBe('layouts');
    expect(sectionOfHash(undefined)).toBe('layouts');
    expect(sectionOfHash('/incoming/x')).toBe('layouts');
    expect(sectionOfHash('/Incoming')).toBe('layouts');
  });
});

describe('stepFrom', () => {
  it('goes on from Incoming to Layouts, and back', () => {
    expect(stepFrom('incoming', 1)).toBe('#/contents');
    expect(stepFrom('layouts', -1)).toBe('#/incoming');
  });

  it('shuts the notebook going back from Incoming; goes nowhere on from Layouts', () => {
    expect(stepFrom('incoming', -1)).toBe('#/');
    expect(stepFrom('layouts', 1)).toBeNull();
  });

  it('takes only the way of a big step, one section at a time', () => {
    expect(stepFrom('incoming', 5)).toBe('#/contents');
    expect(stepFrom('layouts', -9)).toBe('#/incoming');
  });

  it('goes nowhere with no direction or an unknown section', () => {
    expect(stepFrom('layouts', 0)).toBeNull();
    expect(stepFrom('incoming', NaN)).toBeNull();
    expect(stepFrom('shoots', 1)).toBeNull();
    expect(stepFrom(undefined, -1)).toBeNull();
  });
});
