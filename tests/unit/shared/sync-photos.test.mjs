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
  for (const f of ['sync-merge', 'sync-times', 'sync-github', 'sync-key', 'sync-run', 'sync-photos']) await import(`../../../shared/data/${f}.js`);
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
  it('at most `most` each way: 30 sent and 40 fetched by default', () => {
    const ids = Array.from({ length: 50 }, (_, i) => `p${i}`);
    expect(S.photoPlan(ids, ids, []).send).toHaveLength(30);
    expect(S.photoPlan(ids, [], []).fetch).toHaveLength(40);
    expect(S.photoPlan(ids, [], [], [], 2).fetch).toEqual(['p0', 'p1']);
    expect(S.photoPlan(ids, ids.slice(0, 5), [], [], { send: 1, fetch: 3 })).toEqual({ send: ['p0'], fetch: ['p5', 'p6', 'p7'] });
    expect(S.photoPlan(ids, [], [], [], { send: Infinity, fetch: Infinity }).fetch).toHaveLength(50);
  });
  it('nothing from nothing, and lists given twice count once', () => {
    expect(S.photoPlan([], [], [])).toEqual({ send: [], fetch: [] });
    expect(S.photoPlan(['a', 'a'], [], [])).toEqual({ send: [], fetch: ['a'] });
  });
});

describe('waitFor', () => {
  // Starky, 12 Dec: the words of a new layout reached the phone before its
  // pictures were sent, and the phone then waited ten minutes before looking
  // again. Now it looks again after 10 s, then 20 s, 40 s... up to 5 minutes.
  it('10 s after the first miss, twice as long after each one after', () => {
    expect(S.waitFor(1)).toBe(10 * 1000);
    expect(S.waitFor(2)).toBe(20 * 1000);
    expect(S.waitFor(3)).toBe(40 * 1000);
    expect(S.waitFor(5)).toBe(160 * 1000);
  });
  it('never longer than 5 minutes, however many misses', () => {
    expect(S.waitFor(6)).toBe(5 * 60 * 1000);
    expect(S.waitFor(1000)).toBe(5 * 60 * 1000);
  });
  it('no misses, or bad counts, wait the shortest time', () => {
    expect(S.waitFor(0)).toBe(10 * 1000);
    expect(S.waitFor(-3)).toBe(10 * 1000);
    expect(S.waitFor(NaN)).toBe(10 * 1000);
    expect(S.waitFor(undefined)).toBe(10 * 1000);
  });
});

