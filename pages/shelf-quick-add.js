// Met someone new (the pencil sheet's jump; mockup "Quick add", 18 Dec): a
// photo, a name, their handle and what they do, then Save puts them in Rounds
// (an ask it takes when it next opens). Switch on Set up a shoot and a shoot
// waits in The Eye too, on the day picked, with them on it. The words and
// objects: data/quick-add.js. (Loaded before app.js.)
window.ShelfParts = window.ShelfParts || {};
window.ShelfParts.addQuickAdd = function addQuickAdd(ed) {
  'use strict';
  Object.assign(ed, { openQuickAdd });
  const Q = () => window.DFQuickAdd;
  const D = () => window.DFData;
  const { esc } = window.ShelfParts.thingRows;
  const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const CAMERA = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  const SIDE = 800; // a photo's longest side, so it saves small

  // A photo picked, made small: { type, bytes }, or null.
  async function shrink(file) {
    const pic = await createImageBitmap(file);
    const k = Math.min(1, SIDE / Math.max(pic.width, pic.height));
    const c = document.createElement('canvas');
    c.width = Math.round(pic.width * k);
    c.height = Math.round(pic.height * k);
    c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
    return blob ? { type: 'image/jpeg', bytes: await blob.arrayBuffer() } : null;
  }

  function openQuickAdd() {
    const card = { name: '', handle: '', roles: [], ownWords: '', shoot: false, date: '', whose: 'collab' };
    let photo = null;
    let url = '';
    const dim = document.createElement('div');
    dim.className = 'sheet-dim';
    dim.innerHTML = `<div class="sheet opts quick-add" role="dialog" aria-modal="true" aria-labelledby="quickTitle">
      <div class="sheet-head"><h2 id="quickTitle">Met someone new</h2><button type="button" class="ring-btn" data-close aria-label="Close"><span>${CLOSE}</span></button></div>
      <p class="quick-sub">They go in Rounds. Add a shoot if one's in the air.</p>
      <div class="quick-who">
        <button type="button" class="quick-photo" data-photo aria-label="Add a shot">${CAMERA}<span>Add a shot</span></button>
        <div class="quick-fields">
          <label class="quick-field"><span class="opt-label">Name</span><input type="text" data-field="name" placeholder="Who did you meet?" autocomplete="off" autocapitalize="words"></label>
          <label class="quick-field"><span class="opt-label">Handle</span><span class="quick-at"><b>@</b><input type="text" data-field="handle" placeholder="their handle" autocomplete="off" autocapitalize="off" spellcheck="false"></span></label>
        </div>
      </div>
      <span class="opt-label">What they do</span>
      <div class="quick-chips">${Q().ROLES.map((r) => `<button type="button" class="quick-chip" data-role="${esc(r)}" aria-pressed="false">${esc(r)}</button>`).join('')}</div>
      <input type="text" class="quick-own" data-field="ownWords" placeholder="Or say it your way" aria-label="Or say it your way" autocomplete="off">
      <div class="opt-row opt-switch-row quick-switch"><span><span id="quickShootLabel">Set up a shoot</span><span class="quick-switch-sub">Pick a date now, plan the rest later</span></span><button type="button" class="df-switch" role="switch" aria-checked="false" aria-labelledby="quickShootLabel" data-shoot><span></span></button></div>
      <div class="quick-shoot" hidden>
        <label class="quick-field"><span class="opt-label">Date</span><input type="date" data-field="date"></label>
        <span class="opt-label">Whose shoot is it?</span>
        <div class="quick-chips" role="radiogroup" aria-label="Whose shoot is it?">${Object.entries(Q().WHOSE).map(([k, w]) => `<button type="button" class="quick-chip" role="radio" data-whose="${k}" aria-checked="${k === card.whose}">${w}</button>`).join('')}</div>
      </div>
      <div class="opt-foot"><button type="button" class="sheet-btn" data-close>Not now</button><button type="button" class="sheet-btn primary" data-save disabled>Save</button></div>
    </div>`;
    const sheet = dim.firstElementChild;
    const save = sheet.querySelector('[data-save]');
    document.body.appendChild(dim);
    requestAnimationFrame(() => dim.classList.add('in'));
    sheet.querySelector('[data-field="name"]').focus();
    const hide = () => { dim.classList.remove('in'); setTimeout(() => { dim.remove(); if (url) URL.revokeObjectURL(url); }, 220); };
    const refresh = () => {
      save.disabled = !Q().ready(card);
      save.textContent = card.shoot ? 'Save both' : 'Save';
      const first = Q().firstName(card.name);
      sheet.querySelector('.quick-switch-sub').textContent = card.shoot ? `It waits in The Eye, with ${first || 'them'} on it` : 'Pick a date now, plan the rest later';
    };
    sheet.addEventListener('input', (e) => {
      const f = e.target.dataset.field;
      if (f) { card[f] = e.target.value; refresh(); }
    });
    dim.addEventListener('click', async (e) => {
      if (e.target === dim || e.target.closest('[data-close]')) { hide(); return; }
      if (e.target.closest('[data-photo]')) {
        const file = await D().pickFile('image/*'); // straight from the tap, or iOS won't open the picker
        if (!file) return;
        try { photo = await shrink(file); } catch (err) { console.error(err); ed.toast('Could not read that photo'); return; }
        if (!photo) return;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(new Blob([photo.bytes], { type: photo.type }));
        const btn = sheet.querySelector('[data-photo]');
        btn.classList.add('has');
        btn.innerHTML = `<img src="${url}" alt="">`;
        btn.setAttribute('aria-label', 'Change the shot');
        return;
      }
      const role = e.target.closest('[data-role]');
      if (role) {
        const on = role.getAttribute('aria-pressed') !== 'true';
        role.setAttribute('aria-pressed', String(on));
        card.roles = on ? [...card.roles, role.dataset.role] : card.roles.filter((r) => r !== role.dataset.role);
        return;
      }
      const sw = e.target.closest('[data-shoot]');
      if (sw) {
        card.shoot = sw.getAttribute('aria-checked') !== 'true';
        sw.setAttribute('aria-checked', String(card.shoot));
        sheet.querySelector('.quick-shoot').hidden = !card.shoot;
        if (card.shoot && !card.date) { card.date = D().todayStr(); sheet.querySelector('[data-field="date"]').value = card.date; }
        refresh();
        return;
      }
      const whose = e.target.closest('[data-whose]');
      if (whose) {
        card.whose = whose.dataset.whose;
        sheet.querySelectorAll('[data-whose]').forEach((x) => x.setAttribute('aria-checked', String(x === whose)));
        return;
      }
      if (e.target.closest('[data-save]') && Q().ready(card)) {
        save.disabled = true;
        try { await keep(card, photo); } catch (err) { console.error(err); ed.toast('Could not save that'); save.disabled = false; return; }
        hide();
      }
    });
  }

  // Saves: the ask for Rounds (with the photo), and the shoot for The Eye.
  async function keep(card, photo) {
    const personId = D().uid();
    await D().saveLink({ fromApp: 'shelf', fromId: '', toApp: 'rounds', toId: personId, type: 'rounds-ask', ask: Q().askFor(card, personId, D().todayStr()) }, photo ? [photo] : undefined);
    let shoot = null;
    if (card.shoot) {
      shoot = Q().shootFor(card, { id: D().uid(), talentId: D().uid(), date: card.date, whose: card.whose });
      localStorage.setItem('dailies_state_v1', JSON.stringify(Q().withShoot(D().eyeState(), shoot)));
    }
    const at = (app) => ed.BOOKS.findIndex((b) => b.id === app);
    ed.toast(Q().savedWords(card, !!shoot), 'See it', () => (shoot ? ed.openBook(at('the-eye'), { shoot: shoot.id }) : ed.openBook(at('rounds'), { person: personId })));
  }
};
