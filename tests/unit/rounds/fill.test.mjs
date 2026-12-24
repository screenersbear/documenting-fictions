// rounds/data/fill.js: a starter message filled in for one person.
import { describe, it, expect } from 'vitest';
import { FILLS, firstName, fillValues, fill, unfill, placeOf, withoutPlace, notMet } from '../../../rounds/data/fill.js';

const T = '2026-11-14';

describe('firstName', () => {
  it('is the first word of a name', () => {
    expect(firstName(' Dana   Ortiz ')).toBe('Dana');
    expect(firstName('Maya')).toBe('Maya');
    expect(firstName(null)).toBe('');
  });
});

describe('fillValues', () => {
  it('fills in a person by their first name, where you met and the user\'s own words', () => {
    const p = { name: 'Dana Ortiz', group: 'client', where: 'Portrait session in May', lastMove: '2026-11-10' };
    expect(fillValues(p, { offer: 'a free mini session', city: 'Hoboken' }, T)).toEqual({
      name: 'Dana', where: 'Portrait session in May', offer: 'a free mini session', brand: 'Dana Ortiz', when: 'Tuesday', city: 'Hoboken', shoot: '',
    });
  });
  it('fills in the shoot of a post from Layouts, for Your photos are up', () => {
    const p = { name: 'June Park', group: 'new', next: { kind: 'photos', due: T, step: 0, shoot: 'Rooftop portraits' } };
    expect(fillValues(p, {}, T).shoot).toBe('Rooftop portraits');
    expect(fill('The [shoot] set is up.', fillValues(p, {}, T))).toBe('The Rooftop portraits set is up.');
    expect(fillValues({ ...p, next: { kind: 'photos', due: T, step: 0 } }, {}, T).shoot).toBe('');
    expect(fillValues({ ...p, next: null }, {}, T).shoot).toBe('');
  });
  it('fills in the shoot a year since, for A year since', () => {
    const p = { name: 'June Park', group: 'regular', next: { kind: 'checkin', due: T, step: 0, year: { shootId: 's1', shoot: 'Rooftop portraits' } } };
    expect(fillValues(p, {}, T).shoot).toBe('Rooftop portraits');
    expect(fillValues({ ...p, next: { ...p.next, year: { shootId: 's1', shoot: '' } } }, {}, T).shoot).toBe('');
    expect(fillValues({ ...p, next: { ...p.next, year: null } }, {}, T).shoot).toBe('');
  });
  it('[name] is a first name for anyone (an old Prospect too, 18 Dec); [brand] keeps all of it', () => {
    expect(fillValues({ name: ' Hoboken Florist ', group: 'prospect' }, {}, T).name).toBe('Hoboken');
    expect(fillValues({ name: ' Hoboken Florist ', group: 'new' }, {}, T).brand).toBe('Hoboken Florist');
  });
  it('leaves what it doesn\'t know empty', () => {
    expect(fillValues({ name: 'Maya', group: 'new' }, {}, T)).toEqual({ name: 'Maya', where: '', offer: '', brand: 'Maya', when: '', city: '', shoot: '' });
    expect(fillValues({ group: 'new' }, {}, T).brand).toBe('');
  });
});

describe('fill', () => {
  const values = { name: 'Dana', where: '', offer: 'a free mini session', brand: 'Dana Ortiz', when: 'Tuesday', city: 'Hoboken' };
  it('knows seven blanks', () => {
    expect(FILLS).toEqual(['name', 'where', 'offer', 'brand', 'when', 'city', 'shoot']);
  });
  it('fills each blank, however it is capitalised', () => {
    expect(fill('Hi [name]! I am offering [offer]. Since [WHEN], [Name].', values)).toBe('Hi Dana! I am offering a free mini session. Since Tuesday, Dana.');
    expect(fill('[city] [brand]', values)).toBe('Hoboken Dana Ortiz');
  });
  it('leaves a blank with nothing to fill it, and anything that isn\'t a blank', () => {
    expect(fill('Great meeting you at [where]!', values)).toBe('Great meeting you at [where]!');
    expect(fill('[constructor] [foo] [ name ]', values)).toBe('[constructor] [foo] [ name ]');
  });
  it('gives nothing for nothing', () => {
    expect(fill(null, values)).toBe('');
  });
});

