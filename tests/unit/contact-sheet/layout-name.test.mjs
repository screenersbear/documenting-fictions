// contact-sheet/data/layout-name.js: what a new layout is called, with a
// title or without one.
import { describe, it, expect } from 'vitest';
import { TITLE_MAX, dayName, layoutName } from '../../../contact-sheet/data/layout-name.js';

const thisYear = new Date().getFullYear();
const day = new Date(thisYear, 11, 24, 12);

describe('dayName', () => {
  it('is the day it was made', () => { expect(dayName(day)).toBe('Layout, 24 Dec'); });
  it('changes at midnight, across months', () => {
    expect(dayName(new Date(thisYear, 0, 31, 23, 59, 59))).toBe('Layout, 31 Jan');
    expect(dayName(new Date(thisYear, 1, 1, 0, 0, 0))).toBe('Layout, 1 Feb');
  });
  it('says the year when it is another one', () => { expect(dayName(new Date(2020, 4, 3, 12))).toBe('Layout, 3 May 2020'); });
  it('is today when no day is given', () => { expect(dayName()).toBe(dayName(new Date())); });
});

describe('layoutName', () => {
  it('is the title typed', () => { expect(layoutName('Rooftop, golden hour', day)).toBe('Rooftop, golden hour'); });
  it('is named for the day when skipped, empty or only spaces', () => {
    for (const none of ['', '   ', '\n\t', null, undefined]) expect(layoutName(none, day)).toBe('Layout, 24 Dec');
    expect(layoutName()).toBe(dayName());
  });
  it('loses the spaces around it and doubled inside it', () => { expect(layoutName('  Beach \n  day ', day)).toBe('Beach day'); });
  it('keeps one letter, a zero and any alphabet', () => {
    expect(layoutName('A', day)).toBe('A');
    expect(layoutName(0, day)).toBe('0');
    expect(layoutName('Niñez 映画', day)).toBe('Niñez 映画');
  });
  it('stops at the longest a name can be, with no space left at the end', () => {
    expect(TITLE_MAX).toBe(80);
    expect(layoutName('x'.repeat(5000), day)).toBe('x'.repeat(80));
    expect(layoutName(` ${'x'.repeat(80)}`, day)).toBe('x'.repeat(80));
    expect(layoutName(`${'x'.repeat(79)} tail`, day)).toBe('x'.repeat(79));
  });
});
