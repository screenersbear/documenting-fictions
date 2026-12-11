// contact-sheet/data/auto-layout.js: photos laid out the way Moebius built
// "meg, studio" and Keltie's carousel by hand (Starky, 10 Dec).
import { describe, it, expect } from 'vitest';
import { isTall, planBeats, aimFor, breatherBox, framesFor, autoLayout, shotsIn, BEAT_LAYOUT } from '../../../contact-sheet/data/auto-layout.js';

const shapes = (n, tall = () => true) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, tall: tall(i) }));
const kinds = (r) => r.beats.map((b) => b.kind);
const post = (more = {}) => ({ ratio: '3:4', slides: 1, padding: 0, seamsOpen: false, frames: [], ...more });

describe('isTall', () => {
  it('is true for a portrait and false for a landscape or square', () => {
    expect(isTall({ width: 800, height: 1200 })).toBe(true);
    expect(isTall({ width: 1200, height: 800 })).toBe(false);
    expect(isTall({ width: 1000, height: 1000 })).toBe(false);
  });
  it('takes a photo with no size as tall', () => {
    expect(isTall(undefined)).toBe(true);
    expect(isTall({})).toBe(true);
    expect(isTall({ width: 0, height: 900 })).toBe(true);
    expect(isTall({ width: 900, height: 0 })).toBe(true);
    expect(isTall({ width: 'x', height: 5 })).toBe(true);
  });
  it('reads sizes given as text', () => {
    expect(isTall({ width: '1200', height: '800' })).toBe(false);
  });
});

describe('planBeats', () => {
  it('has nothing to plan with no photos', () => {
    expect(planBeats([])).toEqual({ beats: [], left: [] });
    expect(planBeats(undefined)).toEqual({ beats: [], left: [] });
  });
  it('gives one or two photos a slide each, edge to edge', () => {
    expect(planBeats(shapes(1))).toEqual({ beats: [{ kind: 'full', ids: ['p0'] }], left: [] });
    expect(kinds(planBeats(shapes(2)))).toEqual(['full', 'full']);
  });
  it('opens edge to edge, breathes, and closes edge to edge', () => {
    const r = planBeats(shapes(3));
    expect(r.beats).toEqual([{ kind: 'full', ids: ['p0'] }, { kind: 'breather', ids: ['p1'] }, { kind: 'full', ids: ['p2'] }]);
  });
  it('closes on the last photo', () => {
    const r = planBeats(shapes(9));
    expect(r.beats[r.beats.length - 1]).toEqual({ kind: 'full', ids: ['p8'] });
  });
  it('lays four photos out as two singles after the breather', () => {
    expect(kinds(planBeats(shapes(4)))).toEqual(['full', 'breather', 'full', 'full']);
  });
  it('pairs the last two in the middle after a single', () => {
    expect(planBeats(shapes(5)).beats).toEqual([
      { kind: 'full', ids: ['p0'] }, { kind: 'breather', ids: ['p1'] }, { kind: 'pairTall', ids: ['p2', 'p3'] }, { kind: 'full', ids: ['p4'] },
    ]);
  });
  it('turns sizes by turns: a single, a grid, a single, a pair', () => {
    expect(kinds(planBeats(shapes(13)))).toEqual(['full', 'breather', 'full', 'grid', 'full', 'pairTall', 'breather', 'full', 'full']);
  });
  it('makes every third single in the middle a breather', () => {
    const k = kinds(planBeats(shapes(19)));
    expect(k).toEqual(['full', 'breather', 'full', 'grid', 'full', 'pairTall', 'breather', 'grid', 'full', 'pairTall', 'full']);
  });
  it('stands two tall photos side by side and stacks any other pair', () => {
    const pairOf = (tall) => planBeats(shapes(6, tall)).beats.find((b) => b.ids.length === 2).kind;
    expect(pairOf(() => true)).toBe('pairTall');
    expect(pairOf(() => false)).toBe('pairWide');
    expect(pairOf((i) => i === 3)).toBe('pairWide');
    expect(pairOf((i) => i === 4)).toBe('pairWide');
  });
  it('uses a photo once, however often it comes', () => {
    const r = planBeats([{ id: 'a', tall: true }, { id: 'a', tall: true }, { id: 'b', tall: true }, null, { id: '' }, { id: 'c', tall: true }]);
    expect(r.beats.flatMap((b) => b.ids)).toEqual(['a', 'b', 'c']);
  });
  it('places every photo once, in order, when they fit', () => {
    for (const n of [3, 6, 7, 8, 10, 11, 12, 16, 25]) {
      const r = planBeats(shapes(n));
      const placed = r.beats.flatMap((b) => b.ids);
      expect(placed.sort()).toEqual(shapes(n).map((s) => s.id).sort());
      expect(r.left).toEqual([]);
    }
  });
  it('turns to grids when the photos crowd the slides, and keeps to the most slides', () => {
    const r = planBeats(shapes(40), 10);
    expect(r.beats).toHaveLength(10);
    expect(kinds(r).slice(2, 9)).toEqual(Array(7).fill('grid'));
    expect(r.left).toHaveLength(40 - 2 - 28 - 1);
    expect(r.beats[9].ids).toEqual(['p39']);
  });
  it('leaves what will not fit for the tray', () => {
    const r = planBeats(shapes(80));
    expect(r.beats).toHaveLength(20);
    expect(r.left).toEqual(shapes(80).slice(2 + 17 * 4, 79).map((s) => s.id));
  });
  it('with room for only one or two slides, gives the first photos a slide each', () => {
    expect(planBeats(shapes(5), 1)).toEqual({ beats: [{ kind: 'full', ids: ['p0'] }], left: ['p1', 'p2', 'p3', 'p4'] });
    expect(kinds(planBeats(shapes(5), 2))).toEqual(['full', 'full']);
    expect(planBeats(shapes(3), 0).beats).toHaveLength(1);
    expect(planBeats(shapes(3), 'x').beats).toHaveLength(1);
  });
  it('with room for three, opens, breathes and closes', () => {
    const r = planBeats(shapes(6), 3);
    expect(kinds(r)).toEqual(['full', 'breather', 'full']);
    expect(r.left).toEqual(['p2', 'p3', 'p4']);
    expect(r.beats[2].ids).toEqual(['p5']);
  });
  it('turns to a grid a slide early, so a tight run still fits', () => {
    const r = planBeats(shapes(7), 5);
    expect(kinds(r)).toEqual(['full', 'breather', 'grid', 'full']);
    expect(r.left).toEqual([]);
    expect(kinds(planBeats(shapes(8), 6))).toEqual(['full', 'breather', 'full', 'grid', 'full']);
  });
  it('keeps a photo back rather than leave a box empty', () => {
    const r = planBeats(shapes(6), 4);
    expect(kinds(r)).toEqual(['full', 'breather', 'pairTall', 'full']);
    expect(r.left).toEqual(['p4']);
  });
});

