// The sample shoot's card (the guided layer): while the sample is walked
// (../suite.js says so), a small white card rides along at the foot of each
// notebook, over its bar: SAMPLE, which stop of five and where, what this
// stop shows, then Next (the next notebook, opened at Noor's part) and End
// the walk (back to the shelf, which ends it). The stops and words are
// shared/data/sample-walk.js. This is the master copy: tools/sync.py shared
// copies it into each notebook's components/shared/.
(function () {
  'use strict';
  const W = window.DFSampleWalk;
  const S = window.DF_SUITE;
  if (!W || !S || !S.sample) return;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ss = window.sessionStorage;

  // Just above the bar with the way back to the notebooks, where there's one on screen.
  function place(el) {
    const glyph = [...document.querySelectorAll('.way-back')].find((g) => g.getClientRects().length);
    const top = glyph ? glyph.getBoundingClientRect().top : window.innerHeight - 64;
    el.style.bottom = `${Math.max(12, window.innerHeight - top + 10)}px`;
  }

  // Room under each notebook's long scrolling parts, the card's height, so
  // their last rows can come up above the card. Looked at again whenever the
  // notebook draws something new.
  const FIELD = /^(TEXTAREA|SELECT|INPUT)$/;
  function room(el) {
    document.documentElement.style.setProperty('--df-walk-room', `${el.offsetHeight + 12}px`);
    for (const box of document.body.querySelectorAll('*')) {
      if (box.dataset.walkRoom || FIELD.test(box.tagName) || box.clientHeight < window.innerHeight / 3 || el.contains(box)) continue;
      const cs = getComputedStyle(box);
      if (!/auto|scroll/.test(cs.overflowY)) continue;
      box.dataset.walkRoom = '1';
      box.style.paddingBottom = `calc(${cs.paddingBottom} + var(--df-walk-room))`;
    }
  }

  function draw() {
    const c = W.card(W.stopNow(ss), S.id);
    const el = document.createElement('section');
    el.className = 'df-walk';
    el.setAttribute('aria-label', 'Sample shoot');
    el.innerHTML = `<span class="df-walk-label">${esc(c.label)}</span>
      <p class="df-walk-title">${esc(c.title)}</p>${c.line ? `<p class="df-walk-line">${esc(c.line)}</p>` : ''}
      <div class="df-walk-btns"><button type="button" class="df-walk-end" data-walk-end>End the walk</button><button type="button" class="df-walk-main" data-walk-main>${esc(c.main)}</button></div>`;
    document.body.appendChild(el);
    place(el);
    window.addEventListener('resize', () => place(el));
    setTimeout(() => { place(el); room(el); }, 600); // once the notebook has drawn its bar
    let later = 0;
    new MutationObserver(() => { clearTimeout(later); later = setTimeout(() => room(el), 200); }).observe(document.body, { childList: true, subtree: true });
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-walk-end]')) { W.end(ss); S.home(); return; }
      if (!e.target.closest('[data-walk-main]')) return;
      if (!c.to) { W.end(ss); S.home(); return; }
      W.goTo(ss, c.to);
      location.href = W.stopUrl(c.to, '../');
    });
  }
  if (document.body) draw(); else document.addEventListener('DOMContentLoaded', draw, { once: true });
})();
