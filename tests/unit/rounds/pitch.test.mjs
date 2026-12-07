// rounds/data/pitch.js: HOW DID THE PITCH GO? (connect/05), its answers and what a yes passes to Ref.
import { describe, it, expect } from 'vitest';
import { ANSWERS, pitchedOn, saidYes, asksAboutPitch, offersYes, answerPitch, yesLine, clientFor, answerCollab, saidCollab } from '../../../rounds/data/pitch.js';
import { newPerson } from '../../../rounds/data/person.js';
import { move, groupsOf } from '../../../rounds/data/plan.js';

const T = '2026-11-14';
const dana = { ...newPerson({ id: 'd', name: 'Dana Ortiz', group: 'prospect', instagram: '@danaortiz.studio' }, '2026-11-01'), next: move('followup', '2026-11-10', 1), pitched: '2026-11-03' };

describe('ANSWERS', () => {
  it('are the three in the mockup, in order', () => {
    expect(ANSWERS.map((a) => a.label)).toEqual(['No reply yet', 'Not now', "Yes, let's shoot"]);
    expect(ANSWERS.map((a) => a.key)).toEqual(['waiting', 'no', 'yes']);
  });
});

describe('pitchedOn', () => {
  it('gives the day kept on them', () => {
    expect(pitchedOn(dana, [{ personId: 'd', kind: 'pitch', day: '2026-10-01' }])).toBe('2026-11-03');
  });
  it('finds the latest pitch in the log, for one from before', () => {
    const lines = [
      { personId: 'd', kind: 'pitch', day: '2026-10-01' },
      { personId: 'd', kind: 'pitch', day: '2026-10-20' },
      { personId: 'd', kind: 'followup', day: '2026-10-27' },
      { personId: 'x', kind: 'pitch', day: '2026-11-01' },
    ];
    expect(pitchedOn({ ...dana, pitched: '' }, lines)).toBe('2026-10-20');
  });
  it('is empty when they were never pitched', () => {
    expect(pitchedOn({ ...dana, pitched: undefined })).toBe('');
    expect(pitchedOn({ ...dana, pitched: '' }, [{ personId: 'd', kind: 'hello', day: T }])).toBe('');
  });
});

describe('asksAboutPitch', () => {
  it('asks a prospect once their pitch is done: a follow up next, or nothing', () => {
    expect(asksAboutPitch(dana, '2026-11-03')).toBe(true);
    expect(asksAboutPitch({ ...dana, next: null }, '2026-11-03')).toBe(true);
  });
  it('does not ask before the pitch, or while one is due again', () => {
    expect(asksAboutPitch(dana, '')).toBe(false);
    expect(asksAboutPitch({ ...dana, next: move('pitch', T) }, '2026-11-03')).toBe(false);
  });
  it('does not ask someone let go', () => {
    expect(asksAboutPitch({ ...dana, letGo: true }, '2026-11-03')).toBe(false);
    expect(asksAboutPitch({ ...dana, group: 'client', letGo: true }, '2026-11-03')).toBe(false);
  });
  it('asks anyone else after a pitch too, whatever is next, until they answer (21 Nov)', () => {
    const lindsey = { ...newPerson({ id: 'l', name: 'Lindsey Tran', group: 'client' }, T), next: move('intros', '2027-01-10'), pitched: '2026-11-03' };
    expect(asksAboutPitch(lindsey, '2026-11-03')).toBe(true);
    expect(asksAboutPitch({ ...lindsey, group: 'new', next: null }, '2026-11-03')).toBe(true);
    expect(asksAboutPitch({ ...lindsey, group: 'regular', next: move('checkin', T) }, '2026-11-03')).toBe(true);
    // No reply yet keeps asking; Not now is an answer.
    expect(asksAboutPitch(answerPitch(lindsey, 'waiting', T), '2026-11-03')).toBe(true);
    expect(asksAboutPitch(answerPitch(lindsey, 'no', T), '2026-11-03')).toBe(false);
    // Never pitched: nothing to ask.
    expect(asksAboutPitch(lindsey, '')).toBe(false);
  });
  it('keeps asking after a yes until it is thanked for', () => {
    const yes = answerPitch(dana, 'yes', T);
    expect(asksAboutPitch(yes, '2026-11-03')).toBe(true);
    expect(asksAboutPitch(yes, '')).toBe(true); // someone who asked first
    expect(asksAboutPitch({ ...yes, next: move('intros', '2027-02-12') }, '2026-11-03')).toBe(false);
    expect(asksAboutPitch({ ...yes, next: null }, '2026-11-03')).toBe(false);
  });
});

