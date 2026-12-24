// rounds/data/eye-people.js: people from The Eye's shoots, once a shoot is captured.
import { describe, it, expect } from 'vitest';
import { AFTER_SHOOT, shootPeople, bringIn, eyeId } from '../../../rounds/data/eye-people.js';
import { newPerson } from '../../../rounds/data/person.js';
import { move } from '../../../rounds/data/plan.js';
import { answerYes, saidYes } from '../../../rounds/data/shoot-yes.js';

const T = '2026-11-14';
const ids = () => { let n = 0; return () => `p${++n}`; };
const shoot = (id, date, more = {}) => ({ id, date, status: 'captured', title: 'Rooftop portraits', talents: [], teamMembers: [], ...more });
const maya = { id: 't1', name: ' Maya R. ', socialHandles: [{ platform: 'tiktok', handle: '@mayatok' }, { platform: 'instagram', handle: '@maya.rr' }] };

describe('AFTER_SHOOT', () => {
  it('is Captured and every stage after it', () => {
    expect(AFTER_SHOOT).toEqual(['captured', 'waiting_for_selects', 'editing', 'delivered']);
  });
});

describe('shootPeople', () => {
  it('lists the talent with their handles and photo, then the team', () => {
    const s = shoot('s1', T, {
      talents: [maya, { name: '  ' }, null, { name: 'Ana' }],
      teamMembers: [{ role: 'Makeup', name: 'Jules', socialPlatform: 'tiktok', socialHandle: '@jules' }, { name: 'Sam', socialHandle: 'sam.k' }, { role: 'Styling', name: 'Lee', socialPlatform: 'other', socialHandle: 'lee' }, { role: 'Hair' }],
    });
    expect(shootPeople(s)).toEqual([
      { name: 'Maya R.', role: 'Talent', instagram: 'maya.rr', tiktok: 'mayatok', photoKey: 's1__talent_t1' },
      { name: 'Ana', role: 'Talent', instagram: '', tiktok: '', photoKey: '' },
      { name: 'Jules', role: 'Makeup', instagram: '', tiktok: 'jules', photoKey: '' },
      { name: 'Sam', role: 'Team', instagram: 'sam.k', tiktok: '', photoKey: '' },
      { name: 'Lee', role: 'Styling', instagram: '', tiktok: '', photoKey: '' },
    ]);
  });
  it('is no one for a shoot with no one on it', () => {
    expect(shootPeople({ id: 's' })).toEqual([]);
  });
});

