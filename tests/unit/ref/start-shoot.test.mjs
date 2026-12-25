// ref/data/start-shoot.js: Start a shoot for them (Starky, 18 Dec).
import { describe, it, expect } from 'vitest';
import { shootWaitingFor, canStartShoot, startShootLink, startedWords } from '../../../ref/data/start-shoot.js';

describe('shootWaitingFor', () => {
  it('is true when a shoot is asked for from this board and not made yet', () => {
    expect(shootWaitingFor([null, { fromId: 'b1', makeShoot: true, pending: true }], 'b1')).toBe(true);
  });
  it('is false for another board, a made one, or a plain link', () => {
    expect(shootWaitingFor([{ fromId: 'b2', makeShoot: true, pending: true }], 'b1')).toBe(false);
    expect(shootWaitingFor([{ fromId: 'b1', makeShoot: true, pending: false }], 'b1')).toBe(false);
    expect(shootWaitingFor([{ fromId: 'b1', makeShoot: 'yes', pending: true }], 'b1')).toBe(false);
    expect(shootWaitingFor([{ fromId: 'b1', pending: true }], 'b1')).toBe(false);
    expect(shootWaitingFor(undefined, 'b1')).toBe(false);
  });
});

describe('canStartShoot', () => {
  const board = { client: { name: 'Ana' }, pages: [{}] };
  it('is true for a board for someone, with pages, on no shoot and none coming', () => {
    expect(canStartShoot(board, { onShoots: [], waiting: false, coming: false })).toBe(true);
    expect(canStartShoot(board)).toBe(true);
  });
  it('is false once it is on a shoot, one is waiting, or they have one coming', () => {
    expect(canStartShoot(board, { onShoots: ['Red'] })).toBe(false);
    expect(canStartShoot(board, { waiting: true })).toBe(false);
    expect(canStartShoot(board, { coming: true })).toBe(false);
  });
  it('is false while its shoot is postponed or canceled', () => {
    expect(canStartShoot({ ...board, off: 'postponed' })).toBe(false);
    expect(canStartShoot({ ...board, off: 'canceled' })).toBe(false);
  });
  it('is false with nobody on it, no pages or no board', () => {
    expect(canStartShoot({ client: { name: ' ' }, pages: [{}] })).toBe(false);
    expect(canStartShoot({ pages: [{}] })).toBe(false);
    expect(canStartShoot({ client: { name: 'Ana' }, pages: [] })).toBe(false);
    expect(canStartShoot({ client: { name: 'Ana' } })).toBe(false);
    expect(canStartShoot(null)).toBe(false);
  });
});

describe('startShootLink', () => {
  it('asks The Eye to make the shoot, with the drawn board', () => {
    const client = { name: 'Ana', handle: '@ana' };
    expect(startShootLink({ id: 'b1', name: 'Red' }, { pageCount: 2, photoCount: 9 }, 'k1', client, '2026-12-18T12:00:00Z')).toEqual({
      fromApp: 'ref', fromId: 'b1', toApp: 'the-eye', toId: null, type: 'moodboard',
      name: 'Red', pageCount: 2, photoCount: 9,
      drawnAt: '2026-12-18T12:00:00Z', drawnOf: 'k1', frozenAt: null, importedAt: null, pending: true, makeShoot: true,
      client,
    });
  });
});

describe('startedWords', () => {
  it('names them by first name', () => {
    expect(startedWords({ client: { name: '  Ana Ruiz ' } })).toBe("A shoot for Ana is waiting in The Eye. It's on your shoots the next time you open it.");
  });
  it('says them with no name', () => {
    expect(startedWords({ client: { name: '' } })).toBe("A shoot for them is waiting in The Eye. It's on your shoots the next time you open it.");
    expect(startedWords(null)).toBe("A shoot for them is waiting in The Eye. It's on your shoots the next time you open it.");
  });
});
