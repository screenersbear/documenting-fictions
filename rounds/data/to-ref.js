// A yes passed to Ref (round 2, connect/05): a 'new-client' link in
// df-links with who it is, their handle and their photo, which Ref shows as
// a slip and makes a mood board from, with the idea you had for them on the
// Dream list (data/dream.js), if any. Only while A yes to shoot is switched
// on (the shelf's Options, HOW THEY CONNECT). Rounds only writes the link.
import { getPhoto } from './db.js';
import { eyePhoto } from './eye.js';
import { clientFor, yesKey } from './shoot-yes.js';
import { getDream } from './dream-store.js';
import { ideaFor } from './dream.js';

const D = () => window.DFData;
const C = () => window.DFConnect;
// Inside the suite only: on its own, Rounds has no Ref (rounds/STANDALONE.md).
const ready = () => !!(window.DF_SUITE && D() && C() && D().saveLink);

// Their link to Ref for the yes they have now (null when there's none): one
// whose board Ref hasn't started, or the one made for this yes (link.said:
// yesKey). A board from a yes that came true is that shoot's, so the
// next yes gets a link of its own (24 Dec). Links from before don't say:
// they're the first yes's.
export async function refLinkFor(person) {
  if (!ready()) return null;
  const all = await D().linksWhere({ fromApp: 'rounds', fromId: person.id, type: 'new-client' });
  const first = !((person.pitch && person.pitch.earlier) || []).length;
  return all.find((l) => !l.toId) || all.find((l) => (l.said ? l.said === yesKey(person) : first)) || null;
}

// Their photo as bytes, the way df-links keeps pictures (null for none).
async function photoOf(person) {
  const own = await getPhoto(person.id);
  if (own) return { type: own.type || 'image/jpeg', bytes: await own.arrayBuffer() };
  const src = person.photoKey ? await eyePhoto(person.photoKey) : '';
  if (!src) return null;
  const b = await (await fetch(src)).blob();
  return { type: b.type || 'image/jpeg', bytes: await b.arrayBuffer() };
}

// A yes: the link made (or brought up to date), with their photo. One Ref
// had as postponed or canceled is on again (ref/data/shoot-off.js).
export async function passToRef(person) {
  if (!ready() || !C().connectOn('clients')) return null;
  const had = await refLinkFor(person);
  const photo = await photoOf(person).catch(() => null);
  const idea = ideaFor(await getDream(), person);
  const { pitched, off, offAt, ...rest } = had || {};
  if (off) delete rest.tuckedAt; // a slip in Incoming again
  const link = { ...rest, fromApp: 'rounds', fromId: person.id, toApp: 'ref', toId: (had && had.toId) || '', type: 'new-client', said: yesKey(person), ...clientFor(person, idea) };
  return D().saveLink(link, photo ? { cover: photo } : undefined);
}

// A yes taken back before Ref started their board: the link goes. (A board
// already started stays, with everything in it.)
export async function takeBackFromRef(person) {
  const l = await refLinkFor(person);
  if (l && !l.toId) await D().dropLinks([l.id]);
}

// Two people made one (data/people-store.js): the yes passed on for the one
// that goes is the kept one's now (their name and handle on it), unless the
// kept one has a yes of their own; then the other's offer, if Ref hasn't
// started its board, goes (one offer for one person). Gives what Undo needs
// to put it back ({ link, pictures }), or null when nothing changed.
export async function handOverRef(other, kept) {
  const l = await refLinkFor(other);
  if (!l) return null;
  const pictures = await D().linkPictures(l.id).catch(() => null);
  if (!(await refLinkFor(kept))) await D().saveLink({ ...l, fromId: kept.id, ...clientFor(kept, l.idea) });
  else if (!l.toId) await D().dropLinks([l.id]);
  else return null;
  return { link: l, pictures };
}
// Undo: the link as it was before the merge.
export async function undoHandOver(was) {
  if (was && ready()) await D().saveLink(was.link, was.pictures || undefined);
}
