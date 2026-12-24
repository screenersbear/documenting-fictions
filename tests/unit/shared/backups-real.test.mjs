// Back up end to end, over the real df-data.js and real zips: a backup made
// on one device and restored on another, one notebook or all four, and an
// old backup that still has Overthoughts in it (taken out on 15 Nov).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { loadDFData, makeDb, rawAll, rawOpen, dbList } from './_env.mjs';
import { load } from './_backups.mjs';

let D;
let B;
beforeEach(async () => {
  D = await loadDFData();
  B = await load(D);
});
afterEach(() => { delete window.DFData; delete window.DFBackups; });

const newDevice = () => { globalThis.indexedDB = new IDBFactory(); localStorage.clear(); };
const all = async (name, store) => { const db = await rawOpen(name); try { return await rawAll(db, store); } finally { db.close(); } };
async function seed() {
  (await makeDb('ref-notebook', { boards: { keyPath: 'id', rows: [{ id: 'b1', name: 'Board' }] } })).close();
  (await makeDb('rounds', { people: { keyPath: 'id', rows: [{ id: 'p1', name: 'Ana' }] } })).close();
  (await makeDb('rounds-device', { s: { rows: [['id', 'this-phone']] } })).close();
  localStorage.setItem('ref-notebook-book', 'ocean');
  localStorage.setItem('rounds-book', 'leaf');
}

// 24 Dec: an older backup restored used to delete everything newer on every device.
describe('sync, after a restore', () => {
  const META = (rows) => ({ meta: { keyPath: 'key', rows } });
  const device = async () => {
    const agreed = (app) => [{ key: `base-${app}`, value: { all: 1 } }, { key: `edits-${app}`, value: { some: 1 } }];
    (await makeDb('df-sync', META([...['ref', 'ref-library', 'the-eye', 'the-eye-photos', 'links', 'contact-sheet'].flatMap(agreed), { key: 'key', value: { repo: 'me/data' } }]))).close();
    (await makeDb('rounds-device', META([{ key: 'sync', value: { repo: 'me/data', token: 't', joined: true } }, { key: 'syncBase', value: { people: {} } }]))).close();
  };
  const meta = async (name) => Object.fromEntries((await all(name, 'meta')).map(([k, row]) => [k, row.value]));
  it('one notebook: only its own agreed copy goes; its key stays', async () => {
    (await makeDb('ref-notebook', { boards: { keyPath: 'id', rows: [{ id: 'b1' }] } })).close();
    const made = await B.makeBackup(() => {}, 'ref');
    await device();
    await B.restore(made.parts, { only: 'ref' });
    const m = await meta('df-sync');
    expect([m['base-ref'], m['edits-ref'], m['base-ref-library']]).toEqual([null, null, null]);
    expect(m['afresh-ref']).toBeTruthy();
    expect([m['base-the-eye'], m['base-contact-sheet'], m.key]).toEqual([{ all: 1 }, { all: 1 }, { repo: 'me/data' }]);
    expect((await meta('rounds-device')).sync.joined).toBe(true);
  });
  it('all four: every notebook joins again, Rounds too', async () => {
    (await makeDb('ref-notebook', { boards: { keyPath: 'id', rows: [{ id: 'b1' }] } })).close();
    (await makeDb('rounds', { people: { keyPath: 'id', rows: [{ id: 'p1' }] } })).close();
    (await makeDb('starky-moodboards', { images: { rows: [['s1__cover', ['x']]] } })).close();
    localStorage.setItem('dailies_state_v1', '{"shoots":[]}');
    const made = await B.makeBackup();
    await device();
    await B.restore(made.parts);
    const m = await meta('df-sync');
    expect(['ref', 'the-eye', 'the-eye-photos'].map((a) => m[`base-${a}`])).toEqual([null, null, null]);
    const r = await meta('rounds-device');
    expect(r).toMatchObject({ sync: { repo: 'me/data', token: 't', joined: false }, syncBase: null });
    expect(r.sync.afresh).toBeTruthy();
  });
  it('Rounds with sync off, or another shape of database: left as it is', async () => {
    (await makeDb('rounds-device', META([{ key: 'sync', value: null }]))).close();
    (await makeDb('df-sync', { other: { rows: [['k', 1]] } })).close();
    await D.startAfresh(['rounds', 'ref-notebook', 'df-people']);
    expect(await meta('rounds-device')).toEqual({ sync: null });
    expect(await all('df-sync', 'other')).toEqual([['k', 1]]);
  });
  it('a device that never synced gets no database of its own for it', async () => {
    await D.startAfresh(['rounds', 'ref-notebook']);
    expect(await dbList()).toEqual([]);
  });
  it('a browser that cannot list its databases is fine too', async () => {
    indexedDB.databases = undefined;
    await D.startAfresh(['ref-notebook']);
    expect((await meta('df-sync'))['base-ref']).toBeNull();
  });
  it('a .json of one notebook, by its own Restore', async () => {
    (await makeDb('contact-sheet', { drafts: { keyPath: 'id', rows: [{ id: 'd1' }] } })).close();
    await device();
    const text = JSON.stringify({ app: 'contact-sheet', database: 'contact-sheet', stores: { drafts: { rows: [['d2', { id: 'd2' }]] } } });
    await D.importDb(new File([text], 'b.json'), 'contact-sheet', { replace: false });
    expect((await meta('df-sync'))['base-contact-sheet']).toEqual({ all: 1 });
    await D.importDb(new File([text], 'b.json'), 'contact-sheet', { replace: true });
    expect((await meta('df-sync'))['base-contact-sheet']).toBeNull();
  });
});

