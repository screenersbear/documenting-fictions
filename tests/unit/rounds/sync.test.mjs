// @vitest-environment node
// rounds/data/sync.js: one sync with rounds.json (inbox.json left alone), against a
// fake GitHub (tests/unit/rounds/_github.mjs) and fake-indexeddb.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { makeGitHub, REPO, KEY } from './_github.mjs';

let db;
let device;
let sync;
let gh;
const cfg = { repo: REPO, token: KEY, device: 'iPhone' };
const T = (h) => `2026-11-14T${String(h).padStart(2, '0')}:00:00.000Z`;
const at = (h) => vi.setSystemTime(new Date(T(h)));
const roundsFile = (data, extra = {}) => JSON.stringify({ app: 'rounds', version: 1, syncedFrom: 'the Mac', ...extra, data });
const prospect = (id, name, instagram = '') => ({ id, name, instagram, group: 'new', letGo: false, next: { kind: 'hello', due: '2026-11-16', step: 0 } });

async function fresh(files = {}, opts = {}) {
  globalThis.indexedDB = new IDBFactory();
  vi.resetModules();
  db = await import('../../../rounds/data/db.js');
  device = await import('../../../rounds/data/device.js');
  sync = await import('../../../rounds/data/sync.js');
  gh = makeGitHub({ files, ...opts });
  vi.stubGlobal('fetch', gh.fetch);
}
const turnOn = () => device.setMeta('sync', cfg);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  at(10);
  await fresh();
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('rounds.json', () => {
  it('off until a repository and key are given', async () => {
    expect(await sync.syncNow()).toEqual({ off: true });
    await device.setMeta('sync', { repo: REPO });
    expect(await sync.syncConfig()).toBe(null);
    expect(gh.fetch).not.toHaveBeenCalled();
  });
  it("the first sync writes this phone's data, and remembers it's on", async () => {
    await db.savePerson(prospect('a', 'Ana'));
    await turnOn();
    expect(await sync.syncNow()).toEqual({ changedHere: false });
    const f = gh.json('rounds.json');
    expect(f).toMatchObject({ app: 'rounds', syncedFrom: 'iPhone', exportedAt: T(10) });
    expect(f.data.people).toEqual([expect.objectContaining({ id: 'a', name: 'Ana', nextMove: { kind: 'Say hello', due: '2026-11-16' } })]);
    expect(await device.getMeta('sync')).toEqual({ ...cfg, joined: true, lastSyncAt: T(10), lastError: null, lastErrorKind: null });
    expect(Object.keys(await device.getMeta('syncBase'))).toEqual(['people', 'moves', 'messages', 'settings', 'passed']);
  });
  it('nothing new: no write (no idle commits)', async () => {
    await db.savePerson(prospect('a', 'Ana'));
    await turnOn();
    await sync.syncNow();
    await sync.syncNow();
    expect(gh.writes('rounds.json')).toHaveLength(1);
  });
  it("takes in the other device's changes and sends this one's", async () => {
    await fresh({ 'rounds.json': roundsFile({ people: [{ ...prospect('b', 'Bo'), createdAt: T(1), updatedAt: T(1) }], settings: [{ id: 'city', value: 'Hoboken', updatedAt: T(1) }] }) });
    await db.savePerson(prospect('a', 'Ana'));
    await turnOn();
    expect(await sync.syncNow()).toMatchObject({ changedHere: true });
    expect((await db.listPeople()).map((p) => p.name).sort()).toEqual(['Ana', 'Bo']);
    expect(await db.getSetting('city', '')).toBe('Hoboken');
    expect(gh.json('rounds.json').data.people.map((p) => p.id)).toEqual(['a', 'b']);
  });
  it('another device wrote first: reads again and tries again', async () => {
    await db.savePerson(prospect('a', 'Ana'));
    await turnOn();
    gh.clashes['rounds.json'] = 2;
    await sync.syncNow();
    expect(gh.writes('rounds.json')).toHaveLength(3);
    expect(gh.json('rounds.json').data.people).toHaveLength(1);
  });
  it('after 4 tries it stops, and keeps what went wrong', async () => {
    await db.savePerson(prospect('a', 'Ana'));
    await turnOn();
    gh.clashes['rounds.json'] = 9;
    await expect(sync.syncNow()).rejects.toMatchObject({ kind: 'busy', message: 'Another device kept syncing at the same moment. Rounds tries again shortly.' });
    expect(await device.getMeta('sync')).toMatchObject({ lastError: 'Another device kept syncing at the same moment. Rounds tries again shortly.', lastErrorKind: 'busy', lastErrorAt: T(10) });
    expect(gh.writes('rounds.json')).toHaveLength(4);
  });
  it("a repository with someone else's rounds.json: says so, plainly", async () => {
    await fresh({ 'rounds.json': '{"app":"callback"}' });
    await turnOn();
    await expect(sync.syncNow()).rejects.toMatchObject({ kind: 'server', message: `rounds.json in ${REPO} isn't a Rounds file. Use a repository just for Rounds.` });
  });
  it('a sync that stops with no message says so', async () => {
    await turnOn();
    const spy = vi.spyOn(db, 'exportData');
    gh.fetch.mockImplementationOnce(async () => { throw null; }); // eslint-disable-line no-throw-literal
    await expect(sync.syncNow()).rejects.toMatchObject({ kind: 'offline' });
    spy.mockRejectedValueOnce(undefined);
    await expect(sync.syncNow()).rejects.toMatchObject({ kind: 'server', message: 'Sync stopped partway. Rounds tries again shortly.' });
  });
  it('trying a new repository: an error is not kept, and nothing is saved until it works', async () => {
    await fresh({}, { repoExists: false });
    await expect(sync.syncNow(cfg)).rejects.toMatchObject({ kind: 'repo' });
    expect(await device.getMeta('sync')).toBe(null);
  });
  it('turning off forgets the key and everything sync kept here', async () => {
    await turnOn();
    await sync.syncNow();
    await device.setMeta('leads', [{ id: 'x' }]);
    await sync.turnOff();
    for (const k of ['sync', 'syncBase', 'syncConflicts', 'leads', 'inboxHandled']) expect(await device.getMeta(k)).toBe(null);
  });
});

