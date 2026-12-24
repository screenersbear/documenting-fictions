// The words said while photos come into a layout and once they're in, and
// what a new layout has room for.
import { DEFAULT_RATIO, pageWord } from './formats.js';

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));
const photos = (n) => (n === 1 ? 'One photo' : `${n} photos`);

// While they come in: i is how many are in already, n how many there are.
export function bringingWords(i, n) {
  const all = whole(n);
  return all <= 1 ? 'Bringing in your photo' : `Bringing in ${Math.min(whole(i) + 1, all)} of ${all}`;
}

export function failedWords(n) {
  const failed = whole(n);
  if (!failed) return '';
  return `${failed === 1 ? 'One file' : `${failed} files`} could not be opened. JPEG, PNG and MP4 work everywhere.`;
}

// Once they're in. added: how many came in; placed: how many of those are
// in boxes (the rest wait in the tray); failed: how many files didn't open.
export function addedWords({ added, placed, failed } = {}) {
  const n = whole(added);
  const boxed = Math.min(whole(placed), n);
  const tray = n - boxed;
  let said = '';
  if (n && !tray) said = `${photos(n)} added.`;
  else if (n && !boxed) said = `${photos(n)} added to the tray.`;
  else if (n) said = `${photos(n)} added: ${boxed} in ${boxed === 1 ? 'a box' : 'boxes'}, ${tray} in the tray.`;
  return [said, failedWords(failed)].filter(Boolean).join(' ');
}

// What a layout has room for: "3 slides, 3 boxes."
export function roomWords(layout) {
  const p = { ratio: DEFAULT_RATIO, ...layout };
  const slides = Math.max(1, whole(p.slides));
  const boxes = (p.frames || []).length;
  return `${slides} ${pageWord(p, slides !== 1)}, ${boxes || 'no'} ${boxes === 1 ? 'box' : 'boxes'}.`;
}
