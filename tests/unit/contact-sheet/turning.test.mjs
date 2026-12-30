// Turning a photo inside its box by any amount (contact-sheet/components/
// turning.js), and how a tilted photo sits in its box (placement.js).
import { describe, it, expect } from 'vitest';
import { placement, minZoom, coverScale, turnOf, rotatedCrop, clampedCrop } from '../../../contact-sheet/components/placement.js';
import { TWIST_SLACK, LEVEL_CATCH, tiltOf, withTilt, twistBetween, twistedTurn, pinchedCrop, tiltedCrop } from '../../../contact-sheet/components/turning.js';

const sq = { width: 1000, height: 1000 };
const wide = { width: 2000, height: 1000 };
const box = (c = {}, w = 1000, h = 1000) => ({ x: 0, y: 0, w, h, crop: { zoom: 1, cx: 0.5, cy: 0.5, rot: 0, ...c } });
const O = { x: 0, y: 0 };
const R2 = Math.SQRT2;

// Where a point of the box (from its middle) falls on the photo, in photo
// pixels from the photo's middle.
function photoPoint(frame, photo, at) {
  const pl = placement(frame, photo);
  const { c, s } = turnOf(pl.rot);
  const x = pl.px + at.x / pl.s, y = pl.py + at.y / pl.s;
  return { x: c * x + s * y, y: c * y - s * x };
}
const covers = (frame, photo) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => {
  const q = photoPoint(frame, photo, { x: (a * frame.w) / 2, y: (b * frame.h) / 2 });
  return Math.abs(q.x) <= photo.width / 2 + 1e-6 && Math.abs(q.y) <= photo.height / 2 + 1e-6;
});

describe('turnOf', () => {
  it('is exact for quarter turns, either way round', () => {
    expect([0, 90, 180, 270, 360, -90].map(turnOf)).toEqual([{ c: 1, s: 0 }, { c: 0, s: 1 }, { c: -1, s: 0 }, { c: 0, s: -1 }, { c: 1, s: 0 }, { c: 0, s: -1 }]);
  });
  it('works out the rest', () => {
    expect(turnOf(30).c).toBeCloseTo(Math.sqrt(3) / 2, 12);
    expect(turnOf(30).s).toBeCloseTo(0.5, 12);
  });
  it('gives nothing usable without a number', () => expect(turnOf(undefined).c).toBeNaN());
});

describe('a tilted photo in its box', () => {
  it('has to be bigger to cover the box', () => {
    expect(coverScale(box(), sq)).toBe(1);
    expect(coverScale(box({ rot: 45 }), sq)).toBeCloseTo(R2, 9);
    expect(coverScale({ ...box(), crop: {} }, wide)).toBe(1);
    // 30 degrees, a 1000 x 500 box: 1116 along the photo's width, 933 along its height.
    expect(coverScale(box({ rot: 30 }, 1000, 500), wide)).toBeCloseTo(0.9330127, 6);
    expect(coverScale(box({ rot: 30 }, 1000, 500), { width: 1000, height: 2000 })).toBeCloseTo(1.1160254, 6);
  });
  it('can shrink to half of showing all of it', () => {
    // Turned 45 it takes up 1414 each way, so 0.707 shows it all; covering is 1.414.
    expect(minZoom(box({ rot: 45 }), sq)).toBeCloseTo(0.25, 9);
  });
  it('covers the box however it is turned and moved', () => {
    for (const rot of [3, 30, 45, 80, 137.5, 200, 290, 359]) {
      for (const [cx, cy] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1], [-3, 9]]) {
        for (const zoom of [1, 1.7]) expect(covers(box({ rot, cx, cy, zoom }, 900, 600), wide), `${rot} ${cx} ${cy} ${zoom}`).toBe(true);
      }
    }
  });
  it('moves right up to its slanted edge, no less', () => {
    const f = box({ rot: 45, zoom: 2, cx: 9, cy: 0.5 });
    const right = photoPoint(f, sq, { x: 500, y: 0 });
    // Pushed along the box, it stops where its own two sides meet the box's corners.
    expect(placement(f, sq).px).toBeCloseTo(500 / R2, 6);
    expect(placement(f, sq).py).toBeCloseTo(0, 6);
    expect(right.x).toBeCloseTo(375, 6);
  });
  it('keeps a small one within the box', () => {
    const pl = placement(box({ rot: 45, zoom: 0.25, cx: 9, cy: 9 }), sq);
    expect(Math.abs(pl.px * pl.s)).toBeLessThanOrEqual(500);
    expect(Math.abs(pl.py * pl.s)).toBeLessThanOrEqual(500);
  });
  it('leaves one already inside where it is, and settles in one go', () => {
    const c = clampedCrop(box({ rot: 20, zoom: 2, cx: 0.55, cy: 0.45 }), sq);
    expect(c.cx).toBeCloseTo(0.55, 9);
    expect(c.cy).toBeCloseTo(0.45, 9);
    const held = clampedCrop(box({ rot: 20, zoom: 1.5, cx: 0, cy: 1 }), sq);
    const again = clampedCrop(box(held), sq);
    expect(again.cx).toBeCloseTo(held.cx, 9);
    expect(again.cy).toBeCloseTo(held.cy, 9);
  });
  it('keeps the same part in the middle through a quarter turn', () => {
    const f = box({ rot: 20, zoom: 2, cx: 0.55, cy: 0.45 });
    const was = photoPoint(f, wide, O);
    const now = photoPoint({ ...f, crop: rotatedCrop(f.crop) }, wide, O);
    expect(now.x).toBeCloseTo(was.x, 6);
    expect(now.y).toBeCloseTo(was.y, 6);
  });
});

