// The Eye's ideas, brought into Ref once (Starky, 23 Dec: "I have a couple
// ideas in the eye, please convert them to ideas in ref this one time").
// The shoots there with the Idea status, made before that day was out, each
// become an idea here: its name, what was written about it, its photos and
// who's on it. The shoot stays as it is and the two are joined (idea.shootId;
// The Eye marks the shoot, refIdeaId). The idea's id comes from the shoot's,
// so the phone and the Mac make the same idea and not two. Only words and
// lists here (tests/unit/ref/eye-ideas.test.mjs); eye-ideas-in.js does the work.
import { newIdea } from './ideas.js';

export const DONE_KEY = 'ref-eye-ideas-in'; // the shoots already brought in on this device
export const UNTIL = Date.UTC(2026, 11, 24, 12); // only shoots made before this
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const list = (v) => (Array.isArray(v) ? v : []);

export const ideaIdFor = (shootId) => `shoot-${shootId}`;

// When a shoot was made: The Eye's ids start with the time, in base 36
// (NaN for an id made another way).
export const madeAt = (shootId) => (/^[a-z0-9]{13,}$/.test(text(shootId)) ? parseInt(text(shootId).slice(0, 8), 36) : NaN);

// The shoots to bring in: an Idea with a name, made before UNTIL, not from or
// joined to an idea already, not brought in before (done: their ids).
export function shootsToBring(shoots, ideas, done) {
  const here = new Set(list(ideas).map((i) => i && i.id));
  return list(shoots).filter((s) => s && s.status === 'prospect' && !s.archived && madeAt(s.id) < UNTIL
    && !text(s.refIdeaId) && !here.has(ideaIdFor(s.id)) && !list(done).includes(s.id));
}

// The talent on a shoot, as the one list of people looks them up.
export function peopleOnShoot(shoot) {
  const handle = (t, platform) => text((list(t.socialHandles).find((h) => h && h.platform === platform) || {}).handle);
  return list(shoot.talents).filter((t) => t && text(t.name))
    .map((t) => ({ name: text(t.name), instagram: handle(t, 'instagram'), tiktok: handle(t, 'tiktok') }));
}

// The pictures to bring: its mood board's, or its cover when it has none.
// rows: Map key -> [picture, ...] as The Eye keeps them.
export const pictureKeys = (shootId) => [shootId, `${shootId}__cover`];
export function picturesOf(shootId, rows) {
  const srcs = (key) => list(rows.get(key)).map((p) => (typeof p === 'string' ? p : text(p && p.src))).filter(Boolean);
  const [board, cover] = pictureKeys(shootId).map(srcs);
  return board.length ? board : cover;
}

// The shoot as an idea. photoIds: its photos, in Ref now; people: [{ id, name }].
export function ideaFromShoot(shoot, photoIds, people) {
  const words = [shoot.premise, shoot.story, shoot.elevatorPitch, shoot.generalNotes].map(text).filter(Boolean);
  return {
    ...newIdea(text(shoot.title) || (people[0] ? people[0].name : '')),
    id: ideaIdFor(shoot.id), note: words.join('\n\n'), photoIds, people, shootId: shoot.id,
    createdAt: new Date(madeAt(shoot.id)).toISOString(),
  };
}

export function readDone(store) {
  try { return list(JSON.parse(store.getItem(DONE_KEY))); } catch { return []; }
}
export function keepDone(store, id) {
  try { store.setItem(DONE_KEY, JSON.stringify([...new Set([...readDone(store), id])])); } catch { /* the idea's own id still stops a second one */ }
}
