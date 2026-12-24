// shared/data/sync-run.js: one sync of a notebook's file, and when it runs.
// GitHub is stood in for by a small in-memory repository behind fetch.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';

let S;
let D;
const NOW = () => '2026-12-02T15:00:00.000Z';
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  globalThis.IDBKeyRange = IDBKeyRange;
  delete window.DFSyncParts;
  delete window.DFSync;
  vi.resetModules();
  for (const f of ['sync-merge', 'sync-times', 'sync-github', 'sync-key', 'sync-run']) await import(`../../../shared/data/${f}.js`);
  S = window.DFSyncParts;
  D = window.DFSync;
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

// A repository with one file in it; `race` writes that many times first as
// another device would, so a write on the old version is turned down.
function repo({ text = null, race = 0, fail = null } = {}) {
  const r = { text, sha: text == null ? null : 'v0', n: 0, writes: [] };
  const reply = (status, body) => ({ status, ok: status < 300, headers: { get: () => null }, json: async () => body, text: async () => body });
  vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
    if (fail) return reply(fail, {});
    if (!/\/contents\//.test(url)) return reply(200, {});
    if (opts.method !== 'PUT') {
      if (r.text == null) return reply(404, {});
      return reply(200, { sha: r.sha, encoding: 'base64', content: S.toBase64(r.text) });
    }
    const body = JSON.parse(opts.body);
    if (race > 0) {
      race -= 1;
      r.text = window.DFSync.fileText('the-eye', { shoots: [{ id: `other${race}` }], settings: [] }, 'iPhone', 'T');
      r.sha = `other${race}`;
      return reply(409, {});
    }
    if ((body.sha || null) !== r.sha) return reply(409, {});
    r.text = S.fromBase64(body.content);
    r.n += 1;
    r.sha = `v${r.n}`;
    r.writes.push(r.text);
    return reply(200, { content: { sha: r.sha } });
  }));
  return r;
}

// A notebook with lists, as a notebook hands itself over.
function notebook(data) {
  const nb = { data, applied: [] };
  nb.source = {
    app: 'the-eye',
    file: 'the-eye/the-eye.json',
    stores: ['shoots', 'settings'],
    read: () => JSON.parse(JSON.stringify(nb.data)),
    apply: (d) => { nb.data = d; nb.applied.push(d); },
  };
  return nb;
}
const withKey = () => S.setSyncKey('me/data', 'tok');

describe('fileText / readText', () => {
  it('writes the file for people to read, and reads it back', () => {
    const t = D.fileText('the-eye', { shoots: [{ id: 'a' }] }, 'Mac', 'T');
    expect(t.endsWith('}\n')).toBe(true);
    expect(JSON.parse(t)).toEqual({ app: 'the-eye', version: 1, savedAt: 'T', from: 'Mac', data: { shoots: [{ id: 'a' }] } });
    expect(D.readText(t, 'the-eye')).toEqual({ shoots: [{ id: 'a' }] });
  });
  it("turns down another notebook's file", () => {
    const t = D.fileText('ref', {}, 'Mac', 'T');
    expect(() => D.readText(t, 'the-eye')).toThrow("The synced file for the-eye isn't one this notebook can read. Nothing was changed.");
  });
  it('turns down a file that is not JSON, or has no data', () => {
    expect(() => D.readText('{nope', 'the-eye')).toThrow(S.SyncError);
    expect(() => D.readText('null', 'the-eye')).toThrow(S.SyncError);
    expect(() => D.readText('{"app":"the-eye","data":"x"}', 'the-eye')).toThrow(S.SyncError);
    expect(() => D.readText('{"app":"the-eye"}', 'the-eye')).toThrow(S.SyncError);
  });
});

