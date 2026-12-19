// A wild card put on the shot list (Starky, 18 Dec): from its card in Shoot
// mode, "Add to shot list" puts the card's words on the list as a shot,
// marked as a wild card (wildCard: the card's own words). Checking it off
// counts as trying it, the same as "Tried it", so the reflection asks how
// it went. Plain words and lists; pages/shoot-mode/wild-card.js shows it.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addWildCardShots = function addWildCardShots(ed) {
  const text = v => (typeof v === 'string' ? v.trim() : '');
  const list = v => (Array.isArray(v) ? v : []);

  // The shot list with the card as a shot at the end, marked with it, unless
  // a shot from it is there already: { list, added }.
  function withWildCardShot(shots, card) {
    const now = list(shots);
    const words = text(card);
    if (!words || now.some(s => s && s.wildCard === words)) return { list: now, added: false };
    return { list: [...now, { text: words, checked: false, wildCard: words }], added: true };
  }

  // True when a shot from this card is on the shoot's list.
  const wildCardOnList = (shoot, card) => !!text(card) && list(shoot && shoot.shotList).some(s => s && s.wildCard === text(card));

  // The wild cards this shoot tried, in their own words, each once: the ones
  // "Tried it" was tapped on, then any checked shots made from one.
  function wildCardsTried(shoot) {
    const out = [];
    const add = card => { const w = text(card); if (w && !out.includes(w)) out.push(w); };
    list(shoot && shoot.triedWildCards).forEach(add);
    list(shoot && shoot.shotList).forEach(s => s && s.checked && add(s.wildCard));
    return out;
  }

  // A shot made from a wild card: the Wild card button's half-filled circle.
  function wildCardMarkHtml(item) {
    if (!item || !text(item.wildCard)) return '';
    return '<span class="shot-wild-card-mark" title="Wild card" aria-label="Wild card"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/></svg></span>';
  }

  Object.assign(ed, { withWildCardShot, wildCardOnList, wildCardsTried, wildCardMarkHtml });
};
