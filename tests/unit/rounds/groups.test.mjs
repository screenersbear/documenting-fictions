// More than one group (people/NOTES.md, 15 Nov), with the three groups from
// 18 Dec: Collaborator (key regular), New, Met at an event (key guest). The
// old Client reads as Collaborator and the old Prospect as New, so nobody is
// lost. rounds/data/plan.js, and where people come in or change:
// person.js, eye-people.js, csv.js, shoot-yes.js.
import { describe, it, expect } from 'vitest';
import { groupsOf, groupNow, inGroup, leadGroup, cleanGroups, inGroups, groupWords, toggleGroup, afterShoot, afterDone, regroup, becomesRegular, madeRegular, madeCollaborator, move } from '../../../rounds/data/plan.js';
import { newPerson, fromImport, applyEdit, markDone, undoDone } from '../../../rounds/data/person.js';
import { bringIn } from '../../../rounds/data/eye-people.js';
import { rowOf } from '../../../rounds/data/csv.js';
import { answerYes, answerNotNow } from '../../../rounds/data/shoot-yes.js';

const T = '2026-11-14';
const both = (next = null, more = {}) => ({ group: 'regular', groups: ['regular', 'guest'], next, shoots: [], groupPicked: false, ...more });
const ids = () => { let n = 0; return () => `p${++n}`; };

describe("someone's groups", () => {
  it('are their list, or their one group from before', () => {
    expect(groupsOf(both())).toEqual(['regular', 'guest']);
    expect(groupsOf({ group: 'regular' })).toEqual(['regular']);
    expect(groupsOf({ group: 'guest', groups: ['guest', 'regular', 'nonsense'] })).toEqual(['regular', 'guest']);
  });
  it('read the old Client as Collaborator and the old Prospect as New', () => {
    expect(groupNow('client')).toBe('regular');
    expect(groupNow('prospect')).toBe('new');
    expect(groupNow('guest')).toBe('guest');
    expect(groupNow('nonsense')).toBe('');
    expect(groupsOf({ group: 'client', groups: ['regular', 'client'] })).toEqual(['regular']);
    expect(groupsOf({ group: 'prospect' })).toEqual(['new']);
  });
  it('are the one group when a copy that keeps only that changed it, and never none', () => {
    expect(groupsOf({ group: 'guest', groups: ['regular', 'new'] })).toEqual(['guest']);
    expect(groupsOf({ group: 'nonsense' })).toEqual(['new']);
    expect(groupsOf({ group: 'new', groups: [] })).toEqual(['new']);
    expect(groupsOf({})).toEqual(['new']);
  });
  it('lead with Collaborator, then the first in order', () => {
    expect(leadGroup(['guest', 'regular'])).toBe('regular');
    expect(leadGroup(['new', 'guest'])).toBe('new');
    expect(inGroup(both(), 'regular')).toBe(true);
    expect(inGroup(both(), 'new')).toBe(false);
  });
  it('are kept in order, old ones as they read now, never none', () => {
    expect(cleanGroups(['guest', 'client', 'prospect'])).toEqual(['regular', 'new', 'guest']);
    expect(cleanGroups('guest')).toEqual(['guest']);
    expect(cleanGroups(['nonsense'])).toEqual(['new']);
    expect(cleanGroups(undefined)).toEqual(['new']);
    expect(inGroups({ id: 'a', group: 'new', next: 'kept' }, ['guest', 'client'])).toEqual({ id: 'a', group: 'regular', groups: ['regular', 'guest'], next: 'kept' });
  });
  it('turn on and off in Edit, never none', () => {
    expect(toggleGroup(['regular'], 'guest')).toEqual(['regular', 'guest']);
    expect(toggleGroup(['regular', 'guest'], 'regular')).toEqual(['guest']);
    expect(toggleGroup(['new'], 'new')).toEqual(['new']);
    expect(toggleGroup(['client'], 'new')).toEqual(['regular', 'new']);
  });
  it('read as words', () => {
    expect(groupWords(both())).toBe('Collaborator. Met at an event');
    expect(groupWords({ group: 'guest' })).toBe('Met at an event');
    expect(groupWords({ group: 'prospect' })).toBe('New');
  });
});

describe('after a shoot, and after a move', () => {
  it('a Collaborator who also met you at an event: the check-in six weeks after, never a thanks', () => {
    expect(afterShoot(both(), '2026-11-13', T)).toEqual(move('checkin', '2026-12-25'));
  });
  it('a Collaborator goes on to the next check-in; someone only met at an event has nothing more', () => {
    expect(afterDone(both(move('checkin', T)), T)).toEqual(move('checkin', '2026-12-26'));
    expect(afterDone({ group: 'guest', next: move('hello', T) }, T)).toBe(null);
  });
});

