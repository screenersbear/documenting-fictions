// the-eye/components/part-steps.js: the parts before and after the open one.
import { describe, it, expect } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/part-steps.js');

const ed = {};
window.EyeParts.addPartSteps(ed);
const { partStops, partSteps } = ed;

const PLANNING = ['logistics', 'talent', 'team', 'direction', 'visuals', 'shotList', 'deadline'];
const SHOT = ['logistics', 'talent', 'team', 'direction', 'visuals', 'shotList', 'finalImages', 'reflection'];
const ALL = ['basicInfoHeading', 'logisticsHeading', 'teamHeading', 'directionHeading', 'visualsHeading', 'shotListHeading', 'postShootHeading'];

describe('partStops', () => {
  it('one stop per page, in The details order', () => {
    expect(partStops(PLANNING).map(s => s.page)).toEqual(['logisticsHeading', 'basicInfoHeading', 'teamHeading', 'directionHeading', 'visualsHeading', 'shotListHeading']);
  });
  it("the deadline doesn't add a second Logistics stop", () => {
    expect(partStops(['logistics', 'deadline'])).toEqual([{ key: 'logistics', page: 'logisticsHeading' }]);
    expect(partStops(['deadline'])).toEqual([{ key: 'deadline', page: 'logisticsHeading' }]);
  });
  it('final images and the reflection are one stop, named by whichever comes first', () => {
    expect(partStops(SHOT).slice(-2)).toEqual([{ key: 'shotList', page: 'shotListHeading' }, { key: 'finalImages', page: 'postShootHeading' }]);
    expect(partStops(['shotList', 'reflection']).pop()).toEqual({ key: 'reflection', page: 'postShootHeading' });
  });
  it('leaves out pages the shoot doesn\'t have now', () => {
    expect(partStops(SHOT, ALL.filter(p => p !== 'postShootHeading')).map(s => s.key)).toEqual(['logistics', 'talent', 'team', 'direction', 'visuals', 'shotList']);
    expect(partStops(SHOT, [])).toEqual([]);
  });
  it('a list of available pages that isn\'t a list means all of them', () => {
    expect(partStops(SHOT, null)).toEqual(partStops(SHOT));
    expect(partStops(SHOT, 'x')).toEqual(partStops(SHOT));
  });
  it('no keys, or keys that aren\'t a list, give no stops', () => {
    expect(partStops([])).toEqual([]);
    expect(partStops(null)).toEqual([]);
    expect(partStops(undefined)).toEqual([]);
    expect(partStops('logistics')).toEqual([]);
  });
  it('unknown keys are skipped', () => {
    expect(partStops(['nope', 'team', 'category'])).toEqual([{ key: 'team', page: 'teamHeading' }]);
  });
});

describe('partSteps', () => {
  it('a page in the middle has one before and one after', () => {
    expect(partSteps(PLANNING, 'basicInfoHeading', ALL)).toEqual({
      prev: { key: 'logistics', page: 'logisticsHeading' },
      next: { key: 'team', page: 'teamHeading' },
    });
  });
  it('the first page has nothing before it', () => {
    expect(partSteps(PLANNING, 'logisticsHeading', ALL)).toEqual({ prev: null, next: { key: 'talent', page: 'basicInfoHeading' } });
  });
  it('the last page has nothing after it', () => {
    expect(partSteps(PLANNING, 'shotListHeading', ALL)).toEqual({ prev: { key: 'visuals', page: 'visualsHeading' }, next: null });
    expect(partSteps(SHOT, 'postShootHeading', ALL)).toEqual({ prev: { key: 'shotList', page: 'shotListHeading' }, next: null });
  });
  it('once shot, the shot list leads on to the final images', () => {
    expect(partSteps(SHOT, 'shotListHeading', ALL).next).toEqual({ key: 'finalImages', page: 'postShootHeading' });
  });
  it('a single stop has nothing either side', () => {
    expect(partSteps(['team'], 'teamHeading')).toEqual({ prev: null, next: null });
  });
  it('a page that isn\'t a stop, or no page, gets nothing', () => {
    expect(partSteps(PLANNING, 'postShootHeading', ALL)).toEqual({ prev: null, next: null });
    expect(partSteps(PLANNING, null, ALL)).toEqual({ prev: null, next: null });
    expect(partSteps(null, 'teamHeading', ALL)).toEqual({ prev: null, next: null });
  });
});