describe('tiltOf and withTilt', () => {
  it('measures from the nearest quarter turn', () => {
    expect([0, 10, 80, 90, 100.5, 350, 359.9, -5].map(tiltOf)).toEqual([0, 10, -10, 0, 10.5, -10, -0.1, -5]);
  });
  it('swaps one tilt for another on the same quarter turn', () => {
    expect(withTilt(0, 10)).toBe(10);
    expect(withTilt(0, -10)).toBe(350);
    expect(withTilt(95, -3)).toBe(87);
    expect(withTilt(275.5, 0)).toBe(270);
    expect(withTilt(358, 0)).toBe(0);
  });
  it('gives no number for no number', () => {
    expect(tiltOf(undefined)).toBeNaN();
    expect(withTilt(10, undefined)).toBeNaN();
  });
});

describe('twistBetween', () => {
  const at = (deg) => ({ x: Math.cos((deg * Math.PI) / 180) * 100 + 7, y: Math.sin((deg * Math.PI) / 180) * 100 + 3 });
  const from = { x: 7, y: 3 };
  it('is how far the fingers turned, clockwise more', () => {
    expect(twistBetween(from, at(0), from, at(30))).toBeCloseTo(30, 9);
    expect(twistBetween(from, at(30), from, at(0))).toBeCloseTo(-30, 9);
  });
  it('goes the short way over the half turn', () => {
    expect(twistBetween(from, at(170), from, at(-170))).toBeCloseTo(20, 9);
    expect(twistBetween(from, at(-170), from, at(170))).toBeCloseTo(-20, 9);
  });
  it('is nothing for fingers that only spread, or sit on one spot', () => {
    expect(twistBetween(from, { x: 107, y: 3 }, from, { x: 307, y: 3 })).toBe(0);
    expect(twistBetween(from, from, from, from)).toBe(0);
  });
  it('fails without fingers', () => expect(() => twistBetween()).toThrow(TypeError));
});

describe('twistedTurn', () => {
  it('waits for a real twist', () => {
    expect(twistedTurn(0, 0)).toBe(0);
    expect(twistedTurn(12, TWIST_SLACK)).toBe(12);
    expect(twistedTurn(12, -TWIST_SLACK)).toBe(12);
    // A slight tilt set with the slider isn't straightened by a plain pinch.
    expect(twistedTurn(2, 0)).toBe(2);
    expect(twistedTurn(2, TWIST_SLACK)).toBe(2);
  });
  it('then turns with the fingers, without a jump', () => {
    expect(twistedTurn(20, TWIST_SLACK + 1)).toBe(21);
    expect(twistedTurn(20, -TWIST_SLACK - 1)).toBe(19);
    expect(twistedTurn(0, -TWIST_SLACK - 30)).toBe(330);
    expect(twistedTurn(350, TWIST_SLACK + 30)).toBe(20);
  });
  it('catches when it is nearly straight', () => {
    expect(twistedTurn(0, TWIST_SLACK + 88)).toBe(90);
    expect(twistedTurn(20, -TWIST_SLACK - 20 + LEVEL_CATCH)).toBe(0);
    expect(twistedTurn(20, -TWIST_SLACK - 20 + LEVEL_CATCH + 0.1)).toBe(2.6);
  });
  it('gives no number without one', () => expect(twistedTurn(undefined, 40)).toBeNaN());
});

