// Folding a part of Tags shut for a while (Starky, 7 Dec: "nest my photos
// and your tags for a bit"): tap a part's heading and its rows tuck under
// it; tap again and they're back. Which parts are folded is kept on this
// phone (localStorage), by the part's key. Unit tested:
// tests/unit/ref/folds.test.mjs.
export const FOLDS_KEY = 'ref-folded';
export const PARTS = ['photos', 'mine', 'found'];

// The folded parts, as saved (only known keys, once each).
export function readFolds(store = globalThis.localStorage) {
  try {
    const v = JSON.parse(store.getItem(FOLDS_KEY));
    return Array.isArray(v) ? PARTS.filter((k) => v.includes(k)) : [];
  } catch { return []; }
}

// The list with that part folded if it was open, or opened if it was folded.
export function toggled(folds, key) {
  const list = Array.isArray(folds) ? folds : [];
  if (!PARTS.includes(key)) return PARTS.filter((k) => list.includes(k));
  const on = list.includes(key);
  return PARTS.filter((k) => (k === key ? !on : list.includes(k)));
}

// Folds or opens a part and keeps it; gives the folded parts now.
export function toggleFold(key, store = globalThis.localStorage) {
  const next = toggled(readFolds(store), key);
  try { store.setItem(FOLDS_KEY, JSON.stringify(next)); } catch {}
  return next;
}

// Past shoots on Mood boards (data/past-boards.js) starts folded shut, so
// what's kept is that it's open.
export const PAST_KEY = 'ref-past-open';
const isOpen = (key, store) => { try { return store.getItem(key) === '1'; } catch { return false; } };
export const pastOpen = (store = globalThis.localStorage) => isOpen(PAST_KEY, store);

// Opens or folds Past shoots and keeps it; true when it's open now.
function flip(key, store) {
  const open = !isOpen(key, store);
  try { store.setItem(key, open ? '1' : '0'); } catch {}
  return open;
}
export const togglePast = (store = globalThis.localStorage) => flip(PAST_KEY, store);

// Canceled in Incoming (data/shoot-off.js) starts folded shut too.
export const CANCELED_KEY = 'ref-canceled-open';
export const canceledOpen = (store = globalThis.localStorage) => isOpen(CANCELED_KEY, store);
export const toggleCanceled = (store = globalThis.localStorage) => flip(CANCELED_KEY, store);
