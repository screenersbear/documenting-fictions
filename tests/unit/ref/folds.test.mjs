// ref/data/folds.js: Tags' parts folded shut for a while (Starky, 7 Dec), kept on this phone.
import { describe, it, expect, beforeEach } from 'vitest';
import { FOLDS_KEY, PARTS, readFolds, toggled, toggleFold, PAST_KEY, CANCELED_KEY, canceledOpen, toggleCanceled, pastOpen, togglePast } from '../../../ref/data/folds.js';

beforeEach(() => localStorage.clear());

describe('readFolds', () => {
  it('is none to start', () => {
    expect(readFolds()).toEqual([]);
  });
  it('reads what was kept, in the page\'s order, each once, only parts it knows', () => {
    localStorage.setItem(FOLDS_KEY, JSON.stringify(['mine', 'photos', 'mine', 'nope', 3]));
    expect(readFolds()).toEqual(['photos', 'mine']);
  });
  it('is none when what was kept is not a list or not JSON', () => {
    localStorage.setItem(FOLDS_KEY, '{"photos":true}');
    expect(readFolds()).toEqual([]);
    localStorage.setItem(FOLDS_KEY, 'not json');
    expect(readFolds()).toEqual([]);
    localStorage.setItem(FOLDS_KEY, 'null');
    expect(readFolds()).toEqual([]);
  });
  it('is none when the phone won\'t let it read', () => {
    expect(readFolds({ getItem: () => { throw new Error('no'); } })).toEqual([]);
  });
});

describe('toggled', () => {
  it('folds an open part and opens a folded one', () => {
    expect(toggled([], 'mine')).toEqual(['mine']);
    expect(toggled(['photos', 'mine'], 'mine')).toEqual(['photos']);
    expect(toggled(['found'], 'photos')).toEqual(['photos', 'found']);
  });
  it('folds every part, one at a time', () => {
    let f = [];
    PARTS.forEach((k) => { f = toggled(f, k); });
    expect(f).toEqual(PARTS);
  });
  it('changes nothing for a part it doesn\'t know, and tidies the list', () => {
    expect(toggled(['mine', 'zz'], 'zz')).toEqual(['mine']);
    expect(toggled(['mine'], undefined)).toEqual(['mine']);
  });
  it('takes nothing, or not a list, as none folded', () => {
    expect(toggled(undefined, 'photos')).toEqual(['photos']);
    expect(toggled('mine', 'photos')).toEqual(['photos']);
  });
});

describe('toggleFold', () => {
  it('keeps the change, so it\'s still folded next time', () => {
    expect(toggleFold('photos')).toEqual(['photos']);
    expect(JSON.parse(localStorage.getItem(FOLDS_KEY))).toEqual(['photos']);
    expect(readFolds()).toEqual(['photos']);
    expect(toggleFold('mine')).toEqual(['photos', 'mine']);
    expect(toggleFold('photos')).toEqual(['mine']);
    expect(readFolds()).toEqual(['mine']);
  });
  it('still says what changed when the phone won\'t keep it', () => {
    const store = { getItem: () => null, setItem: () => { throw new Error('full'); } };
    expect(toggleFold('found', store)).toEqual(['found']);
  });
});

// Past shoots on Mood boards (Starky, 23 Dec) starts folded shut.
describe('pastOpen', () => {
  it('is shut to start, and for anything it didn\'t keep', () => {
    expect(pastOpen()).toBe(false);
    localStorage.setItem(PAST_KEY, 'yes');
    expect(pastOpen()).toBe(false);
  });
  it('is kept under its own name', () => {
    expect(PAST_KEY).toBe('ref-past-open');
  });
  it('is open once that was kept', () => {
    localStorage.setItem(PAST_KEY, '1');
    expect(pastOpen()).toBe(true);
  });
  it('is shut when the phone won\'t let it read', () => {
    expect(pastOpen({ getItem: () => { throw new Error('no'); } })).toBe(false);
  });
});

describe('togglePast', () => {
  it('opens, then folds, and keeps each', () => {
    expect(togglePast()).toBe(true);
    expect(pastOpen()).toBe(true);
    expect(togglePast()).toBe(false);
    expect(pastOpen()).toBe(false);
    expect(localStorage.getItem(PAST_KEY)).toBe('0');
  });
  it('leaves Tags\' folded parts alone', () => {
    toggleFold('mine');
    togglePast();
    expect(readFolds()).toEqual(['mine']);
  });
  it('still opens when the phone won\'t keep it', () => {
    expect(togglePast({ getItem: () => null, setItem: () => { throw new Error('full'); } })).toBe(true);
  });
});

// Canceled in Ref's Incoming (Starky, 24 Dec) starts folded shut.
describe('canceledOpen and toggleCanceled', () => {
  it('is shut to start, opens, then folds, and keeps each', () => {
    expect(canceledOpen()).toBe(false);
    expect(toggleCanceled()).toBe(true);
    expect(canceledOpen()).toBe(true);
    expect(localStorage.getItem(CANCELED_KEY)).toBe('1');
    expect(toggleCanceled()).toBe(false);
    expect(canceledOpen()).toBe(false);
  });
  it('leaves Past shoots alone', () => {
    toggleCanceled();
    expect(pastOpen()).toBe(false);
    expect(CANCELED_KEY).toBe('ref-canceled-open');
  });
  it('is shut when it can\'t be read, and still opens when it can\'t be kept', () => {
    expect(canceledOpen({ getItem: () => { throw new Error('no'); } })).toBe(false);
    expect(toggleCanceled({ getItem: () => null, setItem: () => { throw new Error('full'); } })).toBe(true);
  });
});
