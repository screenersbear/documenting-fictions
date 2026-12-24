// shared/data/sync-key.js: the key, the last agreed copy and how the last sync
// went, kept on this device in its own database (fake-indexeddb here).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { open } from './fake-idb.mjs';

let S;
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  globalThis.IDBKeyRange = IDBKeyRange;
  delete window.DFSyncParts;
  vi.resetModules();
  await import('../../../shared/data/sync-key.js');
  S = window.DFSyncParts;
});

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';

// Rounds' own database, as rounds/data/device.js makes it.
async function roundsHas(value) {
  const db = await open('rounds-device', 1, (d) => d.createObjectStore('meta', { keyPath: 'key' }));
  await new Promise((ok) => { const tx = db.transaction('meta', 'readwrite'); tx.objectStore('meta').put({ key: 'sync', value }); tx.oncomplete = ok; });
  db.close();
}

describe('deviceLabel', () => {
  it('names phones and tablets', () => {
    expect(S.deviceLabel(IPHONE)).toBe('iPhone');
    expect(S.deviceLabel('Mozilla/5.0 (iPad; CPU OS 17_0)')).toBe('iPad');
    expect(S.deviceLabel('Mozilla/5.0 (Linux; Android 14)')).toBe('Android phone');
  });
  it('names a Mac', () => {
    expect(S.deviceLabel(MAC)).toBe('Mac');
  });
  it('anything else is a browser', () => {
    expect(S.deviceLabel('')).toBe('browser');
    expect(S.deviceLabel('Mozilla/5.0 (X11; Linux x86_64)')).toBe('browser');
  });
});

describe('repoOf', () => {
  it('takes owner/name as it is', () => {
    expect(S.repoOf('screenersbear/starky-sync')).toBe('screenersbear/starky-sync');
    expect(S.repoOf('  a/b  ')).toBe('a/b');
  });
  it('takes it out of a github.com address', () => {
    expect(S.repoOf('https://github.com/a/b.git')).toBe('a/b');
    expect(S.repoOf('www.github.com/a/b/tree/main')).toBe('a/b');
    expect(S.repoOf('http://github.com/a/b/')).toBe('a/b');
  });
  it("is '' for anything that isn't one", () => {
    expect(S.repoOf('')).toBe('');
    expect(S.repoOf(null)).toBe('');
    expect(S.repoOf(undefined)).toBe('');
    expect(S.repoOf('just-a-name')).toBe('');
    expect(S.repoOf('a b/c')).toBe('');
  });
});

describe('sameRepo', () => {
  const agreed = async (repo) => {
    await S.setBase('ref', { boards: {} });
    await S.setEdits('ref', { a: 1 });
    await S.setMeta('sent-ref', ['p']);
    if (repo) await S.setStatus('ref', { at: 'T', ok: true, error: null, repo });
  };
  const kept = async () => [await S.getBase('ref'), await S.getEdits('ref'), await S.getMeta('sent-ref')];
  it('the same repository, or none known yet: everything stays', async () => {
    await agreed('me/data');
    await S.sameRepo('ref', 'me/data');
    expect(await kept()).toEqual([{ boards: {} }, { a: 1 }, ['p']]);
  });
  it('a first sync has nothing to compare with', async () => {
    await agreed();
    await S.sameRepo('ref', 'me/data');
    expect(await kept()).toEqual([{ boards: {} }, { a: 1 }, ['p']]);
  });
  it('another one: what was agreed and sent is forgotten, for that notebook only', async () => {
    await agreed('me/data');
    await S.setBase('links', { links: {} });
    await S.sameRepo('ref', 'me/new');
    expect(await kept()).toEqual([null, {}, []]);
    expect(await S.getBase('links')).toEqual({ links: {} });
  });
});

