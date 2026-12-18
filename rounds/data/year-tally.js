// Rounds' part of the year (round 2, connect/15; a growth recap since Dec 18),
// for the year page on the shelf (shared/data/year.js): each year, the new
// collaborators (people whose first shoot in The Eye was that year), the
// people shot with twice or more that year, and the people shot with the
// year before but not yet this one (their names, for the page to list).
// Only shoots that were shot count, by their day in The Eye.
import { isDay } from './dates.js';
import { AFTER_SHOOT } from './eye-people.js';

const yearOf = (day) => day.slice(0, 4);
const prev = (y) => String(Number(y) - 1);

// Each person's days shot, oldest first: [{ person, days }] (only people shot with).
export function shotDays(people, shoots) {
  const on = new Map((shoots || []).filter((s) => s && AFTER_SHOOT.includes(s.status) && isDay(s.date)).map((s) => [s.id, s.date]));
  return (people || []).filter(Boolean)
    .map((person) => ({ person, days: (person.shoots || []).map((id) => on.get(id)).filter(Boolean).sort() }))
    .filter((p) => p.days.length);
}

// Every year Rounds has anything for: { '2026': { newPeople, twice, faded } }.
export function yearTally(people, shoots) {
  const out = {};
  const one = (y) => (out[y] = out[y] || { newPeople: 0, twice: 0, faded: [] });
  const all = shotDays(people, shoots);
  for (const { days } of all) {
    one(yearOf(days[0])).newPeople += 1;
    const each = {};
    for (const d of days) each[yearOf(d)] = (each[yearOf(d)] || 0) + 1;
    for (const [y, n] of Object.entries(each)) if (n > 1) one(y).twice += 1;
  }
  // Shot with last year, not yet this one: for every year from the first year after a shoot to this one.
  const years = new Set(all.flatMap(({ days }) => days.map((d) => String(Number(yearOf(d)) + 1))));
  for (const y of years) {
    for (const { person, days } of all) {
      const ys = new Set(days.map(yearOf));
      if (ys.has(prev(y)) && !ys.has(y) && person.name) one(y).faded.push(person.name);
    }
  }
  return out;
}