describe('answerPitch', () => {
  it('Yes makes them a Client, with a thank-you for the yes today', () => {
    const yes = answerPitch(dana, 'yes', T);
    expect(yes).toMatchObject({ group: 'client', groupPicked: true, next: move('yes', T) });
    expect(yes.pitch).toEqual({ answer: 'yes', on: T, before: { group: 'prospect', groups: ['prospect'], groupPicked: false, next: dana.next } });
    expect(saidYes(yes)).toBe(true);
    expect(dana.group).toBe('prospect'); // the old one stays as it was
  });
  it('Not now lets them go quietly: nothing more planned', () => {
    const no = answerPitch(dana, 'no', T);
    expect(no).toMatchObject({ group: 'prospect', next: null, pitch: { answer: 'no', on: T } });
  });
  it('Not now leaves anyone but a prospect with their usual moves', () => {
    const lindsey = { ...newPerson({ id: 'l', name: 'Lindsey Tran', group: 'client' }, T), next: move('intros', '2027-01-10') };
    expect(answerPitch(lindsey, 'no', T)).toMatchObject({ group: 'client', next: move('intros', '2027-01-10'), pitch: { answer: 'no', on: T } });
    const reg = { ...newPerson({ id: 'r', name: 'Rae', group: 'regular' }, T), next: move('checkin', T) };
    expect(answerPitch(reg, 'no', T).next).toEqual(move('checkin', T));
    // Changed from a yes: back to their moves before it, not to nothing.
    expect(answerPitch(answerPitch(reg, 'yes', T), 'no', T)).toMatchObject({ group: 'regular', next: move('checkin', T) });
  });
  it('No reply yet keeps the follow ups as they were', () => {
    const wait = answerPitch(dana, 'waiting', T);
    expect(wait).toMatchObject({ group: 'prospect', next: dana.next, pitch: { answer: 'waiting' } });
  });
  it('can be changed: each answer starts from how they were before the first', () => {
    const yes = answerPitch(dana, 'yes', T);
    const back = answerPitch(yes, 'waiting', '2026-11-15');
    expect(back).toMatchObject({ group: 'prospect', groupPicked: false, next: dana.next, pitch: { answer: 'waiting', on: '2026-11-15', before: yes.pitch.before } });
    expect(saidYes(back)).toBe(false);
    const no = answerPitch(answerPitch(dana, 'no', T), 'yes', T);
    expect(no.pitch.before.next).toEqual(dana.next);
  });
  it('gives a yes to someone who asked first, whatever their group', () => {
    const ana = { ...newPerson({ id: 'a', name: 'Ana', group: 'new' }, T), groupPicked: true };
    const yes = answerPitch(ana, 'yes', T);
    expect(yes).toMatchObject({ group: 'client', next: move('yes', T) });
    expect(answerPitch(yes, 'waiting', T)).toMatchObject({ group: 'new', groupPicked: true, next: ana.next });
  });
  it('takes how they are now when an earlier answer kept nothing of before', () => {
    const odd = { ...dana, pitch: { answer: 'no', on: '2026-11-05' } };
    expect(answerPitch(odd, 'yes', T).pitch.before).toEqual({ group: 'prospect', groups: ['prospect'], groupPicked: false, next: dana.next });
    expect(answerPitch({ ...dana, next: undefined, groupPicked: undefined }, 'no', T).pitch.before).toEqual({ group: 'prospect', groups: ['prospect'], groupPicked: false, next: null });
  });
  it('leaves them as they are for an answer it does not know', () => {
    expect(answerPitch(dana, 'maybe', T)).toBe(dana);
    expect(answerPitch(dana, undefined, T)).toBe(dana);
  });
});

describe('saidYes', () => {
  it('is a yes still to be thanked for', () => {
    expect(saidYes(dana)).toBe(false);
    expect(saidYes({ ...dana, pitch: { answer: 'no' } })).toBe(false);
    expect(saidYes({ ...dana, pitch: { answer: 'yes' }, next: null })).toBe(false);
    expect(saidYes({ ...dana, pitch: { answer: 'yes' }, next: move('yes', T) })).toBe(true);
  });
});

describe('yesLine', () => {
  it('says they are a client now, and when they were pitched', () => {
    expect(yesLine('2026-11-03')).toBe('Client now. Pitched 3 Nov.');
  });
  it('says only that, for someone who asked first', () => {
    expect(yesLine('')).toBe('Client now.');
    expect(yesLine(undefined)).toBe('Client now.');
  });
});

