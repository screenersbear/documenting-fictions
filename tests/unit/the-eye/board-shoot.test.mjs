// the-eye/components/board-shoot.js: shoots started from Ref's Start a shoot
// for them (Starky, 18 Dec): which links ask for one, which are stale, and the shoot.
import { describe, it, expect, vi } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/board-shoot.js');

function app() {
  let n = 0;
  const ed = { blankShootRecord: id => ({ id, title: '', talents: [], status: 'prospect' }), uid: () => `id${++n}` };
  window.EyeParts.addBoardShoot(ed);
  return ed;
}

describe('addBoardShoot', () => {
  it('adds exactly its names, and keeps what is on window.EyeParts', async () => {
    const ed = {};
    window.EyeParts.addBoardShoot(ed);
    expect(Object.keys(ed)).toEqual(['boardShootsToMake', 'staleBoardLinks', 'shootFromBoardLink']);
    window.EyeParts.other = 1;
    vi.resetModules();
    await import('../../../the-eye/components/board-shoot.js');
    expect(window.EyeParts.other).toBe(1);
  });
});

describe('boardShootsToMake', () => {
  const ed = app();
  it('picks the waiting links that ask for a shoot', () => {
    const want = { id: 'a', pending: true, makeShoot: true };
    expect(ed.boardShootsToMake([want, { id: 'b', pending: true }, { id: 'c', pending: false, makeShoot: true }, null])).toEqual([want]);
  });
  it('is empty with no links', () => { expect(ed.boardShootsToMake(undefined)).toEqual([]); });
});

describe('staleBoardLinks', () => {
  const ed = app();
  const now = Date.parse('2026-12-18T12:00:00Z');
  it('drops + New shoot links over a day old, never ones waiting for a shoot', () => {
    expect(ed.staleBoardLinks([
      { id: 'old', pending: true, createdAt: '2026-12-17T11:59:59Z' },
      { id: 'day', pending: true, createdAt: '2026-12-17T12:00:00Z' },
      { id: 'new', pending: true, createdAt: '2026-12-18T10:00:00Z' },
      { id: 'wait', pending: true, makeShoot: true, createdAt: '2026-01-01T00:00:00Z' },
      { id: 'done', pending: false, createdAt: '2026-01-01T00:00:00Z' },
      null,
    ], now)).toEqual(['old']);
  });
  it('is empty with no links', () => { expect(ed.staleBoardLinks(null, now)).toEqual([]); });
});

describe('shootFromBoardLink', () => {
  it('names the shoot for the board and puts its person on it, with their handle', () => {
    expect(app().shootFromBoardLink({ name: ' Ana in red ', client: { name: ' Ana Ruiz ', handle: ' @ana ' } })).toEqual({
      id: 'id1', title: 'Ana in red', status: 'prospect',
      talents: [{ id: 'id2', name: 'Ana Ruiz', socialHandles: [{ platform: 'instagram', handle: '@ana' }], photo: '' }],
    });
  });
  it('leaves the handle off when there is none', () => {
    expect(app().shootFromBoardLink({ name: 'B', client: { name: 'Bo', handle: '' } }).talents[0].socialHandles).toEqual([]);
  });
  it('makes a shoot with no talent for a board with no person, or no name', () => {
    expect(app().shootFromBoardLink({ name: 'C', client: { name: ' ' } }).talents).toEqual([]);
    const s = app().shootFromBoardLink({});
    expect([s.title, s.talents]).toEqual(['', []]);
  });
});
