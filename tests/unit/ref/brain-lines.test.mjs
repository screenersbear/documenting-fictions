// ref/data/brain-lines.js: the choices Ref writes down for shakusky's brain,
// each as one short line, and tell(), which hands a line over and never throws.
import { describe, it, expect, vi } from 'vitest';
import { sizeName, newBoardLine, layoutLine, exportLine, colorLine, tell } from '../../../ref/data/brain-lines.js';

describe('sizeName', () => {
  it('names the two page sizes and an imported board', () => {
    expect(sizeName('letter-portrait')).toBe('Tall');
    expect(sizeName('wide-16x9')).toBe('Wide');
    expect(sizeName('own')).toBe('As imported');
  });
  it('is empty for a size it does not know', () => {
    for (const bad of ['', 'square', 'toString', 'constructor', null, undefined, 3, {}]) expect(sizeName(bad)).toBe('');
  });
  it('does not take a name that only looks alike', () => {
    expect(sizeName('Wide')).toBe('');
    expect(sizeName(' own')).toBe('');
  });
});

describe('newBoardLine', () => {
  it('writes the style with the size, the cover and the pages', () => {
    expect(newBoardLine({ style: 'Varied mosaic', shape: 'wide-16x9', cover: true, pages: 4 })).toEqual({
      kind: 'boards', action: 'add', item: 'Varied mosaic', context: { size: 'Wide', cover: true, pages: 4 },
    });
  });
  it('trims the style, and counts only a real cover and a whole number of pages', () => {
    expect(newBoardLine({ style: '  Classic grid ', shape: 'letter-portrait', cover: 'yes', pages: 2.5 })).toEqual({
      kind: 'boards', action: 'add', item: 'Classic grid', context: { size: 'Tall', cover: false, pages: 0 },
    });
    expect(newBoardLine({ style: 'As imported', shape: 'own', cover: false, pages: 1 }).context).toEqual({ size: 'As imported', cover: false, pages: 1 });
    expect(newBoardLine({ style: 'x', pages: -3 }).context).toEqual({ size: '', cover: false, pages: 0 });
    expect(newBoardLine({ style: 'x', pages: 0 }).context.pages).toBe(0);
    expect(newBoardLine({ style: 'x', pages: '3' }).context.pages).toBe(0);
  });
  it('is null without a style', () => {
    for (const bad of [undefined, {}, { style: '' }, { style: '   ' }, { style: 7 }, { style: null }]) expect(newBoardLine(bad)).toBeNull();
  });
});

describe('layoutLine', () => {
  it('writes a layout picked for a page', () => {
    expect(layoutLine({ name: 'Three, big left', shape: 'letter-portrait' })).toEqual({
      kind: 'layouts', action: 'pick', item: 'Three, big left', context: { size: 'Tall' },
    });
  });
  it('says add only for a new page', () => {
    expect(layoutLine({ name: ' Grid of 4 ', shape: 'wide-16x9', added: true })).toEqual({
      kind: 'layouts', action: 'add', item: 'Grid of 4', context: { size: 'Wide' },
    });
    expect(layoutLine({ name: 'Grid of 4', added: 'true' }).action).toBe('pick');
    expect(layoutLine({ name: 'Grid of 4', added: false }).action).toBe('pick');
  });
  it('is null without a name', () => {
    for (const bad of [undefined, {}, { name: '' }, { name: '  ' }, { name: 4 }, { shape: 'own' }]) expect(layoutLine(bad)).toBeNull();
  });
});

describe('exportLine', () => {
  it('writes images or PDF with the pages', () => {
    expect(exportLine('images', 6)).toEqual({ kind: 'exports', action: 'pick', item: 'Images', context: { pages: 6 } });
    expect(exportLine('pdf', 1)).toEqual({ kind: 'exports', action: 'pick', item: 'PDF', context: { pages: 1 } });
  });
  it('keeps the pages at 0 when they are not a whole number above 0', () => {
    for (const bad of [0, -1, 1.5, '2', null, undefined, NaN]) expect(exportLine('pdf', bad).context.pages).toBe(0);
  });
  it('is null for anything else', () => {
    for (const bad of ['', 'zip', 'PDF', 'toString', null, undefined, 1]) expect(exportLine(bad, 3)).toBeNull();
  });
});

describe('colorLine', () => {
  it('writes the colour picked', () => {
    expect(colorLine('Mango')).toEqual({ kind: 'colors', action: 'pick', item: 'Mango' });
  });
  it('trims it', () => {
    expect(colorLine('  Black ')).toEqual({ kind: 'colors', action: 'pick', item: 'Black' });
  });
  it('is null without a name', () => {
    for (const bad of ['', '   ', null, undefined, 5, {}]) expect(colorLine(bad)).toBeNull();
  });
});

describe('tell', () => {
  const line = { kind: 'colors', action: 'pick', item: 'Mango', context: { a: 1 } };
  it('hands the line to the notes as Ref and gives back what was kept', () => {
    const notes = { note: vi.fn(() => ({ kept: true })) };
    expect(tell(line, notes)).toEqual({ kept: true });
    expect(notes.note).toHaveBeenCalledWith('ref', 'colors', 'pick', 'Mango', { a: 1 });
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
