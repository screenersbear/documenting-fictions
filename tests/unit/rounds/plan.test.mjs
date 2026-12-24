// rounds/data/plan.js: which move comes next for someone, by their group, and when.
import { describe, it, expect } from 'vitest';
import { GROUPS, GROUP_KEYS, OLD_GROUPS, GAP, REGULAR_AFTER, groupFromName, move, firstMove, afterShoot, afterDone, regroup, becomesRegular, tidyMove, tidyPerson } from '../../../rounds/data/plan.js';

const T = '2026-11-14';
const who = (group, next = null, more = {}) => ({ group, next, shoots: [], groupPicked: false, ...more });

describe('the groups and gaps', () => {
  it('are the three groups, in the order Edit lists them, and the two that left', () => {
    expect(GROUP_KEYS).toEqual(['regular', 'new', 'guest']);
    expect(Object.values(GROUPS)).toEqual(['Collaborator', 'New', 'Met at an event']);
    expect(OLD_GROUPS).toEqual({ client: 'regular', prospect: 'new' });
  });
  it('wait six weeks to check in, and a thanks stays fresh two weeks', () => {
    expect(GAP).toEqual({ checkin: 42, fresh: 14 });
    expect(REGULAR_AFTER).toBe(3);
  });
});

describe('groupFromName', () => {
  it('reads a group however it is written', () => {
    expect(groupFromName('Collaborators')).toBe('regular');
    expect(groupFromName('Regulars')).toBe('regular');
    expect(groupFromName('NEW')).toBe('new');
    expect(groupFromName('Met at an  event')).toBe('guest');
    expect(groupFromName('Event  Guests')).toBe('guest');
    expect(groupFromName('guest')).toBe('guest');
  });
  it('reads the old Client as Collaborator, and Prospect as New', () => {
    expect(groupFromName(' clients ')).toBe('regular');
    expect(groupFromName('prospects')).toBe('new');
  });
  it('gives null for anything else', () => {
    expect(groupFromName('')).toBe(null);
    expect(groupFromName(null)).toBe(null);
    expect(groupFromName('friend')).toBe(null);
  });
});

describe('move', () => {
  it('is a kind, a day and a step (0 unless said)', () => {
    expect(move('hello', T)).toEqual({ kind: 'hello', due: T, step: 0 });
    expect(move('checkin', T, 2)).toEqual({ kind: 'checkin', due: T, step: 2 });
  });
});

describe('firstMove', () => {
  it('starts each group with its own move, today', () => {
    expect(firstMove('regular', T)).toEqual(move('checkin', T));
    expect(firstMove('new', T)).toEqual(move('hello', T));
    expect(firstMove('guest', T)).toEqual(move('hello', T));
  });
  it('reads an old Client as a Collaborator and an old Prospect as New', () => {
    expect(firstMove('client', T)).toEqual(move('checkin', T));
    expect(firstMove('prospect', T)).toEqual(move('hello', T));
    expect(firstMove('', T)).toEqual(move('hello', T));
  });
});

describe('afterShoot', () => {
  it('gives a Regular a check-in six weeks after the shoot, never a thank you', () => {
    expect(afterShoot(who('regular'), '2026-11-10', T)).toEqual(move('checkin', '2026-12-22'));
  });
  it('makes an old shoot\'s check-in due today, not in the past', () => {
    expect(afterShoot(who('regular'), '2026-08-01', T)).toEqual(move('checkin', T));
  });
  it('says thanks the day after the shoot, for a shoot up to two weeks ago', () => {
    expect(afterShoot(who('new'), T, T)).toEqual(move('thanks', '2026-11-15'));
    expect(afterShoot(who('guest'), '2026-11-13', T)).toEqual(move('thanks', T));
  });
  it('a shoot picked up late still has its thanks the day after the shoot (overdue)', () => {
    expect(afterShoot(who('new', move('checkin', '2027-01-01')), '2026-10-31', T)).toEqual(move('thanks', '2026-11-01'));
    expect(afterShoot(who('new'), '2026-11-07', T)).toEqual(move('thanks', '2026-11-08'));
  });
  it('the day after crosses a month and a year end', () => {
    expect(afterShoot(who('new'), '2026-11-30', '2026-12-01')).toEqual(move('thanks', '2026-12-01'));
    expect(afterShoot(who('new'), '2026-12-31', '2027-01-01')).toEqual(move('thanks', '2027-01-01'));
  });
  it('leaves an older shoot\'s next move as it was, or brings a check-in', () => {
    const next = move('hello', '2026-11-20');
    expect(afterShoot(who('new', next), '2026-10-30', T)).toBe(next);
    expect(afterShoot(who('new'), '2026-10-30', T)).toEqual(move('checkin', '2026-12-11'));
  });
});

