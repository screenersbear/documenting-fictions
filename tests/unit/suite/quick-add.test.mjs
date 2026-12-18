// data/quick-add.js: Met someone new from the pencil sheet: they go in
// Rounds (an ask), and with Set up a shoot, an Idea waits in The Eye with
// them on it.
import { describe, it, expect, beforeEach, vi } from 'vitest';

let Q;
beforeEach(async () => {
  vi.resetModules();
  delete window.DFQuickAdd;
  await import('../../../data/quick-add.js');
  Q = window.DFQuickAdd;
});
const card = { name: '  Noor   Ali ', handle: ' @@noor.ali ', roles: ['Model', 'Actor'], ownWords: '' };

describe('what they do', () => {
  it("is the chips picked in the chips' order, then your own words", () => {
    expect(Q.rolesOf(['Actor', 'Model'], '')).toEqual(['Model', 'Actor']);
    expect(Q.rolesOf(['Photographer', 'Model'], ' set  designer ')).toEqual(['Model', 'Photographer', 'set designer']);
    expect(Q.rolesOf([], 'model')).toEqual(['model']);
    expect(Q.rolesOf(['Model'], 'model')).toEqual(['Model']);
    expect(Q.rolesOf(null, null)).toEqual([]);
    expect(Q.rolesOf(['Juggler'], '')).toEqual([]);
  });
});

describe('saving', () => {
  it('needs only a name', () => {
    expect(Q.ready(card)).toBe(true);
    expect(Q.ready({ name: '  ' })).toBe(false);
    expect(Q.ready(null)).toBe(false);
  });
  it('asks Rounds to add them, met today', () => {
    expect(Q.askFor(card, 'p1', '2026-12-18')).toEqual({ do: 'add', personId: 'p1', name: 'Noor Ali', handle: 'noor.ali', roles: ['Model', 'Actor'], met: '2026-12-18' });
  });
  it('makes an Idea in The Eye on its day, them on it as talent', () => {
    expect(Q.shootFor(card, { id: 's1', talentId: 't1', date: '2027-01-10', whose: 'collab' })).toEqual({
      id: 's1', title: 'Shoot with Noor', date: '2027-01-10', status: 'prospect', whose: 'collab', category: 'test_shoot',
      talents: [{ id: 't1', name: 'Noor Ali', socialHandles: [{ platform: 'instagram', handle: 'noor.ali' }], photo: '', role: 'Model, Actor' }],
    });
  });
  it('gives the shoot its kind from whose it is, Collab when unknown, no day when the day is wrong', () => {
    expect(Q.shootFor(card, { id: 's', talentId: 't', date: '2027-01-10', whose: 'commissioned' }).category).toBe('commercial');
    expect(Q.shootFor(card, { id: 's', talentId: 't', date: '2027-01-10', whose: 'personal' }).category).toBe('other');
    const s = Q.shootFor({ name: 'Mo' }, { id: 's', talentId: 't', date: 'soon', whose: 'hmm' });
    expect(s).toMatchObject({ whose: 'collab', category: 'test_shoot', date: '' });
    expect(s.talents[0]).toEqual({ id: 't', name: 'Mo', socialHandles: [], photo: '', role: '' });
  });
  it("adds the shoot to The Eye's saved things, or starts them", () => {
    expect(Q.withShoot({ shoots: [{ id: 'a' }], other: 1 }, { id: 'b' })).toEqual({ shoots: [{ id: 'a' }, { id: 'b' }], other: 1 });
    expect(Q.withShoot(null, { id: 'b' })).toEqual({ shoots: [{ id: 'b' }] });
    expect(Q.withShoot({ shoots: 'x' }, { id: 'b' })).toEqual({ shoots: [{ id: 'b' }] });
    expect(Q.withShoot([], { id: 'b' })).toEqual({ shoots: [{ id: 'b' }] });
  });
  it('says where they went', () => {
    expect(Q.savedWords(card, true)).toBe("Noor's in Rounds. The shoot waits in The Eye.");
    expect(Q.savedWords(card, false)).toBe("Noor's in Rounds.");
    expect(Q.savedWords({ name: '' }, false)).toBe("They're in Rounds.");
    expect(Q.firstName('  ')).toBe('');
  });
});
