// Which parts of a shoot come just before and just after the one that's open,
// for the links at the foot of its page (Starky, 18 Dec: "the bottom of any
// page should let you go to the next or before it"). They follow The details'
// order (components/detail-order.js), one stop per page: the deadline is on
// Logistics' page and the final images share the Reflection's, so those
// pages come once, where they're first met. Plain words in, an answer out (no
// page, no saved data), so it's unit tested (tests/unit/the-eye/part-steps.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addPartSteps = function addPartSteps(ed) {
  Object.assign(ed, { partStops, partSteps });
  const PAGE_OF = {
    logistics: 'logisticsHeading', talent: 'basicInfoHeading', team: 'teamHeading', direction: 'directionHeading',
    visuals: 'visualsHeading', shotList: 'shotListHeading', finalImages: 'postShootHeading', deadline: 'logisticsHeading',
    reflection: 'postShootHeading',
  };

  // keys: The details' row keys, in order. available: the pages the shoot
  // has now (leave it out for all of them). One { key, page } per page.
  function partStops(keys, available) {
    const can = Array.isArray(available) ? new Set(available) : null;
    const seen = new Set();
    const stops = [];
    (Array.isArray(keys) ? keys : []).forEach((key) => {
      const page = PAGE_OF[key];
      if (!page || seen.has(page) || (can && !can.has(page))) return;
      seen.add(page);
      stops.push({ key, page });
    });
    return stops;
  }

  // The stop before the open page and the one after it; null at either end,
  // and both null for a page that isn't one of the stops.
  function partSteps(keys, openPage, available) {
    const stops = partStops(keys, available);
    const at = stops.findIndex(s => s.page === openPage);
    if (at < 0) return { prev: null, next: null };
    return { prev: stops[at - 1] || null, next: stops[at + 1] || null };
  }
};
