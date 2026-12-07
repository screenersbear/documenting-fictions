// The order of The details on a shoot's page (Starky, 6 Dec): category,
// logistics, talent, team, direction, mood board, shot list, final images,
// then what he didn't place (the deadline, and the reflection once it's
// shot). The category row is drawn first by pages/shoot/category-row.js;
// this says which of the other rows show, in order. Plain words in, a list
// out (no page, no saved data), so it's unit tested
// (tests/unit/the-eye/detail-order.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addDetailOrder = function addDetailOrder(ed) {
  Object.assign(ed, { detailRowKeys });
  const ORDER = ['logistics', 'talent', 'team', 'direction', 'visuals', 'shotList', 'finalImages', 'deadline', 'reflection'];

  // shot: it's been captured. video: no final images. onFront: the parts
  // the cards above already show, which aren't repeated.
  function detailRowKeys(shot, video, onFront) {
    const skip = new Set(Array.isArray(onFront) ? onFront : []);
    // Before it's shot there are no finals yet, and the reflection waits
    // (shoot-front.js shows it closed at the end).
    if (!shot) { skip.add('finalImages'); skip.add('reflection'); }
    // Once it's shot the deadline is on the cards above, not a row.
    else skip.add('deadline');
    if (video) skip.add('finalImages');
    return ORDER.filter(k => !skip.has(k));
  }
};
