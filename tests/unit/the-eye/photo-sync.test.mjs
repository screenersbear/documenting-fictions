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
  for (const f of ['sync-merge', 'sync-times', 'sync-github', 'sync-key', 'sync-run', 'sync-photos']) await import(`../../../shared/data/${f}.js`);
  await import('../../../the-eye/components/sync-images.js');
  await import('../../../the-eye/data/photo-sync.js');
  const ed = {
    state: { shoots },
    projectPhotoKey: (id) => `${id}__cover`,
    talentPhotoKey: (id, t) => `${id}__talent_${t}`,
    renderAll: vi.fn(),
    refreshOpenPhotos: vi.fn(async () => {}),
    photosHoldOff: () => dev.busy === true,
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

// Starky, 22 Dec: finals added on the Mac come to the phone whatever is open.
describe('rows changed on both, and pages open', () => {
  const pic = (t) => ({ src: jpg(btoa(t)), caption: t });
  const words = (dev, k) => (dev.rows.get(k) || []).map((x) => x.caption);
  async function both(rows) {
    const repo = repository();
    const mac = await device(rows);
    await turns(mac);
    const phone = await device();
    await turns(phone);
    return { repo, mac, phone };
  }
  const add = async (dev, k, ...list) => { use(dev); await dev.ed.idbSetImages(k, [...(await dev.ed.idbGetImages(k)), ...list.map(pic)]); };

  it('finals added on both devices at once all stay, on both', async () => {
    const { mac, phone } = await both({ s1__final: [pic('one')] });
    await add(mac, 's1__final', 'mac');
    await add(phone, 's1__final', 'phone');
    await turns(mac);
    await turns(phone);
    await turns(mac);
    expect(words(phone, 's1__final')).toEqual(['one', 'mac', 'phone']);
    expect(words(mac, 's1__final')).toEqual(['one', 'mac', 'phone']);
  });

  it('a cover changed on both is the newest one, never two', async () => {
    const { mac, phone } = await both({ s1__cover: [pic('one')] });
    use(phone);
    await phone.ed.idbSetImages('s1__cover', [pic('phone')]);
    await new Promise((ok) => setTimeout(ok, 5));
    use(mac);
    await mac.ed.idbSetImages('s1__cover', [pic('mac')]);
    await turns(phone);
    await new Promise((ok) => setTimeout(ok, 5));
    await turns(mac);
    await turns(phone);
    expect(words(mac, 's1__cover')).toHaveLength(1);
    expect(words(phone, 's1__cover')).toEqual(words(mac, 's1__cover'));
  });

  it('a photo added here while the row still waits for the other device\'s pictures is kept', async () => {
    const { repo, mac, phone } = await both({ s1__final: [pic('one')] });
    await add(mac, 's1__final', 'mac');
    await turns(mac);
    // The words of the row are up, its new picture isn't yet.
    const late = Object.keys(repo.files).filter((k) => k.endsWith('.jpg')).pop();
    const kept = repo.files[late];
    delete repo.files[late];
    await turns(phone);
    expect(words(phone, 's1__final')).toEqual(['one']);
    await add(phone, 's1__final', 'phone');
    repo.files[late] = kept;
    phone.S.resetPhotoPace();
    await turns(phone, 2);
    expect(words(phone, 's1__final')).toEqual(['one', 'mac', 'phone']);
    await turns(mac);
    expect(words(mac, 's1__final')).toEqual(['one', 'mac', 'phone']);
  });

  it('with a popup open nothing is written; what is here still goes out; then it all comes in', async () => {
    const { repo, mac, phone } = await both({ s1__final: [pic('one')] });
    await add(mac, 's1__final', 'mac');
    await turns(mac);
    await add(phone, 's2', 'board');
    phone.busy = true;
    await turns(phone);
    expect(words(phone, 's1__final')).toEqual(['one']);
    expect(phone.ed.refreshOpenPhotos).toHaveBeenCalledTimes(1); // only for the first sync's
    expect(JSON.parse(repo.files['the-eye/photos.json'].text).data.images.map((r) => r.id)).toContain('s2');
    phone.busy = false;
    expect(await turns(phone)).toBe(true);
    expect(words(phone, 's1__final')).toEqual(['one', 'mac']);
    expect(phone.ed.refreshOpenPhotos).toHaveBeenLastCalledWith(['s1__final']);
  });

  it('a row taken away there waits too while a popup is open', async () => {
    const { mac, phone } = await both({ s1__final: [pic('one')] });
    use(mac);
    await mac.ed.idbDeleteImages('s1__final');
    await turns(mac);
    phone.busy = true;
    await expect(turns(phone)).rejects.toMatchObject({ kind: 'busy' });
    expect(words(phone, 's1__final')).toEqual(['one']);
    phone.busy = false;
    await turns(phone);
    expect(phone.rows.has('s1__final')).toBe(false);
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
    expect(JSON.parse(localStorage.getItem('the-eye-sync-photos-dirty')).all).toBeTruthy();
    await dev.ed.photoTurn();
    expect(JSON.parse(localStorage.getItem('the-eye-sync-photos-dirty'))).toEqual({ all: false, keys: {} });
  });
  it('an unreadable note starts again', async () => {
    const dev = await device();
    use(dev);
    localStorage.setItem('the-eye-sync-photos-dirty', '{bad');
    dev.ed.noteImageSync('a');
    expect(JSON.parse(localStorage.getItem('the-eye-sync-photos-dirty'))).toEqual({ all: false, keys: { a: expect.any(String) } });
  });
  it('a photo added while a turn is reading the rows still goes out, on the next (24 Dec)', async () => {
    const repo = repository();
    const pic = (t) => ({ src: jpg(btoa(t)), caption: t });
    const phone = await device({ s1__final: [pic('one')] });
    use(phone);
    phone.ed.noteImageSync('s1__final');
    const read = phone.ed.idbGetImages;
    phone.ed.idbGetImages = async (k) => {
      const was = await read(k);
      phone.ed.idbGetImages = read;
      await phone.ed.idbSetImages(k, [pic('one'), pic('two')]); // added just as it was read
      return was;
    };
    await turns(phone, 2);
    const row = JSON.parse(repo.files['the-eye/photos.json'].text).data.images.find((r) => r.id === 's1__final');
    expect(row.items.map((x) => x.caption)).toEqual(['one', 'two']);
  });
  it('photos put back by a restore go out, beside the synced ones (24 Dec)', async () => {
    const repo = repository();
    const pic = (t) => ({ src: jpg(btoa(t)), caption: t });
    const phone = await device({ s1__final: [pic('one'), pic('two')], s1__cover: [pic('old cover')] });
    await turns(phone);
    await phone.ed.idbSetImages('s1__final', [pic('one'), pic('since')]);
    await phone.ed.idbSetImages('s1__cover', [pic('new cover')]);
    await turns(phone);
    // As restoreZip leaves it: the rows written past the notes, then sync afresh.
    phone.rows.set('s1__final', [pic('one'), pic('two')]);
    phone.rows.set('s1__cover', [pic('old cover')]);
    localStorage.setItem('the-eye-sync-photos-dirty', '{"all":"a mark","keys":{}}');
    await phone.S.setMeta('base-the-eye-photos', null);
    await turns(phone, 2);
    const row = (k) => JSON.parse(repo.files['the-eye/photos.json'].text).data.images.find((r) => r.id === k).items.map((x) => x.caption);
    expect(row('s1__final').sort()).toEqual(['one', 'since', 'two']);
    expect(phone.rows.get('s1__final').map((x) => x.caption).sort()).toEqual(['one', 'since', 'two']);
    expect(row('s1__cover')).toEqual(['new cover']); // one photo: the synced one stays
  });
});
