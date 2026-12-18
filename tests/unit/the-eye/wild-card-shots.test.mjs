// the-eye/components/wild-card-shots.js: a wild card put on the shot list
// (Starky, 18 Dec), marked, and counted as tried once its shot is checked.
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';

let ed;
let addWildCardShots;
beforeAll(async () => {
  delete window.EyeParts;
  await import('../../../the-eye/components/wild-card-shots.js');
  ({ addWildCardShots } = window.EyeParts);
});
beforeEach(() => {
  ed = {};
  addWildCardShots(ed);
});

const CARD = 'Shoot only hands for the next five minutes.';

describe('withWildCardShot', () => {
  it('adds the card at the end, unchecked and marked', () => {
    const shots = [{ text: 'Wide', checked: true }];
    const got = ed.withWildCardShot(shots, CARD);
    expect(got.added).toBe(true);
    expect(got.list).toEqual([{ text: 'Wide', checked: true }, { text: CARD, checked: false, wildCard: CARD }]);
    expect(shots).toHaveLength(1); // a new list, the old one untouched
  });
  it('starts a list when there is none', () => {
    expect(ed.withWildCardShot(undefined, CARD)).toEqual({ list: [{ text: CARD, checked: false, wildCard: CARD }], added: true });
    expect(ed.withWildCardShot([], CARD).list).toHaveLength(1);
  });
  it('trims the card\'s words', () => {
    expect(ed.withWildCardShot([], `  ${CARD} `).list[0]).toEqual({ text: CARD, checked: false, wildCard: CARD });
  });
  it('does not add the same card twice, even if its shot was reworded', () => {
    const shots = [{ text: 'hands!', checked: false, wildCard: CARD }];
    const got = ed.withWildCardShot(shots, CARD);
    expect(got.added).toBe(false);
    expect(got.list).toBe(shots);
  });
  it('a different card still goes on', () => {
    const got = ed.withWildCardShot([{ text: 'x', wildCard: 'Another card.' }], CARD);
    expect(got.added).toBe(true);
    expect(got.list).toHaveLength(2);
  });
  it('adds nothing for no words', () => {
    expect(ed.withWildCardShot([], '').added).toBe(false);
    expect(ed.withWildCardShot([], '   ').list).toEqual([]);
    expect(ed.withWildCardShot([], null).added).toBe(false);
  });
  it('skips holes in a list', () => {
    expect(ed.withWildCardShot([null, { text: 'a' }], CARD).added).toBe(true);
  });
});

describe('wildCardOnList', () => {
  it('true when a shot from the card is on the list', () => {
    expect(ed.wildCardOnList({ shotList: [{ text: 'x', wildCard: CARD }] }, CARD)).toBe(true);
    expect(ed.wildCardOnList({ shotList: [{ text: 'x', wildCard: CARD }] }, ` ${CARD}`)).toBe(true);
  });
  it('false when it is not', () => {
    expect(ed.wildCardOnList({ shotList: [{ text: CARD }] }, CARD)).toBe(false);
    expect(ed.wildCardOnList({ shotList: [null] }, CARD)).toBe(false);
  });
  it('false for no shoot, no list or no card', () => {
    expect(ed.wildCardOnList(undefined, CARD)).toBe(false);
    expect(ed.wildCardOnList({}, CARD)).toBe(false);
    expect(ed.wildCardOnList({ shotList: [{ wildCard: CARD }] }, '')).toBe(false);
  });
});

describe('wildCardsTried', () => {
  it('the tried ones, then the checked shots from a card', () => {
    const shoot = {
      triedWildCards: ['First.'],
      shotList: [
        { text: 'a', checked: true, wildCard: CARD },
        { text: 'b', checked: false, wildCard: 'Not yet.' },
        { text: 'c', checked: true },
      ],
    };
    expect(ed.wildCardsTried(shoot)).toEqual(['First.', CARD]);
  });
  it('each card once, even tried and checked', () => {
    expect(ed.wildCardsTried({ triedWildCards: [CARD, CARD], shotList: [{ checked: true, wildCard: CARD }] })).toEqual([CARD]);
  });
  it('empty for a shoot with neither', () => {
    expect(ed.wildCardsTried({})).toEqual([]);
    expect(ed.wildCardsTried(undefined)).toEqual([]);
    expect(ed.wildCardsTried({ triedWildCards: 'x', shotList: 'y' })).toEqual([]);
  });
  it('skips blank words and holes', () => {
    expect(ed.wildCardsTried({ triedWildCards: ['', '  ', 5, null], shotList: [null, { checked: true, wildCard: ' ' }] })).toEqual([]);
  });
  it('one checked shot alone counts', () => {
    expect(ed.wildCardsTried({ shotList: [{ checked: true, wildCard: CARD }] })).toEqual([CARD]);
  });
});

describe('wildCardMarkHtml', () => {
  it('a mark for a shot from a wild card', () => {
    const html = ed.wildCardMarkHtml({ text: 'x', wildCard: CARD });
    expect(html).toContain('class="shot-wild-card-mark"');
    expect(html).toContain('aria-label="Wild card"');
    expect(html).toContain('<svg');
  });
  it('nothing for an ordinary shot', () => {
    expect(ed.wildCardMarkHtml({ text: 'x' })).toBe('');
    expect(ed.wildCardMarkHtml({ text: 'x', wildCard: '  ' })).toBe('');
  });
  it('nothing for no shot', () => {
    expect(ed.wildCardMarkHtml(undefined)).toBe('');
    expect(ed.wildCardMarkHtml(null)).toBe('');
  });
});
