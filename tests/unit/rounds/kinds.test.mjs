// rounds/data/kinds.js: the seven kinds of move, their colour pairs, marks and starter
// messages, and the four sales moves that left on 18 Dec (still drawn in history).
import { describe, it, expect } from 'vitest';
import * as K from '../../../rounds/data/kinds.js';
import { HELLO_NOT_MET, KINDS, KIND_KEYS, OLD_KINDS, MARKS, MESSAGE_ORDER, isKind, kindFromName, markSvg, moveName, moveLook, YEAR_NAME } from '../../../rounds/data/kinds.js';

describe('the kinds', () => {
  it('come in the order Today takes them, thanks first and working together last', () => {
    expect(KIND_KEYS).toEqual(['thanks', 'yes', 'delivered', 'photos', 'hello', 'checkin', 'together']);
  });
  it('each have a name, a colour pair and a mark (rounds/NOTES.md)', () => {
    const rows = KIND_KEYS.map((k) => [k, KINDS[k].name, KINDS[k].bg, KINDS[k].fg, KINDS[k].mark]);
    expect(rows).toEqual([
      ['thanks', 'Say thanks', '#FFD100', '#313D45', 'sun'],
      ['yes', 'Plan the mood board', '#FFD100', '#313D45', 'sun'],
      ['delivered', 'Follow up on the photos', '#FFD100', '#313D45', 'sun'],
      ['photos', 'Your photos are up', '#FFD100', '#313D45', 'sun'],
      ['hello', 'Say hello', '#13803F', '#FFD100', 'rise'],
      ['checkin', 'Check in', '#0A4FD6', '#FFAFAB', 'ring'],
      ['together', 'Working together', '#14BFA0', '#A1062A', 'halves'],
    ]);
  });
  it('keep the four sales moves that left (18 Dec) only to draw them in history, with no message', () => {
    const rows = Object.entries(OLD_KINDS).map(([k, v]) => [k, v.name, v.bg, v.fg, v.mark, v.starter]);
    expect(rows).toEqual([
      ['intros', 'Ask for intros', '#CC2E8A', '#E2E600', 'dots', ''],
      ['refresh', 'Refresh offer', '#CC2E8A', '#E2E600', 'dots', ''],
      ['followup', 'Follow up', '#FF8A3D', '#313D45', 'tag', ''],
      ['pitch', 'Pitch', '#FF8A3D', '#313D45', 'tag', ''],
    ]);
    for (const k of Object.keys(OLD_KINDS)) {
      expect(isKind(k)).toBe(false);
      expect(K.lookOf(k)).toBe(OLD_KINDS[k]);
    }
    expect(moveName({ kind: 'pitch' })).toBe('Pitch');
    expect(markSvg('intros', 10)).toBe(`<svg viewBox="0 0 24 24" width="10" height="10" fill="#E2E600" aria-hidden="true">${MARKS.dots}</svg>`);
  });
  it('ship with the starter messages from the mockups', () => {
    expect(KINDS.thanks.starter).toBe('Thank you for today, [name]! It was so good working with you.');
    expect(KINDS.hello.starter).toBe("Great meeting you at [where]! I'd love to work together sometime.");
    expect(KINDS.checkin.starter).toBe("Hey [name], it's been a minute. Want to plan the next one?");
    expect(KINDS.together.starter).toBe("Hi [name]! I'm putting together a story shoot I'm directing and I'd love to make it with you. Could I send you the idea?");
  });
  it('have no message for a yes (Plan the mood board, 11 Dec), and Your photos are up with its starter from connect/NOTES.md', () => {
    expect(KINDS.yes.starter).toBe('');
    expect(KINDS.photos.starter).toBe('The [shoot] set is up. Thank you again, feel free to share it.');
    expect(KINDS.delivered.starter).toBe("Hi [name]! Hope you're loving the photos from [shoot]. It was so good making them with you. Want to plan the next one?");
  });
  it('are all listed on Messages, in the mockup order, but Plan the mood board (no message: 11 Dec)', () => {
    expect(MESSAGE_ORDER).toEqual(['thanks', 'delivered', 'photos', 'hello', 'checkin', 'together']);
    expect([...MESSAGE_ORDER, 'yes'].sort()).toEqual([...KIND_KEYS].sort());
  });
  it('draw their marks from the suite shapes', () => {
    expect(MARKS).toEqual({
      sun: '<circle cx="12" cy="12" r="12"/>',
      rise: '<path d="M0 24 A12 12 0 0 1 24 24 Z"/>',
      ring: '<path fill-rule="evenodd" d="M12 0a12 12 0 1 0 0 24a12 12 0 1 0 0-24zm0 6a6 6 0 1 1 0 12a6 6 0 1 1 0-12z"/>',
      dots: '<circle cx="6" cy="6" r="6"/><circle cx="18" cy="18" r="6"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>',
      tag: '<path d="M0 4h16l8 8-8 8H0z"/>',
      halves: '<path d="M11 0A12 12 0 0 0 11 24z"/><path d="M13 0A12 12 0 0 1 13 24z"/>',
    });
  });
});

