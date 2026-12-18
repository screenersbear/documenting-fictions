// data/pencil.js: the pencil sheet's loose notes (df-notes, the old Yours
// list moved in once), today's shoot, and the guesses at where a note goes.
import { describe, it, expect, beforeEach, vi } from 'vitest';

let P;
beforeEach(async () => {
  localStorage.clear();
  vi.resetModules();
  delete window.DFPencil;
  await import('../../../data/pencil.js');
  P = window.DFPencil;
});
const NOW = new Date('2026-12-18T15:00:00Z');
const broken = () => ({ getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => { throw new Error('no'); } });

describe('loose notes', () => {
  it('starts with none, and a note added goes on top with its words tidied', () => {
    expect(P.readNotes(localStorage)).toEqual([]);
    const a = P.addNote(localStorage, '  Ask   about the rooftop ', NOW);
    const b = P.addNote(localStorage, 'Green gel', new Date(NOW.getTime() + 1000));
    expect(a).toEqual({ id: expect.stringMatching(/^n/), text: 'Ask about the rooftop', at: NOW.toISOString() });
    expect(P.readNotes(localStorage).map((n) => n.text)).toEqual(['Green gel', 'Ask about the rooftop']);
    expect(a.id).not.toBe(b.id);
  });
  it('keeps nothing for empty words, and cuts a long one', () => {
    expect(P.addNote(localStorage, '   ', NOW)).toBeNull();
    expect(P.addNote(localStorage, null, NOW)).toBeNull();
    expect(P.addNote(localStorage, 'x'.repeat(500), NOW).text).toHaveLength(P.MOST);
  });
  it('gives null when storage refuses, and reads nothing from it', () => {
    expect(P.addNote(broken(), 'Hi', NOW)).toBeNull();
    expect(P.readNotes(broken())).toEqual([]);
  });
  it('leaves out anything kept that is not a note', () => {
    localStorage.setItem('df-notes', JSON.stringify([{ id: 'a', text: 'one' }, { id: '', text: 'x' }, { id: 'b', text: '  ' }, null, 'str', { id: 'c', text: 'two', at: 5 }]));
    expect(P.readNotes(localStorage)).toEqual([{ id: 'a', text: 'one', at: '' }, { id: 'c', text: 'two', at: '' }]);
    localStorage.setItem('df-notes', '{"not":"a list"}');
    expect(P.readNotes(localStorage)).toEqual([]);
    localStorage.setItem('df-notes', 'not json');
    expect(P.readNotes(localStorage)).toEqual([]);
  });
  it('drops one and gives what is left', () => {
    const a = P.addNote(localStorage, 'one', NOW);
    P.addNote(localStorage, 'two', NOW);
    expect(P.dropNote(localStorage, a.id).map((n) => n.text)).toEqual(['two']);
    expect(P.readNotes(localStorage).map((n) => n.text)).toEqual(['two']);
    expect(P.dropNote(localStorage, 'nope').map((n) => n.text)).toEqual(['two']);
  });
});

describe('the old Yours list moves in once', () => {
  it('moves each item after the notes there, then the old list goes', () => {
    P.addNote(localStorage, 'mine', NOW);
    localStorage.setItem('df-yours', JSON.stringify([{ id: 'y1', title: ' Call the print shop ', at: '2026-12-01T00:00:00Z' }, { id: 'y2', title: '' }, { id: 3, title: 'x' }, { id: 'y4', title: 'Book the studio' }]));
    expect(P.moveOld(localStorage)).toBe(2);
    expect(P.readNotes(localStorage)).toEqual([
      expect.objectContaining({ text: 'mine' }),
      { id: 'y1', text: 'Call the print shop', at: '2026-12-01T00:00:00Z' },
      { id: 'y4', text: 'Book the studio', at: '' },
    ]);
    expect(localStorage.getItem('df-yours')).toBeNull();
    expect(P.moveOld(localStorage)).toBe(0);
  });
  it('does not bring one in twice', () => {
    localStorage.setItem('df-notes', JSON.stringify([{ id: 'y1', text: 'here already' }]));
    localStorage.setItem('df-yours', JSON.stringify([{ id: 'y1', title: 'again' }]));
    expect(P.moveOld(localStorage)).toBe(0);
    expect(P.readNotes(localStorage)).toHaveLength(1);
    expect(localStorage.getItem('df-yours')).toBeNull();
  });
  it('moves nothing when storage refuses or there is no old list', () => {
    expect(P.moveOld(broken())).toBe(0);
    expect(P.moveOld(localStorage)).toBe(0);
    const half = { getItem: (k) => (k === 'df-yours' ? '[{"id":"y","title":"t"}]' : null), setItem: () => { throw new Error('full'); }, removeItem: vi.fn() };
    expect(P.moveOld(half)).toBe(0);
    expect(half.removeItem).not.toHaveBeenCalled();
    const stuck = { getItem: (k) => (k === 'df-yours' ? '[{"id":"y","title":"t"}]' : null), setItem: () => {}, removeItem: () => { throw new Error('no'); } };
    expect(P.moveOld(stuck)).toBe(1);
  });
});