describe('waitingAt', () => {
  it('a photo waits after GitHub had nothing, longer after each miss', () => {
    const looked = { a: { at: 0, misses: 1 }, b: { at: 0, misses: 2 } };
    expect(S.waitingAt(looked, 10 * 1000 - 1)).toEqual(['a', 'b']);
    expect(S.waitingAt(looked, 10 * 1000)).toEqual(['b']);
    expect(S.waitingAt(looked, 20 * 1000)).toEqual([]);
  });
  it('none when nothing is waiting', () => { expect(S.waitingAt({}, 5)).toEqual([]); });
  it('a record without its misses counts as one miss', () => {
    expect(S.waitingAt({ a: { at: 100 } }, 100 + 9999)).toEqual(['a']);
    expect(S.waitingAt({ a: { at: 100 } }, 100 + 10000)).toEqual([]);
  });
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
    expect(await S.movePhotos(notebook().pics)).toEqual({ sent: 0, got: 0, more: false });
    expect(f).not.toHaveBeenCalled();
  });
  it('sends this device\'s pictures once, and fetches the missing ones once', async () => {
    await key();
    const repo = pictures({ 'ref/photos/b.jpg': new Uint8Array([9]) });
    const n = notebook({ listed: ['a', 'b'], here: { a: new Uint8Array([1, 2]) } });
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 1, got: 1, more: false });
    expect([...repo.files['ref/photos/a.jpg']]).toEqual([1, 2]);
    expect(n.kept).toEqual({ b: [9] });
    expect(await S.getMeta('sent-ref')).toEqual(['a', 'b']);
    repo.f.mockClear();
    n.pics.here = async () => ['a', 'b'];
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 0, got: 0, more: false });
    expect(repo.f).not.toHaveBeenCalled();
  });
  it('a picture no device has sent yet is looked for again soon, then less often', async () => {
    await key();
    const repo = pictures();
    const n = notebook({ listed: ['c'] });
    let now = 1000;
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 0, got: 0, more: false });
    expect(repo.f).toHaveBeenCalledTimes(1);
    await S.movePhotos(n.pics, () => now + 9999);
    expect(repo.f).toHaveBeenCalledTimes(1);
    now += 10 * 1000; // 10 s on: looked for again, still not there
    await S.movePhotos(n.pics, () => now);
    expect(repo.f).toHaveBeenCalledTimes(2);
    await S.movePhotos(n.pics, () => now + 19999); // now it waits 20 s
    expect(repo.f).toHaveBeenCalledTimes(2);
    now += 20 * 1000;
    repo.files['ref/photos/c.jpg'] = new Uint8Array([3]);
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 0, got: 1, more: false });
    expect(n.kept).toEqual({ c: [3] });
  });
  it('a picture that arrives is not waited for any more', async () => {
    await key();
    const repo = pictures();
    const n = notebook({ listed: ['c'] });
    expect(S.lookedFor('ref')).toEqual({}); // nothing looked for yet
    expect(S.lookedFor('no-such-notebook')).toEqual({});
    await S.movePhotos(n.pics, () => 0);
    expect(S.lookedFor('ref')).toEqual({ c: { at: 0, misses: 1 } });
    repo.files['ref/photos/c.jpg'] = new Uint8Array([4]);
    expect(await S.movePhotos(n.pics, () => 10 * 1000)).toEqual({ sent: 0, got: 1, more: false });
    expect(S.waitingAt(S.lookedFor('ref'), 10 * 1000)).toEqual([]);
    expect(S.lookedFor('ref')).toEqual({});
  });
  it('a picture the notebook has no use for is not counted, and not fetched every turn (24 Dec)', async () => {
    await key();
    const repo = pictures({ 'ref/photos/v.jpg': new Uint8Array([9]) });
    const n = notebook({ listed: ['v'] });
    n.pics.keep = async () => false;
    expect(await S.movePhotos(n.pics, () => 0)).toEqual({ sent: 0, got: 0, more: false });
    expect(await S.movePhotos(n.pics, () => 60 * 1000)).toEqual({ sent: 0, got: 0, more: false });
    expect(repo.f).toHaveBeenCalledTimes(1);
    await S.movePhotos(n.pics, () => 5 * 60 * 1000); // looked at again after the longest wait
    expect(repo.f).toHaveBeenCalledTimes(2);
  });
  it('a send that clashed with another write is tried again next turn', async () => {
    await key();
    pictures({}, { put: 409 });
    const n = notebook({ listed: ['a'], here: { a: new Uint8Array([1]) } });
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 0, got: 0, more: false });
    expect(await S.getMeta('sent-ref', [])).toEqual([]);
  });
  it('a picture that cannot be read here is skipped', async () => {
    await key();
    const { f } = pictures();
    const n = notebook({ listed: ['a'], here: { a: null } });
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 0, got: 0, more: false });
    expect(f).not.toHaveBeenCalled();
  });
  it('is on window.DFSync for the notebooks', () => {
    expect(window.DFSync.movePhotos).toBe(S.movePhotos);
  });
});

describe('photosLeft and sendLeft (Starky, 14 Dec: the Mac keeps sending after its window is closed)', () => {
  it('counts the photos this device still has to send', async () => {
    await key();
    pictures({}, { put: 409 });
    const n = notebook({ listed: ['a', 'b', 'c'], here: { a: new Uint8Array([1]), b: new Uint8Array([2]), x: new Uint8Array([3]) } });
    await S.movePhotos(n.pics);
    expect(await S.photosLeft()).toBe(2); // a and b; c isn't here, x isn't in a box
    pictures();
    await S.movePhotos(n.pics);
    expect(await S.photosLeft()).toBe(0);
  });
  it('is 0 before any photos were moved, with no key, and after a reset', async () => {
    expect(await S.photosLeft()).toBe(0);
    const n = notebook({ listed: ['a'], here: { a: new Uint8Array([1]) } });
    await S.movePhotos(n.pics);
    expect(await S.photosLeft()).toBe(0); // no key: nothing goes anywhere
    await key();
    expect(await S.photosLeft()).toBe(1);
    S.resetPhotoPace();
    expect(await S.photosLeft()).toBe(0);
  });
  it('sendLeft runs a turn now, then says how many are left', async () => {
    await key();
    pictures();
    const n = notebook({ listed: ['a'], here: { a: new Uint8Array([1]) } });
    S.runNow = vi.fn(async () => S.movePhotos(n.pics));
    expect(await S.sendLeft()).toBe(0);
    expect(S.runNow).toHaveBeenCalledTimes(1);
  });
  it('sendLeft with no sync running only counts', async () => {
    await key();
    pictures({}, { put: 409 });
    const n = notebook({ listed: ['a', 'b'], here: { a: new Uint8Array([1]), b: new Uint8Array([2]) } });
    await S.movePhotos(n.pics);
    delete S.runNow;
    expect(await S.sendLeft()).toBe(2);
  });
  it('are on window.DFSync for the Mac app', () => {
    expect(typeof S.photosLeft).toBe('function');
    expect(window.DFSync.photosLeft).toBe(S.photosLeft);
    expect(window.DFSync.sendLeft).toBe(S.sendLeft);
  });
});