// Starky, 22 Dec: the most recent change wins (Rounds used to ask).
describe('changed on two devices', () => {
  // Both start from Ana as agreed; the other device changes her at 11, this one at `here`.
  async function clash(here, theirs = { note: 'there' }) {
    await db.savePerson({ ...prospect('a', 'Ana'), note: '' });
    await turnOn();
    await sync.syncNow();
    const f = gh.json('rounds.json');
    f.data.people[0] = { ...f.data.people[0], ...theirs, updatedAt: T(11) };
    gh.files['rounds.json'] = { text: JSON.stringify({ ...f, syncedFrom: 'the Mac' }), sha: 'other' };
    at(here);
    await db.savePerson({ ...(await db.getPerson('a')), note: 'here' });
    at(15);
    return sync.syncNow();
  }
  const both = async () => [(await db.getPerson('a')).note, gh.json('rounds.json').data.people[0].note];
  it('changed here last: this one goes out', async () => {
    await clash(12);
    expect(await both()).toEqual(['here', 'here']);
  });
  it('changed there last, though this phone syncs last: theirs comes in', async () => {
    expect(await clash(10)).toEqual({ changedHere: true });
    expect(await both()).toEqual(['there', 'there']);
  });
  it('different things changed: both are kept', async () => {
    await clash(12, { where: 'Gala' });
    expect(await db.getPerson('a')).toMatchObject({ note: 'here', where: 'Gala' });
    expect(gh.json('rounds.json').data.people[0]).toMatchObject({ note: 'here', where: 'Gala' });
  });
  it('settled: the next sync writes nothing more', async () => {
    await clash(12);
    const n = gh.writes('rounds.json').length;
    expect(await sync.syncNow()).toEqual({ changedHere: false });
    expect(gh.writes('rounds.json')).toHaveLength(n);
  });
});

