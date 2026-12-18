// rounds/data/after-delivery.js: Follow up on the photos (Starky, 7 Dec), for
// a delivered shoot's talent, three days after the delivery.
import { describe, it, expect } from 'vitest';
import { LATE, AFTER, deliveredDay, deliveriesDue, followUpPhotos, takeDeliveries } from '../../../rounds/data/after-delivery.js';
import { move, afterDone } from '../../../rounds/data/plan.js';

const T = '2026-12-07';
const at = (y, m, d, h = 15) => new Date(y, m - 1, d, h, 0).toISOString();
const shoot = (id, o = {}) => ({
  id, title: `Shoot ${id}`, date: '2026-11-20', status: 'delivered', deliveredAt: at(2026, 12, 6),
  talents: [{ id: 't1', name: 'June Park', socialHandles: [{ platform: 'instagram', handle: '@junepark' }] }],
  teamMembers: [{ name: 'Iryna Bo', role: 'MUA', socialHandle: 'iryna.hmua' }], ...o,
});
const june = { id: 'j', name: 'June Park', instagram: 'junepark', group: 'new', groups: ['new'], shoots: ['s1'], letGo: false, next: move('thanks', '2026-11-21') };
const iryna = { id: 'i', name: 'Iryna Bo', instagram: 'iryna.hmua', group: 'regular', groups: ['regular'], shoots: ['s1'], letGo: false, next: move('checkin', '2027-01-05') };

describe('deliveredDay', () => {
  it('is the day of deliveredAt, as the phone counts it', () => {
    expect(deliveredDay(shoot('s1'))).toBe('2026-12-06');
    expect(deliveredDay(shoot('s1', { deliveredAt: at(2026, 12, 31, 23) }))).toBe('2026-12-31');
    expect(deliveredDay(shoot('s1', { deliveredAt: at(2027, 1, 1, 0) }))).toBe('2027-01-01');
  });
  it("is '' for a shoot not delivered, or without a good deliveredAt", () => {
    expect(deliveredDay(shoot('s1', { status: 'editing' }))).toBe('');
    expect(deliveredDay(shoot('s1', { deliveredAt: undefined }))).toBe('');
    expect(deliveredDay(shoot('s1', { deliveredAt: 'not a date' }))).toBe('');
    expect(deliveredDay(shoot('s1', { deliveredAt: 5 }))).toBe('');
    expect(deliveredDay(null)).toBe('');
  });
});

describe('deliveriesDue', () => {
  it('takes shoots delivered today back to LATE days ago, oldest first, not seen', () => {
    const shoots = [shoot('a', { deliveredAt: at(2026, 12, 7) }), shoot('b', { deliveredAt: at(2026, 11, 23) }), shoot('c', { deliveredAt: at(2026, 11, 22) }), shoot('d', { deliveredAt: at(2026, 12, 8) })];
    expect(LATE).toBe(14);
    expect(deliveriesDue(shoots, T).map(({ s, day }) => [s.id, day])).toEqual([['b', '2026-11-23'], ['a', '2026-12-07']]);
    expect(deliveriesDue(shoots, T, ['b']).map(({ s }) => s.id)).toEqual(['a']);
  });
  it('is nothing for no shoots, odd entries, or none delivered', () => {
    expect(deliveriesDue(undefined, T)).toEqual([]);
    expect(deliveriesDue([null, {}, shoot('', {}), shoot('x', { status: 'captured' })], T)).toEqual([]);
  });
});

describe('followUpPhotos', () => {
  it('is due AFTER days after the delivery, with the shoot on it; a waiting thank-you is folded in', () => {
    expect(AFTER).toBe(3);
    expect(followUpPhotos(june, shoot('s1'), '2026-12-06').next).toEqual({ kind: 'delivered', due: '2026-12-09', step: 0, shootId: 's1', shoot: 'Shoot s1' });
  });
  it('stands in for another move, which comes back once it is done', () => {
    const p = followUpPhotos(iryna, shoot('s1'), '2026-12-30');
    expect(p.next.then).toEqual(iryna.next);
    expect(p.next.due).toBe('2027-01-02');
    expect(afterDone(p, '2027-01-02')).toEqual(iryna.next);
  });
  it('another of these gives back what the first stood in for; nothing, with no move or title', () => {
    const once = followUpPhotos(iryna, shoot('s1'), T);
    expect(followUpPhotos(once, shoot('s2'), T).next.then).toEqual(iryna.next);
    const bare = followUpPhotos({ ...june, next: null }, shoot('s3', { title: '  ' }), T).next;
    expect(bare).toEqual({ kind: 'delivered', due: '2026-12-10', step: 0, shootId: 's3' });
    expect(followUpPhotos({ ...june, next: { kind: 'delivered', due: T, step: 0 } }, shoot('s4', { title: undefined }), T).next.then).toBeUndefined();
  });
  it('once done with nothing waiting: a check-in later, for a Collaborator (an old Client) too', () => {
    const done = followUpPhotos({ ...june, next: null }, shoot('s1'), T);
    expect(afterDone(done, T)).toEqual(move('checkin', '2027-01-18'));
    expect(afterDone({ ...done, group: 'prospect' }, T)).toEqual(move('checkin', '2027-01-18'));
    expect(afterDone({ ...done, group: 'client', groups: ['client'] }, T)).toEqual(move('checkin', '2027-01-18'));
    expect(afterDone({ ...done, group: 'regular', groups: ['regular'] }, T)).toEqual(move('checkin', '2027-01-18'));
  });
});

describe('takeDeliveries', () => {
  it("gives the shoot's talent the move (not its team), and notes the shoot seen", () => {
    const { changed, seen } = takeDeliveries([june, iryna], [shoot('s1')], T, ['old']);
    expect(changed.map((p) => [p.id, p.next.kind, p.next.due])).toEqual([['j', 'delivered', '2026-12-09']]);
    expect(seen).toEqual(['old', 's1']);
  });
  it('matches the talent by name too, and leaves out anyone let go or not in Rounds', () => {
    const byName = { ...june, instagram: '' };
    expect(takeDeliveries([byName], [shoot('s1')], T).changed).toHaveLength(1);
    expect(takeDeliveries([{ ...june, letGo: true }], [shoot('s1')], T).changed).toEqual([]);
    expect(takeDeliveries([iryna], [shoot('s1')], T)).toEqual({ changed: [], seen: ['s1'] });
  });
  it('once per person per shoot (on it twice), the last shoot leading, nothing for nothing due', () => {
    const twice = shoot('s1', { talents: [{ id: 't1', name: 'June Park' }, { id: 't2', name: 'june park' }] });
    const later = shoot('s2', { deliveredAt: at(2026, 12, 7) });
    const { changed } = takeDeliveries([june], [later, twice], T);
    expect(changed).toHaveLength(1);
    expect(changed[0].next).toMatchObject({ kind: 'delivered', shootId: 's2', due: '2026-12-10' });
    expect(changed[0].next.then).toBeUndefined();
    expect(takeDeliveries([june], [], T)).toEqual({ changed: [], seen: [] });
  });
});