describe('getMeta / setMeta', () => {
  it('keeps a value and gives it back', async () => {
    await S.setMeta('x', { a: 1 });
    expect(await S.getMeta('x')).toEqual({ a: 1 });
  });
  it('gives the fallback when there is none, or it was cleared', async () => {
    expect(await S.getMeta('none')).toBeNull();
    expect(await S.getMeta('none', 5)).toBe(5);
    await S.setMeta('x', null);
    expect(await S.getMeta('x', 'f')).toBe('f');
  });
  it('keeps 0 and empty text as values', async () => {
    await S.setMeta('z', 0);
    expect(await S.getMeta('z', 9)).toBe(0);
    await S.setMeta('e', '');
    expect(await S.getMeta('e', 9)).toBe('');
  });
  it('lets go when the database is cleared elsewhere, and opens a fresh one after', async () => {
    await S.setMeta('x', 1);
    await new Promise((ok, no) => { const r = indexedDB.deleteDatabase('df-sync'); r.onsuccess = ok; r.onerror = no; r.onblocked = () => no(new Error('blocked')); });
    expect(await S.getMeta('x', 'gone')).toBe('gone');
  });
  it('a write the browser turns down (storage full) is said, not lost quietly', async () => {
    const tx = { error: new Error('full'), objectStore: () => ({ put: () => setTimeout(() => tx.onabort()) }) };
    globalThis.indexedDB = { open: () => { const r = { result: { transaction: () => tx } }; setTimeout(() => r.onsuccess()); return r; } };
    await expect(S.setMeta('x', 1)).rejects.toThrow('full');
  });
  it('a failed open is not kept, so the next call tries again', async () => {
    const real = globalThis.indexedDB;
    globalThis.indexedDB = { open: () => { const r = {}; setTimeout(() => { r.error = new Error('no'); r.onerror(); }); return r; } };
    await expect(S.getMeta('x')).rejects.toThrow('no');
    globalThis.indexedDB = real;
    expect(await S.getMeta('x', 'ok')).toBe('ok');
  });
});

describe('roundsKey', () => {
  it("is Rounds' repository and key when Rounds syncs on this device", async () => {
    await roundsHas({ repo: 'me/rounds-data', token: 't', joined: true });
    expect(await S.roundsKey()).toEqual({ repo: 'me/rounds-data', token: 't' });
  });
  it('is null, and makes no database, when Rounds never synced here', async () => {
    expect(await S.roundsKey()).toBeNull();
    expect((await indexedDB.databases()).map((d) => d.name)).not.toContain('rounds-device');
  });
  it('is null when Rounds has no key, or its database is not as expected', async () => {
    await roundsHas({ repo: 'me/x' });
    expect(await S.roundsKey()).toBeNull();
    globalThis.indexedDB = new IDBFactory();
    (await open('rounds-device', 1, () => {})).close();
    expect(await S.roundsKey()).toBeNull();
    globalThis.indexedDB = new IDBFactory();
    await roundsHas(null);
    expect(await S.roundsKey()).toBeNull();
  });
  it('is null when the browser cannot list its databases', async () => {
    globalThis.indexedDB.databases = undefined;
    expect(await S.roundsKey()).toBeNull();
  });
});

describe('syncKey / setSyncKey', () => {
  it('is null with no key anywhere', async () => {
    expect(await S.syncKey(MAC)).toBeNull();
  });
  it("uses Rounds' key until one is given here", async () => {
    await roundsHas({ repo: 'me/rounds-data', token: 'r' });
    expect(await S.syncKey(IPHONE)).toEqual({ repo: 'me/rounds-data', token: 'r', from: 'rounds', device: 'iPhone' });
    await S.setSyncKey('https://github.com/me/starky-sync', ' k ');
    expect(await S.syncKey(MAC)).toEqual({ repo: 'me/starky-sync', token: 'k', from: 'here', device: 'Mac' });
  });
  it("taking the key away goes back to Rounds' (or none)", async () => {
    await S.setSyncKey('me/a', 'k');
    await S.setSyncKey(null);
    expect(await S.syncKey(MAC)).toBeNull();
  });
  it('turns down a key with no repository or no key, and keeps the old one', async () => {
    await S.setSyncKey('me/a', 'k');
    await expect(S.setSyncKey('nope', 'k')).rejects.toThrow('Give the repository (owner/name) and the key.');
    await expect(S.setSyncKey('me/a', '   ')).rejects.toThrow('Give the repository');
    await expect(S.setSyncKey('me/a', null)).rejects.toThrow('Give the repository');
    expect((await S.syncKey(MAC)).repo).toBe('me/a');
  });
  it('uses the browser it runs in when not told', async () => {
    await S.setSyncKey('me/a', 'k');
    expect((await S.syncKey()).device).toBe(S.deviceLabel(navigator.userAgent));
  });
});

describe('getBase / setBase, getStatus / setStatus', () => {
  it('keeps each notebook its own base', async () => {
    expect(await S.getBase('the-eye')).toBeNull();
    await S.setBase('the-eye', { shoots: {} });
    await S.setBase('ref', { boards: { a: 1 } });
    expect(await S.getBase('the-eye')).toEqual({ shoots: {} });
    expect(await S.getBase('ref')).toEqual({ boards: { a: 1 } });
  });
  it('a notebook that never synced has an empty status', async () => {
    expect(await S.getStatus('the-eye')).toEqual({ at: null, ok: null, error: null });
  });
  it('keeps how the last sync went', async () => {
    await S.setStatus('the-eye', { at: 'T', ok: false, error: 'x' });
    expect(await S.getStatus('the-eye')).toEqual({ at: 'T', ok: false, error: 'x' });
  });
});
