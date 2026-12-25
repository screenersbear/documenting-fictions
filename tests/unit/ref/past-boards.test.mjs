// ref/data/past-boards.js: Past shoots on Mood boards (Starky, 23 Dec).
import { describe, it, expect } from 'vitest';
import { pastBoardIds, copyName, boardCopy } from '../../../ref/data/past-boards.js';

const shoots = [
  null, { status: 'captured' },
  { id: 'shot', status: 'captured' }, { id: 'done', status: 'delivered', archived: true },
  { id: 'plan', status: 'planning' }, { id: 'late', status: 'rescheduled' }, { id: 'new' },
  { id: 'off', status: 'canceled' }, { id: 'shelved', status: 'planning', archived: true },
];
const on = (...ids) => ids.map((toId) => ({ fromId: 'b', toId }));
const isPast = (links) => pastBoardIds(shoots, links).has('b');

describe('pastBoardIds', () => {
  it('has a board once every shoot it is on has been captured', () => {
    expect(isPast(on('shot'))).toBe(true);
    expect(isPast(on('done'))).toBe(true);
    expect(isPast(on('shot', 'done'))).toBe(true);
  });
  it('leaves it up while any shoot is still to come, whichever was sent first', () => {
    expect(isPast(on('shot', 'plan'))).toBe(false);
    expect(isPast(on('plan', 'shot'))).toBe(false);
    expect(isPast(on('shot', 'late'))).toBe(false);
    expect(isPast(on('shot', 'new'))).toBe(false);
    expect(isPast([...on('shot'), { fromId: 'b', toId: null, pending: true }])).toBe(false);
  });
  it('passes over shoots called off, put away unshot or deleted', () => {
    expect(isPast(on('shot', 'off', 'shelved', 'gone'))).toBe(true);
    expect(isPast(on('off', 'shelved', 'gone'))).toBe(false);
  });
  it('keeps each board apart', () => {
    expect([...pastBoardIds(shoots, [{ fromId: 'a', toId: 'shot' }, { fromId: 'c', toId: 'plan' }])]).toEqual(['a']);
  });
  it('is none with nothing, or odd records', () => {
    expect(pastBoardIds(shoots, []).size).toBe(0);
    expect(pastBoardIds(undefined, undefined).size).toBe(0);
    expect(pastBoardIds('no', 'no')).toEqual(new Set());
    expect(pastBoardIds(shoots, [null, { toId: 'shot' }]).size).toBe(0);
  });
});

describe('copyName', () => {
  it('says copy, then counts up past the ones there', () => {
    expect(copyName('Red', ['Red'])).toBe('Red copy');
    expect(copyName('Red', ['Red', 'Red copy'])).toBe('Red copy 2');
    expect(copyName('Red', ['Red copy', 'Red copy 2', 'Red copy 3'])).toBe('Red copy 4');
  });
  it('trims, and names a board with no name', () => {
    expect(copyName(' Red ')).toBe('Red copy');
    expect(copyName('  ', [])).toBe('Untitled board copy');
    expect(copyName(undefined, null)).toBe('Untitled board copy');
  });
});

describe('boardCopy', () => {
  const board = { id: 'b', createdAt: '1', updatedAt: '2', name: 'Red', shape: 'wide-16x9', style: 'four', fromPdf: true, client: { name: 'Ana' }, pages: [{ title: 'One', images: [{ id: 'p1' }, null] }] };
  it('has the same pages and look, as a new board for nobody yet', () => {
    expect(boardCopy(board, ['Red'])).toEqual({ name: 'Red copy', shape: 'wide-16x9', style: 'four', pages: board.pages });
  });
  it('is not canceled or postponed, whatever the original was', () => {
    expect(boardCopy({ ...board, off: 'canceled', offAt: 'x' }, ['Red'])).toEqual(boardCopy(board, ['Red']));
  });
  it('shares nothing with the original, so changing it leaves that alone', () => {
    const copy = boardCopy(board, []);
    copy.pages[0].images[0].id = 'other';
    copy.pages.push({});
    expect(board.pages).toEqual([{ title: 'One', images: [{ id: 'p1' }, null] }]);
  });
  it('copies a board with no pages', () => {
    expect(boardCopy({ id: 'x', name: 'Bare', pages: [] }, ['Bare copy'])).toEqual({ name: 'Bare copy 2', pages: [] });
  });
});
