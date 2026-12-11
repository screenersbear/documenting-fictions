// Auto layout: lays a run of photos out the way Moebius, Starky's art
// director, built "meg, studio" and "keltie straith, chanel carousel" by
// hand (10 Dec). No AI: a handful of rules.
//   1. Open on the first photo, edge to edge.
//   2. Then a breather: one photo smaller, centred on the paper.
//   3. In the middle, a single edge to edge, then a group (a grid of four,
//      then a pair, by turns), so the photos keep changing size.
//   4. A pair of two tall photos stands side by side; any other pair stacks.
//   5. Every third single in the middle is a breather too, and two photos
//      left after a single go in as a pair.
//   6. Close on the last photo, edge to edge.
//   7. A photo is used once. A tall photo in a wide box is framed a little
//      high, where the face usually is.
import { SLIDE_LAYOUTS, layoutRects, slideBox } from './slide-layouts.js';
import { MAX_SLIDES } from './formats.js';
import { newFrame } from './templates.js';

const BY_KEY = Object.fromEntries(SLIDE_LAYOUTS.map((l) => [l.key, l]));
// The box a beat of each kind fills.
export const BEAT_LAYOUT = { full: 'full', pairTall: 'side-by-side', pairWide: 'two-stacked', grid: 'grid-4' };

// Whether a photo ({ width, height }) stands taller than it is wide. One
// with no size is taken as tall, as most portraits are.
export function isTall(photo) {
  const w = photo && Number(photo.width);
  const h = photo && Number(photo.height);
  if (!(w > 0) || !(h > 0)) return true;
  return h > w;
}

// The slides, as beats ({ kind, ids }), for photos in order. shapes:
// [{ id, tall }]. Repeats are dropped. With more photos than `most` slides
// can hold, the groups turn to grids, and what still won't fit is left out
// (its ids come back as `left`, to stay in the tray).
export function planBeats(shapes, most = MAX_SLIDES) {
  const seen = new Set();
  const list = (shapes || []).filter((s) => s && s.id && !seen.has(s.id) && seen.add(s.id));
  const room = Math.max(1, Math.floor(Number(most) || 0));
  const beats = [];
  const one = (kind, s) => beats.push({ kind, ids: [s.id] });
  if (!list.length) return { beats, left: [] };
  if (list.length <= 2 || room < 3) {
    list.slice(0, room).forEach((s) => one('full', s));
    return { beats, left: list.slice(room).map((s) => s.id) };
  }
  one('full', list[0]);
  one('breather', list[1]);
  const closer = list.length > 3 ? list[list.length - 1] : list[2];
  const middle = list.length > 3 ? list.slice(2, -1) : [];
  let single = true;
  let grids = true;
  let singles = 0;
  let i = 0;
  while (i < middle.length && beats.length < room - 1) {
    const rest = middle.length - i;
    const slidesLeft = room - 1 - beats.length;
    const crowded = rest >= slidesLeft * 2;
    // Two left on a single's turn, after a single: a pair, not two singles.
    const lastTwo = single && rest === 2 && beats[beats.length - 1].ids.length === 1;
    if (single && !crowded && !lastTwo) {
      singles += 1;
      one(singles % 3 === 0 ? 'breather' : 'full', middle[i]);
      i += 1;
    } else if (rest >= 4 && (grids || crowded)) {
      beats.push({ kind: 'grid', ids: middle.slice(i, i + 4).map((s) => s.id) });
      i += 4;
      grids = false;
    } else if (rest >= 2) {
      const pair = middle.slice(i, i + 2);
      beats.push({ kind: pair[0].tall && pair[1].tall ? 'pairTall' : 'pairWide', ids: pair.map((s) => s.id) });
      i += 2;
      grids = true;
    } else {
      one('full', middle[i]);
      i += 1;
    }
    single = !single;
  }
  one('full', closer);
  return { beats, left: middle.slice(i).map((s) => s.id) };
}

// Where a photo sits in its box: a tall photo in a box wider than itself is
// framed a little high; anything else in the middle.
export function aimFor(photo, box) {
  const w = photo && Number(photo.width);
  const h = photo && Number(photo.height);
  const shape = w > 0 && h > 0 ? h / w : 1.5;
  const boxShape = box.h / box.w;
  return { zoom: 1, cx: 0.5, cy: shape > boxShape * 1.1 ? 0.42 : 0.5, rot: 0 };
}

// The breather's box on slide i: 70% of the slide's width at the photo's
// own shape, no taller than 80% of the slide, centred.
export function breatherBox(p, i, photo) {
  const box = slideBox(p, i);
  const w0 = Number(photo && photo.width);
  const h0 = Number(photo && photo.height);
  const shape = w0 > 0 && h0 > 0 ? h0 / w0 : 1.5;
  let w = box.w * 0.7;
  let h = w * shape;
  if (h > box.h * 0.8) {
    h = box.h * 0.8;
    w = h / shape;
  }
  return { x: Math.round(box.x + (box.w - w) / 2), y: Math.round(box.y + (box.h - h) / 2), w: Math.round(w), h: Math.round(h) };
}

// The beats as a project's slides and frames, keeping its size, paper and
// border. photos: { id: { width, height } }. start: the slide the first
// beat goes on (0, or after the slides already there).
export function framesFor(p, beats, photos = {}, start = 0) {
  const frames = [];
  beats.forEach((b, n) => {
    const i = start + n;
    const boxes = b.kind === 'breather' ? [breatherBox(p, i, photos[b.ids[0]])] : layoutRects(p, i, BY_KEY[BEAT_LAYOUT[b.kind]]);
    boxes.forEach((r, k) => {
      const f = newFrame(r.x, r.y, r.w, r.h, b.ids[k] || null);
      if (f.photoId) f.crop = aimFor(photos[f.photoId], r);
      frames.push(f);
    });
  });
  return { slides: Math.max(1, start + beats.length), frames };
}

// A whole project laid out from its photo ids, in order: { project, left }.
export function autoLayout(p, ids, photos = {}, most = MAX_SLIDES) {
  const shapes = (ids || []).map((id) => ({ id, tall: isTall(photos[id]) }));
  const { beats, left } = planBeats(shapes, most);
  const { slides, frames } = framesFor({ ...p, slides: Math.max(1, beats.length) }, beats, photos);
  return { project: { ...p, slides, frames }, left };
}


// How many photos a post shows: each placed photo once, however many
// slides they share (a grid of four is four shots on one slide).
export function shotsIn(p) {
  const ids = ((p && p.frames) || []).map((f) => f && f.photoId).filter(Boolean);
  return new Set(ids).size;
}
