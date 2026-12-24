// What comes next for someone, by their group (rounds/NOTES.md): which move,
// and how long until it. Three groups since 18 Dec (Starky: the growth
// notebook, the people you make work with, not who pays):
//   Collaborators (key 'regular': people you shoot with again and again):
//     a thank-you after their first shoot only (24 Dec), then a check-in to plan the next one every six weeks.
//   New (just met, or shot once): thanks after a shoot or hello for someone
//     just met, then a check-in every six weeks.
//   Met at an event (key 'guest'): one friendly move (send their photos).
// The old Client group reads as Collaborator now (who paid lives on the
// shoot in The Eye, as Commissioned), and the old Prospect group as New:
// nobody is lost, only how they're sorted changes. Someone can be in more
// than one group (people/NOTES.md, 15 Nov). groups lists them; group is the
// one whose moves lead, kept for what reads only that (older copies).
import { addDays, daysBetween, later } from './dates.js';
import { isKind } from './kinds.js';

export const GROUPS = { regular: 'Collaborator', new: 'New', guest: 'Met at an event' };
export const GROUP_KEYS = Object.keys(GROUPS);
// The groups that left (18 Dec), and what each reads as now.
export const OLD_GROUPS = { client: 'regular', prospect: 'new' };
// A group key as it reads now ('' for one Rounds doesn't know).
export const groupNow = (g) => (GROUPS[g] ? g : OLD_GROUPS[g] || '');
// The gaps, in days.
export const GAP = { checkin: 42, fresh: 14 };
// New people become Collaborators on their own after this many shoots together in The Eye.
export const REGULAR_AFTER = 3;
// The moves each group has: changing someone's group keeps a next move that's one of these.
// A thanks for a yes, Your photos are up, Follow up on the photos, and Working together
// belong to every group.
const ANY = ['yes', 'photos', 'together', 'delivered'];
const OWN = {
  regular: ['checkin', ...ANY],
  new: ['thanks', 'hello', 'checkin', ...ANY],
  guest: ['hello', 'thanks', ...ANY],
};