describe("today's shoot", () => {
  const shoots = [
    { id: 'a', date: '2026-12-18', startTime: '14:00', status: 'planned' },
    { id: 'b', date: '2026-12-18', startTime: '09:00', status: 'planned' },
    { id: 'c', date: '2026-12-18', status: 'prospect' },
    { id: 'd', date: '2026-12-19' },
    null,
    { date: '2026-12-18' },
  ];
  it('is the one dated today, earliest first, never an idea', () => {
    expect(P.todayShoot(shoots, '2026-12-18').id).toBe('b');
    expect(P.todayShoot([{ id: 'x', date: '2026-12-18' }, { id: 'y', date: '2026-12-18', startTime: '08:00' }], '2026-12-18').id).toBe('x');
    expect(P.todayShoot([{ id: 'y', date: '2026-12-18', startTime: '08:00' }, { id: 'x', date: '2026-12-18' }, { id: 'z', date: '2026-12-18' }], '2026-12-18').id).toBe('x');
  });
  it('is none on a day with no shoot, or with no shoots at all', () => {
    expect(P.todayShoot(shoots, '2026-12-20')).toBeNull();
    expect(P.todayShoot(null, '2026-12-18')).toBeNull();
    expect(P.todayShoot([shoots[2]], '2026-12-18')).toBeNull();
  });
});

describe('a note filed with a shoot', () => {
  const state = { shoots: [{ id: 'a', generalNotes: 'Bring the ladder' }, { id: 'b' }, null], other: 1 };
  it('goes on a line of its own under its notes', () => {
    expect(P.noteOnShoot(state, 'a', ' green  gel ').shoots[0].generalNotes).toBe('Bring the ladder\ngreen gel');
    expect(P.noteOnShoot(state, 'b', 'first').shoots[1].generalNotes).toBe('first');
    expect(P.noteOnShoot(state, 'b', 'first').other).toBe(1);
    expect(P.noteOnShoot(state, 'b', 'first').shoots[2]).toBeNull();
  });
  it('is nothing with no words, no such shoot, or no shoots', () => {
    expect(P.noteOnShoot(state, 'a', '  ')).toBeNull();
    expect(P.noteOnShoot(state, 'z', 'x')).toBeNull();
    expect(P.noteOnShoot(null, 'a', 'x')).toBeNull();
    expect(P.noteOnShoot({ shoots: 'x' }, 'a', 'x')).toBeNull();
  });
});

