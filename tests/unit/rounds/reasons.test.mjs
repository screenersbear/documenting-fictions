// rounds/data/reasons.js: the one line on a Today card, and a move as a person's page names it.
import { describe, it, expect } from 'vitest';
import { reasonFor, phrase } from '../../../rounds/data/reasons.js';

const T = '2026-11-14';
const p = (kind, more = {}, step = 0) => ({ name: 'Dana Ortiz', group: 'new', note: '', lastShot: '', lastMove: '', next: kind ? { kind, due: T, step } : null, ...more });

describe('reasonFor', () => {
  it('is empty with no move', () => {
    expect(reasonFor(p(null), T)).toBe('');
  });
  it('says when you shot together, for a thank you', () => {
    expect(reasonFor(p('thanks', { lastShot: '2026-11-10' }), T)).toBe("You shot together on Tuesday. A quick thank you while it's fresh.");
    expect(reasonFor(p('thanks', { lastShot: '2026-11-13' }), T)).toBe("You shot together yesterday. A quick thank you while it's fresh.");
    expect(reasonFor(p('thanks', { lastShot: T }), T)).toBe("You shot together today. A quick thank you while it's fresh.");
    expect(reasonFor(p('thanks'), T)).toBe("A quick thank you while it's fresh.");
  });
  it('says hello, or sends an event guest their photos', () => {
    expect(reasonFor(p('hello'), T)).toBe("You just met. A quick hello while it's fresh.");
    expect(reasonFor(p('hello', { note: 'Loved the gallery wall.' }), T)).toBe('Loved the gallery wall.');
    expect(reasonFor(p('hello', { group: 'guest', note: 'x' }), T)).toBe('One friendly note: send them their photos.');
  });
  it('says how long it has been, for a check-in', () => {
    expect(reasonFor(p('checkin', { lastShot: '2026-10-01' }), T)).toBe("It's been 6 weeks. Time to plan the next one?");
    expect(reasonFor(p('checkin', { lastShot: '2026-06-01', lastMove: '2026-10-03' }), T)).toBe("It's been 6 weeks. Time to plan the next one?");
    expect(reasonFor(p('checkin', { lastMove: '2026-11-10' }), T)).toBe('Time to plan the next one?');
    expect(reasonFor(p('checkin'), T)).toBe('Time to plan the next one?');
  });
  it('says a year since the shoot, and to send one of the finals, for A year since', () => {
    const year = (shoot, more = {}) => ({ ...p('checkin', { lastShot: '2025-11-15', ...more }), next: { kind: 'checkin', due: T, step: 0, year: { shootId: 's1', shoot } } });
    expect(reasonFor(year('Rooftop portraits'), T)).toBe('A year since Rooftop portraits. Send Dana one of the finals.');
    expect(reasonFor(year(''), T)).toBe('A year since your shoot together. Send Dana one of the finals.');
    expect(reasonFor(year('Beach day', { name: '  June  ' }), T)).toBe('A year since Beach day. Send June one of the finals.');
  });
  it('follows up on delivered photos, with the shoot when it has one (7 Dec)', () => {
    expect(reasonFor(p('delivered', { next: { kind: 'delivered', due: T, step: 0, shoot: 'Rooftop portraits' } }), T)).toBe('The Rooftop portraits photos went out. Ask how Dana likes them, and plan the next one.');
    expect(reasonFor(p('delivered'), T)).toBe('Their photos went out. Ask how Dana likes them, and plan the next one.');
    expect(reasonFor(p('delivered', { name: '' }), T)).toBe('Their photos went out. Ask how they like them, and plan the next one.');
    expect(phrase('delivered', 'Dana Ortiz')).toBe('Follow up on the photos');
  });
  it('asks a collaborator to make a story shoot together, or gives its note', () => {
    expect(reasonFor(p('together'), T)).toBe("A story shoot you're directing. Ask Dana to make it with you.");
    expect(reasonFor(p('together', { note: 'Christmas story shoot, Fri Dec 11' }), T)).toBe('Christmas story shoot, Fri Dec 11');
    expect(reasonFor(p('together', { name: '' }), T)).toMatch(/^A story shoot you're directing\. Ask .* to make it with you\.$/);
    expect(phrase('together', 'Dana Ortiz')).toBe('Working together');
  });
  it('a move from before 18 Dec that Rounds no longer plans reads as its note, or the story shoot ask', () => {
    expect(reasonFor(p('pitch', { note: 'A bright storefront.' }), T)).toBe('A bright storefront.');
    expect(reasonFor(p('intros'), T)).toBe("A story shoot you're directing. Ask Dana to make it with you.");
  });
  it('asks for a mood board after a yes (11 Dec: no thank-you)', () => {
    expect(reasonFor(p('yes'), T)).toBe('They said yes to a shoot. Need a mood board? Set a date for it.');
  });
  it('says which set is up, for Your photos are up', () => {
    expect(reasonFor({ ...p('photos'), next: { kind: 'photos', due: T, step: 0, shoot: 'Rooftop portraits' } }, T)).toBe("The Rooftop portraits set is up, and they're tagged in it.");
    expect(reasonFor(p('photos'), T)).toBe("Their photos are up, and they're tagged in them.");
  });
});

describe('phrase', () => {
  it('names a move on a person\'s page', () => {
    expect(phrase('thanks', 'Dana')).toBe('Say thanks');
    expect(phrase('hello', 'Dana')).toBe('Say hello');
    expect(phrase('yes', 'Dana')).toBe('Plan the mood board');
    expect(phrase('photos', 'Dana')).toBe('Your photos are up');
  });
  it('names A year since as itself, whatever its kind', () => {
    expect(phrase('checkin', 'Dana', { shootId: 's1', shoot: 'Rooftop portraits' })).toBe('A year since');
    expect(phrase('checkin', 'Dana', null)).toBe('Check in');
    expect(phrase('checkin', 'Dana Ortiz', undefined)).toBe('Check in');
  });
  it('names an old move as it was, and anything else Other', () => {
    expect(phrase('intros', 'Dana')).toBe('Ask for intros');
    expect(phrase('pitch', 'Dana')).toBe('Pitch');
    expect(phrase('nonsense', 'Dana')).toBe('Other');
  });
});
