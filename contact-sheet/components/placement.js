// Photo placement: where a photo sits in its frame, zoomed, moved and turned,
// the same maths for the screen and the export.
import { clamp } from './util.js';

// ---------- Photo placement ----------

// Zoom 1 is the smallest that covers the frame. Below it the photo can
// shrink, leaving the background around it (Starky, 11 Dec: "zoom out
// enough where they can leave white space"), down to MIN_FIT of the size
// that shows all of it inside the frame.
export const MIN_FIT = 0.5;
export const MAX_ZOOM = 8;

// The turned photo's width and height.
function turnedSize(frame, photo) {
  const turned = (frame.crop.rot || 0) % 180 !== 0;
  return turned ? [photo.height, photo.width] : [photo.width, photo.height];
}

// The smallest zoom the photo can have in this frame.
export function minZoom(frame, photo) {
  const [rw, rh] = turnedSize(frame, photo);
  const cover = Math.max(frame.w / rw, frame.h / rh);
  const inside = Math.min(frame.w / rw, frame.h / rh);
  return (inside / cover) * MIN_FIT;
}

// A zoom kept between minZoom and MAX_ZOOM.
export function clampZoom(frame, photo, zoom) {
  return clamp(zoom, minZoom(frame, photo), MAX_ZOOM);
}

// How a photo sits in its frame. cx, cy is the point of the turned photo
// that sits at the frame's centre, as fractions of its width and height.
// Bigger than the frame, the photo can't show an edge inside it; smaller,
// it can't go past the frame's edge.
// Returns s (frame units per photo pixel) and px, py (that point, in photo
// pixels from the photo's centre).
export function placement(frame, photo) {
  const rot = frame.crop.rot || 0;
  const [rw, rh] = turnedSize(frame, photo);
  const s = Math.max(frame.w / rw, frame.h / rh) * Math.max(minZoom(frame, photo), frame.crop.zoom || 1);
  const hx = frame.w / (2 * s) / rw;
  const hy = frame.h / (2 * s) / rh;
  const cx = clamp(frame.crop.cx, Math.min(hx, 1 - hx), Math.max(hx, 1 - hx));
  const cy = clamp(frame.crop.cy, Math.min(hy, 1 - hy), Math.max(hy, 1 - hy));
  return { s, rw, rh, cx, cy, rot, px: (cx - 0.5) * rw, py: (cy - 0.5) * rh };
}

// The crop with its centre pulled back inside the photo.
export function clampedCrop(frame, photo) {
  const pl = placement(frame, photo);
  return { ...frame.crop, cx: pl.cx, cy: pl.cy };
}

// Draws a frame's photo on a 2D canvas whose units are export pixels.
// `src` is any image of the same shape as the photo (the original, or a
// smaller copy of it).
export function drawPhoto(ctx, frame, photo, src) {
  const pl = placement(frame, photo);
  ctx.translate(frame.x + frame.w / 2, frame.y + frame.h / 2);
  ctx.scale(pl.s, pl.s);
  ctx.translate(-pl.px, -pl.py);
  ctx.rotate((pl.rot * Math.PI) / 180);
  ctx.drawImage(src, -photo.width / 2, -photo.height / 2, photo.width, photo.height);
}

// A frame with its edges moved to whole pixels at `scale` pixels per unit
// (counted from x = `from`), so photos that touch leave no pale hairline.
export function wholePixels(f, scale, from = 0) {
  const px = (v) => Math.round(v * scale) / scale;
  const x = from + px(f.x - from);
  const y = px(f.y);
  return { ...f, x, y, w: from + px(f.x + f.w - from) - x, h: px(f.y + f.h) - y };
}

// The same placement as a CSS transform, for an <img> of size sw x sh
// inside a frame drawn at z screen pixels per export pixel.
export function cssTransform(frame, photo, sw, z) {
  const pl = placement(frame, photo);
  const k = photo.width / sw;
  return (
    `translate(${(frame.w * z) / 2}px,${(frame.h * z) / 2}px) scale(${pl.s * z}) ` +
    `translate(${-pl.px}px,${-pl.py}px) rotate(${pl.rot}deg) ` +
    `translate(${-photo.width / 2}px,${-photo.height / 2}px) scale(${k})`
  );
}

// Turning the photo a quarter clockwise keeps the same part of it centred.
export function rotatedCrop(crop) {
  return { ...crop, rot: ((crop.rot || 0) + 90) % 360, cx: 1 - crop.cy, cy: crop.cx };
}
