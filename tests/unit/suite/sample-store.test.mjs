// data/sample-store.js: the sample shoot put away under its own names
// (df-sample: keys, df-sample- databases), with yours copied in only where
// it should look like yours, and every bit of it cleared at once.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';

let St;
let S;
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
  vi.resetModules();
  delete window.DFSampleStore;
  await import('../../../shared/data/sample-walk.js');
  await import('../../../data/sample-shoot.js');
  await import('../../../data/sample-store.js');
  St = window.DFSampleStore;
  S = window.DFSample;
});

const names = async () => (await indexedDB.databases()).map((d) => d.name).sort();
const opened = (name) => new Promise((done, fail) => { const r = indexedDB.open(name); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); });
async function all(name, store) {
  const db = await opened(name);
  const rows = await new Promise((done) => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => done(r.result); });
  const keys = await new Promise((done) => { const r = db.transaction(store).objectStore(store).getAllKeys(); r.onsuccess = () => done(r.result); });
  db.close();
  return { rows, keys };
}
const phone = () => ({ localStorage, indexedDB });
const built = () => S.build(new Date(2026, 11, 11), { board: ['b1', 'b2'], finals: ['f1'] });
const ownKeys = () => Object.keys(localStorage).sort();

describe('seed', () => {
  it("puts each notebook's part in the sample's own databases", async () => {
    await St.seed(phone(), built());
    expect(await names()).toEqual(['df-sample-df-links', 'df-sample-rounds', 'df-sample-starky-moodboards']);
    const db = await opened('df-sample-rounds');
    expect(db.version).toBe(2);
    expect([...db.objectStoreNames].sort()).toEqual(['messages', 'moves', 'passed', 'people', 'photos', 'settings', 'tombstones']);
    expect(db.transaction('messages').objectStore('messages').keyPath).toBe('kind');
    expect(db.transaction('settings').objectStore('settings').keyPath).toBe('key');
    db.close();
    expect((await all('df-sample-rounds', 'people')).rows.map((p) => p.id)).toEqual(['sample-noor']);
    expect((await all('df-sample-rounds', 'moves')).rows).toHaveLength(4);
    expect((await all('df-sample-rounds', 'settings')).rows).toEqual([
      { key: 'deliveredSeen', value: ['sample-shoot-noor'] }, { key: 'eyeSeen', value: ['sample-shoot-noor'] }, { key: 'yearSeen', value: ['sample-shoot-noor'] },
    ]);
    expect((await all('df-sample-df-links', 'links')).rows.map((l) => l.id).sort()).toEqual(['sample-link-finals', 'sample-link-yes']);
    const links = await opened('df-sample-df-links');
    expect([...links.objectStoreNames].sort()).toEqual(['links', 'pictures']);
    expect(links.transaction('pictures').objectStore('pictures').keyPath).toBeNull();
    links.close();
    const eye = await all('df-sample-starky-moodboards', 'images');
    expect(eye.keys).toEqual(['sample-shoot-noor', 'sample-shoot-noor__final']);
    expect(eye.rows[1]).toEqual([{ src: 'f1', caption: '' }]);
  });
  it('puts its keys under df-sample: and leaves yours as they were', async () => {
    localStorage.setItem('rounds-book', 'fern');
    localStorage.setItem('df-guide', 'off');
    localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [{ id: 'mine' }] }));
    await St.seed(phone(), built());
    expect(localStorage.getItem('rounds-book')).toBe('fern');
    expect(JSON.parse(localStorage.getItem('dailies_state_v1')).shoots[0].id).toBe('mine');
    expect(localStorage.getItem('df-sample:rounds-book')).toBe('fern');
    expect(localStorage.getItem('df-sample:df-guide')).toBe('off');
    expect(localStorage.getItem('df-sample:ref-notebook-book')).toBeNull();
    expect(JSON.parse(localStorage.getItem('df-sample:dailies_state_v1')).shoots.map((s) => s.id)).toEqual(['sample-shoot-noor']);
    for (const [k, v] of Object.entries(St.SEEN)) expect(localStorage.getItem(`df-sample:${k}`)).toBe(v);
    expect(ownKeys().filter((k) => !k.startsWith('df-sample:'))).toEqual(['dailies_state_v1', 'df-guide', 'rounds-book']);
  });
  it('marks the notebooks as visited, and Ref without its ask or its tagger', () => {
    expect(St.SEEN['ref-ask-new-photos']).toBe('off');
    expect(St.SEEN['ref-notebook-tags']).toBe('off');
    for (const id of ['ref', 'the-eye', 'contact-sheet', 'rounds']) expect(St.SEEN[`df-suite-welcomed-${id}`]).toBe('1');
    expect(JSON.parse(St.SEEN.dailies_seen_tab_intros_v1)).toEqual({ overview: true, shoots: true, archive: true, journal2: true, stats: true, 'shootmode:where': true, 'report:bell': true });
    expect(St.COPY).toEqual(['ref-notebook-book', 'contact-sheet-book', 'rounds-book', 'df-app-color', 'df-guide']);
    expect(St.ROUNDS).toEqual({ version: 2, keys: { people: 'id', moves: 'id', photos: 'id', messages: 'kind', settings: 'key', passed: 'id', tombstones: 'id' } });
  });
  it('puts away every first-visit mark, word for word', async () => {
    await St.seed(phone(), built());
    const mine = Object.fromEntries(ownKeys().filter((k) => /welcomed|way-back|intro|ref-ask|ref-notebook-tags|seen_/.test(k)).map((k) => [k, localStorage.getItem(k)]));
    expect(mine).toEqual({
      'df-sample:df-suite-welcomed-ref': '1', 'df-sample:df-suite-welcomed-the-eye': '1', 'df-sample:df-suite-welcomed-contact-sheet': '1', 'df-sample:df-suite-welcomed-rounds': '1',
      'df-sample:df-way-back-seen-ref': '1', 'df-sample:df-way-back-seen-the-eye': '1', 'df-sample:df-way-back-seen-contact-sheet': '1', 'df-sample:df-way-back-seen-rounds': '1',
      'df-sample:rounds-intro-seen': '1', 'df-sample:ref-notebook-intro-seen': '1', 'df-sample:ref-ask-new-photos': 'off', 'df-sample:ref-notebook-tags': 'off',
      'df-sample:dailies_seen_photographer_prompt_v1': '1', 'df-sample:dailies_seen_tab_intros_v1': St.SEEN.dailies_seen_tab_intros_v1,
    });
  });
  it('gives The Eye your name and look', async () => {
    localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [], photographer: { name: 'Starky' } }));
    await St.seed(phone(), built());
    const st = JSON.parse(localStorage.getItem('df-sample:dailies_state_v1'));
    expect(st.photographer).toEqual({ name: 'Starky' });
    expect(st.shoots.map((x) => x.id)).toEqual(['sample-shoot-noor']);
  });
  it("matches Rounds' own stores and version", async () => {
    const { readFileSync } = await import('node:fs');
    // Read in the joined copy the phone runs (rounds/data/db.js itself is
    // rewritten while the mutation tests run).
    const db = readFileSync('rounds/built/app.js', 'utf8');
    expect(db).toMatch(/KEYS(\$\d+)?=\{people:`id`,moves:`id`,photos:`id`,messages:`kind`,settings:`key`,passed:`id`,tombstones:`id`\}/);
    const name = db.match(/const (DB_NAME(\$\d+)?)=`rounds`;/)[1];
    expect(db).toContain(`indexedDB.open(${name},2)`);
  });
  it('is there once it is put away', async () => {
    expect(St.has(phone())).toBe(false);
    await St.seed(phone(), built());
    expect(St.has(phone())).toBe(true);
    expect(Number.isNaN(Date.parse(localStorage.getItem('df-sample:df-sample-made')))).toBe(false);
  });
  it('starts fresh over an old sample', async () => {
    await St.seed(phone(), built());
    localStorage.setItem('df-sample:left-over', 'x');
    const b = built();
    b.rounds.people[0].name = 'Noor H.';
    await St.seed(phone(), b);
    expect(localStorage.getItem('df-sample:left-over')).toBeNull();
    expect((await all('df-sample-rounds', 'people')).rows.map((p) => p.name)).toEqual(['Noor H.']);
  });
  it('says so when a row will not go in, and leaves the database closed', async () => {
    const b = built();
    b.links.push({ type: 'no id' });
    await expect(St.seed(phone(), b)).rejects.toBeTruthy();
    await St.clear(phone()); // a closed database goes at once
    expect(await names()).toEqual([]);
  });
  it('says so when a database will not open', async () => {
    await new Promise((done) => { const r = indexedDB.open('newer', 3); r.onsuccess = () => { r.result.close(); done(); }; });
    const w = { localStorage, indexedDB: { databases: () => indexedDB.databases(), deleteDatabase: (n) => indexedDB.deleteDatabase(n), open: () => indexedDB.open('newer', 1) } };
    await expect(St.seed(w, built())).rejects.toMatchObject({ name: 'VersionError' });
  });
  it('says so when the rows are turned back, and leaves the database closed', async () => {
    const w = { localStorage, indexedDB: { databases: () => indexedDB.databases(), deleteDatabase: (n) => indexedDB.deleteDatabase(n), open: (n, v) => {
      const r = indexedDB.open(n, v);
      r.addEventListener('success', () => { const t = r.result.transaction.bind(r.result); r.result.transaction = (...a) => { const tx = t(...a); queueMicrotask(() => tx.abort()); return tx; }; });
      return r;
    } } };
    await expect(St.seed(w, built())).rejects.toBeNull();
    await St.clear(phone());
    expect(await names()).toEqual([]);
  });
  it('puts any other key under df-sample: as it is', async () => {
    const b = built();
    b.local['df-extra'] = 'x';
    await St.seed(phone(), b);
    expect(localStorage.getItem('df-sample:df-extra')).toBe('x');
  });
});

