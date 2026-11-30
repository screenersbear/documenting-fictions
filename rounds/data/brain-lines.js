// For the brain: the choices Rounds writes down for shakusky's brain
// (Starky's own AI on his Mac), each as one short line: the kind, what he did
// and a few plain words. Never who it was, what was said, a note or a
// promise's words. The kinds and their switches are in
// data/shared/brain-notes.js (Options > For the brain); tell() hands a line
// over and never gets in the way: with the notes gone, or a line that can't
// be kept, Rounds works the same.
import { KINDS, OTHER, OTHER_LOOK } from './kinds.js';
import { HOWS } from './done-notes.js';
import { MOST } from './today.js';

/** A kind of move by its name ("Check in", "Other"), or '' for one Rounds doesn't have. */
export function moveName(kind) {
  if (kind === OTHER) return OTHER_LOOK.name;
  return Object.hasOwn(KINDS, kind) ? KINDS[kind].name : '';
}

/** How a move was made ("Text", "In person"), or '' when he didn't say. */
export function howName(how) {
  return Object.hasOwn(HOWS, how) ? HOWS[how] : '';
}

/** A move done: its kind, how, whether it was the one due, and whether a promise was made or kept with it. Null for a kind it doesn't know. */
export function moveLine({ kind, how, due, promised, kept } = {}) {
  const item = moveName(kind);
  if (!item) return null;
  return { kind: 'moves', action: 'send', item, context: { how: howName(how), due: due === true, promised: promised === true, kept: kept === true } };
}

/** A due move put off with LATER: its kind. Null for a kind it doesn't know. */
export function laterLine(kind) {
  const item = moveName(kind);
  return item ? { kind: 'later', action: 'move', item } : null;
}

/** Moves a day, as he set it in Options. Null for a number Rounds wouldn't keep. */
export function paceLine(n) {
  if (!Number.isInteger(n) || n < 1 || n > MOST) return null;
  return { kind: 'pace', action: 'change', item: `${n} a day` };
}

/** Hands one line to the brain's notes: → the line kept, or null (also with no line or no notes). Never throws. */
export function tell(line, notes = globalThis.DFBrainNotes) {
  try {
    return notes.note('rounds', line.kind, line.action, line.item, line.context) || null;
  } catch (e) {
    return null;
  }
}
