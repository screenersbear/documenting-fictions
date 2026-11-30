// contact-sheet/data/brain-lines.js: the choices Layouts writes down for
// shakusky's brain, each as one short line, and tell(), which hands a line
// over and never throws.
import { describe, it, expect, vi } from 'vitest';
import { sizeName, newLayoutLine, gridLine, exportLine, colorLine, tell } from '../../../contact-sheet/data/brain-lines.js';

describe('sizeName', () => {
  it('names a size the way the app does', () => {
    expect(sizeName('4:5')).toBe('Feed post 4:5');
    expect(sizeName('9:16')).toBe('Story 9:16');
    expect(sizeName('letter')).toBe('US Letter');
  });
  it('is empty for a size Layouts does not have', () => {
    for (const bad of ['', '7:9', 'toString', 'constructor', null, undefined, 3, {}]) expect(sizeName(bad)).toBe('');
  });
  it('does not take a size that only looks alike', () => {
    expect(sizeName(' 4:5')).toBe('');
    expect(sizeName('Letter')).toBe('');
  });
});

describe('newLayoutLine', () => {
  it('writes the size of a blank layout', () => {
    expect(newLayoutLine({ ratio: '3:4' })).toEqual({ kind: 'layouts', action: 'add', item: 'Feed post 3:4', context: { start: 'Blank' } });
  });
  it('says a template only when it really came from one', () => {
    expect(newLayoutLine({ ratio: '1:1', template: true }).context).toEqual({ start: 'A template' });
    expect(newLayoutLine({ ratio: '1:1', template: 'yes' }).context).toEqual({ start: 'Blank' });
    expect(newLayoutLine({ ratio: '1:1', template: false }).context).toEqual({ start: 'Blank' });
  });
  it('is null for a size it does not know', () => {
    for (const bad of [undefined, {}, { ratio: '' }, { ratio: 'huge' }, { template: true }]) expect(newLayoutLine(bad)).toBeNull();
  });
});

describe('gridLine', () => {
  it('writes a grid picked for a slide', () => {
    expect(gridLine({ name: 'Grid of 4', ratio: '4:5' })).toEqual({ kind: 'grids', action: 'pick', item: 'Grid of 4', context: { size: 'Feed post 4:5' } });
  });
  it('says add only for a new slide, and trims the name', () => {
    expect(gridLine({ name: '  Two stacked ', ratio: '9:16', added: true })).toEqual({ kind: 'grids', action: 'add', item: 'Two stacked', context: { size: 'Story 9:16' } });
    expect(gridLine({ name: 'Full', added: 1 })).toEqual({ kind: 'grids', action: 'pick', item: 'Full', context: { size: '' } });
  });
  it('never says which slide a copied grid came from', () => {
    expect(gridLine({ name: 'Same as slide 3', ratio: '4:5', added: true }).item).toBe('Same as the one before');
    expect(gridLine({ name: 'Same as page 12' }).item).toBe('Same as the one before');
    expect(gridLine({ name: 'The Same as it was' }).item).toBe('The Same as it was');
    expect(gridLine({ name: 'Same assembly' }).item).toBe('Same assembly');
  });
  it('is null without a name', () => {
    for (const bad of [undefined, {}, { name: '' }, { name: '   ' }, { name: 4 }, { ratio: '4:5' }]) expect(gridLine(bad)).toBeNull();
  });
});

describe('exportLine', () => {
  it('writes what was saved and how', () => {
    expect(exportLine({ ratio: '4:5', slides: 5, videos: 2, shared: true })).toEqual({
      kind: 'exports', action: 'send', item: 'Feed post 4:5', context: { slides: 5, videos: 2, how: 'Shared' },
    });
    expect(exportLine({ ratio: 'a4', slides: 1, videos: 0, shared: false })).toEqual({
      kind: 'exports', action: 'send', item: 'A4', context: { slides: 1, videos: 0, how: 'Downloaded' },
    });
  });
  it('keeps the videos a whole number, never more than the slides, and shared only when it really was', () => {
    expect(exportLine({ ratio: '1:1', slides: 2, videos: 9 }).context).toEqual({ slides: 2, videos: 2, how: 'Downloaded' });
    for (const bad of [-1, 1.5, '1', null, undefined]) expect(exportLine({ ratio: '1:1', slides: 3, videos: bad }).context.videos).toBe(0);
    expect(exportLine({ ratio: '1:1', slides: 3, shared: 'true' }).context.how).toBe('Downloaded');
  });
  it('is null with nothing saved or a size it does not know', () => {
    for (const bad of [undefined, {}, { ratio: '4:5' }, { ratio: '4:5', slides: 0 }, { ratio: '4:5', slides: -2 }, { ratio: '4:5', slides: 1.5 }, { ratio: '4:5', slides: '2' }, { ratio: 'x', slides: 2 }]) expect(exportLine(bad)).toBeNull();
  });
});

describe('colorLine', () => {
  it('writes the colour picked', () => {
    expect(colorLine('Fern')).toEqual({ kind: 'colors', action: 'pick', item: 'Fern' });
  });
  it('trims it', () => {
    expect(colorLine(' Black  ')).toEqual({ kind: 'colors', action: 'pick', item: 'Black' });
  });
  it('is null without a name', () => {
    for (const bad of ['', '   ', null, undefined, 5, {}]) expect(colorLine(bad)).toBeNull();
  });
});

describe('tell', () => {
  const line = { kind: 'colors', action: 'pick', item: 'Fern', context: { a: 1 } };
  it('hands the line to the notes as Layouts and gives back what was kept', () => {
    const notes = { note: vi.fn(() => ({ kept: true })) };
    expect(tell(line, notes)).toEqual({ kept: true });
    expect(notes.note).toHaveBeenCalledWith('contact-sheet', 'colors', 'pick', 'Fern', { a: 1 });
  });
  it('uses the page\'s own notes when none are passed', () => {
    globalThis.DFBrainNotes = { note: vi.fn(() => 'row') };
    try {
      expect(tell(line)).toBe('row');
      expect(globalThis.DFBrainNotes.note).toHaveBeenCalledTimes(1);
    } finally { delete globalThis.DFBrainNotes; }
    expect(tell(line)).toBeNull();
  });
  it('is null, and never throws, with no line, no notes, a line not kept or notes that break', () => {
    const notes = { note: vi.fn(() => null) };
    expect(tell(null, notes)).toBeNull();
    expect(notes.note).not.toHaveBeenCalled();
    expect(tell(line, null)).toBeNull();
    expect(tell(line, notes)).toBeNull();
    expect(tell(line, { note: () => undefined })).toBeNull();
    expect(tell(line, { note: () => { throw new Error('full'); } })).toBeNull();
    expect(tell(line, {})).toBeNull();
  });
});
