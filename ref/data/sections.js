// Ref's sections, in the order the section bar shows them (Starky, 7 Dec:
// INCOMING added, where boards asked for by the other notebooks come in, so
// Mood boards holds only the boards themselves; first in the bar since
// later that day). IDEAS last (Starky, 10 Dec): shots he wants to try, each
// with its photos. Ref opens at Incoming (Starky, 23 Dec; Mood boards until
// then). Which section a route is in, and where a section (or the shelf's
// ?at=) opens. Only words and lists (unit tested: tests/unit/ref/sections.test.mjs).
export const SECTIONS = [
  { key: 'incoming', name: 'Incoming', href: '#/incoming' },
  { key: 'boards', name: 'Mood boards', href: '#/boards' },
  { key: 'tags', name: 'Tags', href: '#/folders' },
  { key: 'ideas', name: 'Ideas', href: '#/ideas' },
];

// The section a route ('/boards', '/folder/x', ...) is in: its place in
// SECTIONS, or -1 for none (a board, New board, the shut notebook). An
// idea's own page is in Ideas, and so is Where I want to be (18 Dec).
export function sectionOf(route) {
  const r = String(route ?? '');
  if (r === '/incoming') return 0;
  if (r === '/boards') return 1;
  if (r === '/folders' || r.startsWith('/folder/')) return 2;
  if (r === '/ideas' || r.startsWith('/idea/') || r === '/where') return 3;
  return -1;
}

// Where a section opens, by its key ('tags', 'incoming', 'ideas', or the
// shelf's 'where' for Where I want to be): Incoming, the first, for any other.
export function hrefFor(key) {
  if (key === 'where') return '#/where';
  const s = SECTIONS.find((x) => x.key === key) || SECTIONS[0];
  return s.href;
}