describe('afterDone', () => {
  it('has nothing after no move, or for someone met at an event (the one move)', () => {
    expect(afterDone(who('new'), T)).toBe(null);
    expect(afterDone(who('guest', move('hello', T)), T)).toBe(null);
  });
  it('checks in with Collaborators and New people six weeks later', () => {
    expect(afterDone(who('regular', move('checkin', T)), T)).toEqual(move('checkin', '2026-12-26'));
    expect(afterDone(who('new', move('thanks', T)), T)).toEqual(move('checkin', '2026-12-26'));
  });
  it('brings back the move A year since stood in for, else carries on as after a Check in', () => {
    const hello = move('hello', '2026-12-01');
    expect(afterDone(who('new', { ...move('checkin', T), year: { shootId: 's1', shoot: 'Rooftop portraits' }, then: hello }), T)).toBe(hello);
    expect(afterDone(who('regular', { ...move('checkin', T), year: { shootId: 's1', shoot: 'Rooftop portraits' } }), T)).toEqual(move('checkin', '2026-12-26'));
    expect(afterDone(who('regular', { ...move('checkin', T), then: hello }), T)).toEqual(move('checkin', '2026-12-26'));
  });
  it('brings back a move that stood in front, tidied if Rounds no longer plans it (an old Ask for intros)', () => {
    expect(afterDone(who('regular', { ...move('photos', T), then: move('intros', '2026-12-01') }), T)).toEqual(move('checkin', '2026-12-01'));
    expect(afterDone(who('new', { ...move('delivered', T), then: move('pitch', '2026-12-02') }), T)).toEqual(move('hello', '2026-12-02'));
  });
  it('brings back the move Your photos are up stood in for', () => {
    const checkin = move('checkin', '2026-12-01');
    expect(afterDone(who('regular', { ...move('photos', T), then: checkin }), T)).toBe(checkin);
    expect(afterDone(who('guest', { ...move('photos', T), then: move('hello', T) }), T)).toEqual(move('hello', T));
  });
  it('carries on as for any move when Your photos are up stood in for none', () => {
    expect(afterDone(who('new', move('photos', T)), T)).toEqual(move('checkin', '2026-12-26'));
    expect(afterDone(who('guest', move('photos', T)), T)).toBe(null);
    expect(afterDone(who('regular', move('yes', T)), T)).toEqual(move('checkin', '2026-12-26'));
  });
});

describe('Working together', () => {
  it('after it is done, a check-in six weeks later in every group but an event guest (never a pitch follow up)', () => {
    for (const g of ['regular', 'new', 'client', 'prospect']) expect(afterDone(who(g, move('together', T)), T)).toEqual(move('checkin', '2026-12-26'));
    expect(afterDone(who('guest', move('together', T)), T)).toBe(null);
  });
  it('the six weeks cross a year end', () => {
    expect(afterDone(who('new', move('together', '2026-12-20')), '2026-12-20')).toEqual(move('checkin', '2027-01-31'));
  });
  it('is kept as the next move whatever their groups become', () => {
    const together = move('together', T);
    for (const g of GROUP_KEYS) expect(regroup(who('new', together), g, T)).toBe(together);
  });
});

describe('regroup', () => {
  it('keeps a next move that belongs to the new group', () => {
    const next = move('checkin', '2026-11-20', 1);
    expect(regroup(who('regular', next), 'new', T)).toBe(next);
    const thanks = move('thanks', T);
    expect(regroup(who('new', thanks), 'guest', T)).toBe(thanks);
  });
  it('keeps a thank-you for a yes, or Your photos are up, in any group', () => {
    const yes = move('yes', T);
    const photos = move('photos', T);
    for (const g of GROUP_KEYS) {
      expect(regroup(who('regular', yes), g, T)).toBe(yes);
      expect(regroup(who('new', photos), g, T)).toBe(photos);
    }
  });
  it('keeps A year since in any group, though it is a Check in', () => {
    const year = { ...move('checkin', T), year: { shootId: 's1', shoot: 'Rooftop portraits' } };
    for (const g of GROUP_KEYS) expect(regroup(who('regular', year), g, T)).toBe(year);
    expect(regroup(who('regular', move('checkin', T)), 'guest', T)).toEqual(move('hello', T));
  });
  it('gives the group\'s first move otherwise', () => {
    expect(regroup(who('new', move('thanks', T)), 'regular', T)).toEqual(move('checkin', T));
    expect(regroup(who('regular', move('refresh', T)), 'new', T)).toEqual(move('hello', T));
    expect(regroup(who('new'), 'client', T)).toEqual(move('checkin', T));
  });
});

