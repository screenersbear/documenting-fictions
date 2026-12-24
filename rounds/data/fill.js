// A starter message, filled in for one person (rounds/NOTES.md, Messages):
// [name], [where], [offer], [brand], [when], [city] and [shoot] (the shoot a
// post from Layouts came from, for Your photos are up, or the one a year
// since, for A year since). A blank with nothing
// to fill it stays as it is, to be written in by hand before sending.
import { whenWords } from './dates.js';

export const FILLS = ['name', 'where', 'offer', 'brand', 'when', 'city', 'shoot'];
// Where you met someone, as a place a message can name ("Great meeting you at
// [where]!"). What Rounds writes itself isn't always one: "Met at Loft party"
// is Loft party and "Talent on Rooftop portraits" (from The Eye) the shoot,
// but "Met 24 Dec" and "From an idea in Ref" are no place at all (''). Two
// people made one have both, with the first place taken (24 Dec).
const FROM_IDEA = /^from an idea in ref$/i;
const NO_PLACE = /^met (\d{1,2} [a-z]{3}\b|in |on |by |with |from |through |via |when |while )/i;
export function placeOf(person) {
  if (!person) return '';
  const whole = String(person.where || '').trim();
  const parts = whole.split(/\. (?=Met |From an idea in Ref)/);
  const place = (s) => {
    if (FROM_IDEA.test(s) || NO_PLACE.test(s)) return '';
    const at = /^met at (.+)$/i.exec(s);
    if (at) return at[1];
    const on = person.source === 'eye' && /^[^.]+? on (.+)$/.exec(s);
    return on ? (on[1] === 'a shoot' ? '' : on[1]) : s;
  };
  return parts.map((s) => place(s.trim())).find(Boolean) || '';
}
// Someone added from an idea in Ref, whom you may never have met.
export const notMet = (person) => FROM_IDEA.test(String((person && person.where) || '').trim());
// A message for someone with no place to name: "at [where]" is left out. Someone
// whose place was never written keeps the blank, to be written in by hand.
export function withoutPlace(text, person) {
  const t = String(text ?? '');
  return person && person.where && !placeOf(person) ? t.replace(/ (?:at|in|from|on) \[where\]/gi, '') : t;
}

export const firstName = (name) => String(name ?? '').trim().split(/\s+/)[0];

// What each blank stands for. me: the user's own words (their offer and city).
// [name] is their first name ([brand] the whole of it).
export function fillValues(person, me, today) {
  const whole = String(person.name ?? '').trim();
  return {
    name: firstName(whole),
    where: placeOf(person),
    offer: me.offer || '',
    brand: whole,
    when: person.lastMove ? whenWords(person.lastMove, today) : '',
    city: me.city || '',
    shoot: (person.next && (person.next.shoot || (person.next.year && person.next.year.shoot))) || '',
  };
}

export function fill(text, values) {
  return String(text ?? '').replace(/\[(\w+)\]/g, (all, key) => {
    const k = key.toLowerCase();
    return FILLS.includes(k) && values[k] ? values[k] : all;
  });
}

// Back the other way (rounds/14, 18 Nov): a message changed for one person,
// saved as the starter for next time, their details turned back into
// blanks wherever they appear. The longest first (their whole name before
// their first name); two blanks with the same words (a one-word name and
// brand) take the one the message had. Whole words only ("Al" stays in
// "Also"), and blanks already in the message stay as they are. had: the
// message as it was before, blanks and all.
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function unfill(text, values, had = '') {
  const used = (k) => new RegExp(`\\[${k}\\]`, 'i').test(had);
  const words = (k) => String(values[k] ?? '').trim();
  const keys = FILLS.filter(words).sort((a, b) => words(b).length - words(a).length || used(b) - used(a));
  const seen = new Set();
  let out = String(text ?? '');
  for (const k of keys) {
    const v = words(k).toLowerCase();
    if (seen.has(v)) continue;
    seen.add(v);
    // No look-behind here: Safari 12 (iOS 12) can't read one. The letter before is kept instead.
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(words(k))}(?![\\p{L}\\p{N}])`, 'giu');
    out = out.split(/(\[\w+\])/).map((part, i) => (i % 2 ? part : part.replace(re, (m, before) => `${before}[${k}]`))).join('');
  }
  return out;
}