describe('deleted on one device, changed on the other', () => {
  // A message rewritten, agreed, then deleted on one side and changed on the other.
  async function agreed() {
    await db.saveMessage('pitch', 'v1');
    await turnOn();
    await sync.syncNow();
    return gh.json('rounds.json');
  }
  const put = (f) => { gh.files['rounds.json'] = { text: JSON.stringify(f), sha: `x${Math.random()}` }; };
  async function deletedThere(when) {
    const f = await agreed();
    f.data.messages = [];
    f.data.tombstones = [{ id: 'pitch', store: 'messages', deletedAt: T(when) }];
    put(f);
    at(12);
    await db.saveMessage('pitch', 'v2');
    at(15);
    await sync.syncNow();
    await sync.syncNow();
  }
  async function deletedHere(changedThere) {
    const f = await agreed();
    at(12);
    await db.resetMessage('pitch');
    f.data.messages = [{ ...f.data.messages[0], text: 'there', updatedAt: T(changedThere) }];
    put(f);
    at(15);
    await sync.syncNow();
    await sync.syncNow();
  }
  const texts = () => gh.json('rounds.json').data.messages.map((m) => m.text);
  it('deleted there, then changed here: it stays, everywhere', async () => {
    await deletedThere(11);
    expect(await db.getMessages()).toEqual({ pitch: 'v2' });
    expect(texts()).toEqual(['v2']);
  });
  it('changed here, then deleted there: it goes', async () => {
    await deletedThere(13);
    expect(await db.getMessages()).toEqual({});
    expect(texts()).toEqual([]);
  });
  it('deleted here, then changed there: it comes back', async () => {
    await deletedHere(13);
    expect(await db.getMessages()).toEqual({ pitch: 'there' });
    expect(texts()).toEqual(['there']);
  });
  it('changed there, then deleted here: it stays deleted', async () => {
    await deletedHere(11);
    expect(await db.getMessages()).toEqual({});
    expect(texts()).toEqual([]);
  });
});

describe('turned off, or changed, while a sync is out (24 Dec)', () => {
  const during = (fn) => { const real = globalThis.fetch; vi.stubGlobal('fetch', async (...a) => { await fn(); return real(...a); }); };
  it('turned off: the sync that ends afterwards leaves it off', async () => {
    await turnOn();
    during(() => sync.turnOff());
    expect(await sync.syncNow()).toEqual({ off: true });
    expect([await device.getMeta('sync'), await device.getMeta('syncBase')]).toEqual([null, null]);
  });
  it('turned off: a sync that fails afterwards leaves it off too', async () => {
    await turnOn();
    during(async () => { await sync.turnOff(); throw new Error('no connection'); });
    await expect(sync.syncNow()).rejects.toThrow();
    expect(await sync.syncConfig()).toBe(null);
  });
  it('a backup restored meanwhile: what was agreed before it is not kept', async () => {
    await turnOn();
    during(() => device.setMeta('sync', { ...cfg, joined: false, afresh: 'mark' }));
    expect(await sync.syncNow()).toEqual({ off: true });
    expect(await device.getMeta('sync')).toEqual({ ...cfg, joined: false, afresh: 'mark' });
    expect(await device.getMeta('syncBase')).toBe(null);
  });
  it('another key or repository meanwhile stays', async () => {
    for (const change of [{ token: 'new' }, { repo: 'me/new' }]) {
      await device.setMeta('sync', cfg);
      during(() => device.setMeta('sync', { ...cfg, ...change }));
      expect(await sync.syncNow()).toEqual({ off: true });
      expect(await device.getMeta('sync')).toEqual({ ...cfg, ...change });
      vi.stubGlobal('fetch', gh.fetch);
    }
  });
});

describe('inbox.json', () => {
  // Claude's leads and drafted pitches left on 18 Dec (the growth notebook).
  it('is left alone: never read into Rounds, never written, never made', async () => {
    await fresh({ 'inbox.json': JSON.stringify([{ id: '1', type: 'lead', name: 'Lead 1' }, { id: 'd', type: 'drafted', match: 'Ana', kind: 'Pitch' }]) });
    await db.savePerson(prospect('a', 'Ana'));
    await turnOn();
    expect(await sync.syncNow()).toEqual({ changedHere: false });
    expect(gh.writes('inbox.json')).toEqual([]);
    expect((await db.getPerson('a')).draft).toBeUndefined();
    expect(await device.getMeta('leads')).toBe(null);
    await fresh();
    await turnOn();
    await sync.syncNow();
    expect(gh.files['inbox.json']).toBeUndefined();
  });
});
