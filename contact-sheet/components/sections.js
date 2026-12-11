// Layouts' two sections (Starky, 6 Dec): INCOMING, the posts made from a
// shoot's finals in The Eye, and LAYOUTS, every layout you've made. Incoming
// is on the left (Starky, 10 Dec). Which one an address is, and where a
// swipe or an arrow key goes from each.
export const SECTIONS = [
  { key: 'incoming', name: 'Incoming', hash: '#/incoming' },
  { key: 'layouts', name: 'Layouts', hash: '#/contents' },
];

// '/incoming' is Incoming; the home page's other addresses are Layouts.
export function sectionOfHash(h) {
  return h === '/incoming' ? 'incoming' : 'layouts';
}

// The address a swipe goes to: dir 1 is on (a swipe left), -1 back (a swipe
// right). Back from the first section (Incoming) shuts the notebook ('#/');
// on from the last (Layouts) goes nowhere (null).
export function stepFrom(key, dir) {
  const at = SECTIONS.findIndex((s) => s.key === key);
  if (at < 0 || !dir) return null;
  const next = at + Math.sign(dir);
  if (next < 0) return '#/';
  return SECTIONS[next] ? SECTIONS[next].hash : null;
}
