// contact-sheet/data/sync-shape.js: what of Layouts travels between devices
// (the drafts and the photos placed in them, not the rest of each tray).
import { describe, it, expect } from 'vitest';
import {
  SYNC_STORES, isBinary, placedIds, draftToSynced, photoToSynced, draftFromSynced, photoFromSynced,
  syncLists, syncFresh, syncChanges, nothingToWrite, syncBusy, touchesLayout, stayingIds, travellingIds, holdMissing, withHeld, isEmpty, movingCounts, movingWords,
} from '../../../contact-sheet/data/sync-shape.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const blob = new Blob(['x']);
const draft = (id, placed = [], more = {}) => ({ id, name: id, frames: placed.map((p) => ({ photoId: p })), photoIds: [...placed, 'tray'], thumb: blob, ...more });
const photo = (id, projectId, more = {}) => ({ id, projectId, name: id, width: 4000, height: 3000, previewW: 1600, previewH: 1200, type: 'image/heic', original: blob, preview: blob, thumb: blob, ...more });

describe('SYNC_STORES', () => {
  it('is the drafts and their photos', () => { expect(SYNC_STORES).toEqual(['projects', 'photos']); });
});

describe('isBinary', () => {
  it('knows pictures and bytes', () => {
    expect(isBinary(blob)).toBe(true);
    expect(isBinary(new ArrayBuffer(2))).toBe(true);
    expect(isBinary(new Uint8Array(2))).toBe(true);
  });
  it('words, numbers, lists and nothing are not', () => {
    for (const v of ['a', 3, [], {}, null, undefined, { arrayBuffer: 'no' }]) expect(isBinary(v)).toBe(false);
  });
});

describe('placedIds', () => {
  it('the photos in frames, once each, as text', () => {
    expect(placedIds({ frames: [{ photoId: 'a' }, { photoId: null }, { photoId: 'a' }, { photoId: 2 }, null, {}] })).toEqual(['a', '2']);
  });
  it('none for a draft with no frames or bad input', () => {
    expect(placedIds({ frames: [] })).toEqual([]);
    expect(placedIds({})).toEqual([]);
    expect(placedIds(null)).toEqual([]);
  });
});

// A video in a layout stays on its own device; the others fetched its still
// from GitHub every turn, for good, and dropped it each time (24 Dec).
describe('stayingIds and travellingIds', () => {
  const lay = draft('L', ['a', 'v', 'w']);
  it('a video placed here stays, and so does one another device named', () => {
    const photos = [photo('a', 'L'), photo('v', 'L', { kind: 'video' }), photo('z', 'L', { kind: 'video' })];
    expect(stayingIds({ ...lay, stays: ['w', 'gone'] }, photos)).toEqual(['v', 'w']);
    expect(travellingIds({ ...lay, stays: ['w', 'gone'] }, photos)).toEqual(['a']);
  });
  it('without videos every photo travels', () => {
    expect(stayingIds(lay, [photo('a', 'L')])).toEqual([]);
    expect(travellingIds(lay, [])).toEqual(['a', 'v', 'w']);
  });
  it('takes nothing, bad input and ids as numbers', () => {
    expect(stayingIds(null, null)).toEqual([]);
    expect(travellingIds(undefined, undefined)).toEqual([]);
    expect(stayingIds({ frames: [{ photoId: 3 }], stays: 'x' }, [null, { id: 3, kind: 'video' }])).toEqual(['3']);
    expect(stayingIds({ frames: [{ photoId: 3 }], stays: [3] }, [])).toEqual(['3']);
  });
  it('the synced draft names them, and stops naming one taken out', () => {
    const photos = [photo('a', 'L'), photo('v', 'L', { kind: 'video' })];
    const sent = syncLists({ projects: [draft('L', ['a', 'v'])], photos });
    expect(sent.projects[0].stays).toEqual(['v']);
    expect(sent.photos.map((p) => p.id)).toEqual(['a']);
    expect('stays' in syncLists({ projects: [draft('L', ['a'], { stays: ['v'] })], photos }).projects[0]).toBe(false);
  });
  it('on the other device it is not counted as on its way', () => {
    const there = draftFromSynced(syncLists({ projects: [draft('L', ['a', 'v'])], photos: [photo('v', 'L', { kind: 'video' })] }).projects[0], null);
    expect(movingCounts([there], ['a'], ['a'])).toEqual({});
    expect(syncLists({ projects: [there], photos: [] }).projects[0].stays).toEqual(['v']);
  });
});

