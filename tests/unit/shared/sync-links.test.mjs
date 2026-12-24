// shared/data/sync-links.js: which Ref board is on which shoot, the same on
// two devices (Starky, 23 Dec). Each device has its own databases; GitHub is
// stood in for behind fetch, one repository for both.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';

const FILES = ['basics', 'files', 'the-eye', 'json-backup', 'zip-format', 'zip-backup', 'sync-afresh', 'zip-restore', 'links', 'connect', 'why-notes', 'people', 'people-things', 'asks', 'df-data',
  'sync-merge', 'sync-times', 'sync-github', 'sync-key', 'sync-run', 'sync-photos', 'sync-links'];
let repo; // { path: { bytes, sha } }
let writes;
let n;

async function device({ key = true, suite = true } = {}) {
  const idb = new IDBFactory();
  const use = () => { globalThis.indexedDB = idb; window.DFData = dev.D; window.DFSyncParts = dev.S; };
  const dev = {};
  globalThis.indexedDB = idb;
  for (const k of ['DFData', 'DFDataParts', 'DFSyncParts', 'DFSync']) delete window[k];
  vi.resetModules();
  for (const f of FILES) await import(`../../../shared/data/${f}.js`);
  dev.S = window.DFSyncParts;
  dev.D = { ...window.DFData, inSuite: () => suite };
  use();
  if (key) await dev.S.setSyncKey('o/r', 'k');
  const as = (fn) => async (...a) => { use(); return fn(...a); };
  dev.turn = as(() => dev.S.linkTurn());
  dev.links = as(() => dev.D.linksWhere({}));
  dev.save = as((l, p) => dev.D.saveLink({ fromApp: 'ref', toApp: 'the-eye', type: 'moodboard', fromId: 'b', toId: 's', name: 'Red', pageCount: 2, photoCount: 5, drawnAt: 'T1', drawnOf: 'k1', frozenAt: null, importedAt: null, pending: false, client: null, ...l }, p));
  dev.drop = as((ids) => dev.D.dropLinks(ids));
  dev.pictures = as((id) => dev.D.linkPictures(id));
  dev.meta = as((k) => dev.S.getMeta(k));
  return dev;
}
const pic = (...b) => ({ type: 'image/jpeg', bytes: new Uint8Array(b).buffer });
const shown = (p) => [p.cover, ...p.pages].map((x) => [x.type, ...new Uint8Array(x.bytes)]);
const DRAWN = { cover: pic(9), pages: [pic(1, 2), pic(3)] };
const photosIn = () => Object.keys(repo).filter((k) => k.startsWith('links/photos/'));
const file = () => JSON.parse(new TextDecoder().decode(repo['links/boards.json'].bytes));

