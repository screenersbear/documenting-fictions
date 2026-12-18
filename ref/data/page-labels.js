// What a board page is for (Starky, 18 Dec): Story, Styling, Makeup, Hair
// or Location, picked as the page is added (or later, from More), or none.
// Ref can't read pictures, so all it knows is the labels he taps. From them
// the Ready to send? check says what the board covers and what it doesn't;
// the story can count from the shoot's elevator pitch. Plain functions, unit
// tested (tests/unit/ref/page-labels.test.mjs).

export const PAGE_LABELS = [
  { id: 'story', name: 'Story' },
  { id: 'styling', name: 'Styling' },
  { id: 'makeup', name: 'Makeup' },
  { id: 'hair', name: 'Hair' },
  { id: 'location', name: 'Location' },
];

// The label's own entry, or null for none (or one this Ref doesn't know).
export const labelById = (id) => PAGE_LABELS.find((l) => l.id === id) || null;
export const labelOf = (page) => (page ? labelById(page.label) : null);

// A page with this label, or with none ('' or an unknown one takes it off).
export function withLabel(page, id) {
  const out = { ...page };
  if (labelById(id)) out.label = id;
  else delete out.label;
  return out;
}

// What the board covers, label by label, in the list's order:
// [{ id, name, pages: [page numbers from 1], pitch }]. The story counts from
// the shoot's pitch too ('' for none), even with no story page.
export function boardCover(board, pitch = '') {
  const pages = Array.isArray(board && board.pages) ? board.pages : [];
  const words = typeof pitch === 'string' ? pitch.trim() : '';
  return PAGE_LABELS.map((l) => ({
    id: l.id,
    name: l.name,
    pages: pages.map((p, i) => (labelOf(p) === l ? i + 1 : 0)).filter(Boolean),
    pitch: l.id === 'story' ? words : '',
  }));
}

// Covered: a page with the label, or (for the story) a pitch.
export const isCovered = (c) => c.pages.length > 0 || !!c.pitch;
export const missingFrom = (cover) => cover.filter((c) => !isCovered(c));

// Where it is, in a few words: "Page 3", "Pages 2 and 5", "Pages 1, 2 and 4",
// or the pitch when there's no page for it.
export function whereWords(c) {
  const n = c.pages;
  if (!n.length) return c.pitch ? `From the pitch: ${c.pitch}` : '';
  if (n.length === 1) return `Page ${n[0]}`;
  return `Pages ${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
}

// Before Export, the check comes up only on a board that uses labels (a page
// has one) and still misses something: a board that never picked any is
// exported straight away, as it always was. From More it shows any time.
export function asksBeforeExport(cover) {
  const list = Array.isArray(cover) ? cover : [];
  return list.some((c) => c.pages.length > 0) && missingFrom(list).length > 0;
}
