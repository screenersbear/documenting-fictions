// Ref's sections, in the order the section bar shows them (Starky, 7 Dec:
// INCOMING added, where boards asked for by the other notebooks come in, so
// Mood boards holds only the boards themselves). Which section a route is
// in, and where a section (or the shelf's ?at=) opens. Only words and
// lists (unit tested: tests/unit/ref/sections.test.mjs).
export const SECTIONS = [
  { key: 'boards', name: 'Mood boards', href: '#/boards' },
  { key: 'incoming', name: 'Incoming', href: '#/incoming' },
  { key: 'tags', name: 'Tags', href: '#/folders' },
];

// The section a route ('/boards', '/folder/x', ...) is in: its place in
// SECTIONS, or -1 for none (a board, New board, the shut notebook).
export function sectionOf(route) {
  const r = String(route ?? '');
  if (r === '/boards') return 0;
  if (r === '/incoming') return 1;
  if (r === '/folders' || r.startsWith('/folder/')) return 2;
  return -1;
}

// Where a section opens, by its key ('tags', 'incoming'): Mood boards for
// any other.
export function hrefFor(key) {
  const s = SECTIONS.find((x) => x.key === key);
  return s ? s.href : SECTIONS[0].href;
}
