// ref/data/sync-shape.js: what of Ref travels between devices (the mood
// boards and the photos on them, never the library itself).
import { describe, it, expect } from 'vitest';
import { SYNC_STORES, boardPhotoIds, toSynced, fromSynced, syncLists, syncFresh, syncChanges, nothingToWrite, syncBusy } from '../../../ref/data/sync-shape.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const board = (id, ...ids) => ({ id, name: id, pages: [{ images: ids.map((x) => (x == null ? null : { id: x })) }] });
const photo = (id, more = {}) => ({ id, name: id, width: 10, folderIds: ['f1'], favorite: true, ...more });

describe('SYNC_STORES', () => {
  it('is the boards and their photos only', () => { expect(SYNC_STORES).toEqual(['boards', 'photos']); });
});

describe('boardPhotoIds', () => {
  it('collects the photos on every page of every board, once each', () => {
    expect([...boardPhotoIds([board('b1', 'p1', 'p2'), { id: 'b2', pages: [{ images: [{ id: 'p2' }, { id: 3 }] }] }])]).toEqual(['p1', 'p2', '3']);
  });
  it('skips empty frames and odd shapes', () => {
    expect([...boardPhotoIds([board('b', null), { id: 'x' }, { pages: [null, { images: 'no' }] }, null, { pages: [{ images: [{}] }] }])]).toEqual([]);
  });
  it('gives none for no boards or bad input', () => {
    expect(boardPhotoIds([]).size).toBe(0);
    expect(boardPhotoIds(null).size).toBe(0);
    expect(boardPhotoIds('x').size).toBe(0);
  });
});

describe('toSynced / fromSynced', () => {
  it('leaves the library fields off a photo', () => {
    expect(toSynced(photo('p', { thumb: 'old' }))).toEqual({ id: 'p', name: 'p', width: 10 });
  });
  it('does not change the record it was given', () => {
    const p = photo('p');
    toSynced(p);
    expect(p.folderIds).toEqual(['f1']);
  });
  it('a photo this device has keeps its own folders, favorite and old thumb', () => {
    expect(fromSynced({ id: 'p', name: 'new' }, photo('p', { thumb: 't' }))).toEqual({ id: 'p', name: 'new', folderIds: ['f1'], favorite: true, thumb: 't' });
  });
  it('a new photo lands in Incoming, not a favorite', () => {
    expect(fromSynced({ id: 'p' }, undefined)).toEqual({ id: 'p', folderIds: [], favorite: false });
    expect(fromSynced({ id: 'p' }, { id: 'p', folderIds: 'odd' })).toEqual({ id: 'p', folderIds: [], favorite: false });
  });
});

describe('syncLists', () => {
  it('sends the boards and only the photos on them', () => {
    const out = syncLists({ boards: [board('b', 'p1')], photos: [photo('p1'), photo('p2')] });
    expect(out.boards).toEqual([board('b', 'p1')]);
    expect(out.photos).toEqual([{ id: 'p1', name: 'p1', width: 10 }]);
  });
  it('no boards: no photos travel', () => {
    expect(syncLists({ photos: [photo('p1')] })).toEqual({ boards: [], photos: [] });
  });
  it('bad lists give empty ones', () => {
    expect(syncLists({ boards: 'x', photos: 5 })).toEqual({ boards: [], photos: [] });
  });
});

describe('syncFresh', () => {
  it('true with no boards, whatever the library holds', () => {
    expect(syncFresh({ boards: [], photos: [photo('p')] })).toBe(true);
    expect(syncFresh({})).toBe(true);
  });
  it('false with a board', () => { expect(syncFresh({ boards: [board('b')] })).toBe(false); });
});

describe('syncChanges', () => {
  const here = { boards: [board('b1', 'p1'), board('b2')], photos: [photo('p1'), photo('p9')] };
  it('writes new and changed boards, and takes away boards gone there', () => {
    const c = syncChanges(here, { boards: [board('b1', 'p1'), board('b3')], photos: [] }, same);
    expect(c.put.boards.map((b) => b.id)).toEqual(['b3']);
    expect(c.gone.boards).toEqual(['b2']);
  });
  it('adds new photos and updates changed ones, keeping library fields', () => {
    const c = syncChanges(here, { boards: [], photos: [{ id: 'p1', name: 'renamed', width: 10 }, { id: 'p2', name: 'p2' }] }, same);
    expect(c.put.photos).toEqual([
      { id: 'p1', name: 'renamed', width: 10, folderIds: ['f1'], favorite: true },
      { id: 'p2', name: 'p2', folderIds: [], favorite: false },
    ]);
  });
  it('an unchanged photo is not written, and no photo is ever taken out of the library', () => {
    const c = syncChanges(here, { boards: here.boards, photos: [{ id: 'p1', name: 'p1', width: 10 }] }, same);
    expect(c.put.photos).toEqual([]);
    expect(c.gone.photos).toEqual([]);
    expect(nothingToWrite(c)).toBe(true);
  });
  it('an empty synced copy takes the boards away but never the photos', () => {
    const c = syncChanges(here, {}, same);
    expect(c.gone.boards).toEqual(['b1', 'b2']);
    expect(c.gone.photos).toEqual([]);
    expect(nothingToWrite(c)).toBe(false);
  });
  it('nothing here yet: everything there is written', () => {
    const c = syncChanges({}, { boards: [board('b')], photos: [{ id: 'p' }] }, same);
    expect(c.put.boards).toHaveLength(1);
    expect(c.put.photos).toHaveLength(1);
  });
  it('ids compare as text', () => {
    const c = syncChanges({ boards: [{ id: 1, pages: [] }] }, { boards: [{ id: '1', pages: [] }] }, () => true);
    expect(c.gone.boards).toEqual([]);
  });
});

describe('nothingToWrite', () => {
  const none = { put: { boards: [], photos: [] }, gone: { boards: [], photos: [] } };
  it('true when nothing changes', () => { expect(nothingToWrite(none)).toBe(true); });
  it('false with a board or photo to put, or a board gone', () => {
    expect(nothingToWrite({ ...none, put: { boards: [1], photos: [] } })).toBe(false);
    expect(nothingToWrite({ ...none, put: { boards: [], photos: [1] } })).toBe(false);
    expect(nothingToWrite({ ...none, gone: { boards: ['b'], photos: [] } })).toBe(false);
  });
});

describe('syncBusy', () => {
  const doc = (sel, active) => ({ querySelector: (q) => (sel && q.includes(sel) ? {} : null), activeElement: active });
  it('waits while a sheet or a photo is open', () => {
    expect(syncBusy(doc('.sheet-overlay'))).toBe(true);
    expect(syncBusy(doc('.viewer'))).toBe(true);
  });
  it('waits while a box has the cursor', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) expect(syncBusy(doc(null, { tagName }))).toBe(true);
    expect(syncBusy(doc(null, { tagName: 'DIV', isContentEditable: true }))).toBe(true);
  });
  it('goes ahead otherwise', () => {
    expect(syncBusy(doc(null, { tagName: 'BUTTON', isContentEditable: false }))).toBe(false);
    expect(syncBusy(doc(null, null))).toBe(false);
    expect(syncBusy(doc(null, { tagName: 'XINPUT' }))).toBe(false);
  });
});
