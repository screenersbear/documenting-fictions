// rounds/data/shoot-yes.js: SHOOTING TOGETHER SOON? on a person's page (18
// Dec, in place of How did the pitch go): Yes makes them a collaborator with
// the mood board to plan next, Not now puts back what they had, and what a
// yes passes to Ref.
import { describe, it, expect } from 'vitest';
import { saidYes, boardToPlan, offersYes, answerYes, answerNotNow, yesLine, clientFor } from '../../../rounds/data/shoot-yes.js';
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
