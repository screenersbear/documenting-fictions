// rounds/data/shoot-yes.js: SHOOTING TOGETHER SOON? on a person's page (18
// Dec, in place of How did the pitch go): Yes makes them a collaborator with
// the mood board to plan next, Not now puts back what they had, and what a
// yes passes to Ref.
import { describe, it, expect } from 'vitest';
import { saidYes, boardToPlan, offersYes, answerYes, answerNotNow, yesLine, clientFor, cameTrue, answersOf, yesKey, answerYesOn } from '../../../rounds/data/shoot-yes.js';
import { newPerson } from '../../../rounds/data/person.js';
import { move } from '../../../rounds/data/plan.js';

const T = '2026-11-14';
const dana = { ...newPerson({ id: 'd', name: 'Dana Ortiz', group: 'new', instagram: '@danaortiz.studio' }, '2026-11-01'), next: move('hello', '2026-11-10') };

describe('saidYes', () => {
  it('is a yes, or a yes from before to collaborate', () => {
    expect(saidYes(answerYes(dana, T))).toBe(true);
    expect(saidYes({ ...dana, pitch: { answer: 'collab' } })).toBe(true);
  });
  it('is not Not now, an old No reply yet, no answer, or nobody', () => {
    expect(saidYes(answerNotNow(dana, T))).toBe(false);
    expect(saidYes({ ...dana, pitch: { answer: 'waiting' } })).toBe(false);
    expect(saidYes(dana)).toBe(false);
    expect(saidYes(null)).toBe(false);
  });
});

describe('boardToPlan', () => {
  it('is a yes whose next move is still to plan the board', () => {
    const yes = answerYes(dana, T);
    expect(boardToPlan(yes)).toBe(true);
    expect(boardToPlan({ ...yes, next: move('checkin', T) })).toBe(false);
    expect(boardToPlan({ ...yes, next: null })).toBe(false);
    expect(boardToPlan(dana)).toBe(false);
  });
});

describe('offersYes', () => {
  it('offers Shooting together soon? to anyone not let go who has not said yes', () => {
    expect(offersYes(dana)).toBe(true);
    expect(offersYes(answerNotNow(dana, T))).toBe(true);
  });
  it('not after a yes, for someone let go, or nobody', () => {
    expect(offersYes(answerYes(dana, T))).toBe(false);
    expect(offersYes({ ...dana, letGo: true })).toBe(false);
    expect(offersYes(undefined)).toBe(false);
  });
});

describe('answerYes', () => {
  it('makes them a collaborator, picked by hand, with the board to plan today', () => {
    const yes = answerYes(dana, T);
    expect(yes).toMatchObject({ group: 'regular', groups: ['regular'], groupPicked: true, next: move('yes', T) });
    expect(yes.pitch).toEqual({ answer: 'yes', on: T, before: { group: 'new', groups: ['new'], groupPicked: false, next: dana.next } });
    expect(dana.group).toBe('new'); // the old one stays as it was
  });
  it('a second yes changes nothing', () => {
    const yes = answerYes(dana, T);
    expect(answerYes(yes, '2026-12-01')).toBe(yes);
  });
  it('keeps what they had before an earlier answer, so Not now still puts it back', () => {
    const no = answerNotNow(dana, T);
    const yes = answerYes(no, '2026-11-20');
    expect(yes.pitch.before).toEqual(no.pitch.before);
    expect(answerNotNow(yes, '2026-11-21')).toMatchObject({ group: 'new', next: dana.next });
  });
  it('keeps no next move when they had none', () => {
    const yes = answerYes({ ...dana, next: undefined }, T);
    expect(yes.pitch.before.next).toBe(null);
  });
});

describe('answerNotNow', () => {
  it('puts back their groups and next move, and notes the answer', () => {
    const no = answerNotNow(answerYes(dana, T), '2026-11-15');
    expect(no).toMatchObject({ group: 'new', groups: ['new'], groupPicked: false, next: dana.next, pitch: { answer: 'no', on: '2026-11-15' } });
  });
  it('for someone never asked, keeps what they have', () => {
    const no = answerNotNow({ ...dana, groupPicked: true }, T);
    expect(no).toMatchObject({ group: 'new', groups: ['new'], groupPicked: true, next: dana.next });
  });
  it('an answer from before 15 Nov kept only the group: that one group comes back', () => {
    const yes = answerYes(dana, T);
    const old = { ...yes, pitch: { ...yes.pitch, before: { group: 'prospect', groupPicked: false, next: null } } };
    expect(answerNotNow(old, T)).toMatchObject({ group: 'prospect', groups: ['prospect'], groupPicked: false, next: null });
  });
});

describe('answerYesOn', () => {
  it('is a yes from the day it was said, the mood board to plan today', () => {
    const on = answerYesOn(dana, '2026-11-01', T);
    expect(on).toEqual({ ...answerYes(dana, T), pitch: { ...answerYes(dana, T).pitch, on: '2026-11-01' } });
    expect(yesKey(on)).toBe('2026-11-01');
  });
  it('is one from today with no day, or one that is not a day', () => {
    for (const day of [undefined, '', 'soon']) expect(answerYesOn(dana, day, T)).toEqual(answerYes(dana, T));
  });
  it('still stands when they were shot since: that shoot was another one', () => {
    expect(saidYes(answerYesOn({ ...dana, lastShot: '2026-11-10' }, '2026-11-01', T))).toBe(true);
  });
});

