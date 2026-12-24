// rounds/data/person.js: a person as Rounds keeps them, and what happens to them.
import { describe, it, expect } from 'vitest';
import { newPerson, fromImport, markDone, undoDone, draftWaiting, markLater, applyEdit, letGo, bringBack, moveDue } from '../../../rounds/data/person.js';
import { move } from '../../../rounds/data/plan.js';

const T = '2026-11-14';
const ids = () => { let n = 0; return () => `p${++n}`; };

describe('newPerson', () => {
  it('keeps a name, cleaned handles and where you met; no lists, shoots or moves yet', () => {
    const p = newPerson({ id: 'x', name: ' Maya R. ', instagram: '@maya.rr', tiktok: ' @maya ', website: 'maya.com', email: ' m@maya.com ', where: ' Brooklyn meetup ', note: ' Lovely ' }, T);
    expect(p).toEqual({
      id: 'x', name: 'Maya R.', group: 'new', groups: ['new'], groupPicked: false, instagram: 'maya.rr', tiktok: 'maya', website: 'https://maya.com',
      email: 'm@maya.com', where: 'Brooklyn meetup', note: 'Lovely', lists: { email: false, mail: false }, address: '',
      shoots: [], lastShot: '', lastMove: '', photoKey: '', source: 'added', letGo: false, added: T, next: move('hello', T),
    });
  });
  it('starts with the group\'s first move, or the one given (null for none)', () => {
    expect(newPerson({ id: 'x', name: 'Shop', group: 'regular' }, T).next).toEqual(move('checkin', T));
    expect(newPerson({ id: 'x', name: 'Shop', group: 'prospect' }, T)).toMatchObject({ group: 'new', groups: ['new'], next: move('hello', T) });
    expect(newPerson({ id: 'x', name: 'Ana', next: null, source: 'eye', photoKey: 's1__talent_t1' }, T)).toMatchObject({ next: null, source: 'eye', photoKey: 's1__talent_t1', email: '', where: '', note: '' });
  });
});

describe('fromImport', () => {
  const rows = ['A', 'B', 'C', 'D', 'E'].map((name) => ({ name, group: 'regular', instagram: '', website: '', email: '', where: '', note: '', firstMove: null }));
  it('spreads the first moves out, never more than the day\'s limit on one day', () => {
    const people = fromImport(rows, T, 2, ids());
    expect(people.map((p) => [p.id, p.next.due])).toEqual([['p1', T], ['p2', T], ['p3', '2026-11-15'], ['p4', '2026-11-15'], ['p5', '2026-11-16']]);
    expect(people.every((p) => p.source === 'import' && p.next.kind === 'checkin')).toBe(true);
  });
  it('uses the file\'s first move when it has one', () => {
    const [p] = fromImport([{ ...rows[0], group: 'regular', firstMove: 'hello' }], T, 3, ids());
    expect(p.next).toEqual(move('hello', T));
    expect(p.group).toBe('regular');
    const [q] = fromImport([{ ...rows[0], group: 'regular', firstMove: 'wave' }], T, 3, ids());
    expect(q.next).toEqual(move('checkin', T));
    const [r] = fromImport([{ ...rows[0], group: 'regular', firstMove: 'pitch' }], T, 3, ids());
    expect(r.next).toEqual(move('checkin', T)); // a move that left on 18 Dec
  });
});

describe('markDone and markLater', () => {
  const dana = newPerson({ id: 'd', name: 'Dana', group: 'regular' }, T);
  it('logs the move and plans the next', () => {
    const { person, log } = markDone(dana, T);
    expect(log).toEqual({ personId: 'd', kind: 'checkin', day: T, due: T, step: 0 });
    expect(person.lastMove).toBe(T);
    expect(person.next).toEqual(move('checkin', '2026-12-26'));
    expect(dana.lastMove).toBe(''); // the old one stays as it was
  });
  it('done on an earlier day (WHEN, 11 Dec): logged that day, the next planned from it, their last move never going back', () => {
    const { person, log } = markDone({ ...dana, lastMove: '2026-11-01' }, '2026-11-13');
    expect(log.day).toBe('2026-11-13');
    expect(person.lastMove).toBe('2026-11-13');
    expect(person.next).toEqual(move('checkin', '2026-12-25'));
    expect(markDone({ ...dana, lastMove: '2026-11-14' }, '2026-11-13').person.lastMove).toBe('2026-11-14');
  });
  it('logs a move that was waiting with the day it was due and its step', () => {
    const late = { ...newPerson({ id: 'q', name: 'Q', group: 'new' }, T), next: move('checkin', '2026-11-10', 1) };
    expect(markDone(late, T).log).toEqual({ personId: 'q', kind: 'checkin', day: T, due: '2026-11-10', step: 1 });
  });
  it('leaves an answer to Shooting together soon? as it is', () => {
    const q = { ...newPerson({ id: 'q', name: 'Q', group: 'new' }, T), pitch: { answer: 'no', on: '2026-09-10', before: {} } };
    const { person, log } = markDone(q, T);
    expect(person.pitch).toEqual(q.pitch);
    expect(log).not.toHaveProperty('was');
  });
  it('logs Your photos are up with its shoot and the move it stood in for', () => {
    const then = move('checkin', '2026-12-01');
    const p = { ...dana, next: { ...move('photos', T), shoot: 'Rooftop portraits', then } };
    const { person, log } = markDone(p, T);
    expect(log).toMatchObject({ kind: 'photos', shoot: 'Rooftop portraits', then });
    expect(person.next).toBe(then);
    expect(markDone(dana, T).log).not.toHaveProperty('shoot');
  });
  it('moves LATER to tomorrow', () => {
    const p = markLater(dana, T);
    expect(p.next).toEqual(move('checkin', '2026-11-15'));
    expect(dana.next.due).toBe(T);
  });
});

