// ref/data/library.js, the references' small pictures: read only when asked
// for, a stand-in until then, and let go when there are many.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const h = vi.hoisted(() => ({ db: { listPhotos: vi.fn(), listFolders: vi.fn(), getThumbs: vi.fn(), moveThumbOff: vi.fn(), getFile: vi.fn(), joinTags: vi.fn() } }));
vi.mock('../../../ref/data/db.js', () => h.db);
vi.mock('../../../ref/data/photos.js', () => ({ remakeThumb: vi.fn() }));

let L, n;
const [make, revoke] = [URL.createObjectURL, URL.revokeObjectURL];
const ref = (id) => ({ id, name: id, from: 'references', folderIds: [], createdAt: '2026-01-01' });
beforeEach(async () => {
  vi.resetModules();
  localStorage.clear();
  h.db.joinTags.mockReset();
  n = 0;
  URL.createObjectURL = vi.fn(() => `blob:${++n}`);
  URL.revokeObjectURL = vi.fn();
  h.db.getThumbs.mockReset().mockImplementation(async (ids) => new Map(ids.filter((id) => id !== 'gone').map((id) => [id, new Uint8Array([1])])));
  h.db.listPhotos.mockResolvedValue([ref('a'), { ...ref('own'), from: undefined }]);
  h.db.listFolders.mockResolvedValue([{ id: '1', name: 'Alps', from: 'references' }, { id: '2', name: 'Zoo' }, { id: '3', name: 'Beach' }]);
  L = await import('../../../ref/data/library.js');
});
afterEach(() => { URL.createObjectURL = make; URL.revokeObjectURL = revoke; });

describe('refresh with references', () => {
  it('reads only the other photos, and lists every tag A to Z', async () => {
    await L.refresh();
    expect(h.db.getThumbs.mock.calls).toEqual([[['own']]]);
    expect(L.lib.folders.map((f) => f.name)).toEqual(['Alps', 'Beach', 'Zoo']);
    expect(h.db.joinTags).not.toHaveBeenCalled();
  });
  const both = [{ id: '1', name: 'Alps', from: 'references' }, { id: '2', name: 'alps' }];
  it('joins an own tag with the shared one of its name, its sort going along', async () => {
    h.db.listFolders.mockResolvedValueOnce(both).mockResolvedValue([both[0]]);
    L.setSort('2', 'az');
    await L.refresh();
    expect([...h.db.joinTags.mock.calls[0][0]]).toEqual([['2', '1']]);
    expect(L.lib.folders).toEqual([both[0]]);
    expect(L.sortOf('1')).toBe('az');
  });
  it("keeps the shared tag's own sort when it has one", async () => {
    h.db.listFolders.mockResolvedValueOnce(both).mockResolvedValue([both[0]]);
    L.setSort('1', 'color'); L.setSort('2', 'az');
    await L.refresh();
    expect(L.sortOf('1')).toBe('color');
  });
  it('shows both when joining fails', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.db.listFolders.mockResolvedValue(both);
    h.db.joinTags.mockRejectedValueOnce(new Error('full'));
    await L.refresh();
    expect(L.lib.folders.length).toBe(2);
    expect(said).toHaveBeenCalled();
    said.mockRestore();
  });
});

describe('waitingUrl / waitingId', () => {
  it('names the photo, any id', () => { for (const id of ['a', 'x/y z#1', 'é']) expect(L.waitingId(L.waitingUrl(id))).toBe(id); });
  it('is a picture a browser can draw', () => { expect(L.waitingUrl('a')).toMatch(/^data:image\/gif;base64,\S+#a$/); });
  it('empty for any other address', () => { for (const v of ['', 'blob:1', null, undefined, 4]) expect(L.waitingId(v)).toBe(''); });
});

describe('thumbUrl', () => {
  it('a stand-in for a reference, read or not', async () => {
    expect(L.waitingId(L.thumbUrl(ref('a')))).toBe('a');
    await L.loadThumbs(['a']);
    expect(L.waitingId(L.thumbUrl(ref('a')))).toBe('a');
  });
  it('empty for another photo with none, and for no photo', () => { expect(L.thumbUrl({ id: 'p' })).toBe(''); expect(L.thumbUrl(null)).toBe(''); });
});

describe('heldThumb', () => {
  it('the picture once read', async () => { await L.loadThumbs(['a']); expect(L.heldThumb('a')).toBe('blob:1'); });
  it('empty before', () => { expect(L.heldThumb('a')).toBe(''); });
  it('empty once let go, and for no id', async () => { await L.loadThumbs(['a']); L.dropThumbs(0, new Set()); expect(L.heldThumb('a')).toBe(''); expect(L.heldThumb()).toBe(''); });
});

describe('loadThumbs', () => {
  it('reads each once', async () => {
    expect([...await L.loadThumbs(['a', 'b', 'a'])]).toEqual([['a', 'blob:1'], ['b', 'blob:2']]);
    await L.loadThumbs(['a']);
    expect(h.db.getThumbs.mock.calls).toEqual([[['a', 'b']]]);
  });
  it('leaves out one not here yet, and looks again next time', async () => {
    expect((await L.loadThumbs(['gone'])).size).toBe(0);
    await L.loadThumbs(['gone']);
    expect(h.db.getThumbs).toHaveBeenCalledTimes(2);
  });
  it('nothing asked, nothing read', async () => { expect((await L.loadThumbs([])).size).toBe(0); expect(h.db.getThumbs).not.toHaveBeenCalled(); });
  it('two reads at once keep one picture', async () => {
    const [x, y] = await Promise.all([L.loadThumbs(['a']), L.loadThumbs(['a'])]);
    expect(x.get('a')).toBe(y.get('a'));
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });
});

describe('dropThumbs', () => {
  it('lets the oldest go, down to the most', async () => {
    await L.loadThumbs(['a', 'b', 'c']);
    L.dropThumbs(1, new Set());
    expect(URL.revokeObjectURL.mock.calls).toEqual([['blob:1'], ['blob:2']]);
    expect(L.heldThumb('c')).toBe('blob:3');
    expect(L.heldThumb('a')).toBe('');
  });
  it('never one in use', async () => {
    await L.loadThumbs(['a', 'b']);
    L.dropThumbs(0, new Set(['blob:1']));
    expect(URL.revokeObjectURL.mock.calls).toEqual([['blob:2']]);
  });
  it('none when there are few', async () => { await L.loadThumbs(['a']); L.dropThumbs(1, new Set()); expect(URL.revokeObjectURL).not.toHaveBeenCalled(); });
});

describe('readyThumb', () => {
  it('reads a reference first', async () => { expect(await L.readyThumb(ref('a'))).toBe('blob:1'); });
  it('empty for one not here yet, or no photo', async () => { expect(await L.readyThumb(ref('gone'))).toBe(''); expect(await L.readyThumb(undefined)).toBe(''); });
  it('gives another photo what it has', async () => { await L.refresh(); expect(await L.readyThumb({ id: 'own' })).toBe('blob:1'); });
});