describe('yesLine', () => {
  it('says the board is next while it is', () => {
    expect(yesLine(answerYes(dana, T))).toBe('Shooting together soon. The mood board is next.');
    expect(yesLine({ ...answerYes(dana, T), next: move('checkin', T) })).toBe('Shooting together soon.');
  });
});

describe('clientFor', () => {
  it('is who goes to Ref: the name, the handle and any idea', () => {
    expect(clientFor(dana, 'Red room')).toEqual({ name: 'Dana Ortiz', handle: 'danaortiz.studio', idea: 'Red room' });
    expect(clientFor({ ...dana, instagram: '' })).toEqual({ name: 'Dana Ortiz', handle: '', idea: '' });
    expect(clientFor({ name: 'Bo' }, null)).toEqual({ name: 'Bo', handle: '', idea: '' });
  });
});

// A second yes did nothing: the first one never ended (24 Dec).
describe('a yes whose shoot has happened', () => {
  const yes = answerYes(dana, T);
  const shot = { ...yes, lastShot: '2026-11-20', shoots: ['s1'], next: move('checkin', '2027-01-01') };
  it('has come true once they are shot on its day or since', () => {
    expect(cameTrue(shot)).toBe(true);
    expect(cameTrue({ ...yes, lastShot: T })).toBe(true);
    expect(saidYes(shot)).toBe(false);
    expect(offersYes(shot)).toBe(true);
  });
  it('still stands before a shoot, or with only an older one', () => {
    expect(cameTrue(yes)).toBe(false);
    expect(cameTrue({ ...yes, lastShot: '2026-11-13' })).toBe(false);
    expect(saidYes({ ...yes, lastShot: '2026-11-13' })).toBe(true);
    expect(cameTrue(answerNotNow({ ...dana, lastShot: '2026-11-20' }, T))).toBe(false);
    expect(cameTrue({ ...yes, pitch: { answer: 'yes' }, lastShot: T })).toBe(false); // no day kept
    expect(cameTrue(null)).toBe(false);
  });
  it('a yes on the day of a shoot is for the next one', () => {
    const again = answerYes({ ...dana, lastShot: T }, T);
    expect(saidYes(again)).toBe(true);
    expect(saidYes({ ...again, lastShot: '2026-11-15' })).toBe(false);
  });
  it('can be said again: the mood board to plan today, and the first yes kept', () => {
    const again = answerYes(shot, '2026-12-24');
    expect(again.next).toEqual(move('yes', '2026-12-24'));
    expect(saidYes(again)).toBe(true);
    expect(again.pitch).toEqual({ answer: 'yes', on: '2026-12-24', shot: '2026-11-20', earlier: [{ answer: 'yes', on: T }],
      before: { group: 'regular', groups: ['regular'], groupPicked: true, next: shot.next } });
    expect(answersOf(again)).toEqual([{ answer: 'yes', on: T }, { answer: 'yes', on: '2026-12-24' }]);
  });
  it('a third keeps both, in order', () => {
    const second = { ...answerYes(shot, '2026-12-24'), lastShot: '2027-01-10' };
    expect(answersOf(answerYes(second, '2027-02-01')).map((a) => a.on)).toEqual([T, '2026-12-24', '2027-02-01']);
  });
  it('Not now after it leaves them as they are now, not as before the first yes', () => {
    expect(answerNotNow(shot, '2026-12-24')).toMatchObject({ group: 'regular', groups: ['regular'], next: shot.next, pitch: { answer: 'no', earlier: [{ answer: 'yes', on: T }] } });
    const again = answerYes(shot, '2026-12-24');
    expect(answerNotNow(again, '2026-12-25')).toMatchObject({ group: 'regular', next: shot.next });
  });
});

describe('answerYes with a thank-you still to send', () => {
  it('keeps it for after the mood board', () => {
    const owed = move('thanks', '2026-11-12');
    expect(answerYes({ ...dana, next: owed }, T).next).toEqual({ ...move('yes', T), then: owed });
    expect(answerYes(dana, T).next).toEqual(move('yes', T));
  });
});

describe('answersOf', () => {
  it('is empty with no answer, or one with no day', () => {
    expect(answersOf(dana)).toEqual([]);
    expect(answersOf({ pitch: { answer: 'yes' } })).toEqual([]);
    expect(answersOf(null)).toEqual([]);
  });
});

describe('yesKey', () => {
  it('is the day of a first yes, and says which one after that', () => {
    expect(yesKey(answerYes(dana, T))).toBe(T);
    expect(yesKey({ pitch: { answer: 'yes', on: T, earlier: [{ answer: 'yes', on: T }] } })).toBe(`${T} 2`);
    expect(yesKey({ pitch: { answer: 'yes', on: T, earlier: [{}, {}] } })).toBe(`${T} 3`);
  });
  it("is '' with no yes", () => {
    expect(yesKey(dana)).toBe('');
    expect(yesKey({ pitch: { earlier: [{}] } })).toBe('');
    expect(yesKey(null)).toBe('');
  });
});
