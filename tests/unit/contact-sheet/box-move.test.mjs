// contact-sheet/components/box-move.js: where a dragged box lands. It moves,
// snaps and stays in its room, and never changes size.
import { describe, it, expect } from 'vitest';
import { movedBox } from '../../../contact-sheet/components/box-move.js';

const box = { x: 100, y: 100, w: 200, h: 300 };
const room = [0, 2160];
const H = 1350;

describe('movedBox: plain moves', () => {
  it('moves by the finger, with nothing to snap to', () => {
    expect(movedBox(box, 50, 20, { room, H })).toEqual({ x: 150, y: 120, gx: null, gy: null });
  });
  it('stays put for a move of zero', () => {
    expect(movedBox(box, 0, 0, { room, H })).toEqual({ x: 100, y: 100, gx: null, gy: null });
  });
  it('moves left and up', () => {
    expect(movedBox(box, -40, -60, { room, H })).toEqual({ x: 60, y: 40, gx: null, gy: null });
  });
  it('rounds to whole units', () => {
    expect(movedBox(box, 10.4, 10.6, { room, H })).toMatchObject({ x: 110, y: 111 });
  });
  it('never changes the size it was given', () => {
    const r = movedBox(box, 500, 500, { room, H });
    expect(Object.keys(r).sort()).toEqual(['gx', 'gy', 'x', 'y']);
    expect(box).toEqual({ x: 100, y: 100, w: 200, h: 300 });
  });
});

describe('movedBox: snapping', () => {
  it('catches its left edge on a line', () => {
    expect(movedBox(box, -95, 0, { xs: [0], ys: [], tol: 9, room, H })).toEqual({ x: 0, y: 100, gx: 0, gy: null });
  });
  it('catches its right edge on a line', () => {
    expect(movedBox(box, 5, 0, { xs: [1080], ys: [], tol: 9, room, H })).toEqual({ x: 105, y: 100, gx: null, gy: null });
    expect(movedBox(box, 775, 0, { xs: [1080], ys: [], tol: 9, room, H })).toEqual({ x: 880, y: 100, gx: 1080, gy: null });
  });
  it('catches its middle on a line', () => {
    expect(movedBox(box, 336, 0, { xs: [540], ys: [], tol: 9, room, H })).toEqual({ x: 440, y: 100, gx: 540, gy: null });
  });
  it('catches its top, middle and bottom on lines', () => {
    expect(movedBox(box, 0, -96, { xs: [], ys: [0], tol: 9, room, H })).toMatchObject({ y: 0, gy: 0 });
    expect(movedBox(box, 0, 420, { ys: [675], tol: 9, room, H })).toMatchObject({ y: 525, gy: 675 });
    expect(movedBox(box, 0, 945, { ys: [1350], tol: 9, room, H })).toMatchObject({ y: 1050, gy: 1350 });
  });
  it('takes the nearest line when two are close', () => {
    expect(movedBox(box, 3, 0, { xs: [96, 108], tol: 9, room, H })).toMatchObject({ x: 108, gx: 108 });
    expect(movedBox(box, -3, 0, { xs: [92, 99], tol: 9, room, H })).toMatchObject({ x: 99, gx: 99 });
  });
  it('catches a line exactly at the edge of reach, not past it', () => {
    expect(movedBox(box, 0, 0, { xs: [109], tol: 9, room, H })).toMatchObject({ x: 109, gx: 109 });
    expect(movedBox(box, 0, 0, { xs: [110], tol: 9, room, H })).toMatchObject({ x: 100, gx: null });
    expect(movedBox(box, 0, 0, { xs: [91], tol: 9, room, H })).toMatchObject({ x: 91, gx: 91 });
  });
  it('does not snap with Alt held', () => {
    expect(movedBox(box, -95, -96, { xs: [0], ys: [0], tol: 9, room, H, noSnap: true })).toEqual({ x: 5, y: 4, gx: null, gy: null });
  });
  it('snaps nothing with no lines given', () => {
    expect(movedBox(box, 1, 1, { tol: 9, room, H })).toEqual({ x: 101, y: 101, gx: null, gy: null });
  });
});

describe('movedBox: its room', () => {
  it('stops at the left and right of its room', () => {
    expect(movedBox(box, -500, 0, { room: [0, 1080], H })).toMatchObject({ x: 0, gx: null });
    expect(movedBox(box, 5000, 0, { room: [0, 1080], H })).toMatchObject({ x: 880, gx: null });
  });
  it('stops at the top and bottom of the slide', () => {
    expect(movedBox(box, 0, -500, { room, H })).toMatchObject({ y: 0, gy: null });
    expect(movedBox(box, 0, 5000, { room, H })).toMatchObject({ y: 1050, gy: null });
  });
  it('keeps a room that starts past zero (the second spread)', () => {
    expect(movedBox({ ...box, x: 2200 }, -500, 0, { room: [2160, 4320], H })).toMatchObject({ x: 2160 });
  });
  it('drops a line it was pushed off by the room', () => {
    expect(movedBox(box, -120, 0, { xs: [-20], tol: 9, room: [0, 1080], H })).toEqual({ x: 0, y: 100, gx: null, gy: null });
  });
  it('a box as big as its room stays covering it', () => {
    const full = { x: 0, y: 0, w: 1080, h: 1350 };
    expect(movedBox(full, 300, 300, { room: [0, 1080], H })).toMatchObject({ x: 0, y: 0 });
    expect(movedBox(full, -300, -300, { room: [0, 1080], H })).toMatchObject({ x: 0, y: 0 });
  });
  it('a box bigger than its room can slide only while it still covers it', () => {
    const big = { x: -100, y: -100, w: 1280, h: 1550 };
    expect(movedBox(big, 50, 50, { room: [0, 1080], H })).toMatchObject({ x: -50, y: -50 });
    expect(movedBox(big, 500, 500, { room: [0, 1080], H })).toMatchObject({ x: 0, y: 0 });
    expect(movedBox(big, -500, -500, { room: [0, 1080], H })).toMatchObject({ x: -200, y: -200 });
  });
});

describe('movedBox: odd input', () => {
  it('treats a box with no size as a point', () => {
    expect(movedBox({ x: 10, y: 10, w: 0, h: 0 }, 5, 5, { room, H })).toEqual({ x: 15, y: 15, gx: null, gy: null });
  });
  it('a room of nothing keeps the box over it', () => {
    expect(movedBox(box, 50, 0, { room: [300, 300], H })).toMatchObject({ x: 150 });
    expect(movedBox(box, 500, 0, { room: [300, 300], H })).toMatchObject({ x: 300 });
    expect(movedBox(box, -500, 0, { room: [300, 300], H })).toMatchObject({ x: 100 });
  });
});
