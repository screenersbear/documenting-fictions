// rounds/data/year-tally.js: Rounds' part of the year page, a growth recap
// (new collaborators, people shot with twice or more, who you shot with last
// year but not yet this one), from The Eye's shoots shot.
import { describe, it, expect } from 'vitest';
import { shotDays, yearTally } from '../../../rounds/data/year-tally.js';

const shoot = (id, date, status = 'delivered') => ({ id, date, status });
const SHOOTS = [
  shoot('s1', '2025-03-01'), shoot('s2', '2026-02-01'), shoot('s3', '2026-09-01'),
  shoot('s4', '2026-05-01', 'planning'), shoot('s5', '', 'delivered'), shoot('s6', '2025-11-01'), null,
];

describe('shotDays', () => {
  it("is each person's days shot, oldest first, for people shot with", () => {
    const people = [{ id: 'a', shoots: ['s3', 's1'] }, { id: 'b', shoots: ['s4', 's5'] }, { id: 'c' }, null];
    expect(shotDays(people, SHOOTS)).toEqual([{ person: people[0], days: ['2025-03-01', '2026-09-01'] }]);
  });
  it('is nothing for no people or no shoots', () => {
    expect(shotDays(undefined, SHOOTS)).toEqual([]);
    expect(shotDays([{ id: 'a', shoots: ['s1'] }], undefined)).toEqual([]);
  });
});

describe('yearTally', () => {
  it('counts a new collaborator in the year of their first shoot', () => {
    const t = yearTally([{ id: 'a', name: 'Ana', shoots: ['s1', 's2'] }, { id: 'b', name: 'Bo', shoots: ['s2'] }], SHOOTS);
    expect(t[2025].newPeople).toBe(1);
    expect(t[2026].newPeople).toBe(1);
  });
  it('counts the people shot with twice or more in one year', () => {
    const t = yearTally([{ id: 'a', name: 'Ana', shoots: ['s2', 's3'] }, { id: 'b', name: 'Bo', shoots: ['s1', 's2'] }, { id: 'c', name: 'Cy', shoots: ['s1', 's6'] }], SHOOTS);
    expect(t[2026].twice).toBe(1);
    expect(t[2025].twice).toBe(1);
  });
  it('names who you shot with last year but not yet this one', () => {
    const t = yearTally([{ id: 'a', name: 'Ana', shoots: ['s1'] }, { id: 'b', name: 'Bo', shoots: ['s6', 's2'] }, { id: 'c', name: '', shoots: ['s6'] }], SHOOTS);
    expect(t[2026].faded).toEqual(['Ana']);
    expect(t[2027].faded).toEqual(['Bo']);
    expect(t[2025].faded).toEqual([]);
  });
  it('is nothing for nobody shot with', () => {
    expect(yearTally([{ id: 'a', shoots: ['s4'] }], SHOOTS)).toEqual({});
    expect(yearTally([], [])).toEqual({});
  });
});