describe('eyeState', () => {
  const sample = JSON.stringify({ shoots: [{ id: 's' }] });
  it('takes your name and look from The Eye', () => {
    const yours = JSON.stringify({ shoots: [{ id: 'mine' }], photographer: { name: 'Starky' }, presentation: { color: 'mango' } });
    expect(JSON.parse(St.eyeState(sample, yours))).toEqual({ shoots: [{ id: 's' }], photographer: { name: 'Starky' }, presentation: { color: 'mango' } });
  });
  it('takes only what you have', () => {
    expect(JSON.parse(St.eyeState(sample, JSON.stringify({ presentation: { color: 'ink' } })))).toEqual({ shoots: [{ id: 's' }], presentation: { color: 'ink' } });
    expect(JSON.parse(St.eyeState(sample, JSON.stringify({ photographer: { name: 'S' } })))).toEqual({ shoots: [{ id: 's' }], photographer: { name: 'S' } });
  });
  it('is the sample as it is with nothing of yours, or something it can not read', () => {
    for (const yours of [null, '', 'not json', '7', 'null']) expect(St.eyeState(sample, yours)).toBe(sample);
  });
});

describe('clear', () => {
  it('takes away every sample key and database, and nothing of yours', async () => {
    localStorage.setItem('rounds-book', 'fern');
    localStorage.setItem('df-sample-offered', '1');
    await St.seed(phone(), built());
    (await opened('rounds')).close(); // yours
    (await opened('df-sample-ref-notebook')).close(); // made by Ref while it was walked
    (await opened('df-sample-other')).close(); // one it doesn't know of
    await St.clear(phone());
    expect(ownKeys()).toEqual(['df-sample-offered', 'rounds-book']);
    expect(await names()).toEqual(['rounds']);
    expect(St.has(phone())).toBe(false);
  });
  it("takes away the ones it knows of where the browser can't list them", async () => {
    await St.seed(phone(), built());
    (await opened('df-sample-contact-sheet')).close();
    (await opened('df-sample-other')).close();
    const idb = indexedDB;
    const w = { localStorage, indexedDB: { deleteDatabase: (n) => idb.deleteDatabase(n) } };
    await St.clear(w);
    expect(await names()).toEqual(['df-sample-other']);
  });
  it('knows every notebook database by name', async () => {
    const all8 = ['rounds', 'df-links', 'starky-moodboards', 'ref-notebook', 'contact-sheet', 'df-people', 'df-stickers', 'rounds-device'].map((n) => `df-sample-${n}`);
    for (const n of all8) await opened(n).then((db) => db.close());
    const idb = indexedDB;
    await St.clear({ localStorage, indexedDB: { deleteDatabase: (n) => idb.deleteDatabase(n) } });
    expect(await names()).toEqual([]);
  });
  it('gets on with it when a database is held open elsewhere', async () => {
    await St.seed(phone(), built());
    const held = await opened('df-sample-rounds');
    held.onversionchange = () => {}; // held, not let go
    const w = { localStorage, indexedDB: { databases: () => indexedDB.databases(), deleteDatabase: (n) => { const r = indexedDB.deleteDatabase(n); if (n === 'df-sample-rounds') setTimeout(() => r.onblocked && r.onblocked()); return r; } } };
    await St.clear(w);
    held.close();
    expect(St.has(phone())).toBe(false);
  });
  it('gets on with it when a database will not go', async () => {
    const w = { localStorage, indexedDB: { deleteDatabase: () => { const r = {}; setTimeout(() => r.onerror()); return r; } } };
    await expect(St.clear(w)).resolves.toBeUndefined();
  });
  it('is fine with nothing to clear', async () => {
    await St.clear(phone());
    expect(await names()).toEqual([]);
  });
});
