// For the brain: the choices Ref writes down for shakusky's brain (Starky's
// own AI on his Mac), each as one short line: the kind, what he did and a few
// plain words. Never a board's name, who it's for, a tag or a photo. The
// kinds and their switches are in data/shared/brain-notes.js (Options > For
// the brain); tell() hands a line over and never gets in the way: with the
// notes gone, or a line that can't be kept, Ref works the same.

const SIZES = { 'letter-portrait': 'Tall', 'wide-16x9': 'Wide', own: 'As imported' };
const EXPORTS = { images: 'Images', pdf: 'PDF' };
const plain = (v) => (typeof v === 'string' ? v.trim() : '');
const whole = (n) => (Number.isInteger(n) && n > 0 ? n : 0);

/** A page size in his words: Tall, Wide or As imported ('' for anything else). */
export function sizeName(shape) {
  return Object.hasOwn(SIZES, shape) ? SIZES[shape] : '';
}

/** A board just made: its style, with the page size, cover or not, and how many pages. Null without a style. */
export function newBoardLine({ style, shape, cover, pages } = {}) {
  const item = plain(style);
  if (!item) return null;
  return { kind: 'boards', action: 'add', item, context: { size: sizeName(shape), cover: cover === true, pages: whole(pages) } };
}

/** A layout picked for a page (added: for a new page). Null without the layout's name. */
export function layoutLine({ name, shape, added } = {}) {
  const item = plain(name);
  if (!item) return null;
  return { kind: 'layouts', action: added === true ? 'add' : 'pick', item, context: { size: sizeName(shape) } };
}

/** How a board was exported: Images or PDF, and how many pages. Null for anything else. */
export function exportLine(key, pages) {
  if (!Object.hasOwn(EXPORTS, key)) return null;
  return { kind: 'exports', action: 'pick', item: EXPORTS[key], context: { pages: whole(pages) } };
}

/** The notebook colour he picked. Null without its name. */
export function colorLine(name) {
  const item = plain(name);
  return item ? { kind: 'colors', action: 'pick', item } : null;
}

/** Hands one line to the brain's notes: → the line kept, or null (also with no line or no notes). Never throws. */
export function tell(line, notes = globalThis.DFBrainNotes) {
  try {
    return notes.note('ref', line.kind, line.action, line.item, line.context) || null;
  } catch (e) {
    return null;
  }
}