beforeEach(() => {
  globalThis.IDBKeyRange = IDBKeyRange;
  repo = {};
  writes = [];
  n = 0;
  const reply = (status, body, bytes) => ({ status, ok: status < 300, headers: { get: () => null }, json: async () => body, text: async () => new TextDecoder().decode(bytes), arrayBuffer: async () => bytes.slice().buffer });
  vi.stubGlobal('fetch', vi.fn(async (url, o = {}) => {
    const path = url.split('/contents/')[1];
    if (!path) return reply(200, {});
    const f = repo[path];
    if (o.method === 'PUT') {
      const body = JSON.parse(o.body);
      if ((body.sha || null) !== (f ? f.sha : null)) return reply(f && !body.sha ? 422 : 409, {});
      n += 1;
      repo[path] = { bytes: Uint8Array.from(atob(body.content), (c) => c.charCodeAt(0)), sha: `v${n}` };
      writes.push(path);
      return reply(200, { content: { sha: `v${n}` } });
    }
    if (!f) return reply(404, {});
    if (o.headers.Accept.includes('raw')) return reply(200, null, f.bytes);
    return reply(200, { sha: f.sha, encoding: 'base64', content: btoa(String.fromCharCode(...f.bytes)) });
  }));
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('pictureName', () => {
  it('is the same for the same bytes, and different for others', async () => {
    const { S } = await device();
    const name = S.pictureName(new Uint8Array([1, 2, 3]).buffer);
    expect(name).toMatch(/^[0-9a-f]{16}3$/);
    expect(S.pictureName(new Uint8Array([1, 2, 3]))).toBe(name);
    expect(S.pictureName(new Uint8Array([1, 2, 4]))).not.toBe(name);
    expect(S.pictureName(new Uint8Array([3, 2, 1]))).not.toBe(name);
  });
  it('names no bytes and many', async () => {
    const { S } = await device();
    expect(S.pictureName(new Uint8Array(0))).toMatch(/^[0-9a-f]{16}0$/);
    expect(S.pictureName(new Uint8Array(100000))).toMatch(/^[0-9a-f]{16}255s$/);
  });
  it('stays what it was, or every picture would be sent again', async () => {
    const { S } = await device();
    expect(S.pictureName(new TextEncoder().encode('a mood board'))).toMatchInlineSnapshot(`"4b33a5a3927d0c1ec"`);
  });
});

describe('linkRecord and linkFrom', () => {
  it('go there and back, over what this device has', async () => {
    const { S } = await device();
    const l = { id: 'x', fromApp: 'ref', toApp: 'the-eye', type: 'moodboard', fromId: 'b', toId: 's', createdAt: 'C', frozenAt: 'F', client: { name: 'Ana' }, name: 'Red', pageCount: 2, photoCount: 5, drawnAt: 'T', drawnOf: 'k', importedAt: null, pending: false };
    const r = S.linkRecord(l, ['p']);
    expect(r).toEqual({ id: 'b>s', fromId: 'b', toId: 's', createdAt: 'C', frozenAt: 'F', client: { name: 'Ana' }, drawn: { at: 'T', of: 'k', name: 'Red', pageCount: 2, photoCount: 5, pics: ['p'] } });
    expect(S.linkFrom(r, { id: 'x', makeShoot: false })).toEqual({ ...l, makeShoot: false });
    expect(S.linkFrom(r)).toEqual({ ...l, id: undefined });
  });
  it('fill in what an old link never had', async () => {
    const { S } = await device();
    expect(S.linkRecord({ fromId: 'b', toId: 's', createdAt: 'C' }, [])).toEqual({ id: 'b>s', fromId: 'b', toId: 's', createdAt: 'C', frozenAt: null, client: null, drawn: { at: null, of: null, name: '', pageCount: 0, photoCount: 0, pics: [] } });
  });
});

describe('linkTurn', () => {
  it('is off with no key, on its own, or without the shared data', async () => {
    expect(await (await device({ key: false })).turn()).toEqual({ off: true });
    expect(await (await device({ suite: false })).turn()).toEqual({ off: true });
    const { S } = await device();
    delete window.DFData;
    expect(await S.linkTurn()).toEqual({ off: true });
    expect(writes).toEqual([]);
  });

  it('a board sent on the phone is on its shoot on the Mac, pictures and all', async () => {
    const phone = await device();
    const mac = await device();
    await phone.save({ client: { name: 'Ana' } }, DRAWN);
    expect(await phone.turn()).toEqual({ changed: false, more: false });
    expect(photosIn()).toHaveLength(3);
    expect(await mac.turn()).toEqual({ changed: true, more: false });
    const [l] = await mac.links();
    expect(l).toMatchObject({ fromApp: 'ref', toApp: 'the-eye', type: 'moodboard', fromId: 'b', toId: 's', name: 'Red', pageCount: 2, photoCount: 5, drawnAt: 'T1', drawnOf: 'k1', pending: false, importedAt: null, frozenAt: null, client: { name: 'Ana' } });
    expect(shown(await mac.pictures(l.id))).toEqual([['image/jpeg', 9], ['image/jpeg', 1, 2], ['image/jpeg', 3]]);
    // Settled: neither writes again, nor keeps the pictures twice.
    const before = writes.length;
    expect(await mac.turn()).toEqual({ changed: false, more: false });
    expect(await phone.turn()).toEqual({ changed: false, more: false });
    expect(writes).toHaveLength(before);
    expect(await mac.meta('links-pictures-came')).toEqual([]);
    expect(await mac.meta(`link-picture-${file().data.links[0].drawn.pics[0]}`)).toBe(null);
  });

  it('frozen on the Mac is frozen on the phone, its pictures left alone', async () => {
    const phone = await device();
    const mac = await device();
    const sent = await phone.save({}, DRAWN);
    await phone.turn();
    await mac.turn();
    const [l] = await mac.links();
    await mac.save({ ...l, frozenAt: 'F' });
    await mac.turn();
    const count = photosIn().length;
    expect((await phone.turn()).changed).toBe(true);
    expect(await phone.links()).toMatchObject([{ id: sent.id, frozenAt: 'F' }]);
    expect(shown(await phone.pictures(sent.id))).toHaveLength(3);
    expect(photosIn()).toHaveLength(count);
    expect((await phone.meta('links-pictures'))[sent.id].here).toBe(true);
  });

  it('a board drawn again sends only the page that changed', async () => {
    const phone = await device();
    const mac = await device();
    const sent = await phone.save({}, DRAWN);
    await phone.turn();
    await mac.turn();
    writes = [];
    await phone.save({ ...sent, drawnAt: 'T2', drawnOf: 'k2' }, { ...DRAWN, pages: [DRAWN.pages[0], pic(7)] });
    await phone.turn();
    expect(writes.filter((w) => w.startsWith('links/photos/'))).toHaveLength(1);
    await mac.turn();
    const [l] = await mac.links();
    expect(l.drawnAt).toBe('T2');
    expect(shown(await mac.pictures(l.id))[2]).toEqual(['image/jpeg', 7]);
  });

  it('keeps the old pictures until all the new ones have come', async () => {
    const phone = await device();
    const mac = await device();
    const sent = await phone.save({}, DRAWN);
    await phone.turn();
    await mac.turn();
    await phone.save({ ...sent, drawnAt: 'T2' }, { cover: pic(9), pages: [pic(7)] });
    await phone.turn();
    const late = `links/photos/${file().data.links[0].drawn.pics[1]}.jpg`;
    const held = repo[late];
    delete repo[late];
    await mac.turn();
    const [l] = await mac.links();
    expect(shown(await mac.pictures(l.id))).toHaveLength(3);
    expect(await mac.meta('links-pictures-came')).toHaveLength(1);
    repo[late] = held;
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60000); // looked for again after its wait
    expect((await mac.turn()).changed).toBe(true);
    vi.restoreAllMocks();
    expect(shown(await mac.pictures(l.id))).toEqual([['image/jpeg', 9], ['image/jpeg', 7]]);
  });

  it('the same board put on the same shoot on both is one, and one board on two shoots shares its pictures', async () => {
    const phone = await device();
    const mac = await device();
    await phone.save({}, DRAWN);
    await phone.save({ toId: 's2' }, DRAWN);
    await mac.save({}, DRAWN);
    await phone.turn();
    await mac.turn();
    await phone.turn();
    expect(photosIn()).toHaveLength(3);
    for (const d of [phone, mac]) {
      const links = await d.links();
      expect(links.map((l) => l.toId).sort()).toEqual(['s', 's2']);
      for (const l of links) expect(shown(await d.pictures(l.id))).toHaveLength(3);
    }
  });

  it('taken off its shoot on one is off on the other', async () => {
    const phone = await device();
    const mac = await device();
    const a = await phone.save({}, DRAWN);
    await phone.save({ toId: 's2' }, DRAWN);
    await phone.turn();
    await mac.turn();
    await phone.drop([a.id]);
    await phone.turn();
    expect((await mac.turn()).changed).toBe(true);
    expect((await mac.links()).map((l) => l.toId)).toEqual(['s2']);
    expect(Object.keys(await mac.meta('links-pictures'))).toHaveLength(1);
  });

  it('leaves out ones waiting for their shoot, from files, or of another kind, and never drops them', async () => {
    const phone = await device();
    await phone.save({ pending: true, toId: null });
    await phone.save({ pending: true, toId: 'later' });
    await phone.save({ importedAt: 'I' }, DRAWN);
    await phone.save({ fromId: null }, DRAWN);
    await phone.save({ type: 'finals', toId: 'f' });
    await phone.turn();
    expect(file().data.links).toEqual([]);
    expect(photosIn()).toEqual([]);
    expect(await phone.links()).toHaveLength(5);
  });

  it('a link with no pictures travels without any', async () => {
    const phone = await device();
    const mac = await device();
    await phone.save({ fromId: 'none' });
    await phone.save({}, { cover: null });
    await phone.turn();
    expect(file().data.links.map((l) => l.drawn.pics)).toEqual([[], []]);
    expect((await mac.turn()).changed).toBe(true);
    expect((await mac.turn()).changed).toBe(false);
    expect(await mac.links()).toHaveLength(2);
  });

  it('says when pictures are still to move', async () => {
    const phone = await device();
    await phone.save({}, { cover: pic(0), pages: Array.from({ length: 35 }, (_, i) => pic(i + 1)) });
    expect(await phone.turn()).toEqual({ changed: false, more: true });
  });

  it('a link made here before it first synced is kept, and sent', async () => {
    const phone = await device();
    const mac = await device();
    await phone.save({}, DRAWN);
    await mac.save({ fromId: 'mine', toId: 'other' }, DRAWN);
    await phone.turn();
    await mac.turn();
    await phone.turn();
    for (const d of [phone, mac]) expect((await d.links()).map((l) => l.fromId).sort()).toEqual(['b', 'mine']);
  });

  // While pictures are on their way in, `then` happens on the Mac.
  async function meanwhile(then) {
    const phone = await device();
    const mac = await device();
    await phone.save({}, DRAWN);
    await phone.turn();
    const real = globalThis.fetch;
    let once = false;
    vi.stubGlobal('fetch', async (url, o) => {
      if (url.includes('links/photos/') && !once) { once = true; await then(mac); }
      return real(url, o);
    });
    await mac.turn();
    return mac;
  }
  it('a board drawn here while its pictures were coming keeps the ones drawn here', async () => {
    const mac = await meanwhile(async (m) => { const [l] = await m.links(); await m.save({ ...l, drawnAt: 'T9' }, { cover: pic(5), pages: [pic(5)] }); });
    const [l] = await mac.links();
    expect(l.drawnAt).toBe('T9');
    expect(shown(await mac.pictures(l.id))).toEqual([['image/jpeg', 5], ['image/jpeg', 5]]);
  });
  it('one taken off its shoot while its pictures were coming stays off', async () => {
    const mac = await meanwhile(async (m) => { await m.drop((await m.links()).map((l) => l.id)); });
    expect(await mac.links()).toEqual([]);
  });
  it('keeps the notes of how it went under its own name', async () => {
    const phone = await device();
    await phone.save({}, DRAWN);
    await phone.turn();
    expect((await phone.meta('status-links')).ok).toBe(true);
    expect(await phone.meta('sent-links')).toHaveLength(3);
  });
  it('two links here for one board on one shoot travel as the first', async () => {
    const phone = await device();
    await phone.save({ createdAt: '2026-12-01T00:00:00.000Z', name: 'First' }, DRAWN);
    await phone.save({ createdAt: '2026-12-02T00:00:00.000Z', name: 'Second' }, DRAWN);
    await phone.turn();
    expect(file().data.links.map((l) => l.drawn.name)).toEqual(['First']);
  });
});