describe('bringIn', () => {
  it('brings in everyone from a captured shoot, with a thank you for the day after', () => {
    const s = shoot('s1', '2026-11-10', { talents: [maya], teamMembers: [{ role: 'Makeup', name: 'Jules' }] });
    const { changed, seen, brought } = bringIn([], [s], [], T, ids());
    expect(seen).toEqual(['s1']);
    expect(brought).toEqual([{ shootId: 's1', title: 'Rooftop portraits', names: ['Maya R.', 'Jules'] }]);
    expect(changed.map((p) => [p.id, p.name, p.group, p.source, p.where, p.shoots, p.lastShot, p.photoKey, p.next])).toEqual([
      ['p1', 'Maya R.', 'new', 'eye', 'Talent on Rooftop portraits', ['s1'], '2026-11-10', 's1__talent_t1', move('thanks', '2026-11-11')],
      ['p2', 'Jules', 'new', 'eye', 'Makeup on Rooftop portraits', ['s1'], '2026-11-10', '', move('thanks', '2026-11-11')],
    ]);
  });
  it('leaves shoots not captured yet, seen before, with no day, or not shoots at all', () => {
    const shoots = [shoot('a', T, { status: 'planning', talents: [maya] }), shoot('b', T, { talents: [maya] }), shoot('c', '', { talents: [maya] }), null, { date: T, status: 'captured' }];
    const { changed, seen, brought } = bringIn([], [...shoots, shoot('e', T)], ['b'], T, ids());
    expect(brought).toEqual([]); // e: a shoot with no one on it
    expect(changed).toEqual([]);
    expect(seen).toEqual(['b', 'e']);
    expect(bringIn([], undefined, [], T, ids())).toEqual({ changed: [], seen: [], brought: [] });
  });
  it('adds a shoot to someone Rounds has, and they become a Regular after three', () => {
    const had = { ...newPerson({ id: 'm', name: 'Maya', instagram: 'maya.rr', photoKey: 'old' }, T), shoots: ['x', 'y'], lastShot: '2026-11-12' };
    const { changed } = bringIn([had], [shoot('s1', '2026-11-11', { talents: [maya] })], [], T, ids());
    expect(changed).toHaveLength(1);
    expect(changed[0]).toMatchObject({ id: 'm', name: 'Maya', group: 'regular', shoots: ['x', 'y', 's1'], lastShot: '2026-11-12', photoKey: 'old', next: move('checkin', '2026-12-23') });
  });
  it('takes a handle or photo from The Eye when Rounds has none', () => {
    const had = newPerson({ id: 'm', name: 'Maya R.' }, T);
    const { changed } = bringIn([had], [shoot('s1', T, { talents: [maya] })], [], T, ids());
    expect(changed[0]).toMatchObject({ id: 'm', instagram: 'maya.rr', photoKey: 's1__talent_t1' });
  });
  it('keeps a group picked by hand, and leaves the moves of someone let go', () => {
    const picked = { ...newPerson({ id: 'a', name: 'Ana' }, T), groupPicked: true, shoots: ['x', 'y'] };
    const gone = { ...newPerson({ id: 'b', name: 'Bo', next: null }, T), letGo: true };
    const { changed } = bringIn([picked, gone], [shoot('s1', T, { talents: [{ name: 'Ana' }, { name: 'Bo' }] })], [], T, ids());
    expect(changed.map((p) => [p.id, p.group, p.next])).toEqual([['a', 'new', move('thanks', '2026-11-15')], ['b', 'new', null]]);
  });
  it('counts a shoot once for someone on it twice, and goes through shoots in date order', () => {
    const s1 = shoot('s1', '2026-11-12', { talents: [{ name: 'Ana' }], teamMembers: [{ role: 'Styling', name: 'ana' }] });
    const s0 = shoot('s0', '2026-08-01', { status: 'delivered', title: '', talents: [{ name: 'Ana' }] });
    const { changed, seen, brought } = bringIn([], [s1, s0], [], T, ids());
    expect(seen).toEqual(['s0', 's1']);
    expect(brought).toEqual([{ shootId: 's0', title: '', names: ['Ana'] }, { shootId: 's1', title: 'Rooftop portraits', names: ['Ana'] }]);
    expect(changed).toHaveLength(1);
    expect(changed[0]).toMatchObject({ where: 'Talent on a shoot', shoots: ['s0', 's1'], lastShot: '2026-11-12', next: move('thanks', '2026-11-13') });
  });
  it('gives someone from an old shoot a check-in, not a thank you', () => {
    const { changed } = bringIn([], [shoot('s0', '2026-08-01', { talents: [{ name: 'Ana' }] })], [], T, ids());
    expect(changed[0].next).toEqual(move('checkin', T));
  });
});