// A group from how a person (or a file) writes it: "Collaborator", "regulars",
// "met at an event", "event guest", and the old "Client" or "Prospect".
const NAMES = { collaborator: 'regular', regular: 'regular', new: 'new', guest: 'guest', 'event guest': 'guest', 'met at an event': 'guest', client: 'regular', prospect: 'new' };
export function groupFromName(text) {
  const t = String(text ?? '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/s$/, '');
  return NAMES[t] || null;
}

export const move = (kind, due, step = 0) => ({ kind, due, step });

// ---------- More than one group ----------
// Someone's groups: their list, or (from before 15 Nov, or written by a copy
// that keeps only group) their one group, each read as it is now.
export function groupsOf(p) {
  const raw = Array.isArray(p.groups) && p.groups.includes(p.group) ? p.groups : [p.group];
  const list = raw.map(groupNow).filter(Boolean);
  return list.length ? GROUP_KEYS.filter((g) => list.includes(g)) : ['new'];
}
export const inGroup = (p, g) => groupsOf(p).includes(g);
// The group whose moves lead: the first in GROUPS' order.
export const leadGroup = (list) => GROUP_KEYS.find((g) => list.includes(g));
// A list of groups as kept: known ones (old ones as they read now) in
// GROUPS' order, never none (New).
export function cleanGroups(list) {
  const now = [].concat(list || []).map(groupNow);
  const g = GROUP_KEYS.filter((k) => now.includes(k));
  return g.length ? g : ['new'];
}
// Edit's chips: a group turned on or off. The last one on stays on.
export function toggleGroup(list, g) {
  const on = cleanGroups(list);
  if (on.includes(g)) return on.length > 1 ? on.filter((k) => k !== g) : on;
  return cleanGroups([...on, g]);
}
// The person in these groups (their next move left as it is).
export function inGroups(p, list) {
  const groups = cleanGroups(list);
  return { ...p, groups, group: leadGroup(groups) };
}
// Groups in words, for a line: "Collaborator. New".
export const groupWords = (p) => groupsOf(p).map((g) => GROUPS[g]).join('. ');

// The first move for someone just added to a group.
export function firstMove(group, today) {
  if (groupNow(group) === 'regular') return move('checkin', today); // an old Client too
  return move('hello', today); // New, and people met at an event (their photos)
}

const firstShoot = (person) => (person.shoots || []).length === 1;
// After a shoot together (from The Eye): thanks while it's fresh (two weeks),
// due the day after the shoot (a text the day after; one picked up late is
// overdue, not moved). Collaborators get it after their first shoot together
// only (Starky, 24 Dec); from then on their next check-in comes six weeks after. An older shoot leaves the next move as it was, or brings
// a check-in.
export function afterShoot(person, shotOn, today) {
  const checkin = move('checkin', later(today, addDays(shotOn, GAP.checkin)));
  if (inGroup(person, 'regular') && !firstShoot(person)) return checkin;
  if (daysBetween(shotOn, today) <= GAP.fresh) return move('thanks', addDays(shotOn, 1));
  return person.next || checkin;
}

// What comes after the next move is done (null: nothing more to do). Your
// photos are up, Follow up on the photos and A year since stood in for the
// move they had next: that one comes back (and a thank-you still owed when
// they said yes to the next shoot). Someone met at an event has the
// one move; everyone else a check-in later.
export function afterDone(person, today) {
  const done = person.next;
  if (done && (['photos', 'delivered', 'yes'].includes(done.kind) || done.year) && done.then) return tidyMove(person, done.then, today);
  if (!done || groupsOf(person)[0] === 'guest') return null;
  return move('checkin', addDays(today, GAP.checkin));
}

// Their next move once their groups change: kept if it's one of their
// groups' own (or A year since, or the thank-you after a first shoot, which any group keeps), otherwise the
// leading group's first.
export function regroup(person, groups, today) {
  const list = cleanGroups(groups);
  if (person.next && (person.next.year || (person.next.kind === 'thanks' && firstShoot(person)) || list.some((g) => OWN[g].includes(person.next.kind)))) return person.next;
  return firstMove(leadGroup(list), today);
}

// A move Rounds no longer plans (an old Pitch, Follow up, Refresh offer or
// Ask for intros, from before 18 Dec) becomes their group's first move, on
// the day it was due. Any other move (or none) is kept as it is.
export function tidyMove(person, next, today) {
  if (!next || next.year || isKind(next.kind)) return next || null;
  return firstMove(leadGroup(groupsOf(person)), next.due || today);
}
// A person as Rounds keeps them now: their groups read as they are now,
// and any move it no longer plans swapped (same object back when nothing
// changed, so only real changes are saved).
export function tidyPerson(p, today) {
  const groups = groupsOf(p);
  const had = p.next || null;
  let next = tidyMove(p, had, today);
  if (next && next.waits) { const { waits, ...rest } = next; next = rest; } // a Client's move that waited, gone with the group
  const same = next === had && p.group === leadGroup(groups) && Array.isArray(p.groups) && p.groups.join() === groups.join();
  return same ? p : { ...p, groups, group: leadGroup(groups), next };
}

// A New person, after enough shoots together, unless their group was picked by hand.
export const becomesRegular = (p) => inGroup(p, 'new') && !p.groupPicked && p.shoots.length >= REGULAR_AFTER;
// New made a Collaborator (their other groups kept).
export const madeRegular = (p) => inGroups(p, [...groupsOf(p).filter((g) => g !== 'new'), 'regular']);
// Said yes to shooting together (Starky, 7 Dec: a collaborator, not a client):
// Collaborator is added, New drops away, the rest stay.
export const madeCollaborator = madeRegular;
