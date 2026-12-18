// Compare with the mood board (Starky, 18 Dec): once the finals are in, a
// light "Compare with the mood board?" (asked once a shoot). Yes opens the
// compare page: the board in one strip on top, the finals in another below,
// each swiping on its own, and a plain Note under them (shoot.compareNote)
// that shows on the shoot and its Archive report. Not now leaves a Compare
// button on the shoot, so it can be opened any time. Here: when to ask,
// the board's pictures, where a strip is, and the note. Plain lists and
// words (no page), so it's unit tested
// (tests/unit/the-eye/board-compare.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addBoardCompare = function addBoardCompare(ed) {
  const text = v => (typeof v === 'string' ? v.trim() : '');
  const list = v => (Array.isArray(v) ? v : []);

  // The mood board's pictures, in order: each board from Ref (its pages, else
  // its cover), then the shoot's own photos. boards: [{ cover, pages }],
  // photos: [{ src }]. Each picture once.
  function comparePictures(boards, photos) {
    const out = [];
    const add = (src) => { if (text(src) && !out.includes(src)) out.push(src); };
    list(boards).forEach((b) => {
      if (!b) return;
      const pages = list(b.pages).filter(text);
      (pages.length ? pages : [b.cover]).forEach(add);
    });
    list(photos).forEach(p => add(p && p.src));
    return out;
  }

  // Whether to ask, after finals come in: a shoot with both a board and
  // finals, not video, and not asked before.
  const compareOfferDue = (shoot, boardPictures, finals) => !!(shoot && !shoot.compareAsked && !ed.isVideoCategory(shoot.category)
    && boardPictures > 0 && finals > 0);

  // Whether the Compare button shows: both sides have pictures.
  const canCompare = (boardPictures, finals) => boardPictures > 0 && finals > 0;

  // "4 of 6": where a strip is (index from 0), '' when it's empty.
  function stripPlace(index, total) {
    if (!(total > 0)) return '';
    const at = Math.min(Math.max(Math.round(Number(index) || 0), 0), total - 1);
    return `${at + 1} of ${total}`;
  }

  // The strip's picture under its left edge: its scroll over one picture's
  // width, and the gap between them.
  function stripIndex(scrollLeft, itemWidth, gap) {
    const step = Number(itemWidth) + (Number(gap) || 0);
    if (!(step > 0)) return 0;
    return Math.max(0, Math.round((Number(scrollLeft) || 0) / step));
  }

  // The note, as kept ('' for none).
  const compareNoteOf = shoot => text(shoot && shoot.compareNote);

  Object.assign(ed, { comparePictures, compareOfferDue, canCompare, stripPlace, stripIndex, compareNoteOf });
};
