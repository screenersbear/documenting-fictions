// ref/data/page-labels.js: what a board page is for, and what the board
// covers for the Ready to send? check (Starky, 18 Dec).
import { describe, it, expect } from 'vitest';
import { PAGE_LABELS, labelById, labelOf, withLabel, boardCover, isCovered, missingFrom, whereWords, asksBeforeExport } from '../../../ref/data/page-labels.js';

describe('PAGE_LABELS', () => {
  it('are Story, Styling, Makeup, Hair and Location, in that order', () => {
    expect(PAGE_LABELS.map((l) => l.id)).toEqual(['story', 'styling', 'makeup', 'hair', 'location']);
    expect(PAGE_LABELS.map((l) => l.name)).toEqual(['Story', 'Styling', 'Makeup', 'Hair', 'Location']);
  });
});

describe('labelById and labelOf', () => {
  it('find the label by its id, on a page too', () => {
    expect(labelById('makeup')).toEqual({ id: 'makeup', name: 'Makeup' });
    expect(labelOf({ label: 'hair' })).toEqual({ id: 'hair', name: 'Hair' });
  });
  it('are null for none, an unknown one or no page', () => {
    expect(labelById('')).toBeNull();
    expect(labelById('props')).toBeNull();
    expect(labelById(undefined)).toBeNull();
    expect(labelOf({})).toBeNull();
    expect(labelOf({ label: 'Makeup' })).toBeNull();
    expect(labelOf(null)).toBeNull();
    expect(labelOf(undefined)).toBeNull();
  });
});

describe('withLabel', () => {
  it('gives the page with that label, leaving the rest and the page itself as they were', () => {
    const page = { template: 'g4', images: [1] };
    const out = withLabel(page, 'styling');
    expect(out).toEqual({ template: 'g4', images: [1], label: 'styling' });
    expect(page).toEqual({ template: 'g4', images: [1] });
    expect(withLabel({ label: 'story' }, 'location')).toEqual({ label: 'location' });
  });
  it('takes the label off for none or an unknown one', () => {
    expect(withLabel({ template: 'g4', label: 'story' }, '')).toEqual({ template: 'g4' });
    expect(withLabel({ label: 'story' }, 'props')).toEqual({});
    expect(withLabel({}, null)).toEqual({});
  });
});

describe('boardCover', () => {
  const board = { pages: [{ label: 'styling' }, {}, { label: 'makeup' }, { label: 'styling' }, { label: 'nope' }, { label: 'styling' }] };
  it('lists every label with the pages that have it, numbered from 1', () => {
    expect(boardCover(board)).toEqual([
      { id: 'story', name: 'Story', pages: [], pitch: '' },
      { id: 'styling', name: 'Styling', pages: [1, 4, 6], pitch: '' },
      { id: 'makeup', name: 'Makeup', pages: [3], pitch: '' },
      { id: 'hair', name: 'Hair', pages: [], pitch: '' },
      { id: 'location', name: 'Location', pages: [], pitch: '' },
    ]);
  });
  it("counts the shoot's pitch for the story only, trimmed", () => {
    const c = boardCover(board, '  The night before the fight ');
    expect(c[0].pitch).toBe('The night before the fight');
    expect(c.slice(1).every((x) => x.pitch === '')).toBe(true);
    expect(boardCover(board, '   ')[0].pitch).toBe('');
    expect(boardCover(board, 7)[0].pitch).toBe('');
  });
  it('covers nothing for a board with no pages, or none at all', () => {
    for (const b of [{ pages: [] }, {}, null, { pages: 'x' }]) expect(boardCover(b).every((c) => c.pages.length === 0)).toBe(true);
  });
});

describe('isCovered and missingFrom', () => {
  it('is covered by a page, or the pitch', () => {
    expect(isCovered({ pages: [2], pitch: '' })).toBe(true);
    expect(isCovered({ pages: [], pitch: 'A line' })).toBe(true);
    expect(isCovered({ pages: [], pitch: '' })).toBe(false);
  });
  it('gives the ones not covered, in order', () => {
    const cover = boardCover({ pages: [{ label: 'hair' }] }, 'Pitch');
    expect(missingFrom(cover).map((c) => c.id)).toEqual(['styling', 'makeup', 'location']);
    expect(missingFrom(boardCover({ pages: PAGE_LABELS.map((l) => ({ label: l.id })) }))).toEqual([]);
    expect(missingFrom([])).toEqual([]);
  });
});

describe('whereWords', () => {
  it('names the pages', () => {
    expect(whereWords({ pages: [3], pitch: '' })).toBe('Page 3');
    expect(whereWords({ pages: [2, 5], pitch: 'x' })).toBe('Pages 2 and 5');
    expect(whereWords({ pages: [1, 2, 4], pitch: '' })).toBe('Pages 1, 2 and 4');
  });
  it('quotes the pitch when no page has it, and is empty for neither', () => {
    expect(whereWords({ pages: [], pitch: 'The night before' })).toBe('From the pitch: The night before');
    expect(whereWords({ pages: [], pitch: '' })).toBe('');
  });
});

describe('asksBeforeExport', () => {
  const cover = (pages, pitch = '') => boardCover({ pages }, pitch);
  it('asks when the board uses labels and one is missing', () => {
    expect(asksBeforeExport(cover([{ label: 'styling' }, {}]))).toBe(true);
  });
  it("doesn't ask on a board with no labels at all, even with a pitch", () => {
    expect(asksBeforeExport(cover([{}, {}]))).toBe(false);
    expect(asksBeforeExport(cover([{}], 'The night before the big fight.'))).toBe(false);
    expect(asksBeforeExport(cover([]))).toBe(false);
  });
  it("doesn't ask once everything is there", () => {
    const all = [{ label: 'styling' }, { label: 'makeup' }, { label: 'hair' }, { label: 'location' }];
    expect(asksBeforeExport(cover(all, 'A pitch'))).toBe(false);
    expect(asksBeforeExport(cover([...all, { label: 'story' }]))).toBe(false);
  });
  it('asks when only the story page is labelled and the rest are missing', () => {
    expect(asksBeforeExport(cover([{ label: 'story' }]))).toBe(true);
  });
  it('takes a missing or empty list as nothing to ask about', () => {
    expect(asksBeforeExport([])).toBe(false);
    expect(asksBeforeExport(undefined)).toBe(false);
  });
});
