// the-eye/data/photo-sync.js: The Eye's photos going from one device to
// another. Two devices (each its own sync database and photo rows) and one
// in-memory repository behind fetch.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';

const jpg = (b64) => `data:image/jpeg;base64,${b64}`;

// The repository: words files with versions, and pictures written once.
function repository() {
  const files = {};
  let n = 0;
  const reply = (status, body) => ({ status, ok: status < 300, headers: { get: () => null }, json: async () => body, text: async () => body, arrayBuffer: async () => body });
  const f = vi.fn(async (url, opts = {}) => {
    const S = window.DFSyncParts;
    if (!/\/contents\//.test(url)) return reply(200, {});
    const name = url.split('/contents/')[1];
    const file = files[name];
    if (opts.method === 'PUT') {
      const body = JSON.parse(opts.body);
      if (name.endsWith('.jpg')) {
        if (file) return reply(422, {});
        files[name] = { bytes: S.base64ToBytes(body.content) };
        return reply(201, {});
      }
      if ((body.sha || null) !== (file ? file.sha : null)) return reply(409, {});
      n += 1;
      files[name] = { sha: `v${n}`, text: S.fromBase64(body.content) };
      return reply(200, { content: { sha: `v${n}` } });
    }
    if (!file) return reply(404, {});
    if (file.bytes) return reply(200, file.bytes.slice().buffer);
    return reply(200, { sha: file.sha, encoding: 'base64', content: S.toBase64(file.text) });
  });
  vi.stubGlobal('fetch', f);
  return { files, f };
}

// One device: its own sync database, photo rows and shoots.
async function device(rows = {}, shoots = []) {
  const dev = { idb: new IDBFactory(), store: {}, rows: new Map(Object.entries(rows)) };
  globalThis.indexedDB = dev.idb;
  localStorage.clear();
  delete window.DFSyncParts;
  delete window.DFSync;
  delete window.EyeParts;
  vi.resetModules();
  for (const f of ['sync-merge', 'sync-github', 'sync-key', 'sync-run', 'sync-photos']) await import(`../../../shared/data/${f}.js`);
  await import('../../../the-eye/components/sync-images.js');
  await import('../../../the-eye/data/photo-sync.js');
  const ed = {
    state: { shoots },
    projectPhotoKey: (id) => `${id}__cover`,
    talentPhotoKey: (id, t) => `${id}__talent_${t}`,
    renderAll: vi.fn(),
    hydratePhotos: vi.fn(async () => 0),
    idbTransaction: async (mode, run) => run({ getAllKeys: () => ({ result: [...dev.rows.keys()] }) })(),
    idbGetImages: async (k) => (dev.rows.get(k) || []).map((x) => ({ ...x })),
    idbSetImages: async (k, v) => { dev.rows.set(k, v); ed.noteImageSync(k); },
    idbDeleteImages: async (k) => { dev.rows.delete(k); ed.noteImageSync(k); },
  };
  window.EyeParts.addSyncImages(ed);
  window.EyeParts.addPhotoSync(ed);
  Object.assign(dev, { ed, S: window.DFSyncParts, D: window.DFSync });
  await dev.S.setMeta('key', { repo: 'me/data', token: 't' });
  dev.store = { ...localStorage };
  return dev;
}
// Back to a device made earlier.
let current = null;
function use(dev) {
  if (current) current.store = { ...localStorage };
  localStorage.clear();
  for (const [k, v] of Object.entries(dev.store)) localStorage.setItem(k, v);
  globalThis.indexedDB = dev.idb;
  window.DFSyncParts = dev.S;
  window.DFSync = dev.D;
  current = dev;
  return dev;
}
async function turns(dev, n = 1) {
  use(dev);
  let came = false;
  for (let i = 0; i < n; i++) came = (await dev.ed.photoTurn()) || came;
  return came;
}

beforeEach(() => { globalThis.IDBKeyRange = IDBKeyRange; current = null; });
afterEach(() => { vi.unstubAllGlobals(); });

describe('photo sync between two devices', () => {
  it('the phone\'s rows and pictures reach the Mac, captions and all', async () => {
    const repo = repository();
    const phone = await device({ s1__cover: [{ src: jpg('Q09WRVI='), caption: '' }], s1__final: [{ src: jpg('QQ=='), caption: 'Rooftop' }, { src: jpg('Qg=='), caption: 'Stairs' }] });
    await turns(phone);
    expect(Object.keys(repo.files).filter((k) => k.startsWith('the-eye/photos/'))).toHaveLength(3);
    expect(JSON.parse(repo.files['the-eye/photos.json'].text).data.images.map((r) => r.id)).toEqual(['s1__cover', 's1__final']);

    const shoot = { id: 's1', projectPhoto: '', talents: [] };
    const mac = await device({}, [shoot]);
    expect(await turns(mac)).toBe(true);
    expect(mac.rows.get('s1__final')).toEqual([{ caption: 'Rooftop', src: jpg('QQ==') }, { caption: 'Stairs', src: jpg('Qg==') }]);
    expect(mac.rows.get('s1__cover')).toEqual([{ caption: '', src: jpg('Q09WRVI=') }]);
    expect(mac.ed.renderAll).toHaveBeenCalled();
    expect(mac.ed.hydratePhotos).toHaveBeenCalled();
    // Nothing new: nothing more is written or sent.
    repo.f.mockClear();
    expect(await turns(mac)).toBe(false);
    expect(repo.f.mock.calls.filter(([, o]) => o && o.method === 'PUT')).toEqual([]);
  });

  it('a row waits until all its pictures have come, forty each turn, and says more are left', async () => {
    repository();
    const many = Array.from({ length: 45 }, (_, i) => ({ src: jpg(btoa(`pic${i}`)), caption: `${i}` }));
    const phone = await device({ s2: many });
    await turns(phone, 2);
    const mac = await device();
    await turns(mac);
    expect(mac.rows.has('s2')).toBe(false); // forty of forty-five so far
    expect(mac.ed.photosLeft).toBe(true);
    expect(await mac.S.getMeta('eye-images-waiting')).toHaveProperty('s2');
    await turns(mac);
    expect(mac.ed.photosLeft).toBe(false);
    expect(mac.rows.get('s2').map((x) => x.caption)).toEqual(many.map((x) => x.caption));
    expect(await mac.S.getMeta('eye-images-waiting')).toEqual({});
    expect(await mac.S.getMeta('eye-images-pics')).toEqual({});
  });

  it('a row taken away on one device goes on the other; a changed caption comes over', async () => {
    repository();
    const phone = await device({ a: [{ src: jpg('QQ=='), caption: '' }], b: [{ src: jpg('Qg=='), caption: 'old' }] });
    await turns(phone);
    const mac = await device({}, [{ id: 's9', projectPhoto: 'x', talents: [{ id: 't', photo: 'y' }, { photo: 'z' }] }]);
    await turns(mac);
    use(phone);
    await phone.ed.idbDeleteImages('a');
    await phone.ed.idbSetImages('b', [{ src: jpg('Qg=='), caption: 'new' }]);
    await turns(phone);
    await turns(mac);
    expect(mac.rows.has('a')).toBe(false);
    expect(mac.rows.get('b')).toEqual([{ caption: 'new', src: jpg('Qg==') }]);
    expect(mac.ed.state.shoots[0].projectPhoto).toBe('x');
  });

  it('a new cover from the other device is drawn again', async () => {
    repository();
    const phone = await device({ s1__cover: [{ src: jpg('QQ==') }], s1__talent_t1: [{ src: jpg('Qg==') }] });
    await turns(phone);
    const shoot = { id: 's1', projectPhoto: jpg('old'), talents: [{ id: 't1', photo: jpg('old') }, { id: 't2', photo: 'keep' }] };
    const mac = await device({}, [shoot]);
    await turns(mac);
    expect(shoot.projectPhoto).toBe('');
    expect(shoot.talents.map((t) => t.photo)).toEqual(['', 'keep']);
  });

  it('both devices\' rows end up on both', async () => {
    repository();
    const phone = await device({ a: [{ src: jpg('QQ==') }] });
    const mac = await device({ m: [{ src: jpg('TQ==') }, { src: 'https://x/y.jpg', caption: 'link' }] });
    await turns(phone);
    await turns(mac);
    await turns(phone);
    expect(mac.rows.get('a')).toEqual([{ src: jpg('QQ==') }]);
    expect(phone.rows.get('m')).toEqual([{ src: jpg('TQ==') }, { src: 'https://x/y.jpg', caption: 'link' }]);
  });

  it('with no key nothing happens', async () => {
    const repo = repository();
    const phone = await device({ a: [{ src: jpg('QQ==') }] });
    await phone.S.setMeta('key', null);
    expect(await turns(phone)).toBe(false);
    expect(repo.f.mock.calls.filter(([url]) => /contents/.test(url))).toEqual([]);
  });
});

describe('noting writes', () => {
  it('private keys are not noted; everything (null) is', async () => {
    repository();
    const dev = await device();
    use(dev);
    dev.ed.noteImageSync('__update_reload__');
    expect(localStorage.getItem('the-eye-sync-photos-dirty')).toBeNull();
    dev.ed.noteImageSync(null);
    expect(JSON.parse(localStorage.getItem('the-eye-sync-photos-dirty')).all).toBe(true);
    await dev.ed.photoTurn();
    expect(JSON.parse(localStorage.getItem('the-eye-sync-photos-dirty'))).toEqual({ all: false, keys: {} });
  });
  it('an unreadable note starts again', async () => {
    const dev = await device();
    use(dev);
    localStorage.setItem('the-eye-sync-photos-dirty', '{bad');
    dev.ed.noteImageSync('a');
    expect(JSON.parse(localStorage.getItem('the-eye-sync-photos-dirty'))).toEqual({ all: false, keys: { a: 1 } });
  });
});
