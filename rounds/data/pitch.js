// HOW DID THE PITCH GO? (round 2, connect/05). Once a Pitch is done, their
// page asks (anyone's since 21 Nov, his yes: not only a prospect's), with
// three answers:
//   No reply yet: the follow ups (or their usual moves) carry on as they were.
//   Not now: Rounds lets a prospect go quietly (nothing more planned, as
//     after the last follow up); anyone else keeps their usual moves.
//   Yes, let's shoot: they're a Client now, with the mood board to plan (11 Dec; was a thank-you for the yes)
//     today, and they pass to Ref for a mood board (data/to-ref.js).
// Someone who asks to shoot first gets the same Yes from their page's menu.
// An answer can be changed: each starts from how they were before the first.
import { move, groupsOf, madeClient, madeCollaborator } from './plan.js';
import { shortDay } from './dates.js';

export const ANSWERS = [
  { key: 'waiting', label: 'No reply yet' },
  { key: 'no', label: 'Not now' },
  { key: 'yes', label: "Yes, let's shoot" },
];
const KEYS = ANSWERS.map((a) => a.key);

// The day they were pitched ('' for never): kept on them since the pitch
// question came in (person.pitched), else their latest Pitch in the log.
export function pitchedOn(person, lines = []) {
  if (person.pitched) return person.pitched;
  return lines.filter((l) => l.personId === person.id && l.kind === 'pitch').map((l) => l.day).sort().pop() || '';
}

// A yes still to be thanked for.
export const saidYes = (person) => !!person.pitch && person.pitch.answer === 'yes' && !!person.next && person.next.kind === 'yes';

// Does their page ask? Once their pitch is done: a prospect while a follow
// up is next, or nothing is; anyone else until they answer (No reply yet
// keeps asking). And anyone whose yes is still to be thanked for.
export function asksAboutPitch(person, pitched) {
  if (person.letGo) return false;
  if (person.pitch && person.pitch.answer === 'yes') return saidYes(person);
  if (!pitched) return false;
  const next = person.next;
  if (person.group === 'prospect') return !next || next.kind === 'followup';
  return !person.pitch || person.pitch.answer === 'waiting';
}

// YES, LET'S SHOOT on their page itself (Starky, 1 Dec: "not in the options
// only"): for anyone still here who hasn't said yes, unless the page is
// already asking how the pitch went (its chips have the Yes).
// A collaborator's yes (7 Dec) counts too: the menu can still change it.
export const offersYes = (person, asks = false) => !!person && !person.letGo && !asks && !(person.pitch && ['yes', 'collab'].includes(person.pitch.answer));

// The person after their answer (as they were, for one Rounds doesn't know).
export function answerPitch(person, answer, today) {
  if (!KEYS.includes(answer)) return person;
  const before = (person.pitch && person.pitch.before) || { group: person.group, groups: groupsOf(person), groupPicked: !!person.groupPicked, next: person.next || null };
  const pitch = { answer, on: today, before };
  if (answer === 'yes') return { ...madeClient(person), groupPicked: true, next: move('yes', today), pitch };
  const was = { group: before.group, groups: before.groups || [before.group], groupPicked: before.groupPicked };
  return { ...person, ...was, next: answer === 'no' && before.group === 'prospect' ? null : before.next, pitch };
}

// YES, AS A COLLABORATOR (Starky, 7 Dec: a collaborator said they'd shoot
// again; Yes had made them a Client). A Regular, with Working together next
// (plan the next one). A client yes given before is taken back: their groups
// go back to how they were before it. Kept as the answer 'collab', so the
// page doesn't ask how the pitch went again; Yes as a client can still follow.
export function answerCollab(person, today) {
  const before = (person.pitch && person.pitch.before) || { group: person.group, groups: groupsOf(person), groupPicked: !!person.groupPicked, next: person.next || null };
  const wasYes = !!person.pitch && person.pitch.answer === 'yes';
  const from = wasYes ? { ...person, group: before.group, groups: before.groups || [before.group] } : person;
  return { ...madeCollaborator(from), groupPicked: true, next: move('together', today), pitch: { answer: 'collab', on: today, before } };
}
export const saidCollab = (person) => !!person.pitch && person.pitch.answer === 'collab';

// The line under their name after a yes: "Client now. Pitched 3 Nov."
export const yesLine = (pitched) => (shortDay(pitched) ? `Client now. Pitched ${shortDay(pitched)}.` : 'Client now.');

// What passes to Ref with a yes (a 'new-client' link): who, their handle
// (Instagram's, for the board), and when they were pitched ('' when they
// asked first).
export const clientFor = (person, pitched) => ({ name: person.name, handle: person.instagram || '', pitched: pitched || '' });
