// contact-sheet/data/auto-fill.js: AUTO FILL lays the tray out the way
// Moebius would, and never touches a photo already in a box (Starky, 10 Dec).
import { describe, it, expect } from 'vitest';
import { trayIds, nothingPlaced, autoFill, autoFillDetail } from '../../../contact-sheet/data/auto-fill.js';
import { SLIDE_W } from '../../../contact-sheet/data/formats.js';

const frame = (x, photoId = null) => ({ id: `f${x}`, x, y: 0, w: SLIDE_W, h: 1440, photoId, crop: { zoom: 1, cx: 0.5, cy: 0.5, rot: 0 } });
const post = (more = {}) => ({ ratio: '3:4', slides: 1, padding: 0, seamsOpen: false, frames: [frame(0)], photoIds: [], ...more });
const ids = (n, from = 0) => Array.from({ length: n }, (_, i) => `p${i + from}`);

describe('trayIds', () => {
  it('is the photos not in a box, in the order added', () => {
    expect(trayIds(post({ photoIds: ['a', 'b', 'c'], frames: [frame(0, 'b')] }))).toEqual(['a', 'c']);
  });
  it('is empty when every photo is placed, or there are none', () => {
    expect(trayIds(post({ photoIds: ['a'], frames: [frame(0, 'a')] }))).toEqual([]);
    expect(trayIds(post())).toEqual([]);
  });
  it('drops repeats and blanks, and copes with no project', () => {
    expect(trayIds(post({ photoIds: ['a', 'a', '', null, 'b'] }))).toEqual(['a', 'b']);
    expect(trayIds(null)).toEqual([]);
    expect(trayIds({ photoIds: ['a'] })).toEqual(['a']);
  });
});

describe('nothingPlaced', () => {
  it('is true while every box is empty', () => {
    expect(nothingPlaced(post())).toBe(true);
    expect(nothingPlaced(post({ frames: [] }))).toBe(true);
  });
  it('is false once a box has a photo', () => {
    expect(nothingPlaced(post({ frames: [frame(0), frame(SLIDE_W, 'a')] }))).toBe(false);
  });
  it('copes with no project or no frames', () => {
    expect(nothingPlaced(null)).toBe(true);
    expect(nothingPlaced({})).toBe(true);
    expect(nothingPlaced({ frames: [null] })).toBe(true);
  });
});

describe('autoFill', () => {
  it('leaves the layout as it was with an empty tray', () => {
    const p = post({ photoIds: ['a'], frames: [frame(0, 'a')] });
    expect(autoFill(p)).toEqual({ project: p, placed: 0, left: [] });
  });
  it('lays out a layout with nothing placed from the start, opener to close', () => {
    const p = post({ photoIds: ids(6) });
    const r = autoFill(p);
    expect(r.placed).toBe(6);
    expect(r.left).toEqual([]);
    expect(r.project.slides).toBe(5);
    expect(r.project.frames.map((f) => f.photoId)).toEqual(ids(6));
    expect(r.project.frames[0]).toMatchObject({ x: 0, y: 0, w: SLIDE_W });
  });
  it('adds pages after the last one, and never moves a photo already in a box', () => {
    const kept = frame(0, 'mine');
    const empty = frame(SLIDE_W);
    const p = post({ slides: 2, frames: [kept, empty], photoIds: ['mine', ...ids(3)] });
    const r = autoFill(p);
    expect(r.project.slides).toBe(5);
    expect(r.project.frames.slice(0, 2)).toEqual([kept, empty]);
    const added = r.project.frames.slice(2);
    expect(added.map((f) => f.photoId)).toEqual(ids(3));
    expect(added.every((f) => f.x >= 2 * SLIDE_W)).toBe(true);
    expect(added[0].x).toBe(2 * SLIDE_W);
    expect(r.placed).toBe(3);
  });
  it('keeps what won\'t fit in the tray, and stops at the most pages', () => {
    const p = post({ slides: 2, frames: [frame(0, 'mine')], photoIds: ['mine', ...ids(9)] });
    const r = autoFill(p, {}, 4);
    expect(r.project.slides).toBeLessThanOrEqual(4);
    expect(r.placed + r.left.length).toBe(9);
    const placed = r.project.frames.map((f) => f.photoId).filter(Boolean);
    expect(new Set(placed).size).toBe(placed.length);
  });
  it('has no room past the most pages: nothing changes, the tray stays', () => {
    const p = post({ slides: 3, frames: [frame(0, 'mine')], photoIds: ['mine', 'a', 'b'] });
    expect(autoFill(p, {}, 3)).toEqual({ project: p, placed: 0, left: ['a', 'b'] });
    expect(autoFill(p, {}, 'x')).toEqual({ project: p, placed: 0, left: ['a', 'b'] });
  });
  it('reads a layout with no slide count as one slide', () => {
    const p = post({ slides: undefined, frames: [frame(0, 'mine')], photoIds: ['mine', 'a'] });
    const r = autoFill(p);
    expect(r.project.slides).toBe(2);
    expect(r.project.frames[1].x).toBe(SLIDE_W);
  });
  it('puts two wide photos in a stacked pair and two tall ones side by side', () => {
    const wide = { width: 1200, height: 800 };
    const p = post({ slides: 1, frames: [frame(0, 'mine')], photoIds: ['mine', ...ids(5)] });
    const tall = autoFill(p);
    const flat = autoFill(p, Object.fromEntries(ids(5).map((id) => [id, wide])));
    const pairOf = (r) => r.project.frames.filter((f) => f.w < SLIDE_W * 0.6 || f.h < 1000).map((f) => [f.w, f.h]);
    expect(pairOf(tall)).not.toEqual(pairOf(flat));
  });
});

describe('autoFillDetail', () => {
  it('says the whole layout is laid out when nothing is placed', () => {
    expect(autoFillDetail(post(), 6)).toBe('The 6 photos in the tray laid out: a big opener, a smaller breather, pairs and grids, a big close.');
  });
  it('says new pages go at the end, in the layout\'s own word', () => {
    expect(autoFillDetail(post({ frames: [frame(0, 'a')] }), 1)).toBe('The photo in the tray laid out on new slides at the end: a big opener, a smaller breather, pairs and grids, a big close.');
    expect(autoFillDetail(post({ ratio: '9:16', frames: [frame(0, 'a')] }), 2)).toMatch(/^The 2 photos in the tray laid out on new stories at the end/);
  });
  it('takes a count that is no number as none', () => {
    expect(autoFillDetail(post(), 'x')).toMatch(/^The 0 photos/);
    expect(autoFillDetail(post(), 2.7)).toMatch(/^The 2 photos/);
  });
});
