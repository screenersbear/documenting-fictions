// The pencil sheet's top (Starky, 18 Dec; mockup "One button"): the pencil
// under the shelf opens one sheet, and this is what it starts with: Your
// year is ready (December, till opened), Where I want to be, a box to jot
// something or find it, then the jumps (Start the shoot on a shoot day, Met
// someone new, Add dream collaborator (23 Dec: Rounds' Dream list, ready for a
// name), New idea, New layout) and your loose notes, each with a guess at
// where it goes. Typing, the jumps give way to where it might go, Keep as
// a loose note, and what's found in the four notebooks. The notebook's own
// options come one scroll down (pages/shelf-options.js draws the sheet).
// What it works from: data/pencil.js. (Loaded before app.js.)
window.ShelfParts = window.ShelfParts || {};
window.ShelfParts.addPencil = function addPencil(ed) {
  'use strict';
  const P = () => window.DFPencil;
  const D = () => window.DFData;
  const C = () => window.DFConnect;
  const { CHEV, esc, firstName, openThing } = window.ShelfParts.thingRows;
  const PEN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/><line x1="14" y1="6" x2="18" y2="10"/></svg>';
  const CLEAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';
  const WAIT = 120; // after the last key, so each letter doesn't search
  const bookAt = (app) => ed.BOOKS.findIndex((b) => b.id === app);
  const nameOf = (app) => (ed.BOOKS[bookAt(app)] || {}).short || '';
  const open = (app, params) => { const i = bookAt(app); if (i >= 0) ed.openBook(i, params); };
  const tile = (app) => (C() ? C().miniHtml(app) : '');
  const today = () => (D() ? D().todayStr() : new Date().toISOString().slice(0, 10));
  const eye = () => (D() && D().eyeState ? D().eyeState() : null) || {};
  let people = []; // the one list of people, read when the sheet opens
  const ctx = () => ({ people, shoots: Array.isArray(eye().shoots) ? eye().shoots : [], today: today() });

  // ---------- What it shows ----------
  const row = (attrs, app, title, meta) => `<button type="button" class="pencil-row" ${attrs}>${tile(app)}<span class="pencil-words"><span class="pencil-title">${esc(title)}</span>${meta ? `<span class="pencil-meta">${esc(meta)}</span>` : ''}</span><span class="pencil-chev">${CHEV}</span></button>`;
  function jumpsHtml() {
    const shoot = P().todayShoot(eye().shoots, today());
    return `<span class="opt-label">Ready to go</span><div class="pencil-rows">
      ${shoot ? row(`data-jump="shoot" data-id="${esc(shoot.id)}"`, 'the-eye', 'Start the shoot', [shoot.title || 'Your shoot', shoot.startTime ? `today ${shoot.startTime}` : 'today'].join(' · ')) : ''}
      ${row('data-jump="met"', 'rounds', 'Met someone new', 'Rounds · and a shoot, if you like')}
      ${row('data-jump="dream"', 'rounds', 'Add dream collaborator', 'Rounds · your Dream list')}
      ${row('data-jump="idea"', 'ref', 'New idea', 'Ref')}
      ${row('data-jump="layout"', 'contact-sheet', 'New layout', 'Layouts')}</div>`;
  }
  const lightOf = (app) => { const b = ed.BOOKS[bookAt(app)]; return b ? ed.COLORS[ed.colorOf(b)].light : '#EFEFEA'; };
  const guessChip = (g, attrs) => (g ? `<button type="button" class="pencil-guess" data-to="${g.to}" style="--chip:${lightOf(g.to)}" ${attrs}>${esc(g.label)}</button>` : '<span class="pencil-guess none">No guess yet</span>');
  function notesHtml() {
    const notes = P().readNotes(localStorage);
    if (!notes.length) return '';
    return `<span class="opt-label">Loose notes · ${notes.length}</span><div class="pencil-notes">${notes.map((n) => `<div class="pencil-note">
      <p>${esc(n.text)}</p><div class="pencil-note-foot">${guessChip(P().guessOf(n.text, ctx()), `data-note-guess="${esc(n.id)}"`)}<button type="button" class="pencil-let-go" data-note-drop="${esc(n.id)}">Let go</button></div></div>`).join('')}</div>`;
  }
  function typingHtml(q) {
    return `<span class="opt-label">Where does it go?</span><div class="pencil-guesses">${P().guessesFor(q, ctx()).map((g) => guessChip(g, `data-guess="${esc(g.id)}"`)).join('')}</div>
      <button type="button" class="sheet-btn pencil-keep" data-keep>Keep as a loose note</button><div class="pencil-found" aria-live="polite"></div>`;
  }
  function whereHtml() {
    const where = window.DFWhere ? window.DFWhere.readWhere(localStorage) : [];
    if (!where.length) return `<button type="button" class="pencil-where-add" data-where>Where do you want to be? Say it in Ref</button>`;
    return `<button type="button" class="pencil-where" data-where><span class="opt-label">Where I want to be</span>${where.map((w) => `<span class="pencil-where-line">${esc(w)}</span>`).join('')}</button>`;
  }
  ed.pencilHtml = () => `
    ${ed.yearReady && ed.yearReady() ? `<button type="button" class="pencil-year" data-year-ready><span>Your year is ready</span>${CHEV}</button>` : ''}
    ${whereHtml()}
    <label class="jot-box"><span class="jot-pen">${PEN}</span><input type="text" class="jot-input" aria-label="Jot something, or find it" placeholder="Jot something, or find it" enterkeyhint="done" autocomplete="off"><button type="button" class="jot-clear" data-jot-clear aria-label="Clear" hidden>${CLEAR}</button></label>
    <div class="pencil-live">${jumpsHtml()}${notesHtml()}</div>`;

  // ---------- Filing ----------
  // Words filed where a guess said: about someone (a note in Rounds), with a
  // shoot (under its notes in The Eye) or an idea (a new one in Ref).
  async function file(words, to, id) {
    if (to === 'rounds') {
      await D().askRounds('shelf', { do: 'note', personId: id, day: today(), how: '', note: words });
      const who = (people.find((p) => p.roundsId === id) || {}).name;
      ed.toast(`On ${firstName(who)}'s page in Rounds`, 'See it', () => open('rounds', { person: id }));
      return true;
    }
    if (to === 'the-eye') {
      const next = P().noteOnShoot(eye(), id, words);
      if (!next) return false;
      try { localStorage.setItem('dailies_state_v1', JSON.stringify(next)); } catch (e) { return false; }
      ed.toast('Added to the shoot in The Eye', 'See it', () => open('the-eye', { shoot: id }));
      return true;
    }
    open('ref', { idea: words });
    return true;
  }

  // A tap in the sheet, if it's one of these: true when it was.
  ed.pencilTap = async (e, sheet, hide) => {
    const t = (sel) => e.target.closest(sel);
    const input = sheet.querySelector('.jot-input');
    if (t('[data-year-ready]')) { await hide(); ed.openYear(); return true; }
    if (t('[data-where]')) { await hide(); open('ref', { at: 'where' }); return true; }
    if (t('[data-jot-clear]')) { input.value = ''; paint(sheet); input.focus(); return true; }
    const jump = t('[data-jump]');
    if (jump) {
      const go = jump.dataset.jump;
      await hide();
      if (go === 'shoot') open('the-eye', { shoot: jump.dataset.id });
      else if (go === 'met') ed.openQuickAdd();
      else if (go === 'dream') open('rounds', { at: 'dream-add' });
      else if (go === 'idea') open('ref', { idea: '1' });
      else open('contact-sheet', { at: 'new' });
      return true;
    }
    if (t('[data-keep]')) {
      if (P().addNote(localStorage, input.value)) { input.value = ''; paint(sheet); ed.toast('Kept as a loose note'); }
      return true;
    }
    const guess = t('[data-guess]');
    if (guess) {
      const words = input.value.trim();
      if (words && await file(words, guess.dataset.to, guess.dataset.guess)) { input.value = ''; if (guess.dataset.to !== 'ref') paint(sheet); }
      return true;
    }
    const noteGuess = t('[data-note-guess]');
    if (noteGuess) {
      const n = P().readNotes(localStorage).find((x) => x.id === noteGuess.dataset.noteGuess);
      const g = n && P().guessOf(n.text, ctx());
      if (g && await file(n.text, g.to, g.id)) { P().dropNote(localStorage, n.id); if (g.to !== 'ref') paint(sheet); }
      return true;
    }
    const drop = t('[data-note-drop]');
    if (drop) {
      const n = P().readNotes(localStorage).find((x) => x.id === drop.dataset.noteDrop);
      P().dropNote(localStorage, drop.dataset.noteDrop);
      paint(sheet);
      if (n) ed.toast('Note let go', 'Undo', () => { localStorage.setItem(P().NOTES_KEY, JSON.stringify([n, ...P().readNotes(localStorage)])); if (sheet.isConnected) paint(sheet); });
      return true;
    }
    const person = t('.pencil-found [data-person]');
    if (person) { await hide(); ed.openPerson(person.dataset.person); return true; }
    const thing = t('.pencil-found [data-thing]');
    if (thing && sheet.found) { await hide(); openThing(ed, Object.values(sheet.found.byApp).flat().find((x) => x.key === thing.dataset.thing)); return true; }
    return false;
  };

  // ---------- Typing ----------
  let asked = 0; // only the newest search is drawn
  function paint(sheet) {
    const input = sheet.querySelector('.jot-input');
    const live = sheet.querySelector('.pencil-live');
    const q = input.value;
    sheet.querySelector('[data-jot-clear]').hidden = !q;
    live.innerHTML = q.trim() ? typingHtml(q) : `${jumpsHtml()}${notesHtml()}`;
    find(sheet, q);
  }
  async function find(sheet, q) {
    const n = ++asked;
    const found = q.trim() && D() ? await D().searchAll(q).catch(() => null) : null;
    if (n !== asked || !sheet.isConnected) return;
    (sheet.urls || []).splice(0).forEach((u) => URL.revokeObjectURL(u));
    sheet.found = found;
    const box = sheet.querySelector('.pencil-found');
    const any = found && (found.people.length || Object.values(found.byApp).some((l) => l.length));
    if (box) box.innerHTML = any ? `<span class="opt-label">Found</span>${ed.foundHtml(sheet, found, q)}` : '';
  }
  // The sheet is drawn: the box listens, and the old Yours list moves in.
  ed.pencilSetup = (sheet) => {
    sheet.urls = [];
    P().moveOld(localStorage);
    const input = sheet.querySelector('.jot-input');
    let soon = null;
    input.addEventListener('input', () => { clearTimeout(soon); soon = setTimeout(() => paint(sheet), WAIT); });
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      clearTimeout(soon);
      if (P().addNote(localStorage, input.value)) { input.value = ''; ed.toast('Kept as a loose note'); }
      paint(sheet);
    });
    if (D()) D().peopleAll().then((list) => { people = list || []; if (sheet.isConnected && !input.value) paint(sheet); }).catch(() => {});
    if (P().readNotes(localStorage).length) paint(sheet);
  };
  ed.pencilShut = (sheet) => { asked++; (sheet.urls || []).forEach((u) => URL.revokeObjectURL(u)); };
};
