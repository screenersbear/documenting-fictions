// People from The Eye (rounds/NOTES.md): after a shoot is captured, its
// talent and team come into Rounds on their own, with a ready Say thanks.
// Rounds only reads The Eye; nothing here changes it.
import { afterShoot, becomesRegular, madeRegular } from './plan.js';
import { findMatch, matchKey } from './match.js';
import { newPerson } from './person.js';
import { cleanHandle } from './contact.js';
import { isDay, later } from './dates.js';

// The Eye's statuses from Captured on.
export const AFTER_SHOOT = ['captured', 'waiting_for_selects', 'editing', 'delivered'];
const named = (x) => !!x && typeof x.name === 'string' && x.name.trim() !== '';
const handleOn = (list, platform) => cleanHandle((list || []).find((h) => h && h.platform === platform)?.handle);

// Everyone on a shoot: { name, role, instagram, tiktok, photoKey }.
// A talent's photo is kept in The Eye under the shoot and the talent. Who
// paid isn't Rounds' business (Whose shoot is it? lives on the shoot).
export function shootPeople(shoot) {
  const talent = (shoot.talents || []).filter(named).map((t) => ({
    name: t.name.trim(), role: 'Talent',
    instagram: handleOn(t.socialHandles, 'instagram'), tiktok: handleOn(t.socialHandles, 'tiktok'),
    photoKey: t.id ? `${shoot.id}__talent_${t.id}` : '',
  }));
  const team = (shoot.teamMembers || []).filter(named).map((m) => {
    const on = m.socialPlatform || 'instagram';
    return {
      name: m.name.trim(), role: m.role || 'Team',
      instagram: on === 'instagram' ? cleanHandle(m.socialHandle) : '', tiktok: on === 'tiktok' ? cleanHandle(m.socialHandle) : '',
      photoKey: '',
    };
  });
  return [...talent, ...team];
}

// The id of someone new from a shoot, worked out from the shoot and who they
// are, so two devices that each bring them in make the same person, not two
// (24 Dec).
export function eyeId(shootId, key) {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (const c of `${shootId}|${key}`) {
    a = Math.imul(a ^ c.codePointAt(0), 2654435761);
    b = Math.imul(b ^ c.codePointAt(0), 1597334677);
  }
  const hex = (n) => (n >>> 0).toString(16).padStart(8, '0');
  return `eye-${hex(a ^ (b >>> 15))}${hex(b ^ (a >>> 13))}`;
}

// Brings in the people on shoots not seen before: new people, or more
// shoots for people Rounds has. Returns { changed (people new or changed),
// seen (every shoot looked at, for next time), brought (each shoot that
// brought someone: { shootId, title, names }, for its record in The Eye) }.
// makeId(shootId, key): a new person's id (eyeId). late: people added since to
// shoots seen before, { shootId: [people] } (data/late-people.js). gone: the
// ids of people deleted from Rounds, who don't come back.
export function bringIn(people, shoots, seen, today, makeId, { late = {}, gone = [] } = {}) {
  const all = [...people];
  const changed = new Map();
  const brought = [];
  const done = new Set(seen);
  const fresh = (shoots || []).filter((s) => s && s.id && (!done.has(s.id) || late[s.id]) && AFTER_SHOOT.includes(s.status) && isDay(s.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const s of fresh) {
    const on = shootPeople(s);
    const names = on.map((sp) => sp.name).filter((n, i, all) => all.findIndex((x) => x.toLowerCase() === n.toLowerCase()) === i);
    if (names.length) brought.push({ shootId: s.id, title: s.title || '', names });
    const again = done.has(s.id);
    for (const sp of again ? late[s.id] : on) {
      let p = findMatch(all, sp);
      const id = p ? p.id : makeId(s.id, matchKey(sp));
      if (!p) p = all.find((x) => x.id === id); // brought in from this shoot before, and renamed since
      if (!p && gone.includes(id)) continue;
      if (!p) {
        p = newPerson({ ...sp, id, where: `${sp.role} on ${s.title || 'a shoot'}`, source: 'eye', next: null }, today);
        all.push(p);
      }
      if (p.shoots.includes(s.id)) continue; // on the shoot twice
      let q = { ...p, shoots: [...p.shoots, s.id], lastShot: later(p.lastShot, s.date), photoKey: p.photoKey || sp.photoKey, instagram: p.instagram || sp.instagram };
      if (becomesRegular(q)) q = madeRegular(q);
      const since = again && p.next && p.lastShot > s.date; // shot again since: what's next stays
      if (!q.letGo && !since) q.next = afterShoot(q, s.date, today);
      all[all.indexOf(p)] = q;
      changed.set(q.id, q);
    }
    done.add(s.id);
  }
  return { changed: [...changed.values()], seen: [...done], brought };
}