describe('writeRoom', () => {
  const min = 60 * 1000;
  it('60 a minute and 400 an hour by default', () => {
    expect(S.writeRoom([], 0)).toBe(60);
    expect(S.writeRoom(Array(59).fill(0), 1)).toBe(1);
    expect(S.writeRoom(Array(60).fill(0), 1)).toBe(0);
    expect(S.writeRoom(Array(60).fill(0), min)).toBe(60);
    expect(S.writeRoom(Array(390).fill(0), 2 * min)).toBe(10);
    expect(S.writeRoom(Array(400).fill(0), 2 * min)).toBe(0);
    expect(S.writeRoom(Array(400).fill(0), 60 * min)).toBe(60);
  });
  it('never below nothing, with limits given', () => {
    expect(S.writeRoom(Array(9).fill(5), 6, 3, 100)).toBe(0);
    expect(S.writeRoom([0, 1], 2, 5, 4)).toBe(2);
  });
});

describe('slowUntil', () => {
  it('the time GitHub said to wait until, or 0', () => {
    expect(S.slowUntil({ wait: 5000 }, 100)).toBe(5100);
    expect(S.slowUntil({ wait: 0 }, 100)).toBe(0);
    expect(S.slowUntil(new Error('x'), 100)).toBe(0);
    expect(S.slowUntil(null, 100)).toBe(0);
  });
});

