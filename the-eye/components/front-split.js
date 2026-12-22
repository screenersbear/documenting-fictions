// Where a shoot's front page splits into its second column on a wide window
// (Starky, 18 Dec: side by side and in columns). The phone's order is kept
// and split once: this only says which section starts the right column.
// The pictures lead it when there are any (Final images, a video's
// Deliverables), else The idea, else the mood board or the talent when
// something comes before them, else The details. Section titles in, a place
// in that list out (no page, no saved data), so it's unit tested
// (tests/unit/the-eye/front-split.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addFrontSplit = function addFrontSplit(ed) {
  Object.assign(ed, { frontSplit, frontColumns });
  const ANYWHERE = ['final images', 'deliverables', 'the idea'];
  const NOT_FIRST = ['mood board', 'storyboard', 'talent'];

  // titles: the page's section titles, top to bottom (The details last).
  // Returns which one starts the second column, or -1 with no titles.
  function frontSplit(titles) {
    const list = (Array.isArray(titles) ? titles : []).map(t => String(t).trim().toLowerCase());
    for (const name of ANYWHERE) {
      const at = list.indexOf(name);
      if (at >= 0) return at;
    }
    for (const name of NOT_FIRST) {
      const at = list.indexOf(name);
      if (at > 0) return at;
    }
    return list.length - 1;
  }

  // Where each column after the first starts, as places in the page's parts.
  // heads: where each section's title is among the parts; titles: their words;
  // cards: how many parts come before The details; cols: 2 or 3 (a big
  // monitor, Starky, 22 Dec). With three, The details are the last column; when
  // they'd also start the second, the first card does, so the status stands
  // alone at the left, then what's next, then The details. Fewer places than
  // asked for when there's nothing to fill a column.
  function frontColumns(heads, titles, cards, cols) {
    const two = heads[frontSplit(titles)];
    if (two === undefined) return [];
    if (cols !== 3) return [two];
    const last = heads[heads.length - 1];
    const second = two < last ? two : last - cards;
    return second > 0 && second < last ? [second, last] : [last];
  }
};
