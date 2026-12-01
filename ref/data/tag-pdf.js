// A PDF of a whole tag (Starky, 1 Dec): which photos go in once any are
// taken out, how big each page is, and the words on the sheet that asks.
// pages/tag-pdf.js draws it.
import { slug } from '../components/util.js';

/** Each page's long side, in points: 11 inches, a page of US Letter. */
export const LONG_SIDE = 792;

/** The photos left in, in their order. photos: [{ id }]; out: a Set of the ids taken out. */
export function keptPhotos(photos, out) {
  if (!Array.isArray(photos)) return [];
  const gone = out instanceof Set ? out : new Set();
  return photos.filter((p) => p && !gone.has(p.id));
}

/** A new Set of the ids taken out, with id put back if it was out, or taken out if it was in. */
export function flipOut(out, id) {
  const next = new Set(out instanceof Set ? out : []);
  if (next.has(id)) next.delete(id); else next.add(id);
  return next;
}

/** A photo's page, in points: the photo's shape with its long side LONG_SIDE. Null for a size that isn't one. */
export function pagePoints(pxW, pxH, long = LONG_SIDE) {
  if (!(pxW > 0) || !(pxH > 0) || !Number.isFinite(pxW) || !Number.isFinite(pxH)) return null;
  const k = long / Math.max(pxW, pxH);
  return { w: Math.round(pxW * k * 100) / 100, h: Math.round(pxH * k * 100) / 100 };
}

/** What goes in: "All 14 photos", "12 of 14 photos", "Nothing left in". */
export function keptWords(kept, total) {
  if (!Number.isInteger(kept) || kept < 1) return 'Nothing left in';
  if (kept >= total) return kept === 1 ? '1 photo' : `All ${kept} photos`;
  return `${kept} of ${total} photos`; // total is 2 or more here
}

/** The file's name, from the tag's: "Beach day" is beach-day.pdf. */
export const pdfName = (tagName) => `${slug(tagName)}.pdf`;
