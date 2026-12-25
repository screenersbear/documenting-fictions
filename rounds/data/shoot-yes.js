// SHOOTING TOGETHER SOON? (Starky, 5 Dec; the pitch and its How did the
// pitch go? left on 18 Dec: "how to be a better photographer, not how to be
// a better business person"). Two answers:
//   Yes: a Collaborator, with PLAN THE MOOD BOARD next, and they pass to Ref
//     for a board (data/to-ref.js).
//   Not now: they go back to how they were before a yes.
// Kept on the person as person.pitch ({ answer, on, before }), the name it
// had, so answers from before (yes as a client, collab) still read. A shoot
// after a yes is that yes come true (Starky, 24 Dec): it's over, and they can
// be asked again for the next one. pitch.shot is their last shoot when they
// said it, and pitch.earlier the yeses that came true ([{ answer, on }]).
import { move, groupsOf, madeCollaborator } from './plan.js';
import { isDay } from './dates.js';

// Answers from before 18 Dec that count as a yes.
const YESES = ['yes', 'collab'];
const answeredYes = (person) => !!person && !!person.pitch && YESES.includes(person.pitch.answer);
// A yes whose shoot has happened: they were shot on its day or since.
export const cameTrue = (person) => answeredYes(person) && isDay(person.pitch.on) && isDay(person.lastShot)
  && person.lastShot >= person.pitch.on && person.lastShot > (person.pitch.shot || '');
export const saidYes = (person) => answeredYes(person) && !cameTrue(person);

// A yes whose mood board is still to plan: the line under their name says so.
export const boardToPlan = (person) => saidYes(person) && !!person.next && person.next.kind === 'yes';

// SHOOTING TOGETHER SOON? on their page: for anyone still here who hasn't said yes.
export const offersYes = (person) => !!person && !person.letGo && !saidYes(person);

// How they were before a yes still standing; otherwise how they are now.
const beforeOf = (person) => (saidYes(person) && person.pitch.before) || { group: person.group, groups: groupsOf(person), groupPicked: !!person.groupPicked, next: person.next || null };

// The yeses that came true, this one with them once it has.
function earlierOf(person) {
  const list = [...((person.pitch && person.pitch.earlier) || []), ...(cameTrue(person) ? [{ answer: person.pitch.answer, on: person.pitch.on }] : [])];
  return list.length ? { earlier: list } : {};
}
// Every answer that still reads in their history, oldest first: [{ answer, on }].
export const answersOf = (person) => { const p = (person && person.pitch) || {}; return [...(p.earlier || []), ...(p.answer && p.on ? [{ answer: p.answer, on: p.on }] : [])]; };

// Which yes the one they have now is, for its link to Ref: its day, with its
// place among theirs from the second on (two can be said on one day).
export function yesKey(person) {
  const { on = '', earlier = [] } = (person && person.pitch) || {};
  return on && earlier.length ? `${on} ${earlier.length + 1}` : on;
}

// Yes: a Collaborator, the mood board to plan today.
export function answerYes(person, today) {
  if (saidYes(person) && person.pitch.answer === 'yes') return person;
  const owed = person.next && person.next.kind === 'thanks' ? person.next : null; // still to thank for the last shoot: it comes back after
  return { ...madeCollaborator(person), groupPicked: true, next: { ...move('yes', today), ...(owed ? { then: owed } : {}) }, pitch: { answer: 'yes', on: today, before: beforeOf(person), ...(person.lastShot ? { shot: person.lastShot } : {}), ...earlierOf(person) } };
}

// A canceled shoot that's on again (Ref's Incoming): the yes as it was, from
// the day it was said, so its link to Ref (yesKey) is still theirs.
export function answerYesOn(person, day, today) {
  const after = answerYes(person, today);
  return isDay(day) ? { ...after, pitch: { ...after.pitch, on: day } } : after;
}

// Not now: back to how they were (their groups and next move), nothing more planned.
export function answerNotNow(person, today) {
  const before = beforeOf(person);
  const was = { group: before.group, groups: before.groups || [before.group], groupPicked: !!before.groupPicked };
  return { ...person, ...was, next: before.next, pitch: { answer: 'no', on: today, before, ...earlierOf(person) } };
}

// The line under their name after a yes.
export const yesLine = (person) => (boardToPlan(person) ? 'Shooting together soon. The mood board is next.' : 'Shooting together soon.');

// What passes to Ref with a yes (a 'new-client' link, its old name): who,
// their handle (Instagram's, for the board), and the idea you had for them
// on your Dream list, if any ('' for none).
export const clientFor = (person, idea = '') => ({ name: person.name, handle: person.instagram || '', idea: idea || '' });
