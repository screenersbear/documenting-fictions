// What the other notebooks ask Rounds to do (round 2, thanks): they never
// write Rounds' data, so they leave an ask in df-links (a 'rounds-ask' link,
// shared/data/asks.js) and Rounds does it here, with its own functions, the
// next time it opens. The Eye's SHE WROTE FIRST: the Say thanks done, with
// its note; its selects reminder sent: a moment (Texted, or Messaged on
// Instagram, with what was said: data/moments.js). From before 16 Nov, the
// shelf's ADD A NOTE, a row's how and note changed, and a note on its own
// deleted (a reminder was a note then too). The shelf's Met someone new
// (18 Dec): someone new, with what they do and, if one was taken, their photo
// (the link's picture). Someone new from an idea in Ref (23 Dec): the same,
// and, marked a dream person, on the Dream list too. A shoot canceled
// in Ref's Incoming (24 Dec) takes their yes back, and one on again there
// gives it back. Each ask is taken once.
import { listPeople, savePerson, listMoves, logMove, dropMove, savePhoto } from './db.js';
import { markDone, newPerson } from './person.js';
import { cleanHandle } from './contact.js';
import { withHowNote, noteLine, NOTE_HOWS_KEPT, HOWS, NOTE_KIND } from './done-notes.js';
import { momentLine, afterMoment } from './moments.js';
import { answerNotNow, answerYesOn, saidYes } from './shoot-yes.js';
import { dayOf, isDay, shortDay } from './dates.js';
import { putEntry } from './dream.js';
import { getDream, saveDream } from './dream-store.js';
import { uuid } from '../components/util.js';

// Someone met, from the shelf's quick add: new in Rounds (in New), or, when
// Rounds has them by that name already, what was missing filled in. What
// they do goes in their note; the day met where they're from. { person,
// photo: true when it's someone new, whose photo comes with the ask }. From
// Ref they may not have been met, and a dream person has no move to make yet.
function metSomeone(a, people, today) {
  const name = typeof a.name === 'string' ? a.name.trim() : '';
  if (!name || !a.personId || people.some((p) => p.id === a.personId)) return null;
  const roles = (Array.isArray(a.roles) ? a.roles : []).filter((r) => typeof r === 'string' && r.trim()).map((r) => r.trim()).join(', ');
  const handle = cleanHandle(a.handle);
  const same = people.find((p) => !p.letGo && p.name.trim().toLowerCase() === name.toLowerCase());
  if (same) {
    const filled = { ...same, instagram: same.instagram || handle, note: same.note || roles };
    return filled.instagram === same.instagram && filled.note === same.note ? null : { person: filled, photo: false };
  }
  const met = isDay(a.met) ? a.met : today;
  const fromRef = a.from === 'ref';
  return { person: newPerson({ id: a.personId, name, instagram: handle, note: roles, where: fromRef ? 'From an idea in Ref' : `Met ${shortDay(met)}`, group: 'new', source: fromRef ? 'ref' : 'shelf', ...(a.dreamId ? { next: null } : {}) }, today), photo: true };
}

// Their line on the Dream list, when the ask marks them a dream person: tied
// to them in Rounds (the one already there by that name, if any), or null.
function dreamLine(a, people) {
  const name = typeof a.name === 'string' ? a.name.trim() : '';
  if (!name || !a.personId || typeof a.dreamId !== 'string' || !a.dreamId) return null;
  const same = people.find((p) => !p.letGo && p.name.trim().toLowerCase() === name.toLowerCase());
  return { id: a.dreamId, name, kind: 'person', why: '', idea: '', personId: same ? same.id : a.personId };
}

// One ask, worked out: { person (changed, or null), put (a line to save, or
// null), drop (a line id to take out, or ''), photo (true: the ask's picture
// is their photo), dream (a line for the Dream list, only when there's one) }.
// Nothing to do: all empty.
export function askResult(ask, people, lines, today, makeId, now) {
  const none = { person: null, put: null, drop: '' };
  const a = ask && typeof ask === 'object' ? ask : {};
  const person = people.find((p) => p.id === a.personId && !p.letGo);
  const line = lines.find((l) => l.id === a.lineId);
  if (a.do === 'done') {
    if (!person || !person.next || person.next.kind !== a.kind) return none; // done already, or changed since
    const { person: after, log } = markDone(person, today);
    return { person: after, put: withHowNote({ id: makeId(), at: now, ...log }, { how: a.how, note: a.note }), drop: '' };
  }
  if (a.do === 'note') {
    if (!person || (!a.note && !a.how)) return none;
    return { ...none, put: noteLine(person.id, a.day || today, a, makeId(), now) };
  }
  if (a.do === 'moment') {
    if (!person) return none;
    const r = afterMoment(person, momentLine(person.id, { ...a, day: a.day || today }, makeId(), now));
    return { person: r.person === person ? null : r.person, put: r.line, drop: '' };
  }
  if (a.do === 'add') {
    const met = metSomeone(a, people, today);
    const dream = dreamLine(a, people);
    return { ...none, ...(met ? { person: met.person, photo: met.photo } : {}), ...(dream ? { dream } : {}) };
  }
  if (a.do === 'shoot-off') return person && saidYes(person) ? { ...none, person: answerNotNow(person, today) } : none;
  if (a.do === 'shoot-on') return person && !saidYes(person) ? { ...none, person: answerYesOn(person, a.day, today) } : none;
  if (a.do === 'edit' && line) return { ...none, put: withHowNote(line, { how: a.how, note: a.note, said: line.said }, line.kind === NOTE_KIND ? NOTE_HOWS_KEPT : HOWS) };
  if (a.do === 'drop' && line && line.kind === NOTE_KIND) return { ...none, drop: line.id };
  return none;
}

// Takes every ask waiting, oldest first. Gives how many changed something.
export async function takeAsks() {
  const D = window.DFData;
  if (!D || !D.linksWhere) return 0;
  const waiting = (await D.linksWhere({ toApp: 'rounds', type: 'rounds-ask' })).filter((l) => !l.takenAt);
  if (!waiting.length) return 0;
  let [people, lines] = await Promise.all([listPeople(), listMoves()]);
  let did = 0;
  for (const link of waiting) {
    const r = askResult(link.ask, people, lines, dayOf(), uuid, Date.now());
    if (r.person) {
      await savePerson(r.person);
      people = people.some((p) => p.id === r.person.id) ? people.map((p) => (p.id === r.person.id ? r.person : p)) : [...people, r.person];
    }
    if (r.photo) {
      const pics = await D.linkPictures(link.id).catch(() => null);
      const pic = Array.isArray(pics) ? pics[0] : pics;
      if (pic && pic.bytes) await savePhoto(r.person.id, pic.bytes, pic.type || 'image/jpeg');
    }
    if (r.put) { await logMove(r.put); lines = [...lines.filter((l) => l.id !== r.put.id), r.put]; }
    if (r.drop) { await dropMove(r.drop); lines = lines.filter((l) => l.id !== r.drop); }
    if (r.dream) await saveDream(putEntry(await getDream(), r.dream));
    if (r.person || r.put || r.drop || r.dream) did++;
    await D.saveLink({ ...link, takenAt: new Date().toISOString() });
  }
  return did;
}
