// @vitest-environment node
// contact-sheet/data/db.js, the part sync uses (data/sync.js): what travels,
// the editing pictures, the other side's changes taken in quietly, and saves heard.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';

let db;
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  vi.resetModules();
  db = await import('../../../contact-sheet/data/db.js');
});
const none = { projects: [], photos: [] };

describe('onSaved', () => {
  it('hears each save of a draft or photo, not reads or settings', async () => {
    let n = 0;
    db.onSaved(() => { n += 1; });
    await db.saveProject({ name: 'A', frames: [] });
    await db.listProjects();
    await db.setMeta('x', 1);
    expect(n).toBe(1);
  });
  it('does not hear what sync writes', async () => {
    let n = 0;
    db.onSaved(() => { n += 1; });
    await db.applySynced({ put: { projects: [{ id: 'd', frames: [] }], photos: [] }, gone: none });
    await db.keepFetched({ id: 'p', projectId: 'd' });
    expect(n).toBe(0);
  });
});

describe('listForSync', () => {
  it('every draft and photo', async () => {
    await db.saveProject({ id: 'd', frames: [] });
    await db.addPhoto({ id: 'p', projectId: 'd' });
    const out = await db.listForSync();
    expect(out.projects.map((p) => p.id)).toEqual(['d']);
    expect(out.photos.map((p) => p.id)).toEqual(['p']);
  });
  it('empty when there is nothing', async () => { expect(await db.listForSync()).toEqual(none); });
});

describe('editing pictures', () => {
  it('previewIds lists only photos with an editing picture', async () => {
    await db.addPhoto({ id: 'a', projectId: 'd', preview: new Blob([new Uint8Array([1])]) });
    await db.addPhoto({ id: 'b', projectId: 'd' });
    expect(await db.previewIds()).toEqual(['a']);
  });
  it('getPreviewBytes gives its bytes, or null', async () => {
    await db.addPhoto({ id: 'a', projectId: 'd', preview: new Blob([new Uint8Array([3, 4])]) });
    await db.addPhoto({ id: 'b', projectId: 'd' });
    expect([...(await db.getPreviewBytes('a'))]).toEqual([3, 4]);
    expect(await db.getPreviewBytes('b')).toBeNull();
    expect(await db.getPreviewBytes('none')).toBeNull();
  });
});

describe('applySynced', () => {
  it('writes and takes away drafts and photos, and says the drafts changed', async () => {
    await db.saveProject({ id: 'old', frames: [] });
    await db.addPhoto({ id: 'op', projectId: 'old' });
    let told = 0;
    db.onProjectsChange(() => { told += 1; });
    await db.applySynced({ put: { projects: [{ id: 'd', frames: [] }], photos: [{ id: 'p', projectId: 'd' }] }, gone: { projects: ['old'], photos: ['op'] } });
    const out = await db.listForSync();
    expect(out.projects.map((p) => p.id)).toEqual(['d']);
    expect(out.photos.map((p) => p.id)).toEqual(['p']);
    expect(told).toBe(1);
  });
  it('only photos changed: the drafts are not said to have changed', async () => {
    let told = 0;
    db.onProjectsChange(() => { told += 1; });
    await db.applySynced({ put: { projects: [], photos: [{ id: 'p', projectId: 'd' }] }, gone: none });
    expect(told).toBe(0);
  });
  it('keepFetched writes one photo whole', async () => {
    await db.keepFetched({ id: 'p', projectId: 'd', name: 'n' });
    expect((await db.getPhoto('p')).name).toBe('n');
  });
});
