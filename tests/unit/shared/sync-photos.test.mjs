// shared/data/sync-photos.js: each photo's picture sent once and fetched
// once, a few each way per turn. GitHub is stood in for behind fetch.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';

let S;
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  globalThis.IDBKeyRange = IDBKeyRange;
  delete window.DFSyncParts;
  delete window.DFSync;
  vi.resetModules();
  for (const f of ['sync-merge', 'sync-github', 'sync-key', 'sync-run', 'sync-photos']) await import(`../../../shared/data/${f}.js`);
  S = window.DFSyncParts;
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('photoPlan', () => {
  it('sends what is here and not sent; fetches what is listed and not here', () => {
    expect(S.photoPlan(['a', 'b', 'c'], ['a', 'b'], ['a'])).toEqual({ send: ['b'], fetch: ['c'] });
  });
  it('never sends a picture that is not listed, nor fetches one that is waiting', () => {
    expect(S.photoPlan(['a', 'c'], ['a', 'x'], [], ['c'])).toEqual({ send: ['a'], fetch: [] });
  });
  it('at most `most` each way, six by default', () => {
    const ids = Array.from({ length: 20 }, (_, i) => `p${i}`);
    expect(S.photoPlan(ids, ids.slice(0, 10), []).send).toHaveLength(6);
    expect(S.photoPlan(ids, [], []).fetch).toHaveLength(6);
    expect(S.photoPlan(ids, [], [], [], 2).fetch).toEqual(['p0', 'p1']);
  });
  it('nothing from nothing, and lists given twice count once', () => {
    expect(S.photoPlan([], [], [])).toEqual({ send: [], fetch: [] });
    expect(S.photoPlan(['a', 'a'], [], [])).toEqual({ send: [], fetch: ['a'] });
  });
});

describe('waitingAt', () => {
  it('waits ten minutes after GitHub had nothing', () => {
    expect(S.waitingAt({ a: 0, b: 1000 }, 10 * 60 * 1000 - 1)).toEqual(['a', 'b']);
    expect(S.waitingAt({ a: 0, b: 1000 }, 10 * 60 * 1000)).toEqual(['b']);
  });
  it('none when nothing is waiting', () => { expect(S.waitingAt({}, 5)).toEqual([]); });
});

// A repository of pictures behind fetch.
function pictures(files = {}, { put = 201 } = {}) {
  const reply = (status, body) => ({ status, ok: status < 300, headers: { get: () => null }, json: async () => body, arrayBuffer: async () => body });
  const f = vi.fn(async (url, opts) => {
    const name = url.split('/contents/')[1];
    if (opts.method === 'PUT') { files[name] = S.base64ToBytes(JSON.parse(opts.body).content); return reply(put, {}); }
    return name in files ? reply(200, files[name].buffer) : reply(404, {});
  });
  vi.stubGlobal('fetch', f);
  return { files, f };
}
const key = () => S.setMeta('key', { repo: 'me/data', token: 't' });
function notebook({ listed = [], here = {} } = {}) {
  const kept = {};
  return {
    kept,
    pics: {
      app: 'ref', folder: 'ref/photos',
      listed: async () => listed,
      here: async () => Object.keys(here),
      read: async (id) => here[id],
      keep: async (id, bytes) => { kept[id] = [...bytes]; },
    },
  };
}

describe('movePhotos', () => {
  it('with no key does nothing', async () => {
    const { f } = pictures();
    expect(await S.movePhotos(notebook().pics)).toEqual({ sent: 0, got: 0 });
    expect(f).not.toHaveBeenCalled();
  });
  it('sends this device\'s pictures once, and fetches the missing ones once', async () => {
    await key();
    const repo = pictures({ 'ref/photos/b.jpg': new Uint8Array([9]) });
    const n = notebook({ listed: ['a', 'b'], here: { a: new Uint8Array([1, 2]) } });
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 1, got: 1 });
    expect([...repo.files['ref/photos/a.jpg']]).toEqual([1, 2]);
    expect(n.kept).toEqual({ b: [9] });
    expect(await S.getMeta('sent-ref')).toEqual(['a', 'b']);
    repo.f.mockClear();
    n.pics.here = async () => ['a', 'b'];
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 0, got: 0 });
    expect(repo.f).not.toHaveBeenCalled();
  });
  it('a picture no device has sent yet is looked for again only after a wait', async () => {
    await key();
    const repo = pictures();
    const n = notebook({ listed: ['c'] });
    let now = 1000;
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 0, got: 0 });
    expect(repo.f).toHaveBeenCalledTimes(1);
    await S.movePhotos(n.pics, () => now);
    expect(repo.f).toHaveBeenCalledTimes(1);
    now += 10 * 60 * 1000;
    repo.files['ref/photos/c.jpg'] = new Uint8Array([3]);
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 0, got: 1 });
  });
  it('a send that clashed with another write is tried again next turn', async () => {
    await key();
    pictures({}, { put: 409 });
    const n = notebook({ listed: ['a'], here: { a: new Uint8Array([1]) } });
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 0, got: 0 });
    expect(await S.getMeta('sent-ref', [])).toEqual([]);
  });
  it('a picture that cannot be read here is skipped', async () => {
    await key();
    const { f } = pictures();
    const n = notebook({ listed: ['a'], here: { a: null } });
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 0, got: 0 });
    expect(f).not.toHaveBeenCalled();
  });
  it('is on window.DFSync for the notebooks', () => {
    expect(window.DFSync.movePhotos).toBe(S.movePhotos);
  });
});

describe('loaded on its own', () => {
  it('sets up its parts without the rest of sync, and leaves window.DFSync alone', async () => {
    delete window.DFSyncParts;
    delete window.DFSync;
    vi.resetModules();
    await import('../../../shared/data/sync-photos.js');
    expect(typeof window.DFSyncParts.photoPlan).toBe('function');
    expect(window.DFSync).toBeUndefined();
  });
});
