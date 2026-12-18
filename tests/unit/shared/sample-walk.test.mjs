// shared/data/sample-walk.js: the sample shoot's five stops (Noor through all
// four notebooks), their addresses, the walk in this tab, and what the card
// says at each stop and away from it.
import { describe, it, expect, beforeEach, vi } from 'vitest';

let W;
beforeEach(async () => {
  delete window.DFSampleWalk;
  vi.resetModules();
  await import('../../../shared/data/sample-walk.js');
  W = window.DFSampleWalk;
  sessionStorage.clear();
});

describe('the stops', () => {
  it('walks Noor from Rounds through Ref, The Eye and Layouts, and back to Rounds', () => {
    expect(W.STOPS.map((s) => s.app)).toEqual(['rounds', 'ref', 'the-eye', 'contact-sheet', 'rounds']);
    expect(W.STOPS.map((s) => s.params)).toEqual([
      { person: 'sample-noor' }, { client: 'sample-link-yes' }, { shoot: 'sample-shoot-noor' }, { posts: 'sample-link-finals' }, { person: 'sample-noor' },
    ]);
  });
  it('says what each stop shows, word for word', () => {
    expect(W.STOPS.map((s) => [s.title, s.line])).toEqual([
      ['Noor said yes, which passed her to Ref.', 'You met at a gallery opening, said hello, then asked her to make portraits together. Her page keeps every move.'],
      ['Her yes became a board in Ref.', 'Named for her and ready for references. From here a board goes to the shoot in The Eye.'],
      ['The shoot itself, in The Eye.', 'Planned, shot and delivered, with what went right and one lesson for next time.'],
      ['Her finals became two posts in Layouts.', 'A carousel and a single, waiting to be looked over. Nothing is ever posted for you.'],
      ['Back in Rounds, the loop closes.', 'The thank-you went out after the shoot. Now that the posts are made, Your photos are up is her next move.'],
    ]);
  });
  it('names the sample and its notebooks', () => {
    expect(W.IDS).toEqual({ PERSON: 'sample-noor', SHOOT: 'sample-shoot-noor', YES: 'sample-link-yes', FINALS: 'sample-link-finals', NAME: 'Noor Haddad', TITLE: "Noor's portraits" });
    expect(W.NAMES).toEqual({ rounds: 'Rounds', ref: 'Ref', 'the-eye': 'The Eye', 'contact-sheet': 'Layouts' });
  });
});

describe('stopUrl', () => {
  it("opens each notebook at Noor's part, from the shelf", () => {
    expect([1, 2, 3, 4, 5].map((n) => W.stopUrl(n))).toEqual([
      'rounds/?person=sample-noor', 'ref/?client=sample-link-yes', 'the-eye/?shoot=sample-shoot-noor', 'contact-sheet/?posts=sample-link-finals', 'rounds/?person=sample-noor',
    ]);
  });
  it('goes up a folder from a notebook', () => {
    expect(W.stopUrl(4, '../')).toBe('../contact-sheet/?posts=sample-link-finals');
  });
  it('is empty for a stop there is not', () => {
    for (const n of [0, 6, -1, 2.5, NaN]) expect(W.stopUrl(n)).toBe('');
  });
});

describe('the walk in this tab', () => {
  it('is off until it begins, at the first stop', () => {
    expect(W.walking(sessionStorage)).toBe(false);
    W.begin(sessionStorage);
    expect(W.walking(sessionStorage)).toBe(true);
    expect(sessionStorage.getItem('df-sample')).toBe('on');
    expect(W.stopNow(sessionStorage)).toBe(1);
  });
  it('moves to a stop and remembers it', () => {
    W.begin(sessionStorage);
    W.goTo(sessionStorage, 4);
    expect(sessionStorage.getItem('df-sample-at')).toBe('4');
    expect(W.stopNow(sessionStorage)).toBe(4);
    W.begin(sessionStorage);
    expect(W.stopNow(sessionStorage)).toBe(1);
  });
  it('reads the last stop and the first one', () => {
    sessionStorage.setItem('df-sample-at', '5');
    expect(W.stopNow(sessionStorage)).toBe(5);
    sessionStorage.setItem('df-sample-at', '1');
    expect(W.stopNow(sessionStorage)).toBe(1);
  });
  it('starts again at the first stop for one it can not read', () => {
    for (const v of [null, '', '0', '6', '2.5', 'two', '-3']) {
      if (v === null) sessionStorage.removeItem('df-sample-at'); else sessionStorage.setItem('df-sample-at', v);
      expect(W.stopNow(sessionStorage)).toBe(1);
    }
  });
  it('is only on for on', () => {
    sessionStorage.setItem('df-sample', 'yes');
    expect(W.walking(sessionStorage)).toBe(false);
  });
  it('ends: both keys go, and nothing else', () => {
    sessionStorage.setItem('other', 'x');
    W.begin(sessionStorage);
    W.goTo(sessionStorage, 3);
    W.end(sessionStorage);
    expect(W.walking(sessionStorage)).toBe(false);
    expect(sessionStorage.getItem('df-sample-at')).toBeNull();
    expect(sessionStorage.getItem('other')).toBe('x');
  });
});

describe('card', () => {
  it('at a stop: SAMPLE, which of five, where, its words and Next to the next stop', () => {
    expect(W.card(1, 'rounds')).toEqual({ label: 'Sample · 1 of 5 · Rounds', title: W.STOPS[0].title, line: W.STOPS[0].line, main: 'Next', to: 2 });
    expect(W.card(4, 'contact-sheet')).toEqual({ label: 'Sample · 4 of 5 · Layouts', title: W.STOPS[3].title, line: W.STOPS[3].line, main: 'Next', to: 5 });
  });
  it('at the last stop: Finish, which ends the walk', () => {
    expect(W.card(5, 'rounds')).toEqual({ label: 'Sample · 5 of 5 · Rounds', title: W.STOPS[4].title, line: W.STOPS[4].line, main: 'Finish', to: 0 });
  });
  it('in another notebook: the way back to the stop', () => {
    expect(W.card(2, 'the-eye')).toEqual({ label: 'Sample · 2 of 5 · Ref', title: 'The walk is in Ref.', line: '', main: 'Back to the walk', to: 2 });
    expect(W.card(5, 'ref')).toEqual({ label: 'Sample · 5 of 5 · Rounds', title: 'The walk is in Rounds.', line: '', main: 'Back to the walk', to: 5 });
  });
});
