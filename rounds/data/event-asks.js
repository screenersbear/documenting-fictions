// Met anyone new? (Starky, 6 Dec): after you shoot an event in The Eye,
// Today asks if you met anyone at it you want to add. ADD A PERSON, then
// ADD ANOTHER as many times as you like, or DONE, which puts it away. An
// event counts as shot once The Eye says it's captured (or later), or once
// its day has gone by while it was still on the calendar; it's asked about
// for two weeks after, so an event from yesterday is asked about too.
// Postponed and canceled ones aren't. What's been added and what's done is
// kept by shoot, in the synced setting 'eventAsks', so the phone and the
// Mac ask the same. Shoots in, cards out (no page, no saved data).
import { AFTER_SHOOT } from './eye-people.js';
import { isDay, addDays } from './dates.js';

export const ASK_DAYS = 14;
const OFF = ['rescheduled', 'canceled', 'prospect'];
const asText = (v) => (typeof v === 'string' ? v.trim() : '');

// The name the card calls an event by: its title, else its first talent's.
export function eventName(s) {
  const talent = ((s && s.talents) || []).map((t) => asText(t && t.name)).find(Boolean);
  return asText(s && s.title) || talent || 'the event';
}

// Has it been shot, by today?
function shot(s, today) {
  if (OFF.includes(s.status)) return false;
  if (AFTER_SHOOT.includes(s.status)) return s.date <= today;
  return s.date < today;
}

// The events to ask about, newest first: [{ shootId, name, date, added }].
// asked: { [shootId]: { added: number, done: boolean } }.
export function eventAsks(shoots, asked, today) {
  if (!isDay(today)) return [];
  const notes = asked && typeof asked === 'object' ? asked : {};
  const from = addDays(today, -ASK_DAYS);
  return (Array.isArray(shoots) ? shoots : [])
    .filter((s) => s && s.id && s.category === 'event' && isDay(s.date) && s.date >= from && shot(s, today) && !(notes[s.id] && notes[s.id].done))
    .sort((a, b) => b.date.localeCompare(a.date) || String(a.id).localeCompare(String(b.id)))
    .map((s) => ({ shootId: s.id, name: eventName(s), date: s.date, added: Math.max(0, Number(notes[s.id] && notes[s.id].added) || 0) }));
}

// One more person added from an event's card.
export function noteAdded(asked, shootId) {
  const notes = asked && typeof asked === 'object' ? asked : {};
  const was = notes[shootId] || {};
  return { ...notes, [shootId]: { ...was, added: Math.max(0, Number(was.added) || 0) + 1, done: !!was.done } };
}

// The card put away.
export function noteDone(asked, shootId) {
  const notes = asked && typeof asked === 'object' ? asked : {};
  const was = notes[shootId] || {};
  return { ...notes, [shootId]: { added: Math.max(0, Number(was.added) || 0), done: true } };
}

// The card's words.
export function askWords(item) {
  const n = item.added;
  return {
    title: `Met anyone new at ${item.name}?`,
    line: n ? `${n === 1 ? '1 person' : `${n} people`} added so far. Anyone else?` : 'Add the people you met there, one at a time.',
    main: n ? 'Add another' : 'Add a person',
    where: `Met at ${item.name}`,
  };
}
