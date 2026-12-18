// The pencil's bubble (Starky, 18 Dec): once a day, a small speech bubble
// over the pencil with one creative nudge. A tap on its words does it (a new
// idea in Ref, the Dream list, Ref's tags to add what you've seen, a new shoot
// in The Eye); Later puts it back for another day; left alone, it fades and
// waits for tomorrow. Not on the first day the shelf is opened. Which one and when: data/nudge.js. (Loaded before app.js.)
window.ShelfParts = window.ShelfParts || {};
window.ShelfParts.addBubble = function addBubble(ed) {
  'use strict';
  const N = () => window.DFNudge;
  const SHOW_AFTER = 1600; // once the shelf has settled
  const FADE_AFTER = 9000;
  const today = () => (window.DFData ? window.DFData.todayStr() : new Date().toISOString().slice(0, 10));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const readList = (key) => { try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
  // The Dream list (Rounds keeps its copy here), each with the idea Ref has
  // tagged them on (Ref keeps that list), so someone with one isn't asked about.
  function dream() {
    const list = Array.isArray(readList('df-dream')) ? readList('df-dream') : [];
    const ideas = readList('df-dream-ideas') || {};
    return list.map((e) => (e && ideas[e.id] ? { ...e, idea: ideas[e.id] } : e));
  }
  const open = (app, params) => { const i = ed.BOOKS.findIndex((b) => b.id === app); if (i >= 0) ed.openBook(i, params); };
  function go(n) {
    if (n.go === 'idea') open('ref', n.dream ? { idea: '1', dream: n.dream } : { idea: '1' });
    else if (n.go === 'dream') open('rounds', { at: 'dream' });
    else if (n.go === 'look') open('ref', { at: 'tags' });
    else open('the-eye', { newShoot: '1' });
  }

  function show() {
    if (!N() || ed.busy || document.querySelector('.sheet-dim, .connect-page')) return;
    const day = today();
    N().writeState(localStorage, N().met(N().readState(localStorage), day));
    const n = N().pick(N().readState(localStorage), day, { dream: dream() });
    if (!n) return;
    N().writeState(localStorage, N().shown(N().readState(localStorage), day));
    const bubble = document.createElement('div');
    bubble.className = 'pencil-bubble';
    bubble.setAttribute('role', 'status');
    bubble.innerHTML = `<button type="button" class="bubble-words" data-go>${esc(n.words)}</button><button type="button" class="bubble-later" data-later>Later</button>`;
    ed.optionsBtn.parentElement.appendChild(bubble);
    requestAnimationFrame(() => bubble.classList.add('in'));
    let fade = setTimeout(() => leave(), FADE_AFTER);
    const leave = () => { clearTimeout(fade); bubble.classList.remove('in'); setTimeout(() => bubble.remove(), 260); };
    // A touch keeps it while you read.
    bubble.addEventListener('pointerdown', () => { clearTimeout(fade); fade = setTimeout(() => leave(), FADE_AFTER); });
    bubble.addEventListener('click', (e) => {
      if (e.target.closest('[data-later]')) {
        N().writeState(localStorage, N().later(N().readState(localStorage), n.id, day));
        leave();
        ed.toast('Later it is');
      } else if (e.target.closest('[data-go]')) {
        N().writeState(localStorage, N().answered(N().readState(localStorage), n.id, day));
        leave();
        go(n);
      }
    });
    // Opening the pencil or a notebook takes it away.
    const away = () => { if (bubble.isConnected) leave(); };
    ed.optionsBtn.addEventListener('click', away, { once: true });
  }
  ed.showBubble = show;
  setTimeout(show, SHOW_AFTER);
};
