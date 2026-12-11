// A yes to a shoot, planned (Starky, 11 Dec: "we don't need a thanks for the
// yes. usually that means now we've moved on to the planning stage"). Their
// 'yes' move is Plan the mood board (data/kinds.js): SET THE DATE does it with
// a promise of the mood board by that day (on Promises and, when it's due,
// on Today); NO MOOD BOARD does it with nothing more. Its line keeps which
// (board: the day, or 'none'). Undo is the one sheet's (data/one-move-store.js
// undoOneMove): they go back as they were, promise and all.
import { logMove } from './db.js';
import { doMove } from './moves.js';
import { changeSaved } from './promise-store.js';
import { withMovePromise } from './move-promise.js';
import { dayOf, addDays, isDay, longDay } from './dates.js';
import { uuid } from '../components/util.js';

export const BOARD_WHAT = 'Mood board';
export const BOARD_GAP = 7; // days: the date offered at first
// The deadline as picked: a day from today on, else a week from today.
export const boardDay = (value, today) => (isDay(value) && value >= today ? value : addDays(today, BOARD_GAP));
// The toast once it's planned.
export const boardWords = (due) => (isDay(due) ? `Mood board due ${longDay(due)}.` : 'Done. No mood board this time.');

// due: the deadline (a day), or '' for no mood board. Gives back what Undo needs.
export async function planBoard(person, due) {
  const set = isDay(due);
  const done = await doMove(person);
  const line = { ...done.line, board: set ? due : 'none' };
  await logMove(line);
  if (set) await changeSaved(person.id, (p) => withMovePromise(p, line.id, { what: BOARD_WHAT, mine: true, due }, () => `pr-${uuid()}`, dayOf()));
  return { ...done, line };
}
