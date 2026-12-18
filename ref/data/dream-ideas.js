// Ideas and the Dream list (Starky, 18 Dec): an idea can be tagged with the
// people and brands on Rounds' Dream list it's for, the Ideas list shows them
// beside it, a board's Who it's for can pull someone in from the list, and an
// idea named on the shelf (its pencil) comes in from a few words. Rounds keeps
// the list and leaves Ref a copy ('df-dream'); Ref leaves the shelf which
// dream people have an idea ('df-dream-ideas'), so its bubble asks about the
// rest. Only words and lists here (tests/unit/ref/dream-ideas.test.mjs).
export const DREAM_KEY = 'df-dream';
export const IDEAS_KEY = 'df-dream-ideas';
export const NAME_MOST = 60; // an idea's name from a few words

const text = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const list = (v) => (Array.isArray(v) ? v : []);
const ids = (v) => [...new Set(list(v).filter((x) => text(x)).map((x) => text(x)))];
const same = (a, b) => text(a).toLowerCase() === text(b).toLowerCase();

// The Dream list as Rounds left it: [{ id, name, kind, why, idea }].
export function readDream(store) {
  let raw = null;
  try { raw = JSON.parse(store.getItem(DREAM_KEY)); } catch (e) { raw = null; }
  return list(raw).filter((e) => e && text(e.id) && text(e.name))
    .map((e) => ({ id: text(e.id), name: text(e.name), kind: e.kind === 'brand' ? 'brand' : 'person', why: text(e.why), idea: text(e.idea) }));
}

// An idea from words jotted on the shelf: short words are its name; longer
// ones give the name from their first sentence (cut at a word) and are kept
// whole as its note.
export function ideaFromWords(words) {
  const all = String(words ?? '').trim();
  const flat = text(all);
  if (!flat) return { name: '', note: '' };
  if (flat.length <= NAME_MOST && !/\n/.test(all)) return { name: flat, note: '' };
  const first = text(all.split(/[.!?\n]/)[0]) || flat;
  let name = first;
  if (name.length > NAME_MOST) {
    const cut = name.slice(0, NAME_MOST + 1);
    const space = cut.lastIndexOf(' ');
    name = (space > 0 ? cut.slice(0, space) : name.slice(0, NAME_MOST)).trim();
  }
  return { name, note: all };
}

// The Dream list ids an idea is for.
export const dreamIds = (idea) => ids(idea && idea.dream);
// The idea tagged with one more (once), or without one.
export const withDream = (idea, id) => ({ ...idea, dream: ids([...dreamIds(idea), id]) });
export const withoutDream = (idea, id) => ({ ...idea, dream: dreamIds(idea).filter((x) => x !== text(id)) });

// Who on the list an idea is for, in the order they were added (ones no
// longer on the list are left out).
export function dreamOf(idea, dream) {
  const byId = new Map(list(dream).map((e) => [e.id, e]));
  return dreamIds(idea).map((id) => byId.get(id)).filter(Boolean);
}
// "For Noor and Acme", or '' for no one.
export function forLine(entries) {
  const names = list(entries).map((e) => text(e && e.name)).filter(Boolean);
  if (!names.length) return '';
  return `For ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`}`;
}

// For the shelf: { dreamId: the name of an idea for them }, from the ideas
// still to try (not put away), newest change first.
export function dreamIdeas(ideas) {
  const out = {};
  const live = list(ideas).filter((i) => i && !i.putAway && text(i.name));
  live.sort((a, b) => text(b.updatedAt).localeCompare(text(a.updatedAt)));
  for (const i of live) for (const id of dreamIds(i)) if (!out[id]) out[id] = text(i.name);
  return out;
}
export function keepDreamIdeas(store, ideas) {
  try { store.setItem(IDEAS_KEY, JSON.stringify(dreamIdeas(ideas))); } catch (e) { /* storage refused: the bubble may ask */ }
}

// The people on the list (not brands) who aren't in the one list of people
// yet, for a board's Who it's for.
export function dreamToAdd(dream, people) {
  const known = list(people);
  return list(dream).filter((e) => e && e.kind !== 'brand' && text(e.name) && !known.some((p) => p && same(p.name, e.name)));
}
