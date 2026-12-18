// The words for a move: the one line on a Today card saying why now, and
// the move as a person's page names it ("Check in"). (The pitch, follow up,
// refresh and intros left on 18 Dec.)
import { lookOf, YEAR_NAME } from './kinds.js';
import { whenWords, sinceWords, later } from './dates.js';
import { firstName } from './fill.js';

const on = (w) => (w === 'today' || w === 'yesterday' ? w : `on ${w}`);

export function reasonFor(person, today) {
  const n = person.next;
  if (!n) return '';
  const since = sinceWords(later(person.lastShot || '', person.lastMove || '') || today, today);
  switch (n.kind) {
    case 'thanks':
      return person.lastShot ? `You shot together ${on(whenWords(person.lastShot, today))}. A quick thank you while it's fresh.` : "A quick thank you while it's fresh.";
    case 'yes':
      return 'They said yes to a shoot. Need a mood board? Set a date for it.';
    case 'photos':
      return n.shoot ? `The ${n.shoot} set is up, and they're tagged in it.` : "Their photos are up, and they're tagged in them.";
    case 'delivered':
      return `${n.shoot ? `The ${n.shoot} photos went out` : 'Their photos went out'}. Ask how ${firstName(person.name) ? `${firstName(person.name)} likes` : 'they like'} them, and plan the next one.`;
    case 'hello':
      if (person.group === 'guest') return 'One friendly note: send them their photos.';
      return person.note || "You just met. A quick hello while it's fresh.";
    case 'checkin':
      if (n.year) return `A year since ${n.year.shoot || 'your shoot together'}. Send ${firstName(person.name)} one of the finals.`;
      return since ? `It's been ${since}. Time to plan the next one?` : 'Time to plan the next one?';
    default:
      return person.note || `A story shoot you're directing. Ask ${firstName(person.name)} to make it with you.`;
  }
}

// (year: A year since's shoot, data/year-since.js.)
export function phrase(kind, name, year) {
  if (year) return YEAR_NAME;
  return lookOf(kind).name;
}