describe('where a note goes', () => {
  const people = [
    { name: 'Maya Lin', roundsId: 'r-maya' },
    { name: 'Al', roundsId: 'r-al' },
    { name: 'Noor', roundsId: '' },
    { name: '', roundsId: 'r-x' },
    { name: 'A', roundsId: 'r-a' },
    null,
    { name: 'Maya Brooks', roundsId: 'r-maya-b' },
  ];
  const shoots = [
    { id: 's1', title: 'Rooftop portraits', date: '2026-12-20' },
    { id: 's2', title: 'Rooftop test shoot', date: '2026-11-01' },
    { id: 's3', title: 'Studio Beauty', date: '2026-12-01' },
    { id: 's4', title: '' },
    null,
    { id: 's5', title: 'Lake shoot with the shoot', date: '2027-01-01' },
  ];
  it('names someone in Rounds by their whole name, else their first', () => {
    expect(P.aboutWho('Coffee with maya brooks', people)).toEqual({ id: 'r-maya-b', name: 'Maya Brooks' });
    expect(P.aboutWho('Coffee with Maya on Friday', people)).toEqual({ id: 'r-maya', name: 'Maya Lin' });
    expect(P.aboutWho('Al said yes', people)).toEqual({ id: 'r-al', name: 'Al' });
  });
  it('names no one for a part of a word, one letter, or someone not in Rounds', () => {
    expect(P.aboutWho('Mayan art', people)).toBeNull();
    expect(P.aboutWho('A light test', people)).toBeNull();
    expect(P.aboutWho('Noor called', people)).toBeNull();
    expect(P.aboutWho('anything', null)).toBeNull();
  });
  it('finds the shoot sharing the most telling words, a coming one first', () => {
    expect(P.goesWith('rooftop at golden hour', shoots, '2026-12-18')).toEqual({ id: 's1', title: 'Rooftop portraits' });
    expect(P.goesWith('rooftop test light', shoots, '2026-12-18').id).toBe('s1');
    expect(P.goesWith('beauty dish', shoots, '2026-12-18').id).toBe('s3');
    expect(P.goesWith('rooftop', shoots, '2027-02-01').id).toBe('s1');
    expect(P.goesWith('the lake', shoots, '2026-12-18').id).toBe('s5');
  });
  it('finds no shoot from plain or short words', () => {
    expect(P.goesWith('a test shoot with portraits', shoots, '2026-12-18')).toBeNull();
    expect(P.goesWith('sun', [{ id: 'z', title: 'Sun' }], '')).toBeNull();
    expect(P.goesWith('x', null)).toBeNull();
    expect(P.goesWith('!!! ...', shoots, '2026-12-18')).toBeNull();
  });
  it('finds a shoot with no date yet, after one coming', () => {
    expect(P.goesWith('orchard', [{ id: 'o', title: 'Orchard idea' }], '2026-12-18')).toEqual({ id: 'o', title: 'Orchard idea' });
    expect(P.goesWith('orchard', [{ id: 'o', title: 'Orchard idea' }, { id: 'p', title: 'Orchard dusk', date: '2027-01-02' }], '2026-12-18').id).toBe('p');
  });
  it('while typing: someone, then a shoot, then Ref, always last', () => {
    expect(P.guessesFor('Maya loved the rooftop', { people, shoots, today: '2026-12-18' })).toEqual([
      { to: 'rounds', id: 'r-maya', label: 'About Maya?' },
      { to: 'the-eye', id: 's1', label: 'Goes with Rooftop portraits?' },
      { to: 'ref', id: '', label: 'An idea for Ref?' },
    ]);
    expect(P.guessesFor('green gel', { people, shoots })).toEqual([{ to: 'ref', id: '', label: 'An idea for Ref?' }]);
    expect(P.guessesFor('green gel')).toEqual([{ to: 'ref', id: '', label: 'An idea for Ref?' }]);
    expect(P.guessesFor('   ', { people })).toEqual([]);
  });
  it("a kept note's one guess", () => {
    expect(P.guessOf('Maya loved it', { people })).toEqual({ to: 'rounds', id: 'r-maya', label: 'About Maya?' });
    expect(P.guessOf('rooftop again', { shoots, today: '2026-12-18' }).to).toBe('the-eye');
    expect(P.guessOf('a portrait lit only by a phone screen in the dark')).toEqual({ to: 'ref', id: '', label: 'New idea in Ref?' });
    expect(P.guessOf('one two three four five six seven')).toBeNull();
    expect(P.guessOf('one two three four five six seven eight')).toEqual(expect.objectContaining({ to: 'ref' }));
    expect(P.guessOf('green gel')).toBeNull();
  });
});