describe('to and from the synced copy', () => {
  it('a draft travels without its tray, small picture or any picture', () => {
    expect(draftToSynced(draft('d', ['p'], { cover: blob }))).toEqual({ id: 'd', name: 'd', frames: [{ photoId: 'p' }] });
  });
  it('a photo travels without its pictures and sizes', () => {
    expect(photoToSynced(photo('p', 'd'))).toEqual({ id: 'p', projectId: 'd', name: 'p' });
  });
  it('a draft back keeps this device\'s tray and pictures, and adds newly placed photos to the tray', () => {
    const had = draft('d', ['p1'], { cover: blob });
    const back = draftFromSynced({ id: 'd', name: 'new', frames: [{ photoId: 'p1' }, { photoId: 'p2' }] }, had);
    expect(back.photoIds).toEqual(['p1', 'tray', 'p2']);
    expect(back.thumb).toBe(blob);
    expect(back.cover).toBe(blob);
    expect(back.name).toBe('new');
  });
  it('a new draft gets its placed photos as its tray and no small picture yet', () => {
    expect(draftFromSynced({ id: 'd', frames: [{ photoId: 'p' }] }, undefined)).toEqual({ id: 'd', frames: [{ photoId: 'p' }], photoIds: ['p'], thumb: null });
    expect(draftFromSynced({ id: 'd', frames: [] }, { id: 'd', photoIds: 'odd', thumb: null })).toEqual({ id: 'd', frames: [], photoIds: [], thumb: null });
  });
  it('a photo back keeps this device\'s pictures; a new one is just its details', () => {
    expect(photoFromSynced({ id: 'p', name: 'n' }, photo('p', 'd')).preview).toBe(blob);
    expect(photoFromSynced({ id: 'p', name: 'n' }, photo('p', 'd')).name).toBe('n');
    expect(photoFromSynced({ id: 'p' }, undefined)).toEqual({ id: 'p' });
  });
});

describe('syncLists', () => {
  it('the drafts, and only photos placed in them, never videos', () => {
    const out = syncLists({ projects: [draft('d', ['p1', 'v'])], photos: [photo('p1', 'd'), photo('p2', 'd'), photo('v', 'd', { kind: 'video' })] });
    expect(out.projects).toEqual([{ id: 'd', name: 'd', frames: [{ photoId: 'p1' }, { photoId: 'v' }], stays: ['v'] }]);
    expect(out.photos.map((p) => p.id)).toEqual(['p1']);
  });
  it('empty or bad lists give empty ones', () => {
    expect(syncLists({})).toEqual({ projects: [], photos: [] });
    expect(syncLists({ projects: 'x', photos: 1 })).toEqual({ projects: [], photos: [] });
  });
});

describe('syncFresh', () => {
  it('true with no drafts', () => { expect(syncFresh({ projects: [] })).toBe(true); expect(syncFresh({})).toBe(true); });
  it('false with one', () => { expect(syncFresh({ projects: [draft('d')] })).toBe(false); });
});

describe('syncChanges', () => {
  const here = { projects: [draft('d1', ['p1']), draft('d2', ['p2'])], photos: [photo('p1', 'd1'), photo('p2', 'd2'), photo('t', 'd2')] };
  const synced = syncLists(here);
  it('nothing to write when both hold the same', () => {
    expect(nothingToWrite(syncChanges(here, synced, same))).toBe(true);
  });
  it('a draft gone there goes here with all its photos', () => {
    const c = syncChanges(here, { projects: [synced.projects[0]], photos: [synced.photos[0]] }, same);
    expect(c.gone.projects).toEqual(['d2']);
    expect(c.gone.photos).toEqual(['p2', 't']);
  });
  it('a changed draft is written with this device\'s tray', () => {
    const c = syncChanges(here, { ...synced, projects: [{ ...synced.projects[0], name: 'new' }, synced.projects[1]] }, same);
    expect(c.put.projects).toHaveLength(1);
    expect(c.put.projects[0].photoIds).toEqual(['p1', 'tray']);
  });
  it('new and changed photos are written; unchanged are not', () => {
    const c = syncChanges(here, { ...synced, photos: [{ ...synced.photos[0], name: 'x' }, synced.photos[1], { id: 'p3', projectId: 'd1' }] }, same);
    expect(c.put.photos.map((p) => p.id)).toEqual(['p1', 'p3']);
    expect(c.put.photos[0].preview).toBe(blob);
  });
  it('nothing here yet: all of theirs is written', () => {
    const c = syncChanges({}, synced, same);
    expect(c.put.projects).toHaveLength(2);
    expect(c.gone).toEqual({ projects: [], photos: [] });
  });
  it('a bad synced copy takes every draft away', () => {
    const c = syncChanges(here, {}, same);
    expect(c.gone.projects).toEqual(['d1', 'd2']);
  });
});

