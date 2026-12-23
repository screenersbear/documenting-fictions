// @vitest-environment node
// ref/data/reference-pictures.js: the references' pictures, in their own database, and db.js finding them there.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';

let P, db;
const bytes = (...n) => new Uint8Array(n);
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  globalThis.IDBKeyRange = IDBKeyRange;
  vi.resetModules();
  P = await import('../../../ref/data/reference-pictures.js');
  db = await import('../../../ref/data/db.js');
});

describe('keepPictures / pictureIds', () => {
  it('keeps several, and says which are here', async () => {
    await P.keepPictures([{ id: 'a', bytes: bytes(1) }, { id: 2, bytes: bytes(2, 3) }]);
    expect((await P.pictureIds()).sort()).toEqual(['2', 'a']);
  });
  it('none kept, none here', async () => { await P.keepPictures([]); expect(await P.pictureIds()).toEqual([]); });
  it('keeps only its own part of a bigger buffer', async () => {
    await P.keepPictures([{ id: 'a', bytes: bytes(1, 2, 3).subarray(1) }]);
    expect([...new Uint8Array(await P.getPicture('a'))]).toEqual([2, 3]);
  });
  it('says the space ran out when the save is dropped without a reason, and nothing is kept', async () => {
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function drop() { this.transaction.abort(); });
    await expect(P.keepPictures([{ id: 'a', bytes: bytes(1) }])).rejects.toThrow('Could not save. Your phone may be out of space.');
    put.mockRestore();
    expect(await P.pictureIds()).toEqual([]);
  });
  it("gives the save's own reason when it has one", async () => {
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function twice(row) { this.add(row); return this.add(row); });
    await expect(P.keepPictures([{ id: 'a', bytes: bytes(1) }])).rejects.toMatchObject({ name: 'ConstraintError' });
    put.mockRestore();
  });
  it('fails on a bad one', async () => {
    await expect(P.keepPictures([{ id: 'a', bytes: bytes(1) }, { id: 'b' }])).rejects.toThrow();
  });
});

describe('getPictures / getPicture', () => {
  it('gives the ones that are here', async () => {
    await P.keepPictures([{ id: 'a', bytes: bytes(1) }]);
    const got = await P.getPictures(['a', 'x']);
    expect([...got.keys()]).toEqual(['a']);
  });
  it('null for one that is not', async () => { expect(await P.getPicture('x')).toBe(null); });
  it('nothing asked, nothing given', async () => { expect((await P.getPictures([])).size).toBe(0); });
});

describe('dropPictures', () => {
  it('drops only the ones named', async () => {
    await P.keepPictures([{ id: 'a', bytes: bytes(1) }, { id: 'b', bytes: bytes(1) }]);
    await P.dropPictures(['a', 'not here']);
    expect(await P.pictureIds()).toEqual(['b']);
  });
  it('none named, none dropped', async () => {
    await P.keepPictures([{ id: 'a', bytes: bytes(1) }]);
    await P.dropPictures([]);
    expect(await P.pictureIds()).toEqual(['a']);
  });
  it('a second time is fine', async () => { await P.dropPictures(['a']); await P.dropPictures(['a']); expect(await P.pictureIds()).toEqual([]); });
});

describe('the database', () => {
  it('opens again after being asked to close for another copy', async () => {
    await P.keepPictures([{ id: 'a', bytes: bytes(1) }]);
    await new Promise((ok, no) => { const r = indexedDB.deleteDatabase('ref-references'); r.onsuccess = ok; r.onerror = no; });
    expect(await P.pictureIds()).toEqual([]);
  });
  it('says so when it cannot open, and tries again next time', async () => {
    const real = indexedDB.open;
    indexedDB.open = () => { const r = { error: new Error('no room') }; setTimeout(() => r.onerror()); return r; };
    await expect(P.pictureIds()).rejects.toThrow('no room');
    indexedDB.open = real;
    expect(await P.pictureIds()).toEqual([]);
  });
});

describe('db.js, for a reference', () => {
  it('its picture is both the small and the big one', async () => {
    await P.keepPictures([{ id: 'a', bytes: bytes(4, 5) }]);
    expect([...new Uint8Array(await db.getThumb('a'))]).toEqual([4, 5]);
    expect((await db.getFile('a')).size).toBe(2);
  });
  it('a photo of the notebook still comes from the notebook, beside one', async () => {
    await P.keepPictures([{ id: 'a', bytes: bytes(4, 5) }, { id: 'p', bytes: bytes(9) }]);
    await db.addPhoto({ id: 'p', folderIds: [] }, bytes(1, 2, 3).buffer, bytes(7).buffer);
    const got = await db.getThumbs(['p', 'a', 'x']);
    expect([...got].map(([id, b]) => [id, [...new Uint8Array(b)]])).toEqual([['p', [7]], ['a', [4, 5]]]);
    expect((await db.getFile('p')).size).toBe(3);
  });
  it('nothing for one that is nowhere', async () => { expect(await db.getFile('x')).toBe(null); expect(await db.getThumb('x')).toBe(undefined); });
});

describe('listOwnPhotos / referenceIds', () => {
  const add = (...ids) => db.savePhotos(ids.map((id) => ({ id, folderIds: [] })));
  it('splits the references from the rest, wherever the ids sort', async () => {
    await add('0a', 'refpi', 'refpic-1', 'refpic-zz', 'refpid', 'zz');
    expect((await db.listOwnPhotos()).map((p) => p.id)).toEqual(['0a', 'refpi', 'refpid', 'zz']);
    expect(await db.referenceIds()).toEqual(['refpic-1', 'refpic-zz']);
  });
  it('none of either', async () => { expect(await db.listOwnPhotos()).toEqual([]); expect(await db.referenceIds()).toEqual([]); });
  it('only references, only others', async () => {
    await add('refpic-1');
    expect(await db.listOwnPhotos()).toEqual([]);
    await db.deletePhotos(['refpic-1']);
    await add('a');
    expect(await db.referenceIds()).toEqual([]);
  });
});
