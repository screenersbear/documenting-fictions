// rounds/data/brain-lines.js: the choices Rounds writes down for shakusky's
// brain, each as one short line, and tell(), which hands a line over and
// never throws.
import { describe, it, expect, vi } from 'vitest';
import { moveName, howName, moveLine, laterLine, paceLine, tell } from '../../../rounds/data/brain-lines.js';

describe('moveName', () => {
  it('names a kind of move the way Rounds does', () => {
    expect(moveName('checkin')).toBe('Check in');
    expect(moveName('thanks')).toBe('Say thanks');
    expect(moveName('together')).toBe('Working together');
  });
  it('is empty for a sales move Rounds no longer plans (18 Dec)', () => {
    for (const old of ['pitch', 'followup', 'intros', 'refresh']) expect(moveName(old)).toBe('');
  });
  it('names a move logged as Other', () => {
    expect(moveName('other')).toBe('Other');
  });
  it('is empty for a kind Rounds does not have', () => {
    for (const bad of ['', 'Check in', 'toString', 'constructor', null, undefined, 3, {}]) expect(moveName(bad)).toBe('');
  });
});

describe('howName', () => {
  it('names how a move was made', () => {
    expect(howName('text')).toBe('Text');
    expect(howName('person')).toBe('In person');
    expect(howName('instagram')).toBe('Instagram');
  });
  it('is empty when he did not say', () => {
    for (const none of ['', null, undefined]) expect(howName(none)).toBe('');
  });
  it('is empty for a way Rounds does not have', () => {
    for (const bad of ['Text', 'fax', 'toString', 4, {}]) expect(howName(bad)).toBe('');
  });
});

describe('moveLine', () => {
  it('writes a due move done, with how', () => {
    expect(moveLine({ kind: 'checkin', how: 'text', due: true })).toEqual({
      kind: 'moves', action: 'send', item: 'Check in', context: { how: 'Text', due: true, promised: false, kept: false },
    });
  });
  it('writes another move, with a promise made or kept, and no how', () => {
    expect(moveLine({ kind: 'other', due: false, promised: true, kept: true })).toEqual({
      kind: 'moves', action: 'send', item: 'Other', context: { how: '', due: false, promised: true, kept: true },
    });
    expect(moveLine({ kind: 'hello', due: 'yes', promised: 1, kept: 'true' }).context).toEqual({ how: '', due: false, promised: false, kept: false });
  });
  it('is null for a kind it does not know', () => {
    for (const bad of [undefined, {}, { kind: '' }, { kind: 'wave' }, { how: 'text', due: true }]) expect(moveLine(bad)).toBeNull();
  });
});

describe('laterLine', () => {
  it('writes the kind of move put off', () => {
    expect(laterLine('hello')).toEqual({ kind: 'later', action: 'move', item: 'Say hello' });
  });
  it('writes any of Rounds\' kinds', () => {
    expect(laterLine('together').item).toBe('Working together');
    expect(laterLine('other').item).toBe('Other');
  });
  it('is null for a kind it does not know', () => {
    for (const bad of [undefined, null, '', 'wave', 'pitch', 7]) expect(laterLine(bad)).toBeNull();
  });
});

describe('paceLine', () => {
  it('writes how many moves a day', () => {
    expect(paceLine(3)).toEqual({ kind: 'pace', action: 'change', item: '3 a day' });
  });
  it('takes one and the most Rounds allows', () => {
    expect(paceLine(1).item).toBe('1 a day');
    expect(paceLine(5).item).toBe('5 a day');
  });
  it('is null for a number Rounds would not keep', () => {
    for (const bad of [0, 6, -1, 2.5, '3', null, undefined, NaN]) expect(paceLine(bad)).toBeNull();
  });
});

describe('tell', () => {
  const line = { kind: 'later', action: 'move', item: 'Pitch', context: { a: 1 } };
  it('hands the line to the notes as Rounds and gives back what was kept', () => {
    const notes = { note: vi.fn(() => ({ kept: true })) };
    expect(tell(line, notes)).toEqual({ kept: true });
    expect(notes.note).toHaveBeenCalledWith('rounds', 'later', 'move', 'Pitch', { a: 1 });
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
