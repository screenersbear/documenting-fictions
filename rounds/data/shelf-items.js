// What Rounds tells the list is pending (round 2, list/): the cards that
// come up each day, so the list has them on a day with cards even before
// Rounds is opened that day. Today's are the cards still to do; each day
// after, the cards it would bring if nothing changed. Written with
// DFWaiting.publishWaiting (the shared files' data/waiting.js); the list
// shows today's. Each opens that person's move sheet.
import { pickFor, waiting } from './today.js';
import { addDays } from './dates.js';
import { moveName } from './kinds.js';

export const DAYS_AHEAD = 14;

// [{ title (who), line (the move), from, until (that day), params (their move) }].
export function shelfItems(people, saved, today, perDay, week, days = DAYS_AHEAD) {
  const byId = new Map(people.map((p) => [p.id, p]));
  const items = [];
  for (let n = 0; n < days; n++) {
    const day = addDays(today, n);
    const pick = pickFor(people, n === 0 ? saved : null, day, perDay, week);
    for (const id of waiting(pick)) {
      const p = byId.get(id);
      items.push({ title: p.name, line: moveName(p.next), from: day, until: day, params: { person: id, move: 1 } });
    }
  }
  return items;
}