describe('applyEdit', () => {
  const maya = newPerson({ id: 'm', name: 'Maya', instagram: 'maya.rr' }, T);
  it('changes only what is given, cleaned', () => {
    const p = applyEdit(maya, { name: ' Maya Reyes ', instagram: 'instagram.com/maya.r', tiktok: '@mr', website: 'maya.com', email: ' a@b.c ', where: ' Shoot ', note: ' Hi ', address: ' 1 Main St ', lists: { email: 1, mail: 0 } }, T);
    expect(p).toMatchObject({ name: 'Maya Reyes', instagram: 'maya.r', tiktok: 'mr', website: 'https://maya.com', email: 'a@b.c', where: 'Shoot', note: 'Hi', address: '1 Main St', lists: { email: true, mail: false } });
    expect(p.group).toBe('new');
    expect(p.groupPicked).toBe(false);
    expect(applyEdit(maya, {}, T)).toEqual(maya);
  });
  it('never empties a name', () => {
    expect(applyEdit(maya, { name: '  ' }, T).name).toBe('Maya');
  });
  it('a new group picks the next move and stops The Eye changing the group', () => {
    const p = applyEdit(maya, { group: 'regular' }, T);
    expect(p).toMatchObject({ group: 'regular', groupPicked: true, next: move('checkin', T) });
    expect(applyEdit(maya, { group: 'new' }, T).groupPicked).toBe(false);
  });
});

describe('letGo and bringBack', () => {
  const maya = newPerson({ id: 'm', name: 'Maya' }, T);
  it('lets someone go, keeping everything', () => {
    expect(letGo(maya)).toEqual({ ...maya, letGo: true });
  });
  it('brings them back with their move, or their group\'s first', () => {
    expect(bringBack(letGo(maya), T)).toEqual(maya);
    expect(bringBack({ ...letGo(maya), next: null, group: 'regular' }, T).next).toEqual(move('checkin', T));
  });
});