describe('syncNow', () => {
  it('with no key, does nothing at all', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    const nb = notebook({ shoots: [], settings: [] });
    expect(await D.syncNow(nb.source, NOW)).toEqual({ off: true });
    expect(f).not.toHaveBeenCalled();
  });
  it('the first sync sends everything, and keeps the agreed copy and how it went', async () => {
    await withKey();
    const r = repo();
    const nb = notebook({ shoots: [{ id: 'a', t: 1 }], settings: [] });
    expect(await D.syncNow(nb.source, NOW)).toEqual({ changedHere: false, sent: true, clashes: 0 });
    expect(JSON.parse(r.text)).toMatchObject({ app: 'the-eye', from: S.deviceLabel(navigator.userAgent), savedAt: NOW(), data: nb.data });
    expect(await S.getBase('the-eye')).toEqual({ shoots: { a: { id: 'a', t: 1 } }, settings: {} });
    expect(await S.getStatus('the-eye')).toEqual({ at: NOW(), ok: true, error: null, repo: 'me/data' });
    expect(nb.applied).toEqual([]);
  });
  it('a second device takes it in, and sends nothing back', async () => {
    await withKey();
    const r = repo({ text: D.fileText('the-eye', { shoots: [{ id: 'a' }], settings: [] }, 'iPhone', 'T') });
    const nb = notebook({ shoots: [], settings: [] });
    expect(await D.syncNow(nb.source, NOW)).toEqual({ changedHere: true, sent: false, clashes: 0 });
    expect(nb.data).toEqual({ shoots: [{ id: 'a' }], settings: [] });
    expect(r.writes).toEqual([]);
  });
  it('a new device with nothing of his yet takes the synced copy whole, starters and all', async () => {
    await withKey();
    const r = repo({ text: D.fileText('the-eye', { shoots: [{ id: 'a' }], settings: [{ id: 'k', value: 'phone' }] }, 'iPhone', 'T') });
    const nb = notebook({ shoots: [{ id: 'starter' }], settings: [{ id: 'k', value: 'mac' }] });
    nb.source.fresh = () => true;
    expect(await D.syncNow(nb.source, NOW)).toEqual({ changedHere: true, sent: false, clashes: 0 });
    expect(nb.data).toEqual({ shoots: [{ id: 'a' }], settings: [{ id: 'k', value: 'phone' }] });
    expect(r.writes).toEqual([]);
  });
  it('a device with his work in it puts both together when joining', async () => {
    await withKey();
    const r = repo({ text: D.fileText('the-eye', { shoots: [{ id: 'a' }], settings: [] }, 'iPhone', 'T') });
    const nb = notebook({ shoots: [{ id: 'b' }], settings: [] });
    nb.source.fresh = () => false;
    await D.syncNow(nb.source, NOW);
    expect(nb.data.shoots.map((s) => s.id)).toEqual(['b', 'a']);
    expect(JSON.parse(r.text).data.shoots.map((s) => s.id)).toEqual(['b', 'a']);
  });
  it('a new, empty repository, or a file taken out of it: nothing here is deleted, and everything goes', async () => {
    await withKey();
    repo();
    const nb = notebook({ shoots: [{ id: 'a' }, { id: 'b' }], settings: [] });
    await D.syncNow(nb.source, NOW);
    await S.setMeta('sent-the-eye', ['pic']);
    const emptied = repo();
    expect(await D.syncNow(nb.source, NOW)).toMatchObject({ changedHere: false, sent: true });
    expect(nb.data.shoots).toHaveLength(2);
    expect(JSON.parse(emptied.text).data.shoots).toHaveLength(2);
    expect(await S.getMeta('sent-the-eye')).toEqual([]);
  });
  it('another repository that has a file already: both are put together, nothing deleted on either side', async () => {
    await withKey();
    repo();
    const nb = notebook({ shoots: [{ id: 'a' }, { id: 'b' }], settings: [] });
    await D.syncNow(nb.source, NOW);
    await S.setMeta('sent-the-eye', ['pic']);
    const r = repo({ text: D.fileText('the-eye', { shoots: [{ id: 'c' }], settings: [] }, 'Mac', 'T') });
    await S.setSyncKey('me/other', 'tok');
    await D.syncNow(nb.source, NOW);
    expect(nb.data.shoots.map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect(JSON.parse(r.text).data.shoots).toHaveLength(3);
    expect(await S.getMeta('sent-the-eye')).toEqual([]);
  });
  it('a notebook that could not be read takes the synced copy back, and is deleted nowhere', async () => {
    await withKey();
    const r = repo();
    const nb = notebook({ shoots: [{ id: 'a' }, { id: 'b' }], settings: [] });
    await D.syncNow(nb.source, NOW);
    nb.data = { shoots: [], settings: [] };
    let lost = true;
    Object.assign(nb.source, { fresh: () => true, lost: () => lost, found: () => { lost = false; } });
    await D.syncNow(nb.source, NOW);
    expect(nb.data.shoots.map((s) => s.id)).toEqual(['a', 'b']);
    expect([lost, r.writes.length]).toEqual([false, 1]);
    nb.data = { shoots: [{ id: 'b' }], settings: [] }; // deleted by hand: that goes out
    await D.syncNow(nb.source, NOW);
    expect(JSON.parse(r.text).data.shoots.map((s) => s.id)).toEqual(['b']);
  });
  it.each([
    ['before anything is taken in', (nb, restore) => { const { read } = nb.source; nb.source.read = async () => { await restore(); return read(); }; }],
    ['while it is being taken in', (nb, restore) => { const { apply } = nb.source; nb.source.apply = async (d) => { apply(d); await restore(); }; }],
  ])('a backup restored while a turn is out, %s: the turn writes and keeps nothing', async (_, when) => {
    await withKey();
    const r = repo({ text: D.fileText('the-eye', { shoots: [{ id: 'a' }], settings: [] }, 'Mac', 'T') });
    const nb = notebook({ shoots: [{ id: 'b' }], settings: [] });
    when(nb, () => S.setMeta('afresh-the-eye', 'a restore'));
    await expect(D.syncNow(nb.source, NOW)).rejects.toMatchObject({ kind: 'busy' });
    expect([r.writes, await S.getBase('the-eye')]).toEqual([[], null]);
  });
  it('a backup restored while the file is being written: what was agreed is not kept', async () => {
    await withKey();
    repo();
    const nb = notebook({ shoots: [{ id: 'b' }], settings: [] });
    const real = globalThis.fetch;
    vi.stubGlobal('fetch', async (url, opts) => { if (opts.method === 'PUT') await S.setMeta('afresh-the-eye', 'a restore'); return real(url, opts); });
    await expect(D.syncNow(nb.source, NOW)).rejects.toMatchObject({ kind: 'busy' });
    expect(await S.getBase('the-eye')).toBeNull();
  });
  it('once joined, fresh() is no longer asked', async () => {
    await withKey();
    repo({ text: D.fileText('the-eye', { shoots: [{ id: 'a' }], settings: [] }, 'iPhone', 'T') });
    const nb = notebook({ shoots: [], settings: [] });
    nb.source.fresh = vi.fn(() => true);
    await D.syncNow(nb.source, NOW);
    await D.syncNow(nb.source, NOW);
    expect(nb.source.fresh).toHaveBeenCalledTimes(1);
  });
  it('another device writing at the same moment: reads again and tries again', async () => {
    await withKey();
    const r = repo({ race: 2 });
    const nb = notebook({ shoots: [{ id: 'a' }], settings: [] });
    await D.syncNow(nb.source, NOW);
    expect(r.writes).toHaveLength(1);
    // What came in on the way is kept, never lost.
    expect(JSON.parse(r.text).data.shoots.map((s) => s.id)).toEqual(['a', 'other1', 'other0']);
    expect(nb.data.shoots.map((s) => s.id)).toEqual(['a', 'other1', 'other0']);
  });
  it('gives up after 4 tries, says so, and keeps no new agreed copy', async () => {
    await withKey();
    repo({ race: 10 });
    const nb = notebook({ shoots: [{ id: 'a' }], settings: [] });
    await expect(D.syncNow(nb.source, NOW)).rejects.toMatchObject({ kind: 'busy', message: 'Another device kept syncing at the same moment. It tries again shortly.' });
    expect(await S.getBase('the-eye')).toBeNull();
    expect(await S.getStatus('the-eye')).toMatchObject({ ok: false, error: expect.stringContaining('Another device') });
  });
  it('a GitHub error is kept for the Sync row and thrown', async () => {
    await withKey();
    repo({ fail: 401 });
    const nb = notebook({ shoots: [], settings: [] });
    await expect(D.syncNow(nb.source, NOW)).rejects.toMatchObject({ kind: 'auth' });
    expect(await S.getStatus('the-eye')).toMatchObject({ at: NOW(), ok: false, repo: 'me/data' });
  });
  it('anything else that goes wrong is said plainly', async () => {
    await withKey();
    repo();
    const nb = notebook({ shoots: [], settings: [] });
    nb.source.read = () => { throw new Error('boom'); };
    await expect(D.syncNow(nb.source, NOW)).rejects.toMatchObject({ kind: 'server', message: 'Sync stopped partway. It tries again shortly.' });
  });
  it('the time comes from the clock when not given', async () => {
    await withKey();
    repo();
    const nb = notebook({ shoots: [], settings: [] });
    await D.syncNow(nb.source);
    expect((await S.getStatus('the-eye')).at).toMatch(/^\d{4}-\d\d-\d\dT/);
  });
  it('a phone and a Mac editing different shoots both end up with both', async () => {
    await withKey();
    const r = repo();
    const phone = notebook({ shoots: [{ id: 'a', t: 'phone' }], settings: [] });
    await D.syncNow(phone.source, NOW);
    // The Mac joins (its own database), adds a shoot.
    const phoneDb = globalThis.indexedDB;
    globalThis.indexedDB = new IDBFactory();
    vi.resetModules();
    delete window.DFSyncParts;
    for (const f of ['sync-merge', 'sync-times', 'sync-github', 'sync-key', 'sync-run']) await import(`../../../shared/data/${f}.js`);
    await window.DFSyncParts.setSyncKey('me/data', 'tok');
    const mac = notebook({ shoots: [], settings: [] });
    await window.DFSync.syncNow(mac.source, NOW);
    mac.data.shoots.push({ id: 'b', t: 'mac' });
    await window.DFSync.syncNow(mac.source, NOW);
    expect(JSON.parse(r.text).data.shoots.map((s) => s.id)).toEqual(['a', 'b']);
    // Back on the phone.
    globalThis.indexedDB = phoneDb;
    vi.resetModules();
    delete window.DFSyncParts;
    for (const f of ['sync-merge', 'sync-times', 'sync-github', 'sync-key', 'sync-run']) await import(`../../../shared/data/${f}.js`);
    await window.DFSync.syncNow(phone.source, NOW);
    expect(phone.data.shoots.map((s) => s.id)).toEqual(['a', 'b']);
  });
});

