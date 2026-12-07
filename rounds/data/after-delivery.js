// Follow up on the photos (Starky, 7 Dec: "when you finish a shoot and add
// final photos ... the talent should also be sent to rounds. have a follow up
// after delivering images"). When a shoot in The Eye is Delivered, its
// talent get one move, FOLLOW UP ON THE PHOTOS, three days after the
// delivery: how they like them, and plan the next one. It stands in for
// the move they had next, which comes back once it's done (data/plan.js
// afterDone); a thank-you still waiting is folded into it. With nothing to
// come back to, their group's usual moves carry on: that's them back in the
// system. Once per shoot; a delivery Rounds sees more than LATE days after
// it happened is passed by (so old shoots don't all ask at once). Talent who
// aren't in Rounds yet come in first (data/eye-people.js). Rounds only reads
// The Eye's shoots.
import { move } from './plan.js';
import { findMatch } from './match.js';
import { shootPeople } from './eye-people.js';
import { isDay, addDays, daysBetween } from './dates.js';

export const LATE = 14; // days after the delivery it can still come
export const AFTER = 3; // days after the delivery it's due

// The day a shoot was delivered ('' when it isn't, or doesn't say when).
export function deliveredDay(shoot) {
  if (!shoot || shoot.status !== 'delivered' || typeof shoot.deliveredAt !== 'string') return '';
  const d = new Date(shoot.deliveredAt);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// The delivered shoots not seen yet, delivered up to LATE days ago (and
// not after today), oldest first.
export function deliveriesDue(shoots, today, seen = []) {
  return (shoots || [])
    .filter((s) => s && s.id && !seen.includes(s.id))
    .map((s) => ({ s, day: deliveredDay(s) }))
    .filter(({ day }) => isDay(day) && daysBetween(day, today) >= 0 && daysBetween(day, today) <= LATE)
    .sort((a, b) => a.day.localeCompare(b.day));
}

// The person with Follow up on the photos next, due AFTER days after the
// delivery. A thank-you waiting is folded in; another of these gives back
// what it stood in for; any other move comes back after it.
export function followUpPhotos(person, shoot, day) {
  const had = person.next;
  const then = !had || had.kind === 'thanks' ? null : had.kind === 'delivered' ? had.then || null : had;
  const title = String(shoot.title ?? '').trim();
  return { ...person, next: { ...move('delivered', addDays(day, AFTER)), shootId: shoot.id, ...(title ? { shoot: title } : {}), ...(then ? { then } : {}) } };
}

// The deliveries due, taken: { changed (each person once, as they are after
// every shoot), seen (seen, with the shoots taken) }. Only the shoot's
// talent; anyone let go is left alone.
export function takeDeliveries(people, shoots, today, seen = []) {
  const now = new Map(people.map((p) => [p.id, p]));
  const changed = new Map();
  const due = deliveriesDue(shoots, today, seen);
  for (const { s, day } of due) {
    for (const sp of shootPeople(s).filter((x) => x.role === 'Talent')) {
      const p = findMatch([...now.values()], sp);
      if (!p || p.letGo || (p.next && p.next.kind === 'delivered' && p.next.shootId === s.id)) continue; // on the shoot twice
      const q = followUpPhotos(p, s, day);
      now.set(p.id, q);
      changed.set(p.id, q);
    }
  }
  return { changed: [...changed.values()], seen: [...seen, ...due.map(({ s }) => s.id)] };
}
