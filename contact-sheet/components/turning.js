// Turning a photo inside its box by any amount: two fingers twisting it, and
// the Tilt slider (Starky, 30 Dec).
import { placement, clampedCrop, clampZoom, coverScale, turnOf } from './placement.js';

// Fingers always twist a little while they pinch, so the photo starts to turn
// only once they've twisted this far, in degrees.
export const TWIST_SLACK = 8;
// This close to straight, a twisted photo catches there.
export const LEVEL_CATCH = 2.5;
// Pinched smaller than this, a twisted photo is meant to leave its box's edges.
const LET_GO = 0.9;

// A turn from 0 up to 360, to a tenth of a degree.
const tidy = (rot) => (Math.round((((rot % 360) + 360) % 360) * 10) / 10) % 360;

// How far a turn is from its nearest quarter turn, -45 to 45.
export function tiltOf(rot) {
  const t = tidy(rot);
  return Math.round((t - Math.round(t / 90) * 90) * 10) / 10;
}

// The same quarter turn with another tilt.
export function withTilt(rot, tilt) {
  return tidy(rot - tiltOf(rot) + tilt);
}

// How far the line from finger a to finger b has turned between two moments,
// the short way round, in degrees (clockwise is more).
export function twistBetween(a0, b0, a1, b1) {
  const way = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const d = ((way(a1, b1) - way(a0, b0)) * 180) / Math.PI;
  return d - 360 * Math.round(d / 360);
}

// The photo's turn after the fingers have twisted this far.
export function twistedTurn(rot0, twist) {
  if (Math.abs(twist) <= TWIST_SLACK) return rot0;
  const rot = tidy(rot0 + twist - Math.sign(twist) * TWIST_SLACK);
  return Math.abs(tiltOf(rot)) <= LEVEL_CATCH ? withTilt(rot, 0) : rot;
}

// The crop at a new turn and zoom, with the point of the photo that was at
// `from` now at `to` (both in the box's units, from its middle).
function movedCrop(frame, photo, crop0, rot, zoom, from, to) {
  const was = placement({ ...frame, crop: crop0 }, photo);
  const { c, s } = turnOf(rot - was.rot);
  const x = was.px + from.x / was.s;
  const y = was.py + from.y / was.s;
  const crop = { ...crop0, rot, zoom: clampZoom({ ...frame, crop: { ...crop0, rot } }, photo, zoom) };
  const now = placement({ ...frame, crop }, photo);
  crop.cx = (c * x - s * y - to.x / now.s) / now.rw + 0.5;
  crop.cy = (s * x + c * y - to.y / now.s) / now.rh + 0.5;
  return clampedCrop({ ...frame, crop }, photo);
}

// The zoom that keeps the photo the size it is at another turn (zoom counts
// from covering the box, and a tilted photo has to be bigger to cover it).
function sameSize(frame, photo, crop0, rot) {
  const cover = (r) => coverScale({ ...frame, crop: { ...crop0, rot: r } }, photo);
  return ((crop0.zoom || 1) * cover(crop0.rot || 0)) / cover(rot);
}

// Two fingers on the photo: it turns, grows and moves with them. One that
// filled its box keeps filling it as it turns, unless it's pinched smaller.
export function pinchedCrop(frame, photo, crop0, { rot, grow, from, to }) {
  let zoom = sameSize(frame, photo, crop0, rot) * grow;
  if (rot !== (crop0.rot || 0) && (crop0.zoom || 1) >= 1 && grow > LET_GO) zoom = Math.max(1, zoom);
  return movedCrop(frame, photo, crop0, rot, zoom, from, to);
}

// The Tilt slider: turns about the middle of the box. A photo that fills its
// box goes on filling it just as much; a smaller one keeps its size.
export function tiltedCrop(frame, photo, crop0, tilt) {
  const rot = withTilt(crop0.rot || 0, tilt);
  const zoom = (crop0.zoom || 1) >= 1 ? crop0.zoom || 1 : sameSize(frame, photo, crop0, rot);
  const middle = { x: 0, y: 0 };
  return movedCrop(frame, photo, crop0, rot, zoom, middle, middle);
}