describe('nothingToWrite', () => {
  const none = { put: { projects: [], photos: [] }, gone: { projects: [], photos: [] } };
  it('true when nothing changes, false otherwise', () => {
    expect(nothingToWrite(none)).toBe(true);
    expect(nothingToWrite({ ...none, put: { projects: [], photos: [1] } })).toBe(false);
    expect(nothingToWrite({ ...none, gone: { projects: ['d'], photos: [] } })).toBe(false);
  });
});

describe('syncBusy', () => {
  const doc = (sel, active) => ({ querySelector: (q) => (sel && q.includes(sel) ? {} : null), activeElement: active });
  it('waits while a sheet is open', () => {
    expect(syncBusy(doc('.sheet-overlay'))).toBe(true);
  });
  // Starky, 22 Dec: opening the app is enough, with no layout to shut first.
  it('a layout open on screen no longer holds everything back', () => {
    expect(syncBusy(doc('[data-route="edit"]'))).toBe(false);
  });
  it('waits while a box has the cursor', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) expect(syncBusy(doc(null, { tagName }))).toBe(true);
    expect(syncBusy(doc(null, { tagName: 'P', isContentEditable: true }))).toBe(true);
  });
  it('goes ahead otherwise', () => {
    expect(syncBusy(doc(null, { tagName: 'BUTTON' }))).toBe(false);
    expect(syncBusy(doc(null, null))).toBe(false);
    expect(syncBusy(doc(null, { tagName: 'INPUTS' }))).toBe(false);
  });
});

describe('touchesLayout', () => {
  const changes = (put = {}, gone = []) => ({ put: { projects: [], photos: [], ...put }, gone: { projects: gone, photos: [] } });
  it('its draft changed, or went', () => {
    expect(touchesLayout(changes({ projects: [{ id: 'x' }, { id: 'a' }] }), 'a')).toBe(true);
    expect(touchesLayout(changes({}, ['x', 'a']), 'a')).toBe(true);
  });
  it('a photo of its changed', () => {
    expect(touchesLayout(changes({ photos: [{ id: 'p', projectId: 'a' }] }), 'a')).toBe(true);
    expect(touchesLayout(changes({ photos: [{ id: 'a', projectId: 'b' }] }), 'a')).toBe(false);
  });
  it('other layouts, or nothing at all, leave it alone', () => {
    expect(touchesLayout(changes({ projects: [{ id: 'b' }] }, ['c']), 'a')).toBe(false);
    expect(touchesLayout(changes(), 'a')).toBe(false);
  });
  it('matches ids as text', () => { expect(touchesLayout(changes({ projects: [{ id: 1 }] }), '1')).toBe(true); });
});

// The bug of 2026-12-10: a layout made on the Mac reached the phone before 7 of
// its 13 pictures; opening it on the phone emptied those frames and saved, so
// the Mac's frames were emptied too.
describe('holdMissing', () => {
  const frames = () => [{ id: 'a', photoId: 'p1' }, { id: 'b', photoId: 'p2' }, { id: 'c', photoId: null }, { id: 'd' }];
  it('takes out only the photos not here yet, noted on their frames', () => {
    const fr = frames();
    expect(holdMissing(fr, (id) => id === 'p1')).toBe(1);
    expect(fr).toEqual([{ id: 'a', photoId: 'p1' }, { id: 'b', photoId: null, coming: 'p2' }, { id: 'c', photoId: null }, { id: 'd' }]);
  });
  it('holds nothing when every photo is here', () => {
    const fr = frames();
    expect(holdMissing(fr, () => true)).toBe(0);
    expect(fr).toEqual(frames());
  });
  it('holds every placed photo when none is here', () => {
    expect(holdMissing(frames(), () => false)).toBe(2);
  });
  it('takes no frames, empty frames and bad input', () => {
    expect(holdMissing([], () => false)).toBe(0);
    expect(holdMissing(undefined, () => false)).toBe(0);
    expect(holdMissing([null, { id: 'x', photoId: 0 }], () => false)).toBe(1);
  });
});

