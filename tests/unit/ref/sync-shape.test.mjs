// ref/data/sync-shape.js: what of Ref travels between devices (the mood
// boards and the photos on them, never the library itself).
import { vi, describe, it, expect } from 'vitest';
import { SYNC_STORES, boardPhotoIds, travellingPhotoIds, toSynced, fromSynced, syncLists, syncFresh, syncChanges, nothingToWrite, syncBusy, whenFree } from '../../../ref/data/sync-shape.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const board = (id, ...ids) => ({ id, name: id, pages: [{ images: ids.map((x) => (x == null ? null : { id: x })) }] });
const photo = (id, more = {}) => ({ id, name: id, width: 10, folderIds: ['f1'], favorite: true, ...more });

describe('SYNC_STORES', () => {
  it('is the boards, their photos and the ideas (10 Dec)', () => { expect(SYNC_STORES).toEqual(['boards', 'photos', 'ideas']); });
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

describe('travellingPhotoIds', () => {
  it('the photos on boards and on ideas, once each', () => {
    expect([...travellingPhotoIds([board('b', 'p1', 'p2')], [{ id: 'i', photoIds: ['p2', 'p3'] }])]).toEqual(['p1', 'p2', 'p3']);
  });
  it('ideas alone, or boards alone', () => {
    expect([...travellingPhotoIds([], [{ photoIds: ['p'] }])]).toEqual(['p']);
    expect([...travellingPhotoIds([board('b', 'q')], undefined)]).toEqual(['q']);
  });
  it('none for nothing', () => { expect(travellingPhotoIds(null, null).size).toBe(0); });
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
  it('no boards or ideas: no photos travel', () => {
    expect(syncLists({ photos: [photo('p1')] })).toEqual({ boards: [], photos: [], ideas: [] });
  });
  it('sends the ideas and the photos on them', () => {
    const idea = { id: 'i', photoIds: ['p2'] };
    const out = syncLists({ boards: [], ideas: [idea], photos: [photo('p1'), photo('p2', { ideaOnly: 'i' })] });
    expect(out.ideas).toEqual([idea]);
    expect(out.photos).toEqual([{ id: 'p2', name: 'p2', width: 10, ideaOnly: 'i' }]);
  });
  it('bad lists give empty ones', () => {
    expect(syncLists({ boards: 'x', photos: 5, ideas: {} })).toEqual({ boards: [], photos: [], ideas: [] });
  });
});

describe('syncFresh', () => {
  it('true with no boards, whatever the library holds', () => {
    expect(syncFresh({ boards: [], photos: [photo('p')] })).toBe(true);
    expect(syncFresh({})).toBe(true);
  });
  it('false with a board', () => { expect(syncFresh({ boards: [board('b')] })).toBe(false); });
  it('false with an idea', () => { expect(syncFresh({ boards: [], ideas: [{ id: 'i' }] })).toBe(false); });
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
  it('writes new and changed ideas, and takes away ideas gone there', () => {
    const c = syncChanges({ ideas: [{ id: 'i1', name: 'A' }, { id: 'i2', name: 'B' }] }, { ideas: [{ id: 'i1', name: 'A2' }, { id: 'i3' }] }, same);
    expect(c.put.ideas.map((i) => i.id)).toEqual(['i1', 'i3']);
    expect(c.gone.ideas).toEqual(['i2']);
  });
  it('the same ideas both sides: nothing to write for them', () => {
    const ideas = [{ id: 'i1', name: 'A' }];
    const c = syncChanges({ ideas }, { ideas }, same);
    expect(c.put.ideas).toEqual([]);
    expect(c.gone.ideas).toEqual([]);
  });
  it('ids compare as text', () => {
    const c = syncChanges({ boards: [{ id: 1, pages: [] }] }, { boards: [{ id: '1', pages: [] }] }, () => true);
    expect(c.gone.boards).toEqual([]);
  });
});

describe('nothingToWrite', () => {
  const none = { put: { boards: [], photos: [], ideas: [] }, gone: { boards: [], photos: [], ideas: [] } };
  it('true when nothing changes', () => { expect(nothingToWrite(none)).toBe(true); });
  it('false with a board or photo to put, or a board gone', () => {
    expect(nothingToWrite({ ...none, put: { boards: [1], photos: [], ideas: [] } })).toBe(false);
    expect(nothingToWrite({ ...none, put: { boards: [], photos: [1], ideas: [] } })).toBe(false);
    expect(nothingToWrite({ ...none, gone: { boards: ['b'], photos: [], ideas: [] } })).toBe(false);
    expect(nothingToWrite({ ...none, put: { boards: [], photos: [], ideas: [1] } })).toBe(false);
    expect(nothingToWrite({ ...none, gone: { boards: [], photos: [], ideas: ['i'] } })).toBe(false);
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

describe('whenFree', () => {
  const page = (state) => ({ querySelector: () => (state.open ? {} : null), activeElement: null });
  it('runs at once with nothing open', () => {
    let ran = 0;
    const waits = [];
    whenFree(() => { ran += 1; }, page({ open: false }), (fn, ms) => waits.push([fn, ms]));
    expect([ran, waits.length]).toEqual([1, 0]);
  });
  it('waits a second at a time while a sheet is open, then runs once', () => {
    let ran = 0;
    const waits = [];
    const state = { open: true };
    whenFree(() => { ran += 1; }, page(state), (fn, ms) => waits.push([fn, ms]));
    expect(ran).toBe(0);
    expect(waits[0][1]).toBe(1000);
    waits.shift()[0]();
    expect([ran, waits.length]).toEqual([0, 1]);
    state.open = false;
    waits.shift()[0]();
    expect([ran, waits.length]).toEqual([1, 0]);
  });
  it('waits on the clock by itself', () => {
    vi.useFakeTimers();
    let ran = 0;
    const state = { open: true };
    whenFree(() => { ran += 1; }, page(state));
    state.open = false;
    vi.advanceTimersByTime(999);
    expect(ran).toBe(0);
    vi.advanceTimersByTime(1);
    expect(ran).toBe(1);
    vi.useRealTimers();
  });
});