describe('aimFor', () => {
  it('frames a tall photo a little high in a wide box', () => {
    expect(aimFor({ width: 800, height: 1200 }, { w: 1080, h: 720 })).toEqual({ zoom: 1, cx: 0.5, cy: 0.42, rot: 0 });
  });
  it('centres a photo in a box of its shape or taller', () => {
    expect(aimFor({ width: 800, height: 1200 }, { w: 540, h: 1440 }).cy).toBe(0.5);
    expect(aimFor({ width: 1200, height: 800 }, { w: 1080, h: 1440 }).cy).toBe(0.5);
    expect(aimFor({ width: 1000, height: 1100 }, { w: 1000, h: 1000 }).cy).toBe(0.5);
  });
  it('takes a photo with no size as a 2:3 portrait', () => {
    expect(aimFor(undefined, { w: 1080, h: 720 }).cy).toBe(0.42);
    expect(aimFor({}, { w: 540, h: 1440 }).cy).toBe(0.5);
    expect(aimFor({}, { w: 1080, h: 1440 }).cy).toBe(0.42);
    expect(aimFor({ width: 0, height: 5 }, { w: 1080, h: 1500 }).cy).toBe(0.5);
  });
  it('frames high just past a tenth taller than the box', () => {
    expect(aimFor({ width: 1000, height: 1101 }, { w: 1000, h: 1000 }).cy).toBe(0.42);
    expect(aimFor({ width: 1000, height: 1100 }, { w: 1000, h: 1000 }).cy).toBe(0.5);
  });
});

describe('breatherBox', () => {
  it('is 70% of the slide wide at the photo shape, centred', () => {
    expect(breatherBox(post(), 0, { width: 1000, height: 1000 })).toEqual({ x: 162, y: 342, w: 756, h: 756 });
  });
  it('sits on its own slide', () => {
    expect(breatherBox(post({ slides: 3 }), 2, { width: 1200, height: 800 })).toEqual({ x: 2160 + 162, y: 468, w: 756, h: 504 });
  });
  it('is no taller than 80% of the slide', () => {
    expect(breatherBox(post(), 0, { width: 500, height: 1000 })).toEqual({ x: 252, y: 144, w: 576, h: 1152 });
  });
  it('takes a photo with no size as 2:3 (the box Moebius used), and keeps inside a border', () => {
    expect(breatherBox(post(), 0, undefined)).toEqual({ x: 162, y: 153, w: 756, h: 1134 });
    expect(breatherBox(post({ padding: 60 }), 0, { width: 900, height: 600 })).toEqual({ x: 204, y: 496, w: 672, h: 448 });
    expect(breatherBox(post(), 0, { width: 0, height: 0 }).h).toBe(1134);
  });
});