describe('pinchedCrop', () => {
  const still = { grow: 1, from: O, to: O };
  it('only zooms when nothing turned', () => {
    expect(pinchedCrop(box(), sq, box().crop, { ...still, rot: 0, grow: 1.5 })).toEqual({ zoom: 1.5, cx: 0.5, cy: 0.5, rot: 0 });
    expect(pinchedCrop(box(), sq, box().crop, { ...still, rot: 0, grow: 0.95 }).zoom).toBe(0.95);
  });
  it('keeps the point under the fingers under them', () => {
    const f = box({ zoom: 3, rot: 10 });
    const from = { x: 120, y: -80 }, to = { x: 60, y: 40 };
    const was = photoPoint(f, wide, from);
    const crop = pinchedCrop(f, wide, f.crop, { rot: 47, grow: 1.2, from, to });
    const now = photoPoint({ ...f, crop }, wide, to);
    expect(crop.rot).toBe(47);
    expect(now.x).toBeCloseTo(was.x, 6);
    expect(now.y).toBeCloseTo(was.y, 6);
  });
  it('keeps a photo that filled its box filling it as it turns', () => {
    const crop = pinchedCrop(box(), sq, box().crop, { ...still, rot: 45 });
    expect(crop.zoom).toBe(1);
    expect(pinchedCrop(box(), sq, { cx: 0.5, cy: 0.5 }, { ...still, rot: 45 }).zoom).toBe(1);
    expect(pinchedCrop(box(), sq, box().crop, { ...still, rot: 45, grow: 0.95 }).zoom).toBe(1);
  });
  it('lets go of the edges once it is pinched smaller', () => {
    expect(pinchedCrop(box(), sq, box().crop, { ...still, rot: 45, grow: 0.9 }).zoom).toBeCloseTo(0.9 / R2, 9);
  });
  it('keeps the size of a bigger or a smaller one as it turns', () => {
    for (const zoom of [2, 0.6]) {
      const f = box({ zoom });
      const crop = pinchedCrop(f, sq, f.crop, { ...still, rot: 45 });
      expect(placement({ ...f, crop }, sq).s).toBeCloseTo(zoom, 9);
    }
  });
  it('keeps the size of one that starts out tilted', () => {
    const f = box({ zoom: 2, rot: 45 });
    const crop = pinchedCrop(f, sq, f.crop, { ...still, rot: 0 });
    expect(crop.zoom).toBeCloseTo(2 * R2, 9);
  });
  it('shrinks a tilted one that only gets pinched', () => {
    const f = box({ rot: 30 });
    expect(pinchedCrop(f, sq, f.crop, { ...still, rot: 30, grow: 0.95 }).zoom).toBeCloseTo(0.95, 9);
  });
  it('stays between the smallest and the largest zoom', () => {
    expect(pinchedCrop(box(), sq, box().crop, { ...still, rot: 45, grow: 0.01 }).zoom).toBeCloseTo(0.25, 9);
    expect(pinchedCrop(box(), sq, box().crop, { ...still, rot: 0, grow: 99 }).zoom).toBe(8);
  });
  it('fails without a photo', () => expect(() => pinchedCrop(box(), undefined, box().crop, { ...still, rot: 0 })).toThrow(TypeError));
});

describe('tiltedCrop', () => {
  it('fills the box just as much at any tilt, about the same middle', () => {
    const f = box({ zoom: 2, cx: 0.6, rot: 90 });
    const crop = tiltedCrop(f, sq, f.crop, 20);
    expect(crop).toMatchObject({ zoom: 2, rot: 110 });
    const was = photoPoint(f, sq, O), now = photoPoint({ ...f, crop }, sq, O);
    expect(now.x).toBeCloseTo(was.x, 6);
    expect(now.y).toBeCloseTo(was.y, 6);
  });
  it('starts from filling the box when no zoom or turn was saved', () => {
    expect(tiltedCrop(box(), sq, { cx: 0.5, cy: 0.5 }, -20)).toMatchObject({ zoom: 1, rot: 340 });
  });
  it('keeps the size of one smaller than its box', () => {
    const f = box({ zoom: 0.6 });
    const crop = tiltedCrop(f, sq, f.crop, 44);
    expect(placement({ ...f, crop }, sq).s).toBeCloseTo(0.6, 9);
  });
  it('goes back to straight', () => {
    expect(tiltedCrop(box({ rot: 12 }), sq, box({ rot: 12 }).crop, 0).rot).toBe(0);
  });
  it('fails without a crop', () => expect(() => tiltedCrop(box(), sq, undefined, 3)).toThrow(TypeError));
});
