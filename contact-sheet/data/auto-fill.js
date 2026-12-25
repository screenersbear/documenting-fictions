// Auto fill: the photos in a layout's tray laid out for it, the way Moebius
// lays a carousel out (auto-layout.js), at a tap (Starky, 10 Dec). It never
// moves or covers a photo already in a box. A layout with no photos in its
// boxes yet is laid out from the start; any other gets new pages after its
// last one, and its own pages stay exactly as they were.
import { isEmpty } from './sync-shape.js';
import { MAX_SLIDES, pageWord } from './formats.js';
import { isTall, planBeats, framesFor, autoLayout } from './auto-layout.js';

// The photos in the tray: in the layout, not in a box, in the order added.
export function trayIds(p) {
  const used = new Set(((p && p.frames) || []).map((f) => f && f.photoId).filter(Boolean));
  return [...new Set((p && p.photoIds) || [])].filter((id) => id && !used.has(id));
}

// Whether no box has a photo in it yet, or one on its way.
export const nothingPlaced = (p) => !((p && p.frames) || []).some((f) => f && !isEmpty(f));

// The layout with its tray laid out: { project, placed, left }. placed:
// how many photos went into boxes; left: the ids still in the tray (more
// than the pages allowed can hold). With nothing in the tray, or no room
// for another page, the layout comes back as it was, placed 0.
export function autoFill(p, photos = {}, most = MAX_SLIDES) {
  const ids = trayIds(p);
  if (!ids.length) return { project: p, placed: 0, left: [] };
  if (nothingPlaced(p)) {
    const { project, left } = autoLayout(p, ids, photos, most);
    return { project, placed: ids.length - left.length, left };
  }
  const start = Math.max(1, Math.floor(Number(p.slides) || 1));
  const room = Math.floor(Number(most) || 0) - start;
  if (room < 1) return { project: p, placed: 0, left: ids };
  const { beats, left } = planBeats(ids.map((id) => ({ id, tall: isTall(photos[id]) })), room);
  const slides = start + beats.length;
  const { frames } = framesFor({ ...p, slides }, beats, photos, start);
  return { project: { ...p, slides, frames: [...p.frames, ...frames] }, placed: ids.length - left.length, left };
}

// The line under Auto fill in a menu, for n photos in the tray.
export function autoFillDetail(p, n) {
  const count = Math.max(0, Math.floor(Number(n) || 0));
  const what = count === 1 ? 'The photo' : `The ${count} photos`;
  const where = nothingPlaced(p) ? 'laid out' : `laid out on new ${pageWord(p, true)} at the end`;
  return `${what} in the tray ${where}: a big opener, a smaller breather, pairs and grids, a big close.`;
}