describe('clientFor', () => {
  it('passes their name, Instagram handle and pitch day to Ref', () => {
    expect(clientFor({ ...dana, instagram: 'danaortiz.studio' }, '2026-11-03')).toEqual({ name: 'Dana Ortiz', handle: 'danaortiz.studio', pitched: '2026-11-03' });
  });
  it('leaves out what they do not have', () => {
    expect(clientFor({ name: 'Ana', instagram: '' }, '')).toEqual({ name: 'Ana', handle: '', pitched: '' });
    expect(clientFor({ name: 'Ana' })).toEqual({ name: 'Ana', handle: '', pitched: '' });
  });
});

describe('offersYes (YES, LET\'S SHOOT on their page)', () => {
  it('is there for anyone still here who has not said yes', () => {
    expect(offersYes(dana)).toBe(true);
    expect(offersYes({ ...dana, group: 'client', pitched: '' })).toBe(true);
    expect(offersYes(answerPitch(dana, 'no', T))).toBe(true);
    expect(offersYes(answerPitch(dana, 'waiting', T))).toBe(true);
  });
  it('is not there once they said yes, or for someone let go', () => {
    expect(offersYes(answerPitch(dana, 'yes', T))).toBe(false);
    expect(offersYes({ ...answerPitch(dana, 'yes', T), next: null })).toBe(false);
    expect(offersYes({ ...dana, letGo: true })).toBe(false);
  });
  it('is not there while the page already asks how the pitch went', () => {
    expect(offersYes(dana, true)).toBe(false);
    expect(offersYes(dana, false)).toBe(true);
  });
  it('nothing for no one', () => {
    expect(offersYes(null)).toBe(false);
    expect(offersYes(undefined)).toBe(false);
  });
});

describe('answerCollab (Starky, 7 Dec: a collaborator wants to shoot again)', () => {
  const ana = newPerson({ id: 'a', name: 'Ana Lima', group: 'new' }, '2026-11-01');
  it('makes someone new a Regular, with Working together next today', () => {
    const after = answerCollab(ana, T);
    expect(groupsOf(after)).toEqual(['regular']);
    expect(after.group).toBe('regular');
    expect(after.groupPicked).toBe(true);
    expect(after.next).toEqual(move('together', T));
    expect(after.pitch).toMatchObject({ answer: 'collab', on: T });
    expect(saidCollab(after)).toBe(true);
  });
  it('takes back a client yes: Client goes, the groups from before come back', () => {
    const yes = answerPitch(ana, 'yes', T);
    expect(groupsOf(yes)).toContain('client');
    const after = answerCollab(yes, T);
    expect(groupsOf(after)).toEqual(['regular']);
    expect(after.pitch.before).toEqual(yes.pitch.before);
    // and a client yes after it still starts from before the first answer
    const again = answerPitch(after, 'yes', T);
    expect(groupsOf(again)).toEqual(['regular', 'client']);
  });
  it('keeps a Client who was one already (booked before), and drops Prospect', () => {
    const both = { ...ana, group: 'client', groups: ['client'] };
    expect(groupsOf(answerCollab(both, T))).toEqual(['regular', 'client']);
    expect(groupsOf(answerCollab(dana, T))).toEqual(['regular']);
  });
  it("stops the page asking how the pitch went and hides the page's chip", () => {
    const after = answerCollab(dana, T);
    expect(asksAboutPitch(after, '2026-11-03')).toBe(false);
    expect(offersYes(after)).toBe(false);
    expect(saidYes(after)).toBe(false);
  });
  it('keeps how they were before, for a later client yes: picked groups, no move, an older yes kept only group', () => {
    const picked = answerCollab({ ...ana, groupPicked: true, next: null }, T);
    expect(picked.pitch.before).toEqual({ group: 'new', groups: ['new'], groupPicked: true, next: null });
    const old = { ...ana, group: 'client', groups: ['client'], pitch: { answer: 'yes', on: T, before: { group: 'prospect', groupPicked: false, next: null } } };
    expect(groupsOf(answerCollab(old, T))).toEqual(['regular']);
  });
  it('saidCollab is false without an answer, or with another', () => {
    expect(saidCollab(ana)).toBe(false);
    expect(saidCollab(answerPitch(ana, 'yes', T))).toBe(false);
    expect(saidCollab({ ...ana, pitch: null })).toBe(false);
  });
});