// Two devices opened after the same shoot each made the person, with the same
// thank you to send twice (24 Dec).
describe('eyeId', () => {
  it('is the same for the same person on the same shoot, on any device', () => {
    expect(eyeId('s1', 'ana')).toBe(eyeId('s1', 'ana'));
    expect(eyeId('s1', 'ana')).toMatch(/^eye-[0-9a-f]{16}$/);
  });
  it('differs for another person, another shoot, or the same letters split differently', () => {
    const all = [eyeId('s1', 'ana'), eyeId('s1', 'bo'), eyeId('s2', 'ana'), eyeId('s1a', 'na'), eyeId('', ''), eyeId('s1', 'zoë')];
    expect(new Set(all).size).toBe(all.length);
  });
  it('does not repeat over thousands of people', () => {
    const all = new Set();
    for (let i = 0; i < 20000; i++) all.add(eyeId(`s${i % 200}`, `person ${i}`));
    expect(all.size).toBe(20000);
  });
  it('makes two devices bring in one person, even one renamed since', () => {
    const shoots = [shoot('s1', T, { talents: [{ name: 'Ana' }] })];
    const mac = bringIn([], shoots, [], T, eyeId).changed[0];
    const phone = bringIn([], shoots, [], T, eyeId).changed[0];
    expect(phone.id).toBe(mac.id);
    const again = bringIn([{ ...mac, name: 'Ana Maria Lopes', next: null }], shoots, [], T, eyeId);
    expect(again.changed).toEqual([]); // that person has the shoot already: nothing planned again
  });
});

describe('bringIn, people added late', () => {
  const s1 = shoot('s1', '2026-11-10', { talents: [{ name: 'Ana' }, { name: 'Lee' }] });
  const ana = { ...newPerson({ id: 'a', name: 'Ana', next: null }, T), shoots: ['s1'], lastShot: '2026-11-10' };
  const late = { late: { s1: [{ name: 'Lee', role: 'Talent', instagram: '', tiktok: '', photoKey: '' }] } };
  it('brings in only them, and notes everyone on the shoot', () => {
    const { changed, seen, brought } = bringIn([ana], [s1], ['s1'], T, eyeId, late);
    expect(changed.map((p) => [p.name, p.next])).toEqual([['Lee', move('thanks', '2026-11-11')]]);
    expect(seen).toEqual(['s1']);
    expect(brought).toEqual([{ shootId: 's1', title: 'Rooftop portraits', names: ['Ana', 'Lee'] }]);
  });
  it('keeps what is next for someone shot again since', () => {
    const lee = { ...newPerson({ id: 'l', name: 'Lee', next: move('checkin', '2027-01-01') }, T), shoots: ['s2'], lastShot: '2026-11-13' };
    const [q] = bringIn([lee], [s1], ['s1'], T, eyeId, late).changed;
    expect(q).toMatchObject({ shoots: ['s2', 's1'], lastShot: '2026-11-13', next: lee.next });
    expect(bringIn([{ ...lee, next: null }], [s1], ['s1'], T, eyeId, late).changed[0].next).toEqual(move('thanks', '2026-11-11'));
  });
  it('leaves out someone deleted from Rounds', () => {
    expect(bringIn([ana], [s1], ['s1'], T, eyeId, { ...late, gone: [eyeId('s1', 'name:lee')] }).changed).toEqual([]);
  });
  it('a yes comes true with the shoot: a first shoot gets its thank-you', () => {
    const yes = answerYes(newPerson({ id: 'a', name: 'Ana' }, T), '2026-11-08');
    const [q] = bringIn([yes], [s1], [], T, eyeId).changed;
    expect(saidYes(q)).toBe(false);
    expect(q).toMatchObject({ group: 'regular', next: move('thanks', '2026-11-11') });
  });
});

it('bringIn plans what is next after a shoot of the same day, or one not seen before', () => {
  const on = (id) => shoot(id, '2026-11-10', { talents: [{ name: 'Lee' }] });
  const lee = (lastShot) => ({ ...newPerson({ id: 'l', name: 'Lee', next: move('hello', '2027-01-01') }, T), shoots: ['s2'], lastShot });
  const late = { late: { s1: [{ name: 'Lee', role: 'Talent', instagram: '', tiktok: '', photoKey: '' }] } };
  expect(bringIn([lee('2026-11-10')], [on('s1')], ['s1'], T, eyeId, late).changed[0].next.kind).not.toBe('hello');
  expect(bringIn([lee('2026-11-13')], [on('s1')], [], T, eyeId).changed[0].next.kind).not.toBe('hello');
});