describe('framesFor', () => {
  it('makes a slide for each beat, with each photo in its box', () => {
    const beats = [{ kind: 'full', ids: ['a'] }, { kind: 'grid', ids: ['b', 'c', 'd', 'e'] }, { kind: 'pairTall', ids: ['f', 'g'] }, { kind: 'pairWide', ids: ['h', 'i'] }];
    const { slides, frames } = framesFor(post({ slides: 4 }), beats, {});
    expect(slides).toBe(4);
    expect(frames.map((f) => [f.photoId, f.x, f.y, f.w, f.h])).toEqual([
      ['a', 0, 0, 1080, 1440],
      ['b', 1080, 0, 540, 720], ['c', 1620, 0, 540, 720], ['d', 1080, 720, 540, 720], ['e', 1620, 720, 540, 720],
      ['f', 2160, 0, 540, 1440], ['g', 2700, 0, 540, 1440],
      ['h', 3240, 0, 1080, 720], ['i', 3240, 720, 1080, 720],
    ]);
    expect(new Set(frames.map((f) => f.id)).size).toBe(9);
  });
  it('frames a tall photo high in a wide box, and others centred', () => {
    const { frames } = framesFor(post({ slides: 1 }), [{ kind: 'pairWide', ids: ['t', 'w'] }], { t: { width: 800, height: 1200 }, w: { width: 1200, height: 800 } });
    expect(frames.map((f) => f.crop.cy)).toEqual([0.42, 0.5]);
  });
  it('puts the breather in its centred box', () => {
    const { frames } = framesFor(post({ slides: 2 }), [{ kind: 'full', ids: ['a'] }, { kind: 'breather', ids: ['b'] }], { b: { width: 1000, height: 1000 } });
    expect(frames[1]).toMatchObject({ photoId: 'b', x: 1080 + 162, y: 342, w: 756, h: 756 });
  });
  it('leaves a box empty when its group is short, and has one slide at least', () => {
    const { frames } = framesFor(post(), [{ kind: 'grid', ids: ['a'] }], {});
    expect(frames.map((f) => f.photoId)).toEqual(['a', null, null, null]);
    expect(frames[1].crop).toEqual({ zoom: 1, cx: 0.5, cy: 0.5, rot: 0 });
    expect(framesFor(post(), [], {})).toEqual({ slides: 1, frames: [] });
  });
  it('names a box layout for each kind', () => {
    expect(BEAT_LAYOUT).toEqual({ full: 'full', pairTall: 'side-by-side', pairWide: 'two-stacked', grid: 'grid-4' });
  });
});

describe('autoLayout', () => {
  it('lays a project out from its photos, keeping its size and paper', () => {
    const photos = Object.fromEntries(shapes(8).map((s) => [s.id, { width: 800, height: 1200 }]));
    const p = post({ id: 'x', name: 'Meg', background: '#fafaf7', padding: 0 });
    const { project, left } = autoLayout(p, shapes(8).map((s) => s.id), photos);
    expect(left).toEqual([]);
    expect(project).toMatchObject({ id: 'x', name: 'Meg', background: '#fafaf7', ratio: '3:4', slides: 5 });
    expect(project.frames.map((f) => f.photoId)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']);
    expect(p.frames).toEqual([]);
  });
  it('reads each photo shape for its pair', () => {
    const photos = { a: {}, b: {}, c: { width: 9, height: 5 }, d: { width: 9, height: 5 }, e: {} };
    const { project } = autoLayout(post(), ['a', 'b', 'c', 'd', 'e'], photos);
    expect(project.frames.filter((f) => f.x >= 2160 && f.x < 3240).map((f) => [f.photoId, f.w, f.h])).toEqual([['c', 1080, 720], ['d', 1080, 720]]);
  });
  it('keeps to the most slides and hands back the rest', () => {
    const { project, left } = autoLayout(post(), ['a', 'b', 'c', 'd'], {}, 2);
    expect(project.slides).toBe(2);
    expect(left).toEqual(['c', 'd']);
  });
  it('gives one empty slide with no photos', () => {
    const { project, left } = autoLayout(post(), [], {});
    expect(project.slides).toBe(1);
    expect(project.frames).toEqual([]);
    expect(left).toEqual([]);
    expect(autoLayout(post(), undefined).project.slides).toBe(1);
  });
});

describe('shotsIn', () => {
  it('counts each placed photo once', () => {
    expect(shotsIn({ frames: [{ photoId: 'a' }, { photoId: 'b' }, { photoId: 'a' }] })).toBe(2);
  });
  it('leaves empty frames out', () => {
    expect(shotsIn({ frames: [{ photoId: null }, null, { photoId: 'c' }] })).toBe(1);
  });
  it('is 0 for a post with no frames, or none at all', () => {
    expect(shotsIn({ frames: [] })).toBe(0);
    expect(shotsIn({})).toBe(0);
    expect(shotsIn(null)).toBe(0);
  });
  it('counts a laid-out carousel by its photos, not its slides', () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const { project } = autoLayout(post(), ids);
    expect(project.slides).toBe(4);
    expect(shotsIn(project)).toBe(5);
  });
});
