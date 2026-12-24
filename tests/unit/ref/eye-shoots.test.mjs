// ref/data/eye-shoots.js: The Eye's shoots as Ref shows them, with what the
// other device changed (Starky, 23 Dec: captured on the phone, the Mac's Ref
// still said Start a shoot for them).
import { describe, it, expect, beforeEach, vi } from 'vitest';

await import('../../../shared/data/sync-merge.js');
const same = window.DFSyncParts.same;
let E;
beforeEach(async () => {
  vi.resetModules();
  E = await import('../../../ref/data/eye-shoots.js');
});
const latest = (...a) => E.latestShoots(...a, same);

describe('latestShoots', () => {
  const was = { id: 's', status: 'planning', title: 'Roof' };
  it('takes what the other device changed', () => {
    expect(latest([was], { s: was }, [{ ...was, status: 'captured' }])).toEqual([{ ...was, status: 'captured' }]);
  });
  it('keeps what was changed here since', () => {
    expect(latest([{ ...was, status: 'delivered' }], { s: was }, [{ ...was, title: 'Rooftop' }])).toEqual([{ ...was, status: 'delivered', title: 'Rooftop' }]);
  });
  it('takes a field added there', () => {
    expect(latest([was], { s: was }, [{ ...was, date: '2027-01-09' }])).toEqual([{ ...was, date: '2027-01-09' }]);
  });
  it('takes a field away that is gone there, and leaves one added here', () => {
    const had = { ...was, date: '2026-12-01' };
    expect(latest([had], { s: had }, [was])).toStrictEqual([was]);
    expect(latest([{ ...was, note: 'new' }], { s: was }, [was])).toEqual([{ ...was, note: 'new' }]);
  });
  it('keeps the photos, which are never in the file', () => {
    const mine = { ...was, projectPhoto: 'data:p', talents: [{ name: 'Ana', photo: 'data:a' }] };
    const theirs = { ...was, status: 'captured', talents: [{ name: 'Ana' }] };
    expect(latest([mine], { s: { ...was, talents: [{ name: 'Ana' }] } }, [theirs])).toEqual([{ ...mine, status: 'captured' }]);
  });
  it('keeps the cover with nothing agreed yet, and takes a talent added there', () => {
    const mine = { ...was, projectPhoto: 'data:p', talents: [{ name: 'Ana', photo: 'data:a' }] };
    expect(latest([mine], null, [was])).toEqual([{ ...was, projectPhoto: 'data:p' }]);
    const both = [{ name: 'Ana' }, { name: 'Bo' }];
    expect(latest([mine], { s: { ...was, talents: [{ name: 'Ana' }] } }, [{ ...was, talents: both }])[0].talents).toEqual(both);
  });
  it('with nothing agreed yet, the file counts', () => {
    expect(latest([was], undefined, [{ ...was, status: 'captured' }])).toEqual([{ ...was, status: 'captured' }]);
  });
  it('adds a new one from there, and not one deleted here', () => {
    expect(latest([], {}, [was])).toEqual([was]);
    expect(latest([], { s: was }, [was])).toEqual([]);
  });
  it('leaves out one deleted there, unless it was changed here or is new here', () => {
    expect(latest([was], { s: was }, [])).toEqual([]);
    expect(latest([{ ...was, title: 'Mine' }], { s: was }, [])).toEqual([{ ...was, title: 'Mine' }]);
    expect(latest([was], {}, [])).toEqual([was]);
  });
  it('is none from nothing, or odd lists', () => {
    expect(latest(undefined, null, undefined)).toEqual([]);
    expect(latest([null, {}], null, 'no')).toEqual([]);
  });
});

describe('eyeShoots and lookAtEye', () => {
  const file = (shoots) => JSON.stringify({ app: 'the-eye', data: { shoots } });
  let text;
  let key;
  let suite;
  let state;
  beforeEach(() => {
    text = file([{ id: 's', status: 'captured' }]);
    key = { repo: 'o/r' };
    suite = true;
    state = { shoots: [{ id: 's', status: 'planning' }, null], titleDisplayMode: 'title' };
    window.DFData = { eyeState: () => state, inSuite: () => suite };
    Object.assign(window.DFSyncParts, {
      syncKey: async () => key, readFile: vi.fn(async () => ({ sha: 'v', text })), readText: (t, app) => (app === JSON.parse(t).app ? JSON.parse(t).data : null),
      getBase: vi.fn(async () => ({ shoots: { s: { id: 's', status: 'planning' } } })),
    });
  });
  it('is this device\'s own until the file is looked at, then the newer of the two', async () => {
    expect(E.eyeShoots()).toEqual({ shoots: [{ id: 's', status: 'planning' }], mode: 'title' });
    expect(await E.lookAtEye()).toBe(true);
    expect(window.DFSyncParts.readFile).toHaveBeenCalledWith(key, 'the-eye/the-eye.json');
    expect(window.DFSyncParts.getBase).toHaveBeenCalledWith('the-eye');
    expect(E.eyeShoots().shoots).toEqual([{ id: 's', status: 'captured' }]);
  });
  it('keeps what was changed here since The Eye last synced', async () => {
    state = { shoots: [{ id: 's', status: 'waiting_to_shoot' }] };
    await E.lookAtEye();
    expect(E.eyeShoots().shoots).toEqual([{ id: 's', status: 'waiting_to_shoot' }]);
  });
  it('says nothing is new when the file has not changed, or there is none', async () => {
    await E.lookAtEye();
    expect(await E.lookAtEye()).toBe(false);
    text = file([]);
    expect(await E.lookAtEye()).toBe(true);
    text = null;
    expect(await E.lookAtEye()).toBe(false);
  });
  it('does not look with no key, on its own, or without the shared data', async () => {
    key = null;
    expect(await E.lookAtEye()).toBe(false);
    key = { repo: 'o/r' };
    suite = false;
    expect(await E.lookAtEye()).toBe(false);
    delete window.DFData;
    expect(await E.lookAtEye()).toBe(false);
    expect(window.DFSyncParts.readFile).not.toHaveBeenCalled();
  });
  it('takes the file as it is when The Eye never synced here or has nothing', async () => {
    window.DFSyncParts.getBase = async () => null;
    state = null;
    await E.lookAtEye();
    expect(E.eyeShoots()).toEqual({ shoots: [{ id: 's', status: 'captured' }], mode: undefined });
  });
});
