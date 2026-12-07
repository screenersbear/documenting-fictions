// the-eye/components/mother-cards.js: Mother's cards beside a shoot's page in the Mac app (Mother's
// Build 87): which cards show, what the strip says, what Use writes and what Undo puts back.
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';

// Imported by its own path (no ?query), so the mutation tests can tell which tests cover it.
beforeAll(async () => {
  delete window.EyeParts;
  await import('../../../the-eye/components/mother-cards.js');
});
let ed;
beforeEach(() => {
  ed = {};
  window.EyeParts.addMotherCards(ed);
});

const CARD = { id: 'a1', label: 'From a past shoot', text: 'A gridded light from the side kept skin from going green.', from: 'Your reflection on Ana, Oct 4', into: 'shootingNotes', page: 'shoot' };
const file = (cards, id = 's1') => ({ v: 1, at: '2026-12-07T12:00:00Z', shoots: { [id]: cards } });

describe('motherCardsFor', () => {
  it('gives the shoot’s checked cards', () => {
    expect(ed.motherCardsFor(file([CARD]), 's1')).toEqual([CARD]);
  });
  it('finds a shoot by a number id too', () => {
    expect(ed.motherCardsFor(file([CARD], '7'), 7)).toHaveLength(1);
  });
  it('keeps at most three', () => {
    const many = [1, 2, 3, 4, 5].map((n) => ({ ...CARD, id: `c${n}` }));
    expect(ed.motherCardsFor(file(many), 's1').map((c) => c.id)).toEqual(['c1', 'c2', 'c3']);
  });
  it('a reflection card stays one; anything else is the shoot’s page', () => {
    expect(ed.motherCardsFor(file([{ ...CARD, page: 'reflection' }, { ...CARD, id: 'b', page: 'x' }]), 's1').map((c) => c.page)).toEqual(['reflection', 'shoot']);
  });
  it('drops a card missing a part, too long, or into a field it may not write', () => {
    const bad = [null, { ...CARD, id: '' }, { ...CARD, label: undefined }, { ...CARD, text: 'x'.repeat(601) }, { ...CARD, from: '  ' },
      { ...CARD, into: 'title' }, { ...CARD, into: 'constructor' }, { ...CARD, id: 'x'.repeat(65) }];
    expect(ed.motherCardsFor(file(bad), 's1')).toEqual([]);
  });
  it('nothing for no file, another version, no shoots, a shoot not in it, or no shoot open', () => {
    expect(ed.motherCardsFor(null, 's1')).toEqual([]);
    expect(ed.motherCardsFor({ ...file([CARD]), v: 2 }, 's1')).toEqual([]);
    expect(ed.motherCardsFor({ v: 1 }, 's1')).toEqual([]);
    expect(ed.motherCardsFor({ v: 1, shoots: 'x' }, 's1')).toEqual([]);
    expect(ed.motherCardsFor(file([CARD]), 's2')).toEqual([]);
    expect(ed.motherCardsFor(file({ not: 'a list' }), 's1')).toEqual([]);
    expect(ed.motherCardsFor(file([CARD]), null)).toEqual([]);
    expect(ed.motherCardsFor(file([CARD]), undefined)).toEqual([]);
  });
  it('a card of exactly the longest length is kept', () => {
    expect(ed.motherCardsFor(file([{ ...CARD, text: 'x'.repeat(600) }]), 's1')).toHaveLength(1);
  });
  it('no shoot open never reads a shoot filed as "undefined" or "null"', () => {
    expect(ed.motherCardsFor({ v: 1, shoots: { undefined: [CARD], null: [CARD] } }, undefined)).toEqual([]);
    expect(ed.motherCardsFor({ v: 1, shoots: { undefined: [CARD], null: [CARD] } }, null)).toEqual([]);
  });
  it('keeps the parts already on window.EyeParts', async () => {
    window.EyeParts.other = 1;
    await import('../../../the-eye/components/mother-cards.js?again');
    expect(window.EyeParts.other).toBe(1);
    delete window.EyeParts.other;
  });
  it('trims the words', () => {
    expect(ed.motherCardsFor(file([{ ...CARD, text: `  ${CARD.text}  ` }]), 's1')[0].text).toBe(CARD.text);
  });
});

describe('motherStripLine', () => {
  it('says how many', () => {
    expect(ed.motherStripLine(3)).toBe('3 for this shoot');
    expect(ed.motherStripLine(1)).toBe('1 for this shoot');
  });
  it('nothing for none or bad counts', () => {
    expect(ed.motherStripLine(0)).toBe('');
    expect(ed.motherStripLine(-2)).toBe('');
    expect(ed.motherStripLine(1.5)).toBe('');
    expect(ed.motherStripLine(undefined)).toBe('');
  });
});

describe('motherUsed', () => {
  it('a line of its own after what he wrote', () => {
    expect(ed.motherUsed('Bring the haze.', CARD)).toBe(`Bring the haze.\n${CARD.text}\n`);
  });
  it('trailing blank lines are not doubled', () => {
    expect(ed.motherUsed('Bring the haze.\n\n  ', CARD)).toBe(`Bring the haze.\n${CARD.text}\n`);
  });
  it('an empty field gets just the card', () => {
    expect(ed.motherUsed('', CARD)).toBe(`${CARD.text}\n`);
    expect(ed.motherUsed(undefined, CARD)).toBe(`${CARD.text}\n`);
  });
});

describe('motherUndone', () => {
  it('back as it was', () => {
    expect(ed.motherUndone('old\nnew\n', 'old\nnew\n', 'old')).toBe('old');
  });
  it('kept as he left it once he typed in it', () => {
    expect(ed.motherUndone('old\nnew\nmore', 'old\nnew\n', 'old')).toBe('old\nnew\nmore');
  });
  it('an empty field back to empty', () => {
    expect(ed.motherUndone('x\n', 'x\n', '')).toBe('');
  });
});

describe('MOTHER_FIELDS', () => {
  it('names the fields Use may write into', () => {
    expect(ed.MOTHER_FIELDS).toEqual({ shootingNotes: 'shootShootingNotes', talentDirections: 'shootTalentDirections', lessonsLearned: 'shootLessonsLearned', couldBeBetter: 'shootCouldBeBetter', whatWentRight: 'shootWentRight' });
    expect(Object.isFrozen(ed.MOTHER_FIELDS)).toBe(true);
  });
});
