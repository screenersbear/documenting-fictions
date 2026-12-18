// The pencil under the shelf (Starky, 18 Dec) opens one sheet: jot or find
// at the top, the jumps and loose notes (pages/shelf-pencil.js), and one
// scroll down the notebook in front's own options: its colour, stickers for
// its cover, Guide me (next steps and why notes in every notebook, on or
// off), How they connect, Your year (from December: pages/shelf-year.js),
// Save as image (pages/shelf-save-image.js), Restore a backup and Back up
// (the sheets in shared/components/). Placing a sticker brings that notebook
// up close, on its own. (Loaded before app.js.)
window.ShelfParts = window.ShelfParts || {};
window.ShelfParts.addOptions = function addOptions(ed) {
  'use strict';
  Object.assign(ed, { paintStickers, openPencil });
  const NEAR_MS = 560;
  const glyph = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const CLOSE = glyph('<path d="M6 6l12 12M18 6L6 18"/>');
  const TRASH = glyph('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>');
  const PLUS = glyph('<path d="M12 5v14M5 12h14"/>');
  const CHEV = glyph('<path d="M9 5l7 7-7 7"/>');
  const nearSlot = () => ed.slots[ed.near];
  // As big as fits above `bottom` (px down the screen), in the middle of the
  // room there, no wider than the notebooks were on their own.
  function nearFit(bottom) {
    const vw = window.innerWidth;
    const top = (parseFloat(getComputedStyle(ed.shelf).paddingTop) || 0) + 20;
    const H = ed.W * 1.36;
    const k = Math.max(0.6, Math.min(Math.min(vw * 0.62, 300) / ed.W, (bottom - top - 30) / (H * 1.12)));
    const y0 = parseFloat(ed.stage.style.getPropertyValue('--y')) || window.innerHeight * 0.6;
    ed.nearAt = { y: top + (bottom - top) / 2 - y0, k };
  }
  function nearMove() {
    const s = nearSlot();
    s.classList.add('nearing');
    ed.place(ed.near);
    clearTimeout(nearMove.t);
    nearMove.t = setTimeout(() => s.classList.remove('nearing'), NEAR_MS + 40);
  }
  // The book in front settles, ready for the sheet.
  function settle() {
    if (ed.closeT) ed.unpinch(true); // close up (pages/shelf-pinch.js): back first
    cancelAnimationFrame(ed.anim);
    clearTimeout(ed.go.t);
    ed.pos = ed.mod(Math.round(ed.pos));
    ed.render();
  }
  function openPencil() {
    if (ed.busy || ed.near !== null || document.querySelector('.sheet-dim')) return;
    settle();
    showOptions();
  }
  // Up close, on its own, while a sticker is placed on it.
  function comeNear() {
    settle();
    ed.busy = true;
    ed.near = ed.pos;
    nearSlot().classList.add('near');
    ed.stage.classList.add('near');
    ed.shelf.classList.add('away');
  }
  function leaveNear() {
    const s = nearSlot();
    ed.near = null;
    s.classList.add('nearing');
    ed.stage.classList.add('unnear');
    ed.stage.classList.remove('near');
    ed.shelf.classList.remove('away');
    ed.render();
    setTimeout(() => { s.classList.remove('nearing', 'near', 'still'); ed.stage.classList.remove('unnear'); ed.busy = false; }, NEAR_MS + 40);
  }
  function paintStickers(i) {
    if (window.DFStickers) window.DFStickers.paint(ed.slots[i].querySelector('.front'), ed.slots[i].querySelector('.sticker-flap'), ed.BOOKS[i].id);
  }

  function showOptions(view) {
    const i = ed.mod(Math.round(ed.pos)), b = ed.BOOKS[i];
    const St = window.DFStickers;
    const dim = document.createElement('div');
    dim.className = 'sheet-dim';
    dim.innerHTML = `<div class="sheet opts pencil-sheet" role="dialog" aria-modal="true" aria-label="Write, find or change"></div>`;
    const sheet = dim.firstElementChild;
    let shown = 'main';
    const drawMain = () => {
      shown = 'main';
      const now = ed.colorOf(b);
      const mine = St ? St.list(b.id) : [];
      sheet.innerHTML = `${ed.pencilHtml()}
        <div class="sheet-head shelf-head" style="--book:${ed.COLORS[now].band}"><h2>${b.short} on the shelf</h2><button type="button" class="ring-btn" data-close aria-label="Close"><span>${CLOSE}</span></button></div>
        <span class="opt-label" id="optColorLabel">Notebook color</span>
        <div class="opt-colors" role="radiogroup" aria-labelledby="optColorLabel">${b.colors.map((k) => `<button type="button" class="opt-color" role="radio" data-color="${k}" aria-checked="${k === now}" style="--sw:${ed.COLORS[k].band};--sp:${ed.COLORS[k].partner}"><span class="opt-swatch"></span><span>${ed.COLORS[k].name}</span></button>`).join('')}</div>
        ${St ? `<div class="opt-label-row"><span class="opt-label">Stickers</span>${mine.length ? `<button type="button" class="label-btn" data-remove>${TRASH}Remove one</button>` : ''}</div>
        <button type="button" class="add-sticker" data-add>${PLUS}Add a sticker</button>
        <p class="opt-note">Pick a photo, then its shape and edge as you place it.</p>` : ''}
        ${window.DFGuide ? `<div class="opt-row opt-switch-row"><span id="optGuideLabel">Guide me</span><button type="button" class="df-switch" role="switch" aria-checked="${window.DFGuide.guideOn()}" aria-labelledby="optGuideLabel" data-guide><span></span></button></div>` : ''}
        <button type="button" class="opt-row" data-connect><span>How they connect</span>${CHEV}</button>
        ${ed.sampleRowsHtml ? ed.sampleRowsHtml(CHEV) : ''}
        ${ed.yearShownNow() ? `<button type="button" class="opt-row" data-year><span>Your year</span>${CHEV}</button>` : ''}
        <button type="button" class="opt-row" data-image><span>Save as image</span>${CHEV}</button>
        ${window.DFRestore ? `<button type="button" class="opt-row" data-restore><span>Restore a backup</span>${CHEV}</button>` : ''}
        <div class="opt-foot"><button type="button" class="sheet-btn" data-backup>Back up</button><button type="button" class="sheet-btn primary" data-close>Done</button></div>`;
    };
    const drawRemove = () => {
      shown = 'remove';
      const mine = St.list(b.id);
      if (!mine.length) { drawMain(); return; }
      sheet.innerHTML = `
        <div class="sheet-head"><h2>Remove a sticker</h2></div>
        <span class="opt-label opt-hint">Tap one to take it off</span>
        <div class="sticker-list">${[...mine].reverse().map((s) => `<button type="button" class="sticker-pick ${s.shape}" style="--r:${St.ratioOf(s)}" data-id="${s.id}" aria-label="Remove this sticker"><img src="${St.thumb(s)}" alt="" /></button>`).join('')}</div>
        <div class="opt-foot one"><button type="button" class="sheet-btn primary" data-back>Done</button></div>`;
    };
    (view === 'remove' ? drawRemove : drawMain)();
    document.body.appendChild(dim);
    if (shown === 'main') ed.pencilSetup(sheet);
    requestAnimationFrame(() => dim.classList.add('in'));
    const hide = () => new Promise((done) => { ed.pencilShut(sheet); dim.classList.remove('in'); setTimeout(() => { dim.remove(); done(); }, 220); });
    const close = () => { hide(); };
    dim.addEventListener('click', async (e) => {
      if (e.target === dim || e.target.closest('[data-close]')) { close(); return; }
      if (shown === 'main' && await ed.pencilTap(e, sheet, hide)) return;
      // GUIDE ME (shared/data/guide.js): next steps and why notes in every notebook, on or off.
      const guide = e.target.closest('[data-guide]');
      if (guide) {
        const on = guide.getAttribute('aria-checked') !== 'true';
        window.DFGuide.setGuide(on);
        guide.setAttribute('aria-checked', String(on));
        return;
      }
      // The sample shoot (pages/shelf-sample.js).
      if (e.target.closest('[data-sample-start]')) { ed.startSample(); return; }
      if (e.target.closest('[data-sample-clear]')) { await ed.clearSample(); drawMain(); return; }
      if (e.target.closest('[data-connect]')) {
        await hide();
        ed.openConnect();
        return;
      }
      if (e.target.closest('[data-year]') || e.target.closest('[data-image]')) {
        const year = !!e.target.closest('[data-year]');
        await hide();
        if (year) ed.openYear(); else ed.openSaveImage(); // pages/shelf-save-image.js
        return;
      }
      if (e.target.closest('[data-backup]')) {
        await hide();
        if (window.DFBackupSheet) window.DFBackupSheet.open({ front: b.id });
        return;
      }
      if (e.target.closest('[data-restore]')) {
        window.DFRestore.fromShelf(); // straight from the tap, or iOS won't open the picker
        await hide();
        return;
      }
      const c = e.target.closest('[data-color]');
      if (c) {
        setColor(i, c.dataset.color);
        sheet.querySelectorAll('[data-color]').forEach((x) => x.setAttribute('aria-checked', String(x === c)));
        sheet.querySelector('.shelf-head').style.setProperty('--book', ed.COLORS[c.dataset.color].band);
        ed.caption();
        return;
      }
      if (e.target.closest('[data-remove]')) { drawRemove(); return; }
      if (e.target.closest('[data-back]')) { drawMain(); ed.pencilSetup(sheet); return; }
      const gone = e.target.closest('.sticker-pick');
      if (gone) {
        const s = St.list(b.id).find((x) => x.id === gone.dataset.id);
        if (!s) return;
        try { await St.remove(s); } catch (err) { console.error(err); return; }
        paintStickers(i);
        drawRemove();
        ed.toast('Sticker removed', 'Undo', async () => {
          await St.putBack(s);
          paintStickers(i);
          if (dim.isConnected && shown === 'remove') drawRemove();
        });
        return;
      }
      // Add a sticker (round 5): a photo, then the placing screen, where its
      // shape and edge are picked (components/sticker-place.js).
      if (e.target.closest('[data-add]') && St) {
        const file = await St.pick(); // straight from the tap, or iOS won't open the picker
        if (!file) return;
        await hide();
        let bytes = null;
        try { bytes = await St.photo(file); } catch (err) { console.error(err); ed.toast('Could not read that photo'); }
        if (!bytes) { showOptions(); return; }
        comeNear();
        const s = nearSlot();
        s.classList.add('still');
        const saved = await St.place(b.id, bytes, b.short, s.querySelector('.front'), s.querySelector('.sticker-flap'), (top) => { nearFit(top); nearMove(); });
        s.classList.remove('still');
        if (saved) paintStickers(i);
        leaveNear();
        setTimeout(showOptions, NEAR_MS + 60);
      }
    });
  }
  ed.optionsBtn.addEventListener('click', openPencil);

  // A notebook's colour, picked on the shelf: kept where that notebook reads
  // it, and its book here repainted. The Eye keeps its colour with the rest of
  // its things (df-app-color is only its copy for the first paint), so it's
  // changed there too; on its very first launch it takes df-app-color.
  function setColor(i, c) {
    const b = ed.BOOKS[i];
    ed.store.set(b.key, c);
    if (b.id === 'the-eye') {
      try {
        const raw = localStorage.getItem('dailies_state_v1');
        const st = raw && JSON.parse(raw);
        if (st && typeof st === 'object') {
          st.presentation = Object.assign({}, st.presentation, { color: c });
          localStorage.setItem('dailies_state_v1', JSON.stringify(st));
        }
      } catch (e) { /* it keeps its own colour */ }
    }
    ed.paint(i);
  }
};