// Starky, 22 Dec: "changes overriden by the most recent ones if they overlap".
describe('the same thing changed on two devices', () => {
  const at = (h) => () => `2026-12-22T${String(h).padStart(2, '0')}:00:00.000Z`;
  const words = (title) => ({ shoots: [{ id: 'a', title, notes: 'n' }], settings: [] });
  // Agreed at 8, then changed on the other device at `h`, which says so.
  async function agreed(h, title = 'theirs', edited = { shoots: { a: { title: at(h)() } } }) {
    await withKey();
    const r = repo();
    const nb = notebook(words('A'));
    await D.syncNow(nb.source, at(8));
    r.there = () => { r.text = D.fileText('the-eye', words(title), 'Mac', at(h)(), edited); r.sha = 'mac'; };
    return { r, nb };
  }
  const offline = async (nb, now) => {
    const f = globalThis.fetch;
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    await D.syncNow(nb.source, now).catch(() => {});
    vi.stubGlobal('fetch', f);
  };
  it('an older change made here offline gives way to a newer one there, though this device syncs last', async () => {
    const { r, nb } = await agreed(12);
    nb.data = words('mine');
    await offline(nb, at(10));
    r.there();
    await D.syncNow(nb.source, at(14));
    expect(nb.data.shoots[0].title).toBe('theirs');
    expect(JSON.parse(r.text).data.shoots[0].title).toBe('theirs');
  });
  it('a newer change made here offline wins, and goes out with the time it was made', async () => {
    const { r, nb } = await agreed(9);
    nb.data = words('mine');
    await offline(nb, at(10));
    r.there();
    await D.syncNow(nb.source, at(14));
    expect(nb.data.shoots[0].title).toBe('mine');
    expect(JSON.parse(r.text)).toMatchObject({ data: words('mine'), edited: { shoots: { a: { title: at(10)() } } } });
  });
  it('a file with no times (an older copy of the app) goes by when it was written', async () => {
    const { r, nb } = await agreed(12, 'theirs', {});
    nb.data = words('mine');
    await offline(nb, at(10));
    r.there();
    await D.syncNow(nb.source, at(14));
    expect(nb.data.shoots[0].title).toBe('theirs');
  });
  it('once agreed, the edits are forgotten and the next change is dated afresh', async () => {
    const { r, nb } = await agreed(9);
    nb.data = words('mine');
    await D.syncNow(nb.source, at(10));
    expect(await S.getEdits('the-eye')).toEqual({});
    nb.data = words('again');
    await D.syncNow(nb.source, at(11));
    expect(JSON.parse(r.text).edited.shoots.a.title).toBe(at(11)());
  });
  it('taken in but not written back (another device wrote first): theirs keep their own time', async () => {
    const { r, nb } = await agreed(12);
    nb.data = { ...words('A'), settings: [{ id: 'k', value: 1 }] };
    r.there();
    const real = globalThis.fetch;
    vi.stubGlobal('fetch', vi.fn(async (url, o) => (o.method === 'PUT' ? { status: 409, ok: false, headers: { get: () => null }, json: async () => ({}), text: async () => '' } : real(url, o))));
    await expect(D.syncNow(nb.source, at(14))).rejects.toMatchObject({ kind: 'busy' });
    expect((await S.getEdits('the-eye')).shoots.a.title.at).toBe(at(12)());
  });
  it('something saved here while GitHub was answering is never written over', async () => {
    const { r, nb } = await agreed(12);
    r.there();
    const read = nb.source.read;
    let reads = 0;
    // The third read is the look just before their change is taken in.
    nb.source.read = () => { reads += 1; if (reads === 3) nb.data = { shoots: [{ id: 'a', title: 'A', notes: 'just now' }], settings: [] }; return read(); };
    await D.syncNow(nb.source, at(14));
    expect(nb.data.shoots[0]).toEqual({ id: 'a', title: 'theirs', notes: 'just now' });
    expect(JSON.parse(r.text).data.shoots[0]).toEqual({ id: 'a', title: 'theirs', notes: 'just now' });
  });
  it("a notebook's own join puts a clash together", async () => {
    const { r, nb } = await agreed(12);
    nb.source.join = (store, id, k, b, m, t) => [store, id, k, b, m, t].join(' ');
    nb.data = words('mine');
    r.there();
    await D.syncNow(nb.source, at(14));
    expect(nb.data.shoots[0].title).toBe('shoots a title A mine theirs');
  });
});