describe('changing groups', () => {
  it("keeps a next move that's one of any of their groups'", () => {
    expect(regroup({ next: move('checkin', T) }, ['guest', 'regular'], T)).toEqual(move('checkin', T));
    expect(regroup({ next: move('thanks', T) }, ['regular'], T)).toEqual(move('checkin', T));
  });
  it('a New person made a Collaborator keeps their other groups', () => {
    const p = { group: 'new', groups: ['new', 'guest'], shoots: ['a', 'b', 'c'], groupPicked: false };
    expect(becomesRegular(p)).toBe(true);
    expect(madeRegular(p)).toMatchObject({ group: 'regular', groups: ['regular', 'guest'] });
  });
  it('made a collaborator: Collaborator added, New drops away, the rest stay', () => {
    expect(madeCollaborator({ group: 'new' })).toMatchObject({ group: 'regular', groups: ['regular'] });
    expect(madeCollaborator({ group: 'prospect' })).toMatchObject({ group: 'regular', groups: ['regular'] });
    expect(madeCollaborator({ group: 'regular' })).toMatchObject({ group: 'regular', groups: ['regular'] });
    expect(madeCollaborator({ group: 'guest' })).toMatchObject({ group: 'regular', groups: ['regular', 'guest'] });
  });
});

describe('a person in more than one group', () => {
  it("is made with their groups, and the leading one's first move", () => {
    expect(newPerson({ id: 'a', name: 'Iryna', groups: ['guest', 'regular'] }, T)).toMatchObject({ group: 'regular', groups: ['regular', 'guest'], next: move('checkin', T) });
    const [row] = fromImport([{ name: 'Iryna', groups: ['new', 'guest'] }], T, 3, () => 'x');
    expect(row).toMatchObject({ group: 'new', groups: ['new', 'guest'], next: move('hello', T) });
  });
  it("Edit's groups are picked by hand; the next move stays when it's still theirs", () => {
    const p = newPerson({ id: 'a', name: 'Iryna', group: 'regular' }, T);
    const q = applyEdit(p, { groups: ['regular', 'guest'] }, T);
    expect(q).toMatchObject({ group: 'regular', groups: ['regular', 'guest'], groupPicked: true, next: move('checkin', T) });
    expect(applyEdit(q, { groups: ['guest', 'regular'] }, T)).toEqual(q); // the same groups: nothing changes
    expect(applyEdit(p, { group: 'guest' }, T)).toMatchObject({ group: 'guest', groups: ['guest'], next: move('hello', T) });
    expect(applyEdit(p, { name: 'Iryna V.' }, T).groups).toEqual(['regular']);
  });
  it('Done keeps a move that waited (from before 18 Dec) in the log, and Undo puts it back', () => {
    const waits = move('checkin', '2027-01-10');
    const p = { ...newPerson({ id: 'a', name: 'Iryna', groups: ['regular'] }, T), next: { ...move('checkin', T), waits } };
    const { person, log } = markDone(p, T);
    expect(log.waits).toEqual(waits);
    expect(person.next).toEqual(move('checkin', '2026-12-26'));
    expect(undoDone(person, { ...log, id: 'l1' }).next).toEqual({ ...move('checkin', T), waits });
  });
});

describe('from The Eye', () => {
  const shoot = (talents, team = []) => ({ id: 's1', date: '2026-11-13', status: 'captured', title: 'Iryna, headshots', talents, teamMembers: team });
  it('a Collaborator gets the check-in; someone new comes in New with a thanks the day after', () => {
    const iryna = { ...newPerson({ id: 'i', name: 'Iryna V.', group: 'regular' }, T), shoots: ['x'] };
    const { changed } = bringIn([iryna], [shoot([{ name: 'Iryna V.', bookedMe: true }, { name: 'Lindsey' }])], [], T, ids());
    expect(changed.map((p) => [p.name, p.groups, p.next])).toEqual([
      ['Iryna V.', ['regular'], move('checkin', '2026-12-25')], ['Lindsey', ['new'], move('thanks', '2026-11-14')]]);
  });
});

describe('a file, and a yes', () => {
  it('reads more than one group in a cell, old names too', () => {
    expect(rowOf({ name: 'Iryna', group: 'Collaborator, Met at an event' })).toMatchObject({ group: 'regular', groups: ['regular', 'guest'] });
    expect(rowOf({ name: 'Iryna', group: 'regulars and event guests' }).groups).toEqual(['regular', 'guest']);
    expect(rowOf({ name: 'Bo', group: 'Prospect + Client' }).groups).toEqual(['regular', 'new']);
  });
  it('a yes keeps their other groups, and Not now puts them back', () => {
    const p = { id: 'a', name: 'Iryna', group: 'new', groups: ['new', 'guest'], groupPicked: false, next: move('hello', T) };
    const yes = answerYes(p, T);
    expect(yes).toMatchObject({ group: 'regular', groups: ['regular', 'guest'] });
    expect(answerNotNow(yes, T)).toMatchObject({ group: 'new', groups: ['new', 'guest'], next: move('hello', T) });
    // An answer from before 15 Nov kept only the group.
    const old = { ...yes, pitch: { ...yes.pitch, before: { group: 'prospect', groupPicked: false, next: null } } };
    expect(answerNotNow(old, T)).toMatchObject({ group: 'prospect', groups: ['prospect'] });
  });
});
