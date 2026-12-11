// suite.js while the sample shoot is walked (sessionStorage df-sample): every
// notebook in this tab reads and writes under the sample's own names, so it
// never touches yours. Off, nothing changes.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';

const S = Storage.prototype;
const KEEP = { getItem: S.getItem, setItem: S.setItem, removeItem: S.removeItem, key: S.key, clear: S.clear, length: Object.getOwnPropertyDescriptor(S, 'length') };
let F;
let FKEEP;

async function loadSuite(on) {
  globalThis.IDBFactory = IDBFactory;
  globalThis.indexedDB = new IDBFactory();
  F = IDBFactory.prototype;
  FKEEP = { open: F.open, deleteDatabase: F.deleteDatabase, databases: F.databases };
  sessionStorage.clear();
  if (on) sessionStorage.setItem('df-sample', 'on');
  history.replaceState(null, '', '/rounds/');
  vi.resetModules();
  delete window.DF_SUITE;
  await import('../../../suite.js');
}
beforeEach(() => { localStorage.clear(); });
afterEach(() => {
  Object.assign(S, { getItem: KEEP.getItem, setItem: KEEP.setItem, removeItem: KEEP.removeItem, key: KEEP.key, clear: KEEP.clear });
  Object.defineProperty(S, 'length', KEEP.length);
  Object.assign(F, FKEEP);
  localStorage.clear();
  sessionStorage.clear();
});
const raw = () => { const out = {}; for (let i = 0; i < KEEP.length.get.call(localStorage); i++) { const k = KEEP.key.call(localStorage, i); out[k] = KEEP.getItem.call(localStorage, k); } return out; };
const dbNames = async () => (await FKEEP.databases.call(indexedDB)).map((d) => d.name).sort();
const opened = (name, v) => new Promise((done, fail) => { const r = v === undefined ? indexedDB.open(name) : indexedDB.open(name, v); r.onsuccess = () => { r.result.close(); done(r.result); }; r.onerror = () => fail(r.error); });

describe('with the sample walked', () => {
  it('says so, and keeps its keys under df-sample:', async () => {
    localStorage.setItem('rounds-book', 'fern');
    await loadSuite(true);
    expect(window.DF_SUITE.sample).toBe(true);
    expect(localStorage.getItem('rounds-book')).toBeNull();
    localStorage.setItem('rounds-book', 'ocean');
    expect(localStorage.getItem('rounds-book')).toBe('ocean');
    expect(raw()).toEqual({ 'rounds-book': 'fern', 'df-sample:rounds-book': 'ocean', 'df-sample:df-suite-in': 'rounds' });
    localStorage.removeItem('rounds-book');
    expect(raw()['rounds-book']).toBe('fern');
    expect(raw()['df-sample:rounds-book']).toBeUndefined();
  });
  it('lists only its own keys, without the prefix, and clears only those', async () => {
    localStorage.setItem('mine', '1');
    await loadSuite(true);
    localStorage.setItem('a', 'x');
    expect(localStorage.length).toBe(2); // df-suite-in and a
    const keys = [0, 1].map((i) => localStorage.key(i)).sort();
    expect(keys).toEqual(['a', 'df-suite-in']);
    expect(localStorage.key(2)).toBeNull();
    localStorage.clear();
    expect(localStorage.length).toBe(0);
    expect(raw()).toEqual({ mine: '1' });
  });
  it('leaves sessionStorage as it is', async () => {
    await loadSuite(true);
    sessionStorage.setItem('x', '1');
    expect(KEEP.getItem.call(sessionStorage, 'x')).toBe('1');
    expect(sessionStorage.length).toBe(2);
    expect(sessionStorage.key(0)).not.toBeNull();
    sessionStorage.clear();
    expect(sessionStorage.length).toBe(0);
  });
  it('keeps its databases under df-sample-, and lists only those', async () => {
    await loadSuite(true);
    await new Promise((done) => { const r = FKEEP.open.call(indexedDB, 'rounds', 1); r.onsuccess = () => { r.result.close(); done(); }; });
    const db = await opened('rounds', 2);
    expect(db.name).toBe('df-sample-rounds');
    await opened('df-links');
    expect(await dbNames()).toEqual(['df-sample-df-links', 'df-sample-rounds', 'rounds']);
    expect((await indexedDB.databases()).map((d) => [d.name, d.version]).sort()).toEqual([['df-links', 1], ['rounds', 2]]);
    await new Promise((done) => { const r = indexedDB.deleteDatabase('rounds'); r.onsuccess = done; });
    expect(await dbNames()).toEqual(['df-sample-df-links', 'rounds']);
  });
  it('does without databases() where a browser has none', async () => {
    const had = IDBFactory.prototype.databases;
    delete IDBFactory.prototype.databases;
    try {
      await loadSuite(true);
      expect(IDBFactory.prototype.databases).toBeUndefined();
      expect((await opened('x')).name).toBe('df-sample-x');
    } finally {
      IDBFactory.prototype.databases = had;
      FKEEP.databases = had;
    }
  });
});

describe('with no sample', () => {
  it('changes nothing', async () => {
    await loadSuite(false);
    expect(window.DF_SUITE.sample).toBe(false);
    expect(S.getItem).toBe(KEEP.getItem);
    expect(F.open).toBe(FKEEP.open);
    localStorage.setItem('k', 'v');
    expect(raw()).toEqual({ k: 'v', 'df-suite-in': 'rounds' });
    expect((await opened('rounds')).name).toBe('rounds');
  });
  it("is off for anything but on", async () => {
    sessionStorage.setItem('df-sample', 'yes');
    globalThis.IDBFactory = IDBFactory;
    F = IDBFactory.prototype;
    FKEEP = { open: F.open, deleteDatabase: F.deleteDatabase, databases: F.databases };
    vi.resetModules();
    await import('../../../suite.js');
    expect(window.DF_SUITE.sample).toBe(false);
  });
});
