// Each time Ref opens (Starky, 4 Dec): "Anything new from your photos?", then
// a batch picked, tagged right away, and Add another batch. These are the
// choices and the words; the sheets are in components/new-batch.js (unit
// tested: tests/unit/ref/new-batch.test.mjs).

export const ASK_KEY = 'ref-ask-new-photos'; // 'off' when turned off in the ask or in Options

// On unless it was turned off (or the store can't be read: then it stays quiet).
export function askOn(store) {
  try { return !!store && store.getItem(ASK_KEY) !== 'off'; } catch { return false; }
}

// Turns the ask on or off. False when the store can't be written.
export function setAsk(store, on) {
  try {
    if (on) store.removeItem(ASK_KEY); else store.setItem(ASK_KEY, 'off');
    return true;
  } catch { return false; }
}

// Whether to ask as the notebook opens (app.js asks once each time Ref opens): never over
// the first visit's cards, never when another notebook sent it somewhere
// (a board, a client, a shoot), never over another sheet, never on the shut book.
export function shouldAsk({ on, firstVisit, handedOff, sheetOpen, hash }) {
  if (!on || firstVisit || handedOff || sheetOpen) return false;
  const h = (hash || '#/').replace(/^#/, '') || '/';
  return h === '/boards' || h === '/folders' || h.startsWith('/folder/');
}

// The newest few photos already in Ref, for the strip in the ask.
export function newestFirst(photos, n = 8) {
  const list = Array.isArray(photos) ? photos.filter((p) => p && typeof p.createdAt === 'string') : [];
  const k = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, k);
}

const plural = (n) => `${n} ${n === 1 ? 'photo' : 'photos'}`;

// Names in a short list: "A", "A and B", "A, B and C".
export function nameList(names) {
  const list = (Array.isArray(names) ? names : []).map((s) => String(s ?? '').trim()).filter(Boolean);
  if (list.length < 2) return list[0] || '';
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

// Where a batch went, said once it's in: "12 photos tagged Portraits and Golden hour."
export function batchWords(added, tagNames, failed = 0) {
  const n = Number.isFinite(added) && added > 0 ? Math.floor(added) : 0;
  const bad = Number.isFinite(failed) && failed > 0 ? Math.floor(failed) : 0;
  const missed = bad ? ` ${bad} could not be read.` : '';
  if (!n) return `Nothing came in.${missed}`;
  const tags = nameList(tagNames);
  return `${plural(n)} ${tags ? `tagged ${tags}` : 'in Incoming, not tagged yet'}.${missed}`;
}

// The names of the tags a batch went into, in the order of the list of tags.
export function tagsOfBatch(photos, folders) {
  const ids = new Set((Array.isArray(photos) ? photos : []).flatMap((p) => (p && Array.isArray(p.folderIds) ? p.folderIds : [])));
  return (Array.isArray(folders) ? folders : []).filter((f) => f && ids.has(f.id)).map((f) => f.name);
}

// The ask's line: how many are in Ref already.
export function askLine(count) {
  const n = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  if (!n) return 'Pick a batch from your photos and tag it as it comes in. Then add another batch for the next tag.';
  return `${n.toLocaleString('en-US')} ${n === 1 ? 'photo' : 'photos'} in Ref so far. Pick a batch from your photos and tag it as it comes in. Then add another batch for the next tag.`;
}
