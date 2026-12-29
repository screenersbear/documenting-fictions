// The space between the photos of a grid: None, Thin or Wide (Starky, 29 Dec:
// "there has to be templates for all sizes that have no gaps inbetween spaces
// or thinner ones"). The last one picked is kept on this device, for the New
// layout guide and the editor's grids alike.
const KEY = 'layouts-gap';

// size: in slide units (a slide is 1080 wide).
export const GAPS = [
  { key: 'none', name: 'None', size: 0 },
  { key: 'thin', name: 'Thin', size: 12 },
  { key: 'wide', name: 'Wide', size: 60 },
];
export const DEFAULT_GAP = 'thin';

// The gap with this key; anything else is the default one.
export const gapOf = (key) => GAPS.find((g) => g.key === key) || GAPS.find((g) => g.key === DEFAULT_GAP);

export function lastGap() {
  try {
    return gapOf(localStorage.getItem(KEY)).key;
  } catch {
    return DEFAULT_GAP; // storage blocked
  }
}

export function keepGap(key) {
  try {
    localStorage.setItem(KEY, gapOf(key).key);
  } catch { /* storage blocked: Thin again next time */ }
}