describe('undoDone', () => {
  const fresh = newPerson({ id: 'a', name: 'Abrams', group: 'new' }, T);
  it('puts back the move exactly as it was, from a line with its due day and step', () => {
    const was = { ...fresh, next: move('checkin', '2026-11-10', 1), lastMove: '2026-11-03' };
    const { person, log } = markDone(was, T);
    const line = { id: 'l2', ...log };
    const lines = [{ id: 'l1', personId: 'a', kind: 'hello', day: '2026-11-03' }, line];
    expect(undoDone(person, line, lines)).toEqual(was);
  });
  it('puts back Your photos are up with its shoot and the move it stood in for', () => {
    const was = { ...fresh, next: { ...move('photos', '2026-11-12'), shoot: 'Rooftop portraits', then: move('checkin', '2026-11-20', 1) } };
    const { person, log } = markDone(was, T);
    expect(undoDone(person, { id: 'l', ...log }, [{ id: 'l', ...log }])).toEqual(was);
  });
  it('puts back A year since with its shoot and the move it stood in for, and logs its shoot', () => {
    const was = { ...newPerson({ id: 'j', name: 'June', group: 'regular' }, T), next: { ...move('checkin', T), year: { shootId: 's1', shoot: 'Rooftop portraits' }, then: move('checkin', '2026-12-20') } };
    const { person, log } = markDone(was, T);
    expect(log.year).toEqual({ shootId: 's1', shoot: 'Rooftop portraits' });
    expect(person.next).toEqual(move('checkin', '2026-12-20'));
    expect(undoDone(person, { id: 'l', ...log }, [{ id: 'l', ...log }])).toEqual(was);
    expect(markDone({ ...was, next: move('checkin', T) }, T).log).not.toHaveProperty('year');
  });
  it('a swiped hello comes back as the hello, due that day', () => {
    const { person, log } = markDone(fresh, T);
    expect(person.next).toEqual(move('checkin', '2026-12-26'));
    expect(undoDone(person, { id: 'l', ...log }, [{ id: 'l', ...log }])).toEqual(fresh);
  });
  it('a line from before 14 Nov (only its kind and day) gives the move due that day, step 0', () => {
    const after = { ...fresh, lastMove: T, next: move('checkin', '2026-12-26') };
    const back = undoDone(after, { id: 'old', personId: 'a', kind: 'hello', day: '2026-11-13' });
    expect(back.next).toEqual(move('hello', '2026-11-13', 0));
    expect(back.lastMove).toBe('');
  });
  it('a step kept on the line wins, even 0; a step that is no number is 0', () => {
    const line = { id: 'l', personId: 'a', kind: 'checkin', day: T, due: '2026-11-12', step: 2 };
    expect(undoDone({ ...fresh, next: move('checkin', '2026-12-05') }, line).next).toEqual(move('checkin', '2026-11-12', 2));
    expect(undoDone(fresh, { ...line, step: 0 }).next.step).toBe(0);
    expect(undoDone(fresh, { ...line, step: 'x' }).next.step).toBe(0);
  });
  it("the last move goes back to the latest of their other lines, not anyone else's", () => {
    const lines = [
      { id: 'l1', personId: 'a', kind: 'hello', day: '2026-10-20' },
      { id: 'l2', personId: 'a', kind: 'checkin', day: '2026-10-27' },
      { id: 'zz', personId: 'b', kind: 'hello', day: '2026-11-13' },
      { id: 'l3', personId: 'a', kind: 'checkin', day: T },
    ];
    expect(undoDone({ ...fresh, lastMove: T, next: null }, lines[3], lines).lastMove).toBe('2026-10-27');
    expect(undoDone({ ...fresh, lastMove: T }, lines[3], [lines[3]]).lastMove).toBe('');
  });
  it('keeps everything else about them, and leaves the person given as it was', () => {
    const after = { ...fresh, note: 'Big agency', lastMove: T, next: move('checkin', '2026-12-26') };
    const back = undoDone(after, { id: 'l', personId: 'a', kind: 'hello', day: T, due: T, step: 0 });
    expect(back.note).toBe('Big agency');
    expect(back.name).toBe('Abrams');
    expect(after.next).toEqual(move('checkin', '2026-12-26'));
    expect(after.lastMove).toBe(T);
  });
});

describe("Claude's drafts", () => {
  const pitch = { ...newPerson({ id: 'a', name: 'Abrams', group: 'new' }, T), draft: { kind: 'hello', where: 'Gmail', added: T } };
  it('a draft for the move that is next is waiting', () => {
    expect(draftWaiting(pitch)).toBe(true);
  });
  it('a draft for another move, no draft, or no move: not', () => {
    expect(draftWaiting({ ...pitch, next: move('checkin', T, 1) })).toBe(false);
    expect(draftWaiting({ ...pitch, draft: undefined })).toBe(false);
    expect(draftWaiting({ ...pitch, next: null })).toBe(false);
  });
  it('the move done uses the draft up; LATER keeps it', () => {
    expect('draft' in markDone(pitch, T).person).toBe(false);
    expect(markLater(pitch, T).draft).toEqual(pitch.draft);
    expect(pitch.draft.kind).toBe('hello');
  });
});

describe('moveDue', () => {
  const p = { id: 'a', name: 'June', next: { kind: 'checkin', due: '2026-11-16', step: 2 } };
  it('gives the same move on the day picked, the rest as it was', () => {
    const after = moveDue(p, '2026-12-01');
    expect(after).toEqual({ ...p, next: { kind: 'checkin', due: '2026-12-01', step: 2 } });
    expect(p.next.due).toBe('2026-11-16');
  });
  it('crosses months and years', () => {
    expect(moveDue(p, '2027-01-01').next.due).toBe('2027-01-01');
    expect(moveDue(p, '2026-02-28').next.due).toBe('2026-02-28');
  });
  it('gives the person back as is for an empty, wrong or impossible day', () => {
    for (const d of [undefined, null, '', 'tomorrow', '2026-1-5', '2026-13-01', '2026-11-16T10:00']) expect(moveDue(p, d)).toBe(p);
  });
  it('gives the person back as is when there is no next move', () => {
    const none = { id: 'b', next: null };
    expect(moveDue(none, '2026-12-01')).toBe(none);
  });
});

describe('the shoot a follow-up was for', () => {
  it('is kept in the log, and put back when it is undone', () => {
    const next = { kind: 'delivered', due: '2026-11-13', step: 0, shootId: 's1', shoot: 'Rooftop' };
    const { person, log } = markDone({ ...newPerson({ id: 'd', name: 'Dana' }, T), next }, T);
    expect(log).toMatchObject({ kind: 'delivered', shootId: 's1', shoot: 'Rooftop' });
    expect(undoDone(person, { id: 'x', ...log }).next).toEqual(next);
  });
});
