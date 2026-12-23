// THE DREAM LIST (Starky, 18 Dec): the people and brands you dream of
// making something with, each with one line on why and, if you like, an
// idea for them. No moves, no dates, no follow ups: a list to dream from.
// Ref reads it (tag an idea with who you'd shoot it with, pull them into a
// mood board as talent), through the copy data/dream-store.js keeps.
// An entry: { id, name, kind ('person' or 'brand'), why, idea, personId }
// (personId: them in Rounds, when they're someone you know already).
export const DREAM_KINDS = { person: 'Person', brand: 'Brand' };

const text = (v) => (typeof v === 'string' ? v.trim() : '');

// One entry made tidy, or null when it has no name.
export function cleanEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const name = text(e.name);
  if (!name) return null;
  return { id: text(e.id) || name, name, kind: e.kind === 'brand' ? 'brand' : 'person', why: text(e.why), idea: text(e.idea), personId: text(e.personId) };
}

// The list as saved, made tidy (anything that isn't an entry left out).
export const cleanList = (list) => (Array.isArray(list) ? list.map(cleanEntry).filter(Boolean) : []);

// An entry added at the top (or put in place of the one with its id).
export function putEntry(list, entry) {
  const e = cleanEntry(entry);
  if (!e) return cleanList(list);
  const rest = cleanList(list).filter((x) => x.id !== e.id);
  const at = cleanList(list).findIndex((x) => x.id === e.id);
  if (at < 0) return [e, ...rest];
  rest.splice(at, 0, e);
  return rest;
}

export const dropEntry = (list, id) => cleanList(list).filter((x) => x.id !== id);

const same = (a, b) => text(a).toLowerCase() === text(b).toLowerCase();

// Their entry, for someone in Rounds: by their id, else by their name.
export const entryFor = (list, person) => (person ? cleanList(list).find((e) => (e.personId && e.personId === person.id) || same(e.name, person.name)) || null : null);

// Someone just added to Rounds, put on the list as a dream person. A name
// already on it (dreamt of before you met) becomes them, its why and idea
// kept; one that's someone else in Rounds is left alone. id: a new entry's.
export function withPerson(list, person, id) {
  const had = cleanList(list).find((e) => same(e.name, person.name) && (!e.personId || e.personId === person.id));
  return putEntry(list, had ? { ...had, personId: person.id } : { id, name: person.name, personId: person.id });
}

// The idea you had for them, if they're on the list ('' for none).
export function ideaFor(list, person) {
  const e = entryFor(list, person);
  return e ? e.idea : '';
}

// What Ref reads: everyone on the list, with their idea and why.
export const forRef = (list) => cleanList(list).map(({ id, name, kind, why, idea }) => ({ id, name, kind, why, idea }));
