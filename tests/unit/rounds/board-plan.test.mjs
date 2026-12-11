// rounds/data/board-plan.js: a yes to a shoot, planned (Starky, 11 Dec: no
// thank-you for a yes, the planning starts). SET THE DATE: the move done
// with a promise of the mood board by then; NO MOOD BOARD: done, nothing
// more; Undo puts them back. Over Rounds' real database (fake-indexeddb).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadDFData } from '../shared/_env.mjs';

let B; // rounds/data/board-plan.js
let S; // rounds/data/one-move-store.js
let db; // rounds/data/db.js
const TODAY = '2026-12-11'; // a Friday
const NOW = new Date(2026, 11, 11, 10, 0, 0).getTime();
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  await loadDFData();
  db = await import('../../../rounds/data/db.js');
  B = await import('../../../rounds/data/board-plan.js');
  S = await import('../../../rounds/data/one-move-store.js');
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const ana = (o) => ({ id: 'a', name: 'Ana Lee', group: 'client', added: '2026-10-01', letGo: false, shoots: [], lastMove: '2026-12-01', next: { kind: 'yes', due: TODAY, step: 0 }, ...o });
const strip = ({ createdAt, updatedAt, ...rest }) => rest;
const saved = async (id) => strip(await db.getPerson(id));

describe('boardDay', () => {
  it('keeps a day from today on', () => {
    expect(B.boardDay('2026-12-18', TODAY)).toBe('2026-12-18');
    expect(B.boardDay(TODAY, TODAY)).toBe(TODAY);
    expect(B.boardDay('2027-01-04', TODAY)).toBe('2027-01-04'); // across a year
  });
  it('gives a week from today for a day gone by', () => {
    expect(B.boardDay('2026-12-10', TODAY)).toBe('2026-12-18');
    expect(B.BOARD_GAP).toBe(7);
  });
  it('gives a week from today for nothing, or what is not a day', () => {
    expect(B.boardDay('', TODAY)).toBe('2026-12-18');
    expect(B.boardDay(undefined, TODAY)).toBe('2026-12-18');
    expect(B.boardDay('2026-12-32', TODAY)).toBe('2026-12-18');
    expect(B.boardDay('2026-12-28', '2026-12-28')).toBe('2026-12-28');
    expect(B.boardDay('', '2026-12-28')).toBe('2027-01-04'); // into the next year
  });
});

describe('boardWords', () => {
  it('says when it is due', () => {
    expect(B.boardWords('2026-12-18')).toBe('Mood board due Fri 18 Dec.');
  });
  it('says there is none', () => {
    expect(B.boardWords('')).toBe('Done. No mood board this time.');
    expect(B.boardWords(undefined)).toBe('Done. No mood board this time.');
  });
  it('takes what is not a day as none', () => {
    expect(B.boardWords('soon')).toBe('Done. No mood board this time.');
  });
});

describe('planBoard', () => {
  it('SET THE DATE: the move done, with a promise of the mood board by then', async () => {
    const p = ana();
    await db.savePerson(p);
    const done = await B.planBoard(p, '2026-12-18');
    expect(done.line).toMatchObject({ personId: 'a', kind: 'yes', day: TODAY, board: '2026-12-18' });
    expect(done.line).not.toHaveProperty('said');
    const after = await saved('a');
    expect(after.lastMove).toBe(TODAY);
    expect(after.next.kind).not.toBe('yes');
    expect(after.promises).toEqual([{ id: expect.stringMatching(/^pr-/), mine: true, what: 'Mood board', due: '2026-12-18', made: TODAY, open: true, moveId: done.line.id }]);
    expect((await db.listMoves()).map(strip)).toEqual([done.line]);
    expect(B.BOARD_WHAT).toBe('Mood board');
  });
  it('NO MOOD BOARD: the move done, nothing promised', async () => {
    const p = ana();
    await db.savePerson(p);
    const done = await B.planBoard(p, '');
    expect(done.line).toMatchObject({ kind: 'yes', day: TODAY, board: 'none' });
    expect((await saved('a')).promises).toBeUndefined();
    expect((await db.listMoves()).map(strip)).toEqual([done.line]);
  });
  it('takes what is not a day as no mood board', async () => {
    const p = ana();
    await db.savePerson(p);
    expect((await B.planBoard(p, '2026-13-01')).line.board).toBe('none');
  });
  it('Undo puts them back as they were, promise and all', async () => {
    const p = ana();
    await db.savePerson(p);
    const done = await B.planBoard(p, '2026-12-18');
    await S.undoOneMove(done);
    expect(await saved('a')).toEqual(p);
    expect(await db.listMoves()).toEqual([]);
  });
});
