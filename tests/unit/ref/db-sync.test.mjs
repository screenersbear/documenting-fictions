// @vitest-environment node
// ref/data/db.js, the part sync uses (data/sync.js): reading what travels,
// the pictures, taking the other side's changes in quietly, and hearing of saves.
import { describe, it, expect, beforeEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';

let db;
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  const { vi } = await import('vitest');
  vi.resetModules();
  db = await import('../../../ref/data/db.js');
});

const none = { boards: [], photos: [] };

describe('onSaved', () => {
  it('hears each save, but not reads', async () => {
    let n = 0;
    db.onSaved(() => { n += 1; });
    await db.saveFolder({ name: 'A' });
    await db.listFolders();
    expect(n).toBe(1);
  });
  it('does not hear what sync writes', async () => {
    let n = 0;
    db.onSaved(() => { n += 1; });
    await db.applySynced({ put: { boards: [{ id: 'b', pages: [] }], photos: [] }, gone: none });
    await db.keepFetched('p', new Uint8Array([1]).buffer, null);
    expect(n).toBe(0);
    await db.saveFolder({ name: 'B' });
    expect(n).toBe(1);
  });
});

describe('listForSync', () => {
  it('every record in the stores asked for', async () => {
    await db.saveBoard({ id: 'b', name: 'B', pages: [] });
    const out = await db.listForSync(['boards', 'photos']);
    expect(out.boards.map((b) => b.id)).toEqual(['b']);
    expect(out.photos).toEqual([]);
  });
  it('nothing asked, nothing given', async () => { expect(await db.listForSync([])).toEqual({}); });
});

describe('pictures', () => {
  it('fileIds lists the photos whose big picture is here', async () => {
    expect(await db.fileIds()).toEqual([]);
    await db.addPhoto({ id: 'p1', folderIds: [] }, new Uint8Array([5, 6]).buffer, new Uint8Array([1]).buffer);
    expect(await db.fileIds()).toEqual(['p1']);
  });
  it('getFullBytes gives the big picture as bytes, from bytes or an old Blob', async () => {
    await db.addPhoto({ id: 'p1', folderIds: [] }, new Uint8Array([5, 6]).buffer, null);
    expect([...(await db.getFullBytes('p1'))]).toEqual([5, 6]);
    await db.addPhoto({ id: 'p2', folderIds: [] }, new Blob([new Uint8Array([7])]), null);
    expect([...(await db.getFullBytes('p2'))]).toEqual([7]);
  });
  it('getFullBytes: null for a photo with no picture here', async () => {
    expect(await db.getFullBytes('none')).toBeNull();
  });
  it('keepFetched keeps the big picture, and the small one when given', async () => {
    await db.keepFetched('p', new Uint8Array([1, 2]).buffer, null);
    expect([...(await db.getFullBytes('p'))]).toEqual([1, 2]);
    expect(await db.getThumb('p')).toBeUndefined();
    await db.keepFetched('p', new Uint8Array([1, 2]).buffer, new Uint8Array([9]).buffer);
    expect([...new Uint8Array(await db.getThumb('p'))]).toEqual([9]);
  });
});

describe('applySynced', () => {
  it('writes boards and photos, and takes away boards gone', async () => {
    await db.saveBoard({ id: 'old', pages: [] });
    let told = 0;
    db.onBoardsChange(() => { told += 1; });
    await db.applySynced({ put: { boards: [{ id: 'b', pages: [] }], photos: [{ id: 'p', folderIds: [] }] }, gone: { boards: ['old'], photos: [] } });
    expect((await db.listBoards()).map((b) => b.id)).toEqual(['b']);
    expect((await db.listPhotos()).map((p) => p.id)).toEqual(['p']);
    expect(told).toBe(1);
  });
  it('a photo taken away takes its pictures', async () => {
    await db.addPhoto({ id: 'p', folderIds: [] }, new Uint8Array([1]).buffer, new Uint8Array([2]).buffer);
    await db.applySynced({ put: none, gone: { boards: [], photos: ['p'] } });
    expect(await db.fileIds()).toEqual([]);
    expect(await db.getThumb('p')).toBeUndefined();
  });
  it('writes ideas and takes away ideas gone, quietly', async () => {
    await db.saveIdea({ id: 'old', name: 'Old' });
    let n = 0;
    db.onSaved(() => { n += 1; });
    await db.applySynced({ put: { boards: [], photos: [], ideas: [{ id: 'i', name: 'New' }] }, gone: { boards: [], photos: [], ideas: ['old'] } });
    expect((await db.listIdeas()).map((i) => i.id)).toEqual(['i']);
    expect(n).toBe(0);
  });
  it('only photos changed: the boards are not said to have changed', async () => {
    let told = 0;
    db.onBoardsChange(() => { told += 1; });
    await db.applySynced({ put: { boards: [], photos: [{ id: 'p', folderIds: [] }] }, gone: none });
    expect(told).toBe(0);
  });
});

describe('applySynced without boards (the reference library)', () => {
  it('writes the folders and photos, and does not say the boards changed', async () => {
    let n = 0;
    db.onBoardsChange(() => { n += 1; });
    await db.applySynced({ put: { folders: [{ id: 'f', name: 'F' }], photos: [{ id: 'p', folderIds: ['f'] }] }, gone: { folders: [], photos: [] } });
    expect((await db.listFolders()).map((f) => f.id)).toEqual(['f']);
    expect((await db.listPhotos()).map((p) => p.id)).toEqual(['p']);
    expect(n).toBe(0);
  });
  it('takes away a photo with its pictures', async () => {
    await db.addPhoto({ id: 'p', folderIds: [] }, new Uint8Array([5]).buffer, new Uint8Array([1]).buffer);
    await db.applySynced({ put: { folders: [], photos: [] }, gone: { folders: [], photos: ['p'] } });
    expect(await db.listPhotos()).toEqual([]);
    expect(await db.fileIds()).toEqual([]);
  });
  it('nothing to write is fine', async () => {
    await db.applySynced({ put: { folders: [], photos: [] }, gone: { folders: [], photos: [] } });
    expect(await db.listFolders()).toEqual([]);
  });
});
