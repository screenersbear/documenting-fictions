// the-eye/components/detail-order.js: the order of The details on a shoot's page.
import { describe, it, expect } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/detail-order.js');

const ed = {};
window.EyeParts.addDetailOrder(ed);
const { detailRowKeys } = ed;

describe('detailRowKeys', () => {
  it("before it's shot: logistics, talent, team, direction, mood board, shot list, then the deadline", () => {
    expect(detailRowKeys(false, false, [])).toEqual(['logistics', 'talent', 'team', 'direction', 'visuals', 'shotList', 'deadline']);
  });
  it("once it's shot: the same order, final images after the shot list, the reflection last", () => {
    expect(detailRowKeys(true, false, [])).toEqual(['logistics', 'talent', 'team', 'direction', 'visuals', 'shotList', 'finalImages', 'reflection']);
  });
  it('a video never has final images', () => {
    expect(detailRowKeys(true, true, [])).toEqual(['logistics', 'talent', 'team', 'direction', 'visuals', 'shotList', 'reflection']);
    expect(detailRowKeys(false, true, [])).not.toContain('finalImages');
  });
  it('leaves out what the cards above already show', () => {
    expect(detailRowKeys(false, false, ['shotList'])).toEqual(['logistics', 'talent', 'team', 'direction', 'visuals', 'deadline']);
    expect(detailRowKeys(true, false, ['finalImages', 'reflection', 'shotList'])).toEqual(['logistics', 'talent', 'team', 'direction', 'visuals']);
  });
  it('every part on the front: no rows', () => {
    expect(detailRowKeys(true, false, ['logistics', 'talent', 'team', 'direction', 'visuals', 'shotList', 'finalImages', 'reflection'])).toEqual([]);
  });
  it('bad input for onFront is read as nothing on the front', () => {
    expect(detailRowKeys(false, false, null)).toEqual(detailRowKeys(false, false, []));
    expect(detailRowKeys(false, false, 'shotList')).toEqual(detailRowKeys(false, false, []));
  });
  it("doesn't change the list it was given", () => {
    const on = ['shotList'];
    detailRowKeys(false, false, on);
    expect(on).toEqual(['shotList']);
  });
});