describe('withHeld', () => {
  it('saves a waiting frame with its photo, and the editor keeps waiting', () => {
    const p = { id: 'L', frames: [{ id: 'a', photoId: 'p1' }, { id: 'b', photoId: null, coming: 'p2' }] };
    expect(withHeld(p)).toEqual({ id: 'L', frames: [{ id: 'a', photoId: 'p1' }, { id: 'b', photoId: 'p2' }] });
    expect(p.frames[1]).toEqual({ id: 'b', photoId: null, coming: 'p2' });
  });
  it('lets go of it once the frame is given another photo', () => {
    expect(withHeld({ frames: [{ id: 'b', photoId: 'new', coming: 'p2' }] }).frames).toEqual([{ id: 'b', photoId: 'new' }]);
  });
  it('changes nothing with nothing held, no frames or bad input', () => {
    const p = { frames: [{ id: 'a', photoId: null }] };
    expect(withHeld(p)).toEqual(p);
    expect(withHeld({}).frames).toEqual([]);
    expect(withHeld(undefined).frames).toEqual([]);
    expect(withHeld({ frames: [null] }).frames).toEqual([null]);
  });
  it('round trip: opening with pictures missing and saving loses no photo', () => {
    const saved = { id: 'L', frames: Array.from({ length: 13 }, (_, i) => ({ id: 'f' + i, photoId: 'p' + i })) };
    const open = JSON.parse(JSON.stringify(saved));
    expect(holdMissing(open.frames, (id) => Number(id.slice(1)) < 6)).toBe(7);
    expect(open.frames.filter((f) => f.photoId).length).toBe(6);
    expect(withHeld(open)).toEqual(saved);
  });
  it('an undo back to before a photo was put in brings the one on its way back (24 Dec)', () => {
    const open = { frames: [{ id: 'b', photoId: 'p2' }] };
    holdMissing(open.frames, () => false);
    const before = JSON.stringify(open);
    open.frames[0].photoId = 'new';
    delete open.frames[0].coming;
    expect(withHeld(open).frames[0].photoId).toBe('new');
    expect(withHeld(JSON.parse(before)).frames[0].photoId).toBe('p2');
  });
});

describe('isEmpty', () => {
  it('is a frame with no photo in it', () => { expect(isEmpty({ photoId: null })).toBe(true); expect(isEmpty({})).toBe(true); });
  it('isn\'t one with a photo', () => { expect(isEmpty({ photoId: 'p' })).toBe(false); });
  it('isn\'t one with a photo on its way', () => { expect(isEmpty({ photoId: null, coming: 'p' })).toBe(false); });
});

describe('movingCounts (Starky, 12 Dec: how many of a layout\'s photos are still moving)', () => {
  const lay = (id, ids) => ({ id, frames: ids.map((p) => ({ photoId: p })) });
  it('counts photos on their way here and photos still to send', () => {
    const r = movingCounts([lay('L', ['a', 'b', 'c', 'd'])], ['a', 'b', 'c'], ['a']);
    expect(r).toEqual({ L: { coming: 1, sending: 2 } });
  });
  it('leaves out layouts with nothing moving, and counts a photo in two boxes once', () => {
    const r = movingCounts([lay('A', ['a', 'a']), lay('B', ['b', 'b'])], ['a'], ['a']);
    expect(r).toEqual({ B: { coming: 1, sending: 0 } });
  });
  it('gives nothing for no layouts, empty boxes or bad input', () => {
    expect(movingCounts([], [], [])).toEqual({});
    expect(movingCounts([lay('L', [])], [], [])).toEqual({});
    expect(movingCounts([{ id: 'L', frames: [{ photoId: null }] }], null, undefined)).toEqual({});
    expect(movingCounts(null, ['a'], ['a'])).toEqual({});
    expect(movingCounts([null, lay('L', ['x'])], undefined, null)).toEqual({ L: { coming: 1, sending: 0 } });
  });
  it('matches ids given as numbers or strings', () => {
    expect(movingCounts([lay('L', [1, '2'])], ['1', 2], [1, '2'])).toEqual({});
  });
  it('handles a very large layout', () => {
    const ids = Array.from({ length: 5000 }, (_, i) => 'p' + i);
    const r = movingCounts([lay('L', ids)], ids.slice(0, 4000), ids.slice(0, 1000));
    expect(r).toEqual({ L: { coming: 1000, sending: 3000 } });
  });
});

describe('movingWords', () => {
  it('says photos on their way, one or many', () => {
    expect(movingWords({ coming: 1, sending: 0 })).toBe('1 photo on its way');
    expect(movingWords({ coming: 8, sending: 0 })).toBe('8 photos on their way');
  });
  it('says photos still sending, one or many, and both together', () => {
    expect(movingWords({ coming: 0, sending: 1 })).toBe('1 photo still sending');
    expect(movingWords({ coming: 0, sending: 3 })).toBe('3 photos still sending');
    expect(movingWords({ coming: 2, sending: 3 })).toBe('2 photos on their way, 3 still sending');
  });
  it('says nothing with nothing moving or bad input', () => {
    expect(movingWords({ coming: 0, sending: 0 })).toBe('');
    expect(movingWords(null)).toBe('');
    expect(movingWords({})).toBe('');
    expect(movingWords({ coming: -2, sending: NaN })).toBe('');
  });
});
