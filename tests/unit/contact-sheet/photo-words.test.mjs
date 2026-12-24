// contact-sheet/data/photo-words.js: what's said while photos come in, once
// they're in, and what a new layout has room for.
import { describe, it, expect } from 'vitest';
import { bringingWords, failedWords, addedWords, roomWords } from '../../../contact-sheet/data/photo-words.js';

describe('bringingWords', () => {
  it('counts from the first to the last', () => {
    expect(bringingWords(0, 8)).toBe('Bringing in 1 of 8');
    expect(bringingWords(7, 8)).toBe('Bringing in 8 of 8');
    expect(bringingWords(0, 2)).toBe('Bringing in 1 of 2');
  });
  it('one photo has no count', () => { expect(bringingWords(0, 1)).toBe('Bringing in your photo'); });
  it('never counts past the last', () => { expect(bringingWords(9, 3)).toBe('Bringing in 3 of 3'); });
  it('takes nothing, and nonsense', () => {
    expect(bringingWords()).toBe('Bringing in your photo');
    expect(bringingWords('x', 4)).toBe('Bringing in 1 of 4');
    expect(bringingWords(-3, 4)).toBe('Bringing in 1 of 4');
  });
});

describe('failedWords', () => {
  it('one file', () => { expect(failedWords(1)).toBe('One file could not be opened. JPEG, PNG and MP4 work everywhere.'); });
  it('several', () => { expect(failedWords(3)).toBe('3 files could not be opened. JPEG, PNG and MP4 work everywhere.'); });
  it('none says nothing', () => {
    expect(failedWords(0)).toBe('');
    expect(failedWords()).toBe('');
    expect(failedWords(-2)).toBe('');
  });
});

describe('addedWords', () => {
  it('all in boxes', () => {
    expect(addedWords({ added: 6, placed: 6, failed: 0 })).toBe('6 photos added.');
    expect(addedWords({ added: 1, placed: 1 })).toBe('One photo added.');
  });
  it('all in the tray', () => {
    expect(addedWords({ added: 6, placed: 0 })).toBe('6 photos added to the tray.');
    expect(addedWords({ added: 1 })).toBe('One photo added to the tray.');
  });
  it('some of each', () => {
    expect(addedWords({ added: 6, placed: 4 })).toBe('6 photos added: 4 in boxes, 2 in the tray.');
    expect(addedWords({ added: 3, placed: 1 })).toBe('3 photos added: 1 in a box, 2 in the tray.');
  });
  it('says what could not be opened after what was added, or on its own', () => {
    expect(addedWords({ added: 2, placed: 2, failed: 1 })).toBe('2 photos added. One file could not be opened. JPEG, PNG and MP4 work everywhere.');
    expect(addedWords({ added: 0, placed: 0, failed: 2 })).toBe('2 files could not be opened. JPEG, PNG and MP4 work everywhere.');
  });
  it('nothing at all says nothing; more placed than added is all of them', () => {
    expect(addedWords()).toBe('');
    expect(addedWords({})).toBe('');
    expect(addedWords({ added: 2, placed: 9 })).toBe('2 photos added.');
  });
});

describe('roomWords', () => {
  it('counts slides and boxes', () => {
    expect(roomWords({ ratio: '3:4', slides: 3, frames: [{}, {}, {}] })).toBe('3 slides, 3 boxes.');
    expect(roomWords({ ratio: '3:4', slides: 1, frames: [{}] })).toBe('1 slide, 1 box.');
  });
  it('uses the size\'s own word', () => {
    expect(roomWords({ ratio: '9:16', slides: 2, frames: [{}] })).toBe('2 stories, 1 box.');
    expect(roomWords({ ratio: 'a4', slides: 1, frames: [{}, {}] })).toBe('1 page, 2 boxes.');
  });
  it('no boxes, no layout', () => {
    expect(roomWords({ ratio: '3:4', slides: 2, frames: [] })).toBe('2 slides, no boxes.');
    expect(roomWords()).toBe('1 slide, no boxes.');
  });
});
