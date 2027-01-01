// The tray's photos come a part at a time (1 Jan): with his references in,
// All is over 5,000 photos, too many to draw at once on a phone. Only numbers
// and lists (unit tested: tests/unit/ref/tray-parts.test.mjs).
export const PART = 120; // photos drawn at a time

// How many to have drawn: what's asked for, in whole parts (at least one),
// never more than there are.
export function partsFor(total, want = 0) {
  const n = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const w = Number.isFinite(want) ? Math.max(1, want) : 1;
  return Math.min(n, Math.ceil(w / PART) * PART);
}

// True when two lists are the same photos in the same order.
export function samePhotos(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((p, i) => !!p && !!b[i] && p.id === b[i].id);
}
