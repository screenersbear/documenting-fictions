// Mother's cards beside a shoot's page, in the Mac app only (Mother's Build 87; her repo's
// docs/next-df-mother-assist.md). Starky, Dec 5: "a persistent mother panel on the side... and then
// when you tap that, the rest comes up"; "only for the desktop version". Mother writes her cards to one
// file in her own folder on this Mac (connected/df-assist/cards.json: { v: 1, at, shoots: { <id>: [card] } });
// the Mac app hands it to the page (mac/assist.swift). This file only reads it and works out what the
// strip says and what Use writes: a card goes into the page only when he presses Use, the same way his
// typing would, so the page's own save and Undo work as usual.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addMotherCards = function addMotherCards(ed) {
  const MOST = 3;
  // Where Use puts each kind of card: the field's id on the shoot's page.
  const MOTHER_FIELDS = Object.freeze({
    shootingNotes: 'shootShootingNotes',
    talentDirections: 'shootTalentDirections',
    lessonsLearned: 'shootLessonsLearned',
    couldBeBetter: 'shootCouldBeBetter',
    whatWentRight: 'shootWentRight',
  });
  const text = (v, most) => (typeof v === 'string' && v.trim() && v.length <= most ? v.trim() : '');

  // The cards for one shoot (at most three), each checked: an id, a label, words, where it came from, and
  // a field Use may write into. file: what the Mac app handed over (or null); id: the shoot's id.
  function motherCardsFor(file, id) {
    if (!file || file.v !== 1 || !file.shoots || typeof file.shoots !== 'object' || id === undefined || id === null) return [];
    const list = file.shoots[String(id)];
    if (!Array.isArray(list)) return [];
    return list.map((card) => card && {
      id: text(card.id, 64), label: text(card.label, 60), text: text(card.text, 600), from: text(card.from, 200),
      into: Object.prototype.hasOwnProperty.call(MOTHER_FIELDS, card.into) ? card.into : '',
      page: card.page === 'reflection' ? 'reflection' : 'shoot',
    }).filter((card) => card && card.id && card.label && card.text && card.from && card.into).slice(0, MOST);
  }

  // The line under MOTHER on the strip: "3 for this shoot", or nothing when she has nothing.
  function motherStripLine(count) {
    const n = Number.isInteger(count) && count > 0 ? count : 0;
    return n ? `${n} for this shoot` : '';
  }

  // What the field says after Use: the card's words on a line of their own after what he wrote
  // (an echo is a starter, so the cursor goes after it). old: the field's words now.
  function motherUsed(old, card) {
    const was = typeof old === 'string' ? old.replace(/\s+$/, '') : '';
    return was ? `${was}\n${card.text}\n` : `${card.text}\n`;
  }

  // Undo: the field back as it was, unless he has typed in it since (then it stays as he left it).
  function motherUndone(now, used, old) {
    return now === used ? old : now;
  }
  Object.assign(ed, { motherCardsFor, motherStripLine, motherUsed, motherUndone, MOTHER_FIELDS });
};