describe('a backup of all four, on a new device', () => {
  it('brings every notebook back, and never Rounds\' device key', async () => {
    await seed();
    const made = await B.makeBackup();
    newDevice();
    expect(await B.whatsIn(made.parts)).toEqual({ all: true });
    await B.restore(made.parts);
    expect(await all('ref-notebook', 'boards')).toEqual([['b1', { id: 'b1', name: 'Board' }]]);
    expect(await all('rounds', 'people')).toEqual([['p1', { id: 'p1', name: 'Ana' }]]);
    expect(await dbList()).not.toContain('rounds-device');
    expect(localStorage.getItem('ref-notebook-book')).toBe('ocean');
    expect(localStorage.getItem('rounds-book')).toBe('leaf');
  });
  it('gives just one notebook its part, the others left as they are', async () => {
    await seed();
    const made = await B.makeBackup();
    newDevice();
    (await makeDb('ref-notebook', { boards: { keyPath: 'id', rows: [{ id: 'mine' }] } })).close();
    await B.restore(made.parts, { only: 'rounds' });
    expect(await all('rounds', 'people')).toEqual([['p1', { id: 'p1', name: 'Ana' }]]);
    expect(await all('ref-notebook', 'boards')).toEqual([['mine', { id: 'mine' }]]);
    expect(localStorage.getItem('rounds-book')).toBe('leaf');
    expect(localStorage.getItem('ref-notebook-book')).toBeNull();
  });
});

describe('a backup of one notebook', () => {
  it('is that notebook alone, and goes back into it', async () => {
    await seed();
    const made = await B.makeBackup(undefined, 'ref');
    expect(made.parts.map((f) => f.name)).toEqual([`ref-backup-${D.todayStr()}.zip`]);
    newDevice();
    expect(await B.whatsIn(made.parts)).toEqual({ app: 'ref' });
    await B.restore(made.parts, { only: 'ref' });
    expect(await all('ref-notebook', 'boards')).toEqual([['b1', { id: 'b1', name: 'Board' }]]);
    expect(await dbList()).toEqual(['ref-notebook']);
    expect(localStorage.getItem('ref-notebook-book')).toBe('ocean');
  });
  it("is the same backup Ref's own Options made, so either goes back in", async () => {
    await seed();
    const own = await D.zipBackup({ app: 'ref', databases: ['ref-notebook'], extra: { book: 'ocean' } });
    newDevice();
    await B.restore(own.parts, { only: 'ref' });
    expect(await all('ref-notebook', 'boards')).toEqual([['b1', { id: 'b1', name: 'Board' }]]);
    expect(localStorage.getItem('ref-notebook-book')).toBe('ocean');
  });
  it("won't go into a different notebook", async () => {
    await seed();
    const made = await B.makeBackup(undefined, 'ref');
    newDevice();
    await expect(B.restore(made.parts, { only: 'rounds' })).rejects.toThrow('That file is a backup of a different notebook.');
    expect(await dbList()).toEqual([]);
  });
});

describe('an old backup with Overthoughts in it', () => {
  async function oldBackup() {
    await seed();
    (await makeDb('overthoughts', { entries: { keyPath: 'id', rows: [{ id: 'e1' }] } })).close();
    localStorage.setItem('overthoughts-book', 'fern');
    return D.zipBackup({
      app: 'documenting-fictions', kind: 'suite',
      databases: ['ref-notebook', 'overthoughts', 'rounds'],
      local: ['ref-notebook-book', 'overthoughts-book', 'rounds-book'],
    });
  }
  it('restores fine and skips that part', async () => {
    const made = await oldBackup();
    newDevice();
    await B.restore(made.parts);
    expect(await dbList()).toEqual(['ref-notebook', 'rounds']);
    expect(localStorage.getItem('overthoughts-book')).toBeNull();
    expect(localStorage.getItem('ref-notebook-book')).toBe('ocean');
  });
  it("one of Overthoughts on its own isn't taken", async () => {
    await seed();
    (await makeDb('overthoughts', { entries: { keyPath: 'id', rows: [{ id: 'e1' }] } })).close();
    const own = await D.zipBackup({ app: 'overthoughts', databases: ['overthoughts'] });
    newDevice();
    await expect(B.whatsIn(own.parts)).rejects.toThrow('That file is a backup of a different notebook.');
    expect(await dbList()).toEqual([]);
  });
});