describe('movePhotos, faster (Starky, 2026-12-10)', () => {
  const ids = (n, from = 0) => Array.from({ length: n }, (_, i) => `p${i + from}`);
  it('sends up to 30 a turn, and says more are left while they are', async () => {
    await key();
    const repo = pictures();
    const here = Object.fromEntries(ids(45).map((id) => [id, new Uint8Array([1])]));
    const n = notebook({ listed: ids(45), here });
    let now = 0;
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 30, got: 0, more: true });
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 15, got: 0, more: false });
    expect(Object.keys(repo.files)).toHaveLength(45);
  });
  it('fetches up to 40 a turn, four at a time, keeping them in order one after another', async () => {
    await key();
    const files = Object.fromEntries(ids(50).map((id, i) => [`ref/photos/${id}.jpg`, new Uint8Array([i])]));
    let open = 0;
    let most = 0;
    const reply = (status, body) => ({ status, ok: status < 300, headers: { get: () => null }, arrayBuffer: async () => body });
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      open += 1; most = Math.max(most, open);
      await new Promise((r) => setTimeout(r, 1));
      open -= 1;
      const name = url.split('/contents/')[1];
      return name in files ? reply(200, files[name].buffer) : reply(404, {});
    }));
    const n = notebook({ listed: ids(50) });
    const order = [];
    let keeping = 0;
    n.pics.keep = async (id) => { keeping += 1; expect(keeping).toBe(1); order.push(id); await Promise.resolve(); keeping -= 1; };
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 0, got: 40, more: true });
    expect(most).toBe(4);
    expect(order).toEqual(ids(40));
    n.pics.here = async () => order;
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 0, got: 10, more: false });
  });
  it('stays under 60 pictures written a minute', async () => {
    await key();
    pictures();
    const here = Object.fromEntries(ids(70).map((id) => [id, new Uint8Array([1])]));
    const n = notebook({ listed: ids(70), here });
    let now = 0;
    expect((await S.movePhotos(n.pics, () => now)).sent).toBe(30);
    expect((await S.movePhotos(n.pics, () => now)).sent).toBe(30);
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 0, got: 0, more: false });
    now += 60 * 1000;
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 10, got: 0, more: false });
  });
  it('nothing moved means no turn straight after, even with more left', async () => {
    await key();
    pictures({}, { put: 409 });
    const here = Object.fromEntries(ids(35).map((id) => [id, new Uint8Array([1])]));
    expect(await S.movePhotos(notebook({ listed: ids(35), here }).pics)).toEqual({ sent: 0, got: 0, more: false });
  });
  it('GitHub asking to slow down: pictures wait as long as it said, then go on', async () => {
    await key();
    const files = {};
    let slow = 1;
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      const name = url.split('/contents/')[1];
      if (slow > 0) { slow -= 1; return { status: 429, ok: false, headers: { get: (k) => (k === 'retry-after' ? '30' : null) } }; }
      files[name] = 1;
      return { status: 201, ok: true, headers: { get: () => null }, json: async () => ({}) };
    }));
    const n = notebook({ listed: ['a', 'b'], here: { a: new Uint8Array([1]), b: new Uint8Array([2]) } });
    let now = 1000;
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 0, got: 0, more: false });
    now += 29 * 1000;
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 0, got: 0, more: false });
    now += 1000;
    expect(await S.movePhotos(n.pics, () => now)).toEqual({ sent: 2, got: 0, more: false });
  });
  it('a slow-down while fetching keeps what came before it', async () => {
    await key();
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      if (calls === 6) return { status: 403, ok: false, headers: { get: (k) => (k === 'x-ratelimit-remaining' ? '0' : null) } };
      return { status: 200, ok: true, headers: { get: () => null }, arrayBuffer: async () => new Uint8Array([calls]).buffer };
    }));
    const n = notebook({ listed: ids(10) });
    expect(await S.movePhotos(n.pics)).toEqual({ sent: 0, got: 7, more: false });
    expect(Object.keys(n.kept)).toHaveLength(7);
    expect(await S.getMeta('sent-ref')).toHaveLength(7);
  });
  it('any other error while fetching is thrown, after keeping the rest of its group', async () => {
    await key();
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      if (calls === 2) return { status: 502, ok: false, headers: { get: () => null } };
      return { status: 200, ok: true, headers: { get: () => null }, arrayBuffer: async () => new Uint8Array([1]).buffer };
    }));
    const n = notebook({ listed: ids(8) });
    await expect(S.movePhotos(n.pics)).rejects.toMatchObject({ kind: 'server' });
    expect(Object.keys(n.kept)).toEqual(['p0', 'p2', 'p3']);
    expect(await S.getMeta('sent-ref')).toEqual(['p0', 'p2', 'p3']);
  });
  it('any other error while sending is thrown', async () => {
    await key();
    vi.stubGlobal('fetch', vi.fn(async () => ({ status: 401, ok: false, headers: { get: () => null } })));
    await expect(S.movePhotos(notebook({ listed: ['a'], here: { a: new Uint8Array([1]) } }).pics)).rejects.toMatchObject({ kind: 'auth' });
  });
  it('resetPhotoPace starts the limits and any pause over', async () => {
    await key();
    pictures();
    const here = Object.fromEntries(ids(70).map((id) => [id, new Uint8Array([1])]));
    const n = notebook({ listed: ids(70), here });
    await S.movePhotos(n.pics, () => 0);
    await S.movePhotos(n.pics, () => 0);
    S.resetPhotoPace();
    expect((await S.movePhotos(n.pics, () => 0)).sent).toBe(10);
  });
  it('400 an hour, and an hour on they go again', async () => {
    await key();
    pictures();
    let now = 0;
    let sent = 0;
    for (let round = 0; round < 8; round++) {
      const here = Object.fromEntries(ids(60, round * 60).map((id) => [id, new Uint8Array([1])]));
      const n = notebook({ listed: Object.keys(here), here });
      sent += (await S.movePhotos(n.pics, () => now)).sent;
      sent += (await S.movePhotos(n.pics, () => now)).sent;
      now += 60 * 1000;
    }
    expect(sent).toBe(400);
    const here = Object.fromEntries(ids(30, 900).map((id) => [id, new Uint8Array([1])]));
    expect((await S.movePhotos(notebook({ listed: ids(30, 900), here }).pics, () => now)).sent).toBe(0);
    now = 2 * 60 * 60 * 1000;
    expect((await S.movePhotos(notebook({ listed: ids(30, 900), here }).pics, () => now)).sent).toBe(30);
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
