// A board for someone (round 2, connect/10 and 11). New board's WHO IT'S
// FOR picks a person from the one list of people; their latest Lessons for
// next time from The Eye's reflections come with them (a shoot kept to
// itself is left out), and, when they have a shoot coming, the latest from
// another shoot of that kind too: NEXT TIME, FROM THE EYE, shown on New
// board's first step to keep in mind, never put on the board (Starky, 21
// Nov). The board goes on their next shoot in The Eye; with none yet it
// waits on them (data/board-for.js). Plain functions, no storage: The Eye's
// shoots as it keeps them, and on(shoot), the ids of the people on it.
import { dayWords } from './client-board.js';
import { offOf } from './shoot-off.js';

const UPCOMING = ['prospect', 'planning', 'waiting_to_shoot', 'rescheduled'];
export const SHOT = ['captured', 'waiting_for_selects', 'editing', 'rough_cut', 'client_review', 'revisions', 'delivered'];
const has = (v) => typeof v === 'string' && v.trim() !== '';
const byDateDown = (a, b) => String(b.date || '').localeCompare(String(a.date || ''));

// Their next shoot still to come: the soonest from today, else one with no
// date yet; null for none.
export function nextShootFor(shoots, on, personId, today) {
  const theirs = (shoots || []).filter((s) => s && s.id && !s.archived && UPCOMING.includes(s.status || 'prospect') && on(s).includes(personId));
  const dated = theirs.filter((s) => s.date && s.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  return dated[0] || theirs.find((s) => !s.date) || null;
}

// Who a board is for, among the people there now: their id, or '' when the
// list doesn't have them.
// find: the list's own way (findPerson).
export function clientId(client, records, find) {
  if (!client) return '';
  if (client.personId && records.some((r) => r.id === client.personId)) return client.personId;
  const r = find(records, { name: client.name, instagram: client.handle || '' });
  return r ? r.id : '';
}

// Whether they've been shot on or after a time (a board's making).
export const shotSince = (shoots, on, personId, at) => (shoots || []).some((s) => s && SHOT.includes(s.status) && String(s.date || '') >= String(at || '').slice(0, 10) && !!s.date && on(s).includes(personId));

// Whether a board waits on a shoot. One from a yes made before 24 Dec never
// said so: it waits too, unless it's been on a shoot, or they've been shot
// since it was made (that shoot was the one it was for). One whose shoot was
// canceled doesn't; a postponed one does: their next shoot is it, back on.
export function waits(board, { linked, shot }) {
  const c = board.client;
  if (!c || !board.pages.length || offOf(board) === 'canceled') return false;
  if (c.waiting !== undefined) return !!c.waiting && !(c.from && linked);
  return !!c.from && !linked && !shot;
}

// Their latest lessons, then (kind: the category of the shoot the board goes
// on) the latest from another shoot of that kind: [{ shootId, title, day,
// text }], at most two. title: the shoot as The Eye names it (nameOf).
export function notesFor(shoots, on, personId, kind, nameOf) {
  const shot = (shoots || []).filter((s) => s && SHOT.includes(s.status) && s.lessonsToRef !== false && has(s.lessonsLearned)).sort(byDateDown);
  const theirs = shot.find((s) => on(s).includes(personId)) || null;
  const ofKind = kind ? shot.find((s) => s.category === kind && s !== theirs) || null : null;
  return [theirs, ofKind].filter(Boolean).map((s) => ({ shootId: s.id, title: nameOf(s), day: s.date || '', text: s.lessonsLearned.trim() }));
}

// "Rooftop portraits, 7 Nov"
export const noteSource = (n) => [n.title, dayWords(n.day)].filter(Boolean).join(', ');

// The people to pick from, by name; q finds a name or handle.
export function peopleMatching(records, q) {
  const find = String(q ?? '').trim().toLowerCase().replace(/^@/, '');
  const label = (r) => r.name || r.instagram || r.tiktok || '';
  return (records || [])
    .filter((r) => r && label(r) && (!find || [r.name, r.instagram, r.tiktok].some((v) => String(v || '').toLowerCase().includes(find))))
    .sort((a, b) => label(a).localeCompare(label(b), undefined, { sensitivity: 'base' }));
}
