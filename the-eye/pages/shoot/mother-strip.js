// Mother's strip on the right edge of a shoot's page, and her panel when it's tapped (Mother's Build 87;
// her repo's docs/next-df-mother-assist.md, mockups 1 to 3). Only in the Mac app, and only once the Mac
// says her cards file is there (mac/assist.swift): on the phone, in a browser or with Mother off there
// is no strip and the page keeps the full width. A dot on her mark and "3 for this shoot" when she has
// something; nothing pops up and she never opens herself. Use puts a card into its field the way typing
// would (the page saves it as usual), then shows Added with Undo; Not this hides the card and tells
// the Mac, which keeps it in a file Mother reads. components/mother-cards.js has the rules.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addMotherStrip = function addMotherStrip(ed) {
  Object.assign(ed, { drawMotherStrip });
  const mac = () => window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.dfAssist;
  const esc = (v) => ed.escapeHtml(v);
  const MARK = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="8.5" r="4.5"/><path d="M5 21c.6-4.2 3.4-6.5 7-6.5s6.4 2.3 7 6.5"/></svg>';
  const X = '<svg class="x-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
  let file = null; // what the Mac last handed over, or null (no strip)
  let open = false;
  const used = new Map(); // card id -> { old, now } while it shows Added

  const overlay = document.getElementById('shootModalOverlay');
  const box = document.createElement('aside');
  box.className = 'eye-mother';
  box.id = 'eyeMother';
  box.hidden = true;
  box.setAttribute('aria-label', 'Mother');
  box.innerHTML = `<button type="button" class="eye-mother-strip" id="eyeMotherStrip" aria-expanded="false" aria-label="Mother: open her panel">
      <span class="eye-mother-mark">${MARK}<span class="eye-mother-dot" hidden></span></span>
      <span class="eye-mother-name">Mother</span><span class="eye-mother-count"></span>
    </button>
    <section class="eye-mother-panel" hidden>
      <div class="eye-mother-head"><span class="eye-mother-mark">${MARK}</span>
        <span><span class="eye-mother-title">Mother</span><span class="eye-mother-for"></span></span>
        <button type="button" class="icon-btn eye-mother-close" aria-label="Fold her back into the strip">${X}</button></div>
      <div class="eye-mother-cards"></div>
    </section>`;
  overlay.appendChild(box);
  const $ = (sel) => box.querySelector(sel);

  const shootId = () => ed.editingShootId;
  const cards = () => ed.motherCardsFor(file, shootId());
  const shootTitle = () => (document.getElementById('shootTitle') || {}).value || 'this shoot';

  function cardHtml(card) {
    const added = used.has(card.id);
    const acts = added
      ? `<span class="eye-mother-added">✓ Added</span><button type="button" class="df-slip-later" data-mother-undo="${esc(card.id)}">Undo</button>`
      : `<button type="button" class="df-slip-main" data-mother-use="${esc(card.id)}">Use</button><button type="button" class="df-slip-later" data-mother-not="${esc(card.id)}">Not this</button>`;
    return `<section class="df-slip eye-mother-card" data-mother-card="${esc(card.id)}">
      <p class="eye-mother-label">${esc(card.label)}</p><p class="eye-mother-text">${esc(card.text)}</p>
      <p class="df-slip-line">${esc(card.from)}</p><div class="df-slip-actions">${acts}</div></section>`;
  }

  // Draws the strip (and the panel when it's open) for the shoot that's open.
  function drawMotherStrip() {
    const here = file ? cards() : [];
    box.hidden = !file;
    overlay.classList.toggle('has-mother', Boolean(file));
    overlay.classList.toggle('mother-open', Boolean(file) && open);
    $('.eye-mother-dot').hidden = !here.length;
    $('.eye-mother-count').textContent = ed.motherStripLine(here.length);
    $('.eye-mother-strip').setAttribute('aria-expanded', String(open));
    $('.eye-mother-strip').hidden = open;
    $('.eye-mother-panel').hidden = !open;
    $('.eye-mother-for').textContent = `For ${shootTitle()}`;
    $('.eye-mother-cards').innerHTML = here.length ? here.map(cardHtml).join('') : '<p class="eye-mother-none">Nothing for this shoot yet.</p>';
  }

  // The Mac hands over her file (or null when there is none) after each ask.
  window.DFMotherFile = (got) => { file = got && typeof got === 'object' ? got : null; drawMotherStrip(); };
  const ask = () => { const m = mac(); if (m) m.postMessage({ get: true }); };

  function fieldOf(card) { return document.getElementById(ed.MOTHER_FIELDS[card.into]); }
  function write(field, value) {
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    ed.saveShootNow();
  }
  function use(card) {
    const field = fieldOf(card);
    if (!field) return;
    const old = field.value;
    const now = ed.motherUsed(old, card);
    write(field, now);
    used.set(card.id, { old, now, field });
    drawMotherStrip();
    if (card.page === 'reflection') { field.focus(); field.setSelectionRange(now.length, now.length); }
  }
  function undo(id) {
    const was = used.get(id);
    used.delete(id);
    write(was.field, ed.motherUndone(was.field.value, was.now, was.old));
    drawMotherStrip();
  }
  function notThis(card) {
    const m = mac();
    if (m) m.postMessage({ not: { shoot: String(shootId()), card: card.id } });
    file = { ...file, shoots: { ...file.shoots, [String(shootId())]: (file.shoots[String(shootId())] || []).filter((one) => one && one.id !== card.id) } };
    drawMotherStrip();
  }

  $('.eye-mother-strip').addEventListener('click', () => { open = true; drawMotherStrip(); $('.eye-mother-close').focus(); });
  $('.eye-mother-close').addEventListener('click', () => { open = false; drawMotherStrip(); $('.eye-mother-strip').focus(); });
  $('.eye-mother-cards').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.dataset.motherUndo) return undo(btn.dataset.motherUndo);
    const card = cards().find((one) => one.id === (btn.dataset.motherUse || btn.dataset.motherNot));
    if (!card) return;
    if (btn.dataset.motherUse) use(card); else notThis(card);
  });

  // Each time a shoot's page opens: folded, nothing marked Added, and a fresh ask for her file.
  const openShoot = ed.openShootModal;
  ed.openShootModal = function openShootModalWithMother(id) {
    openShoot(id);
    open = false;
    used.clear();
    drawMotherStrip();
    ask();
  };
};