// SAVE THIS AS YOUR <KIND> MESSAGE (rounds/14, 18 Nov): the person's
// details back into blanks.
describe('unfill', () => {
  const values = { name: 'Maya', where: 'the rooftop shoot', offer: 'a mini session', brand: 'Maya Ruiz', when: 'Tuesday', city: 'Hoboken', shoot: '' };
  it('turns each of their details back into its blank, however it is capitalised', () => {
    expect(unfill('Thanks so much, Maya! Loved TUESDAY at the rooftop shoot.', values)).toBe('Thanks so much, [name]! Loved [when] at [where].');
    expect(unfill('Next time in Hoboken: a mini session?', values)).toBe('Next time in [city]: [offer]?');
  });
  it('takes the longest first: their whole name before their first name', () => {
    expect(unfill('Maya Ruiz, or Maya to friends', values)).toBe('[brand], or [name] to friends');
  });
  it('only whole words, and the blanks already there stay', () => {
    expect(unfill('Mayan art, Mayas, Maya.', values)).toBe('Mayan art, Mayas, [name].');
    expect(unfill('Hi [name], from [city]', { name: 'name', city: 'city' })).toBe('Hi [name], from [city]');
    expect(unfill('a [name] b name', { name: 'name' })).toBe('a [name] b [name]');
  });
  it('two blanks with the same words take the one the message had', () => {
    const shop = { name: 'Bloom Studio', brand: 'Bloom Studio' };
    expect(unfill('Hi Bloom Studio team', shop, 'Hello [brand]!')).toBe('Hi [brand] team');
    expect(unfill('Hi Bloom Studio team', shop, 'Hello [NAME]!')).toBe('Hi [name] team');
    expect(unfill('Hi Bloom Studio team', shop)).toBe('Hi [name] team');
    expect(unfill('Hi Bloom Studio team', { brand: 'Bloom Studio', name: 'Bloom Studio' }, 'x')).toBe('Hi [name] team');
  });
  it('leaves what it knows nothing of, and words with signs in them', () => {
    expect(unfill('See you soon!', { name: '', where: '  ' })).toBe('See you soon!');
    expect(unfill('Hi Jo (J.R.) and J.R.', { name: 'J.R.' })).toBe('Hi Jo ([name]) and [name]');
    expect(unfill(null, values)).toBe('');
    expect(unfill('Hi Maya', { name: 'Maya', when: undefined })).toBe('Hi [name]');
  });
  it("works in a Safari that can't look behind in a pattern (iOS 12, Starky's iPad)", () => {
    const Real = globalThis.RegExp;
    globalThis.RegExp = function OldRegExp(source, flags) {
      if (/\(\?<[!=]/.test(String(source))) throw new SyntaxError('Invalid regular expression: invalid group specifier name');
      return new Real(source, flags);
    };
    try {
      expect(unfill('Maya, Maya and Mayan art; Maya', { name: 'Maya' })).toBe('[name], [name] and Mayan art; [name]');
      expect(unfill('Al,Al Also', { name: 'Al' })).toBe('[name],[name] Also');
      expect(unfill('', { name: 'Al' })).toBe('');
    } finally {
      globalThis.RegExp = Real;
    }
  });
});

// "Great meeting you at Met 24 Dec!" (24 Dec)
describe('placeOf', () => {
  const at = (where, o) => placeOf({ where, ...o });
  it('is the place itself, however Rounds wrote it', () => {
    expect(at('Met at Loft party')).toBe('Loft party');
    expect(at('Talent on Rooftop portraits', { source: 'eye' })).toBe('Rooftop portraits');
    expect(at('Make up artist on Night on the pier', { source: 'eye' })).toBe('Night on the pier');
  });
  it('is nothing for a day, an idea in Ref, a shoot with no name, or how you met', () => {
    for (const w of ['Met 24 Dec', 'met 3 Nov', 'From an idea in Ref', 'Met through Sam', 'Met in May']) expect(at(w)).toBe('');
    expect(at('Talent on a shoot', { source: 'eye' })).toBe('');
  });
  it('is what was typed by hand, as it is', () => {
    for (const w of ['the rooftop shoot', 'Dinner on Main St', 'The Met', 'Met Gala', "St. Mary's fair", 'Metro station']) expect(at(` ${w} `)).toBe(w);
  });
  it('is the first place of two people made one', () => {
    expect(at('Met 24 Dec. Met at Loft party')).toBe('Loft party');
    expect(at('Met 24 Dec. From an idea in Ref')).toBe('');
  });
  it('is nothing for no one, or nowhere', () => {
    expect(at('')).toBe('');
    expect(at(undefined)).toBe('');
    expect(placeOf(null)).toBe('');
  });
  it('fills in the message', () => {
    expect(fill('Great meeting you at [where]!', fillValues({ name: 'Ana', where: 'Met at Loft party' }, {}, T))).toBe('Great meeting you at Loft party!');
  });
});

describe('withoutPlace', () => {
  const hello = 'Great meeting you at [where]! See you.';
  it('leaves the place out when there is none to name', () => {
    expect(withoutPlace(hello, { where: 'Met 24 Dec' })).toBe('Great meeting you! See you.');
    expect(withoutPlace('Loved it from [WHERE], in [where].', { where: 'From an idea in Ref' })).toBe('Loved it,.');
  });
  it('keeps it when there is one, or when nothing was written: the blank is for you', () => {
    expect(withoutPlace(hello, { where: 'Met at Loft party' })).toBe(hello);
    expect(withoutPlace(hello, { where: '' })).toBe(hello);
    expect(withoutPlace(hello, null)).toBe(hello);
  });
  it('is nothing for no message, and leaves one with no place as it is', () => {
    expect(withoutPlace(null, { where: 'Met 24 Dec' })).toBe('');
    expect(withoutPlace('Hi [name]!', { where: 'Met 24 Dec' })).toBe('Hi [name]!');
  });
});

describe('notMet', () => {
  it('is someone from an idea in Ref', () => {
    expect(notMet({ where: 'From an idea in Ref' })).toBe(true);
    expect(notMet({ where: ' from an idea in ref ' })).toBe(true);
  });
  it('is not anyone met somewhere since, or nowhere said', () => {
    expect(notMet({ where: 'Met 24 Dec. From an idea in Ref' })).toBe(false);
    expect(notMet({ where: '' })).toBe(false);
    expect(notMet(null)).toBe(false);
  });
});

it('placeOf keeps the whole of a place with "met at" or "on" inside it', () => {
  expect(placeOf({ where: 'The bar we met at last May' })).toBe('The bar we met at last May');
  expect(placeOf({ where: 'Talent on Night on the roof', source: 'eye' })).toBe('Night on the roof');
  expect(placeOf({ where: '  Loft party ' })).toBe('Loft party');
});
