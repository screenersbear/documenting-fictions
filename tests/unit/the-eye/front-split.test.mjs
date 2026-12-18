// the-eye/components/front-split.js: which section starts the second column of a shoot's page on a wide window.
import { describe, it, expect } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/front-split.js');

const ed = {};
window.EyeParts.addFrontSplit(ed);
const { frontSplit } = ed;

describe('frontSplit', () => {
  it('a delivered shoot: the final images start the right column', () => {
    expect(frontSplit(['Reflection', 'Final images', 'On set', 'The idea', 'Shooting notes', 'The details'])).toBe(1);
  });
  it('final images win wherever they are, first too', () => {
    expect(frontSplit(['Final images', 'The details'])).toBe(0);
    expect(frontSplit(['Reflection', 'On set', 'The idea', 'Final images'])).toBe(3);
  });
  it("a video's deliverables stand in for final images", () => {
    expect(frontSplit(['Reflection', 'Deliverables', 'The idea', 'The details'])).toBe(1);
  });
  it('final images come before deliverables and the idea when several are there', () => {
    expect(frontSplit(['The idea', 'Deliverables', 'Final images'])).toBe(2);
    expect(frontSplit(['The idea', 'Deliverables'])).toBe(1);
  });
  it('no pictures: the idea', () => {
    expect(frontSplit(['Reflection', 'On set', 'The idea', 'The details'])).toBe(2);
    expect(frontSplit(['The idea', 'The details'])).toBe(0);
  });
  it('being planned: the mood board, after the talent', () => {
    expect(frontSplit(['Talent', 'Mood board', 'Shot list', 'The details'])).toBe(1);
    expect(frontSplit(['Talent', 'Storyboard', 'The details'])).toBe(1);
  });
  it('shoot ready, the mood board first: the talent starts the right column', () => {
    expect(frontSplit(['Mood board', 'Shot list', 'Talent', 'The details'])).toBe(2);
    expect(frontSplit(['Storyboard', 'Talent', 'The details'])).toBe(1);
  });
  it('a mood board or talent that is first never leaves the left column empty', () => {
    expect(frontSplit(['Mood board', 'The details'])).toBe(1);
    expect(frontSplit(['Talent', 'The details'])).toBe(1);
    expect(frontSplit(['Talent'])).toBe(0);
  });
  it('nothing else to split at: the last section (The details)', () => {
    expect(frontSplit(['On set', 'The details'])).toBe(1);
    expect(frontSplit(['The details'])).toBe(0);
  });
  it('capitals and spaces around a title do not matter', () => {
    expect(frontSplit(['REFLECTION', '  final IMAGES ', 'The details'])).toBe(1);
    expect(frontSplit(['talent', ' MOOD BOARD', 'The details'])).toBe(1);
  });
  it('no titles, or bad input: -1', () => {
    expect(frontSplit([])).toBe(-1);
    expect(frontSplit(null)).toBe(-1);
    expect(frontSplit(undefined)).toBe(-1);
    expect(frontSplit('Final images')).toBe(-1);
  });
  it('a title that is not text is no section it knows', () => {
    expect(frontSplit([null, 'Final images'])).toBe(1);
    expect(frontSplit([undefined, 7, 'The details'])).toBe(2);
    expect(frontSplit([0, 'talent'])).toBe(1);
  });
});