describe('becomesRegular', () => {
  it('after three shoots together for someone New', () => {
    expect(becomesRegular(who('new', null, { shoots: ['a', 'b', 'c'] }))).toBe(true);
    expect(becomesRegular(who('new', null, { shoots: ['a', 'b'] }))).toBe(false);
  });
  it('never when their group was picked by hand, or they are not New', () => {
    expect(becomesRegular(who('new', null, { shoots: ['a', 'b', 'c'], groupPicked: true }))).toBe(false);
    expect(becomesRegular(who('regular', null, { shoots: ['a', 'b', 'c', 'd'] }))).toBe(false);
  });
});

describe('tidyMove and tidyPerson (the moves and groups that left on 18 Dec)', () => {
  it('turns a move Rounds no longer plans into the group\'s first, on its day', () => {
    expect(tidyMove(who('client'), move('intros', '2026-12-01'), T)).toEqual(move('checkin', '2026-12-01'));
    expect(tidyMove(who('prospect'), move('followup', '2026-12-02', 2), T)).toEqual(move('hello', '2026-12-02'));
    expect(tidyMove(who('new'), { kind: 'pitch' }, T)).toEqual(move('hello', T));
  });
  it('keeps any other move, A year since, or none', () => {
    const checkin = move('checkin', T);
    expect(tidyMove(who('new'), checkin, T)).toBe(checkin);
    const year = { ...move('refresh', T), year: { shootId: 's1' } };
    expect(tidyMove(who('new'), year, T)).toBe(year);
    expect(tidyMove(who('new'), null, T)).toBe(null);
    expect(tidyMove(who('new'), undefined, T)).toBe(null);
  });
  it('gives the same person back when nothing changed', () => {
    const p = { ...who('regular', move('checkin', T)), groups: ['regular'] };
    expect(tidyPerson(p, T)).toBe(p);
  });
  it('reads the old groups as they are now, and swaps an old move', () => {
    expect(tidyPerson({ ...who('client', move('intros', '2026-12-01')), groups: ['regular', 'client'] }, T)).toMatchObject({ group: 'regular', groups: ['regular'], next: move('checkin', '2026-12-01') });
    expect(tidyPerson(who('prospect', move('pitch', T)), T)).toMatchObject({ group: 'new', groups: ['new'], next: move('hello', T) });
    expect(tidyPerson({ ...who('new', null), groups: ['new'] }, T).next).toBe(null);
  });
  it("drops what a Client's move kept waiting", () => {
    const p = { ...who('regular', { ...move('checkin', T), waits: move('intros', '2027-01-01') }), groups: ['regular'] };
    expect(tidyPerson(p, T).next).toEqual(move('checkin', T));
  });
  it('mends groups a copy that keeps only the group changed, a lead out of step, or groups not kept as a list', () => {
    expect(tidyPerson({ ...who('new', move('checkin', T)), groups: ['regular'] }, T)).toMatchObject({ group: 'new', groups: ['new'] });
    expect(tidyPerson({ ...who('guest', move('checkin', T)), groups: ['regular', 'guest'] }, T)).toMatchObject({ group: 'regular', groups: ['regular', 'guest'] });
    expect(tidyPerson(who('regular', move('checkin', T)), T)).toMatchObject({ group: 'regular', groups: ['regular'] });
  });
});

// Someone who said yes was a Collaborator by their first shoot, and never
// got a thank-you (Starky, 24 Dec: after a first shoot only).
describe('the thank-you after a first shoot', () => {
  it('comes for a Collaborator too, the day after', () => {
    expect(afterShoot(who('regular', null, { shoots: ['s1'] }), T, T)).toEqual(move('thanks', '2026-11-15'));
  });
  it('not after their second, nor for a first shoot long gone', () => {
    expect(afterShoot(who('regular', null, { shoots: ['s1', 's2'] }), T, T)).toEqual(move('checkin', '2026-12-26'));
    expect(afterShoot(who('regular', null, { shoots: ['s1'] }), '2026-10-01', T)).toEqual(move('checkin', T));
  });
  it('stays when their groups change', () => {
    const thanks = move('thanks', T);
    expect(regroup(who('new', thanks, { shoots: ['s1'] }), 'regular', T)).toBe(thanks);
    expect(regroup(who('new', thanks, { shoots: ['s1', 's2'] }), 'regular', T)).toEqual(move('checkin', T));
  });
  it('comes back after the mood board, when they said yes before it was sent', () => {
    const thanks = move('thanks', '2026-11-12');
    expect(afterDone(who('regular', { ...move('yes', T), then: thanks }, { shoots: ['s1'] }), T)).toBe(thanks);
  });
});