describe('isKind', () => {
  it('knows the seven and nothing else', () => {
    expect(KIND_KEYS).toHaveLength(7);
    expect(KIND_KEYS.every(isKind)).toBe(true);
    expect(isKind('toString')).toBe(false);
    expect(isKind('pitch')).toBe(false);
    expect(isKind('')).toBe(false);
    expect(isKind(undefined)).toBe(false);
  });
});

describe('kindFromName', () => {
  it('reads a kind however it is written', () => {
    expect(kindFromName('Say hello')).toBe('hello');
    expect(kindFromName('Check in')).toBe('checkin');
    expect(kindFromName('checkin')).toBe('checkin');
    expect(kindFromName('Working together')).toBe('together');
    expect(kindFromName(' working   TOGETHER ')).toBe('together');
    expect(kindFromName('Say thanks')).toBe('thanks');
    expect(kindFromName('thanks')).toBe('thanks');
    expect(kindFromName('Your photos are up')).toBe('photos');
    expect(kindFromName('plan the MOOD board')).toBe('yes');
    expect(kindFromName('say thanks for the YES')).toBe(null);
  });
  it('gives null for anything else', () => {
    expect(kindFromName('')).toBe(null);
    expect(kindFromName(null)).toBe(null);
    expect(kindFromName('Wave')).toBe(null);
    expect(kindFromName('say')).toBe(null);
    expect(kindFromName('Pitch')).toBe(null); // left on 18 Dec
    expect(kindFromName('Ask for intros')).toBe(null);
  });
});

describe('markSvg', () => {
  it('draws a kind mark at a size, in its mark colour', () => {
    expect(markSvg('thanks', 10)).toBe('<svg viewBox="0 0 24 24" width="10" height="10" fill="#313D45" aria-hidden="true"><circle cx="12" cy="12" r="12"/></svg>');
    expect(markSvg('hello', 132)).toBe(`<svg viewBox="0 0 24 24" width="132" height="132" fill="#FFD100" aria-hidden="true">${MARKS.rise}</svg>`);
  });
});

describe('moveName and moveLook', () => {
  const year = { shootId: 's1', shoot: 'Rooftop portraits' };
  it("name a move by its kind, and draw it in its kind's colours", () => {
    expect(moveName({ kind: 'checkin' })).toBe('Check in');
    expect(moveName({ kind: 'photos', shoot: 'Rooftop portraits' })).toBe('Your photos are up');
    expect(moveLook({ kind: 'hello' })).toBe('hello');
  });
  it('call A year since by its own name, drawn in mango and the sun (as Your photos are up)', () => {
    expect(moveName({ kind: 'checkin', year })).toBe('A year since');
    expect(YEAR_NAME).toBe('A year since');
    expect(moveLook({ kind: 'checkin', year })).toBe('photos');
    expect(KINDS[moveLook({ kind: 'checkin', year })]).toMatchObject({ bg: '#FFD100', mark: 'sun' });
  });
  it('work for a done move\'s line too, and a year left empty', () => {
    expect(moveName({ personId: 'j', kind: 'checkin', day: '2026-11-15', year })).toBe('A year since');
    expect(moveName({ kind: 'checkin', year: null })).toBe('Check in');
    expect(moveLook({ kind: 'hello', year: undefined })).toBe('hello');
  });
});

describe('Other (the one sheet, 16 Nov)', () => {
  it('is no kind Rounds plans, but has a quiet look of its own', () => {
    expect(isKind('other')).toBe(false);
    expect(K.OTHER).toBe('other');
    expect(K.lookOf('other')).toBe(K.OTHER_LOOK);
    expect(K.lookOf('nonsense')).toBe(K.OTHER_LOOK);
    expect(K.lookOf('toString')).toBe(K.OTHER_LOOK);
    expect(K.lookOf('hello')).toBe(KINDS.hello);
    expect(moveName({ kind: 'other' })).toBe('Other');
    expect(markSvg('other', 10)).toBe(`<svg viewBox="0 0 24 24" width="10" height="10" fill="#313D45" aria-hidden="true">${MARKS.tag}</svg>`);
  });
});

describe('messageWord', () => {
  it('names a kind\'s message for USE YOUR ... MESSAGE', () => {
    expect(K.messageWord('thanks')).toBe('thank-you');
    expect(K.messageWord('yes')).toBe('thank-you');
    expect(K.messageWord('checkin')).toBe('check-in');
    expect(K.messageWord('together')).toBe('working together');
    expect(K.messageWord('followup')).toBe('own');
  });
  it('every kind has one', () => {
    for (const k of K.KIND_KEYS) expect(K.messageWord(k)).not.toBe('own');
  });
  it('an unknown kind: your own message', () => {
    expect(K.messageWord('mystery')).toBe('own');
    expect(K.messageWord(undefined)).toBe('own');
  });
});

describe('HELLO_NOT_MET', () => {
  it('says nothing of meeting them', () => {
    expect(HELLO_NOT_MET).toBe("Hi [name]! I'd love to work together sometime.");
  });
});
