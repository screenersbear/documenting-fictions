// The seven kinds of move (rounds/NOTES.md), in the order Today takes them
// when more are due than fit: a thank you while it's fresh first. Two are
// thank-yous of their own (round 2, connect): for a yes to a shoot, and
// "Your photos are up" when a post from Layouts tags them. The sales moves
// (Pitch, Follow up, Refresh offer, Ask for intros) left on 18 Dec (Starky:
// the growth notebook); moves logged with them before still read as they were.
// Each has its name, its colour pair (the move's colour, then its
// mark's) and its mark, drawn in a 24 x 24 box from the suite's shapes
// (DESIGN.md 6), and the starter message Rounds ships with (05-messages).
export const MARKS = {
  sun: '<circle cx="12" cy="12" r="12"/>',
  rise: '<path d="M0 24 A12 12 0 0 1 24 24 Z"/>',
  ring: '<path fill-rule="evenodd" d="M12 0a12 12 0 1 0 0 24a12 12 0 1 0 0-24zm0 6a6 6 0 1 1 0 12a6 6 0 1 1 0-12z"/>',
  dots: '<circle cx="6" cy="6" r="6"/><circle cx="18" cy="18" r="6"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>',
  tag: '<path d="M0 4h16l8 8-8 8H0z"/>',
  halves: '<path d="M11 0A12 12 0 0 0 11 24z"/><path d="M13 0A12 12 0 0 1 13 24z"/>',
};

const kind = (name, bg, fg, mark, starter) => ({ name, bg, fg, mark, starter });
export const KINDS = {
  thanks: kind('Say thanks', '#FFD100', '#313D45', 'sun', 'Thank you for today, [name]! It was so good working with you.'),
  // A yes to a shoot (Starky, 11 Dec: no thank-you for it, the planning starts): need a mood
  // board, and by when? No message of its own (data/board-plan.js, pages/board-plan.js).
  yes: kind('Plan the mood board', '#FFD100', '#313D45', 'sun', ''),
  // After a shoot is delivered (Starky, 7 Dec; data/after-delivery.js): how they like them, and the next one.
  delivered: kind('Follow up on the photos', '#FFD100', '#313D45', 'sun', "Hi [name]! Hope you're loving the photos from [shoot]. It was so good making them with you. Want to plan the next one?"),
  photos: kind('Your photos are up', '#FFD100', '#313D45', 'sun', 'The [shoot] set is up. Thank you again, feel free to share it.'),
  hello: kind('Say hello', '#13803F', '#FFD100', 'rise', "Great meeting you at [where]! I'd love to work together sometime."),
  checkin: kind('Check in', '#0A4FD6', '#FFAFAB', 'ring', "Hey [name], it's been a minute. Want to plan the next one?"),
  // Collaborators on a story shoot he directs (not paid client work; Starky, 4 Dec): a personal move, any day.
  together: kind('Working together', '#14BFA0', '#A1062A', 'halves', "Hi [name]! I'm putting together a story shoot I'm directing and I'd love to make it with you. Could I send you the idea?"),
};
// The hello for someone from an idea in Ref, whom you haven't met (24 Dec).
export const HELLO_NOT_MET = "Hi [name]! I'd love to work together sometime.";
export const KIND_KEYS = Object.keys(KINDS);
// A move logged as Other on the one sheet (Tightening Rounds, 16 Nov:
// data/one-move.js). Rounds never plans one, so it isn't in KINDS, but it's
// drawn like the rest: a quiet grey, the tag mark. lookOf: any kind's look.
export const OTHER = 'other';
export const OTHER_LOOK = kind('Other', '#C8CBCA', '#313D45', 'tag', '');
// The sales moves that left on 18 Dec: never planned again, but a move done
// with one before still reads and looks as it did in someone's history.
export const OLD_KINDS = {
  intros: kind('Ask for intros', '#CC2E8A', '#E2E600', 'dots', ''),
  refresh: kind('Refresh offer', '#CC2E8A', '#E2E600', 'dots', ''),
  followup: kind('Follow up', '#FF8A3D', '#313D45', 'tag', ''),
  pitch: kind('Pitch', '#FF8A3D', '#313D45', 'tag', ''),
};
const own = (o, key) => (Object.prototype.hasOwnProperty.call(o, key) ? o[key] : null);
export const lookOf = (key) => own(KINDS, key) || own(OLD_KINDS, key) || OTHER_LOOK;
// The order Messages lists them in (as 05-messages; Plan the mood board has no message).
export const MESSAGE_ORDER = ['thanks', 'delivered', 'photos', 'hello', 'checkin', 'together'];

export const isKind = (key) => KIND_KEYS.includes(key);

// What a kind's message is called, for USE YOUR THANK-YOU MESSAGE (thanks/04).
const MESSAGE_WORDS = { thanks: 'thank-you', yes: 'thank-you', delivered: 'follow-up on the photos', photos: 'photos are up', hello: 'hello', checkin: 'check-in', together: 'working together' };
export const messageWord = (key) => MESSAGE_WORDS[key] || 'own';

// A YEAR SINCE a shoot (round 2, connect/12; data/year-since.js) is a Check
// in with the shoot on it (next.year). Its tag says A year since, and it's
// drawn in the thank-yous' mango and sun, as its mockup has it. Every place
// that names or draws a move (or a done move's line) asks these.
export const YEAR_NAME = 'A year since';
export const moveName = (m) => (m.year ? YEAR_NAME : lookOf(m.kind).name);
export const moveLook = (m) => (m.year ? 'photos' : m.kind);

// A kind from how a person (or a file) writes it: "Say hello", "working together", "checkin".
export function kindFromName(text) {
  const t = String(text ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return KIND_KEYS.find((k) => KINDS[k].name.toLowerCase() === t || k === t.replace(/ /g, '')) || null;
}

// A kind's mark as an svg, size px square, in its mark colour.
export function markSvg(key, size) {
  const k = lookOf(key);
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="${k.fg}" aria-hidden="true">${MARKS[k.mark]}</svg>`;
}
