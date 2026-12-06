// contact-sheet/components/sections.js: Layouts' two sections (Starky,
// 6 Dec), which one an address is, and where a swipe goes from each.
import { describe, it, expect } from 'vitest';
import { SECTIONS, sectionOfHash, stepFrom } from '../../../contact-sheet/components/sections.js';

describe('SECTIONS', () => {
  it('is Layouts then Incoming, each with its address', () => {
    expect(SECTIONS).toEqual([
      { key: 'layouts', name: 'Layouts', hash: '#/contents' },
      { key: 'incoming', name: 'Incoming', hash: '#/incoming' },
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
  it('goes on from Layouts to Incoming, and back', () => {
    expect(stepFrom('layouts', 1)).toBe('#/incoming');
    expect(stepFrom('incoming', -1)).toBe('#/contents');
  });

  it('shuts the notebook going back from Layouts; goes nowhere on from Incoming', () => {
    expect(stepFrom('layouts', -1)).toBe('#/');
    expect(stepFrom('incoming', 1)).toBeNull();
  });

  it('takes only the way of a big step, one section at a time', () => {
    expect(stepFrom('layouts', 5)).toBe('#/incoming');
    expect(stepFrom('incoming', -9)).toBe('#/contents');
  });

  it('goes nowhere with no direction or an unknown section', () => {
    expect(stepFrom('layouts', 0)).toBeNull();
    expect(stepFrom('incoming', NaN)).toBeNull();
    expect(stepFrom('shoots', 1)).toBeNull();
    expect(stepFrom(undefined, -1)).toBeNull();
  });
});
