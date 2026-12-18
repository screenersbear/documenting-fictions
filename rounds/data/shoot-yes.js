// SHOOTING TOGETHER SOON? (Starky, 5 Dec; the pitch and its How did the
// pitch go? left on 18 Dec: "how to be a better photographer, not how to be
// a better business person"). Two answers:
//   Yes: a Collaborator, with PLAN THE MOOD BOARD next, and they pass to Ref
//     for a board (data/to-ref.js).
//   Not now: they go back to how they were before a yes.
// Kept on the person as person.pitch ({ answer, on, before }), the name it
// had, so answers from before (yes as a client, collab) still read.
import { move, groupsOf, madeCollaborator } from './plan.js';

// Answers from before 18 Dec that count as a yes.
const YESES = ['yes', 'collab'];
export const saidYes = (person) => !!person && !!person.pitch && YESES.includes(person.pitch.answer);

// A yes whose mood board is still to plan: the line under their name says so.
export const boardToPlan = (person) => saidYes(person) && !!person.next && person.next.kind === 'yes';

// SHOOTING TOGETHER SOON? on their page: for anyone still here who hasn't said yes.
export const offersYes = (person) => !!person && !person.letGo && !saidYes(person);

// How they were before the first answer.
const beforeOf = (person) => (person.pitch && person.pitch.before) || { group: person.group, groups: groupsOf(person), groupPicked: !!person.groupPicked, next: person.next || null };

// Yes: a Collaborator, the mood board to plan today.
export function answerYes(person, today) {
  if (person.pitch && person.pitch.answer === 'yes') return person;
  return { ...madeCollaborator(person), groupPicked: true, next: move('yes', today), pitch: { answer: 'yes', on: today, before: beforeOf(person) } };
}

// Not now: back to how they were (their groups and next move), nothing more planned.
export function answerNotNow(person, today) {
  const before = beforeOf(person);
  const was = { group: before.group, groups: before.groups || [before.group], groupPicked: !!before.groupPicked };
  return { ...person, ...was, next: before.next, pitch: { answer: 'no', on: today, before } };
}

// The line under their name after a yes.
export const yesLine = (person) => (boardToPlan(person) ? 'Shooting together soon. The mood board is next.' : 'Shooting together soon.');

// What passes to Ref with a yes (a 'new-client' link, its old name): who,
// their handle (Instagram's, for the board), and the idea you had for them
// on your Dream list, if any ('' for none).
export const clientFor = (person, idea = '') => ({ name: person.name, handle: person.instagram || '', idea: idea || '' });
