// ref/data/off-store.js: a board's shoot postponed, canceled or on again, kept, and Rounds told (Starky, 25 Dec).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { loadDFData } from '../shared/_env.mjs';

let D; let db; let O;
beforeEach(async () => {
  D = await loadDFData();
  db = await import('../../../ref/data/db.js');
  O = await import('../../../ref/data/off-store.js');
});
afterEach(() => { vi.restoreAllMocks(); });

const asks = async () => (await D.roundsAsks()).map((l) => l.ask);
const yes = () => D.saveLink({ fromApp: 'rounds', fromId: 'p1', toApp: 'ref', toId: 'b1', type: 'new-client', name: 'Dana', said: '2026-12-07' });
const board = (o) => db.keepBoard({ id: 'b1', name: 'Dana', pages: [{}], updatedAt: 'then', ...o });

describe('keepOff', () => {
  it('cancels: kept on the board, its day left alone, and the yes taken back in Rounds', async () => {
    const link = await yes();
    await board({ client: { name: 'Dana', from: link.id } });
    const now = await O.keepOff('b1', 'canceled');
    expect(now).toMatchObject({ off: 'canceled', updatedAt: 'then' });
    expect(now.offAt).toMatch(/^\d{4}-/);
    expect(await db.getBoard('b1')).toEqual(now);
    expect(await asks()).toEqual([{ do: 'shoot-off', personId: 'p1' }]);
  });
  it('on again after a cancel: off the board, and the yes given back', async () => {
    const link = await yes();
    await board({ off: 'canceled', offAt: 'x', client: { name: 'Dana', from: link.id } });
    expect(await O.keepOff('b1', '')).not.toHaveProperty('off');
    expect(await db.getBoard('b1')).not.toHaveProperty('offAt');
    expect(await asks()).toEqual([{ do: 'shoot-on', personId: 'p1', day: '2026-12-07' }]);
  });
  it('postponed and back on: Rounds has nothing to do', async () => {
    const link = await yes();
    await board({ client: { name: 'Dana', from: link.id } });
    expect((await O.keepOff('b1', 'postponed')).off).toBe('postponed');
    expect(await O.keepOff('b1', '')).not.toHaveProperty('off');
    expect(await asks()).toEqual([]);
  });
  it('leaves a board that is on already as it is, and gives null for one that is gone', async () => {
    const b = await board({});
    const keep = vi.spyOn(D, 'askRounds');
    expect(await O.keepOff('b1', '')).toEqual(b);
    expect(await O.keepOff('nope', 'canceled')).toBeNull();
    expect(keep).not.toHaveBeenCalled();
  });
  it('a board of your own, or for someone not from a yes, tells no one', async () => {
    await board({});
    await O.keepOff('b1', 'canceled');
    await board({ client: { name: 'Dana' } });
    await O.keepOff('b1', 'canceled');
    expect(await asks()).toEqual([]);
  });
  it('on a device without the yes, finds them by who the board is for', async () => {
    await D.gatherPeople([{ name: 'Bo Li', instagram: 'bo', roundsId: 'p7' }, { name: 'Dana Ortiz', instagram: 'dana', roundsId: 'p9' }]);
    await board({ client: { name: 'Dana Ortiz', handle: 'dana', from: 'elsewhere' } });
    await O.keepOff('b1', 'canceled');
    expect(await asks()).toEqual([{ do: 'shoot-off', personId: 'p9' }]);
  });
  it('and asks nothing when nobody there fits', async () => {
    await board({ client: { name: 'Dana Ortiz', handle: 'dana', from: 'elsewhere' } });
    await O.keepOff('b1', 'canceled');
    expect(await asks()).toEqual([]);
  });
});

describe('tellRounds', () => {
  const link = { fromApp: 'rounds', fromId: 'p1', said: '2026-12-07' };
  it('asks Rounds to take the yes back', async () => {
    await O.tellRounds(link, 'canceled');
    expect(await asks()).toEqual([{ do: 'shoot-off', personId: 'p1' }]);
  });
  it('asks nothing for a postponed shoot', async () => {
    await O.tellRounds(link, 'postponed');
    expect(await asks()).toEqual([]);
  });
  it('a failed ask is noted, not thrown', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(window.DFData, 'askRounds').mockRejectedValue(new Error('full'));
    await O.tellRounds(link, 'canceled');
    expect(said).toHaveBeenCalled();
  });
});