describe('quietFor', () => {
  beforeEach(() => { vi.useFakeTimers(); window.dispatchEvent(new Event('blur')); vi.advanceTimersByTime(60000); });
  const fire = (type) => window.dispatchEvent(new Event(type));
  it('is true once nothing has been touched or typed for that long', () => {
    expect(S.quietFor(1000)).toBe(true);
    for (const type of ['keydown', 'input', 'touchmove', 'pointerup']) {
      fire(type);
      expect(S.quietFor(1000)).toBe(false);
      vi.advanceTimersByTime(999);
      expect(S.quietFor(1000)).toBe(false);
      vi.advanceTimersByTime(1);
      expect(S.quietFor(1000)).toBe(true);
    }
  });
  it('never while a finger or the mouse is held down', () => {
    for (const end of ['pointerup', 'pointercancel', 'dragend', 'blur']) {
      fire('pointerdown');
      fire('touchmove'); // moving isn't letting go
      vi.advanceTimersByTime(60000);
      expect(S.quietFor(1000)).toBe(false);
      fire(end);
      vi.advanceTimersByTime(1000);
      expect(S.quietFor(1000)).toBe(true);
    }
  });
});

describe('autoSync', () => {
  // A page stood in for: listeners kept so tests can fire them.
  function page() {
    const on = {};
    const target = () => ({ addEventListener: (t, f) => { on[t] = f; }, removeEventListener: vi.fn((t) => { delete on[t]; }) });
    return { on, win: target(), doc: { ...target(), visibilityState: 'visible' } };
  }
  const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

  it('syncs when it starts, and a few seconds after a save', async () => {
    vi.useFakeTimers();
    const p = page();
    const run = vi.fn(async () => ({ changedHere: false }));
    const results = [];
    const a = D.autoSync(run, (r) => results.push(r), { win: p.win, doc: p.doc });
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(1);
    a.soon();
    await vi.advanceTimersByTimeAsync(1499);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(2);
    expect(results).toEqual([{ changedHere: false }, { changedHere: false }]);
    a.stop();
  });
  it('looks every 5 s while in front, not while hidden', async () => {
    vi.useFakeTimers();
    const p = page();
    const run = vi.fn(async () => ({}));
    const a = D.autoSync(run, () => {}, { win: p.win, doc: p.doc });
    await vi.advanceTimersByTimeAsync(5001);
    expect(run).toHaveBeenCalledTimes(2);
    p.doc.visibilityState = 'hidden';
    await vi.advanceTimersByTimeAsync(30000);
    expect(run).toHaveBeenCalledTimes(2);
    a.stop();
  });
  it('coming back to the front or into focus looks again, unless it just did', async () => {
    vi.useFakeTimers();
    const p = page();
    const run = vi.fn(async () => ({}));
    const a = D.autoSync(run, () => {}, { win: p.win, doc: p.doc, every: 1e9 });
    await vi.advanceTimersByTimeAsync(0);
    p.on.focus();
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10001);
    p.on.focus();
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(2);
    p.on.visibilitychange();
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(10001);
    p.on.visibilitychange();
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(3);
    a.stop();
  });
  it('leaving with a save unsent sends it at once; leaving with nothing waiting does nothing', async () => {
    vi.useFakeTimers();
    const p = page();
    const run = vi.fn(async () => ({}));
    const a = D.autoSync(run, () => {}, { win: p.win, doc: p.doc, every: 1e9 });
    await vi.advanceTimersByTimeAsync(0);
    p.doc.visibilityState = 'hidden';
    p.on.visibilitychange();
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(1);
    a.soon();
    p.on.visibilitychange();
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(2);
    a.stop();
  });
  it('the connection coming back syncs at once', async () => {
    vi.useFakeTimers();
    const p = page();
    const run = vi.fn(async () => ({}));
    const a = D.autoSync(run, () => {}, { win: p.win, doc: p.doc, every: 1e9 });
    await vi.advanceTimersByTimeAsync(0);
    p.on.online();
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(2);
    a.stop();
  });
  it('hands on errors, and says nothing when sync is off', async () => {
    vi.useFakeTimers();
    const p = page();
    const err = new Error('x');
    const run = vi.fn().mockResolvedValueOnce({ off: true }).mockRejectedValueOnce(err).mockResolvedValueOnce(undefined);
    const results = [];
    const a = D.autoSync(run, (r) => results.push(r), { win: p.win, doc: p.doc, every: 1e9 });
    await vi.advanceTimersByTimeAsync(0);
    a.soon();
    await vi.advanceTimersByTimeAsync(4000);
    a.soon();
    await vi.advanceTimersByTimeAsync(4000);
    await flush();
    expect(results).toEqual([{ error: err }, undefined]);
    a.stop();
  });
  it('while pictures are still moving, the next turn starts at once', async () => {
    vi.useFakeTimers();
    const p = page();
    let left = 3;
    const run = vi.fn(async () => { left -= 1; return { more: left > 0 }; });
    const results = [];
    const a = D.autoSync(run, (r) => results.push(r), { win: p.win, doc: p.doc, every: 1e9 });
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(299);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(300);
    expect(run).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(10000);
    expect(run).toHaveBeenCalledTimes(3);
    expect(results).toEqual([{ more: true }, { more: true }, { more: false }]);
    a.stop();
  });
  it('runNow runs a turn at once, after any turn under way, and hands back its result (14 Dec)', async () => {
    vi.useFakeTimers();
    const p = page();
    const run = vi.fn(async () => ({ more: false }));
    const results = [];
    const a = D.autoSync(run, (r) => results.push(r), { win: p.win, doc: p.doc, every: 1e9 });
    await vi.advanceTimersByTimeAsync(0);
    expect(window.DFSyncParts.runNow).toBe(a.now);
    p.doc.visibilityState = 'hidden'; // the Mac window closed: no timers, only runNow
    expect(await a.now()).toEqual({ more: false });
    expect(run).toHaveBeenCalledTimes(2);
    expect(results).toHaveLength(2);
    a.stop();
  });
  it('runNow hands on an error, and says nothing when sync is off', async () => {
    vi.useFakeTimers();
    const p = page();
    const err = new Error('x');
    const run = vi.fn().mockResolvedValueOnce({ off: true }).mockResolvedValueOnce({ off: true }).mockRejectedValueOnce(err);
    const results = [];
    const a = D.autoSync(run, (r) => results.push(r), { win: p.win, doc: p.doc, every: 1e9 });
    await vi.advanceTimersByTimeAsync(0);
    expect(await a.now()).toEqual({ off: true });
    expect(await a.now()).toEqual({ error: err });
    expect(results).toEqual([{ error: err }]);
    a.stop();
  });
  it('runNow after stop() runs nothing, and the next start takes its place', async () => {
    vi.useFakeTimers();
    const p = page();
    const run = vi.fn(async () => ({}));
    const a = D.autoSync(run, () => {}, { win: p.win, doc: p.doc, every: 1e9 });
    await vi.advanceTimersByTimeAsync(0);
    a.stop();
    expect(window.DFSyncParts.runNow).toBeUndefined();
    expect(await a.now()).toBeUndefined();
    expect(run).toHaveBeenCalledTimes(1);
    const b = D.autoSync(run, () => {}, { win: p.win, doc: p.doc, every: 1e9 });
    const c = D.autoSync(run, () => {}, { win: p.win, doc: p.doc, every: 1e9 });
    expect(window.DFSyncParts.runNow).toBe(c.now);
    b.stop();
    expect(window.DFSyncParts.runNow).toBe(c.now); // stopping an older one leaves the newest
    c.stop();
  });
  it('a save during a turn keeps its own wait; stop() ends the turns straight after too', async () => {
    vi.useFakeTimers();
    const p = page();
    let finish;
    const run = vi.fn(() => new Promise((r) => { finish = r; }));
    const a = D.autoSync(run, () => {}, { win: p.win, doc: p.doc, every: 1e9, next: 100 });
    await vi.advanceTimersByTimeAsync(0);
    a.soon();
    finish({ more: true });
    await vi.advanceTimersByTimeAsync(1499);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(2);
    a.stop();
    finish({ more: true });
    await vi.advanceTimersByTimeAsync(20000);
    expect(run).toHaveBeenCalledTimes(2);
  });
  it('runs one at a time, never two at once', async () => {
    vi.useFakeTimers();
    const p = page();
    let running = 0;
    let most = 0;
    const run = vi.fn(async () => { running += 1; most = Math.max(most, running); await new Promise((ok) => setTimeout(ok, 1000)); running -= 1; return {}; });
    const a = D.autoSync(run, () => {}, { win: p.win, doc: p.doc, every: 1e9 });
    await vi.advanceTimersByTimeAsync(0);
    p.on.online();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(3000);
    expect(run).toHaveBeenCalledTimes(2);
    expect(most).toBe(1);
    a.stop();
  });
  it('stop() takes every listener and timer away', async () => {
    vi.useFakeTimers();
    const p = page();
    const run = vi.fn(async () => ({}));
    const a = D.autoSync(run, () => {}, { win: p.win, doc: p.doc });
    a.soon();
    a.stop();
    await vi.advanceTimersByTimeAsync(60000);
    expect(run).not.toHaveBeenCalled();
    expect(p.on).toEqual({});
  });
  it('uses the real window and page when not given', async () => {
    vi.useFakeTimers();
    const add = vi.spyOn(window, 'addEventListener');
    const a = D.autoSync(async () => ({}), () => {});
    expect(add).toHaveBeenCalledWith('online', expect.any(Function));
    a.stop();
    add.mockRestore();
  });
});

describe('windowClosing (the Mac app, 14 Dec)', () => {
  it("runs the notebook's own step before the window goes", () => {
    window.DFSyncParts.onClosing = vi.fn();
    D.windowClosing();
    expect(window.DFSyncParts.onClosing).toHaveBeenCalledTimes(1);
  });
  it('does nothing when the notebook has none, or a bad one', () => {
    delete window.DFSyncParts.onClosing;
    expect(() => D.windowClosing()).not.toThrow();
    window.DFSyncParts.onClosing = 'not a step';
    expect(() => D.windowClosing()).not.toThrow();
  });
  it("a step that fails doesn't stop the window going", () => {
    window.DFSyncParts.onClosing = () => { throw new Error('x'); };
    expect(() => D.windowClosing()).not.toThrow();
  });
});
