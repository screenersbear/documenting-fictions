// Ideas (Starky, 10 Dec): shots he wants to try, each a name, what kind it
// is (a technique, a prop or a concept), a note and the photos that inspire
// it, from the phone. The Eye brings them into a shot list and Shoot mode,
// and says on the shoot when one was tried (shoot.triedIdeas) and which of
// its finals show it (a final's ideaIds). Only words and lists here (unit
// tested: tests/unit/ref/ideas.test.mjs); data/db.js keeps them.

export const KINDS = [
  { key: 'technique', name: 'Technique' },
  { key: 'prop', name: 'Prop' },
  { key: 'concept', name: 'Concept' },
];
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const list = (v) => (Array.isArray(v) ? v : []);
const ids = (v) => [...new Set(list(v).filter((x) => text(x)).map(String))];

// A kind's name ('Prop'), or '' for none or one Ref doesn't know.
export const kindName = (key) => (KINDS.find((k) => k.key === key) || { name: '' }).name;

// A new idea, before it's saved (db.saveIdea gives it its id and days).
export function newIdea(name, kind) {
  return { name: text(name) || 'New idea', kind: kindName(kind) ? kind : '', note: '', photoIds: [], boardIds: [], putAway: false };
}

// An idea as Ref draws it, whatever came in (an older or synced one).
export function cleanIdea(rec) {
  const r = rec && typeof rec === 'object' ? rec : {};
  return { ...r, name: text(r.name) || 'New idea', kind: kindName(r.kind) ? r.kind : '', note: typeof r.note === 'string' ? r.note : '', photoIds: ids(r.photoIds), boardIds: ids(r.boardIds), putAway: r.putAway === true };
}

// The list, newest change first: { out } the ones to try, { away } those put away.
export function ideaLists(ideas) {
  const all = list(ideas).filter((i) => i && text(i.id)).map(cleanIdea);
  const when = (i) => text(i.updatedAt);
  all.sort((a, b) => when(b).localeCompare(when(a)));
  return { out: all.filter((i) => !i.putAway), away: all.filter((i) => i.putAway) };
}

// Every photo on any of these ideas (they travel with them, data/sync-shape.js).
export function ideaPhotoIds(ideas) {
  const out = new Set();
  for (const i of list(ideas)) for (const id of ids(i && i.photoIds)) out.add(id);
  return out;
}

// The idea with these photos added at the end (each once).
export const withPhotos = (idea, more) => ({ ...idea, photoIds: ids([...list(idea.photoIds), ...list(more)]) });
// The idea without this photo.
export const withoutPhoto = (idea, id) => ({ ...idea, photoIds: list(idea.photoIds).filter((x) => x !== id) });
// The idea, remembering a board started from it.
export const withBoard = (idea, boardId) => ({ ...idea, boardIds: ids([...list(idea.boardIds), boardId]) });

// An idea's own shoot in The Eye (Starky, 23 Dec: each idea is an Idea shoot
// there), or null: the one made from it, or the one it was made from.
export const ownShoot = (idea, shoots) => list(shoots).find((s) => s && text(s.id) && (s.refIdeaId === idea.id || s.id === idea.shootId)) || null;
// Whether a shoot is this idea's own and has been shot, which is trying it.
const NOT_SHOT = ['prospect', 'planning', 'waiting_to_shoot', 'rescheduled', 'canceled'];
const shotAs = (s) => (text(s.refIdeaId) && text(s.status) && !NOT_SHOT.includes(s.status) ? s.refIdeaId : '');

// The shoots in The Eye where it was tried, newest first: [{ shootId, name,
// at, how }] (how: how it went, from The Eye's reflection, or '').
// name(shoot): the shoot's name as The Eye says it.
export function triedOn(ideaId, shoots, name) {
  const out = [];
  for (const s of list(shoots)) {
    if (!s || !text(s.id)) continue;
    const t = list(s.triedIdeas).find((x) => x && x.id === ideaId);
    if (t) out.push({ shootId: s.id, name: name(s), at: text(t.at), how: text(t.how) });
    else if (shotAs(s) === ideaId) out.push({ shootId: s.id, name: name(s), at: text(s.capturedAt), how: '' });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

// The ideas to try split by whether The Eye has them tried on a shoot yet
// (Starky, 18 Dec): { toTry, tried }, each in the order given.
export function splitTried(ideas, shoots) {
  const done = new Set();
  for (const s of list(shoots)) {
    for (const t of list(s && s.triedIdeas)) if (t && text(t.id)) done.add(t.id);
    if (s) done.add(shotAs(s));
  }
  const all = list(ideas);
  return { toTry: all.filter((i) => !done.has(i.id)), tried: all.filter((i) => done.has(i.id)) };
}

// Where The Eye keeps a shoot's finals (its database, starky-moodboards).
export const finalsKey = (shootId) => `${shootId}__final`;

// The finals that show it: [{ shootId, src }], from { shootId: [final, ...] }.
export function examplesOf(ideaId, finalsByShoot) {
  const out = [];
  for (const [shootId, finals] of Object.entries(finalsByShoot && typeof finalsByShoot === 'object' ? finalsByShoot : {})) {
    for (const f of list(finals)) {
      if (f && typeof f.src === 'string' && f.src && list(f.ideaIds).includes(ideaId)) out.push({ shootId, src: f.src });
    }
  }
  return out;
}
