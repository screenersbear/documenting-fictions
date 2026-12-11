// The guided layer (plan of 5 Dec): next-step cards and why notes, behind the
// GUIDE ME switch in the shelf's Options (on unless turned off). A next-step
// card is the sending half of a hand-off: after a notebook passes something
// on, one card says where it went, with one tap to that notebook and NOT NOW.
// It shows until either is pressed, or until the slip it sent is opened or
// tucked away in the other notebook, and never with GUIDE ME or that
// hand-off's own switch off. A why note is one quiet paragraph behind a WHY
// button (their words: why-notes.js). window.DFGuide.
(function () {
  'use strict';
  const C = () => window.DFConnect;
  const NOTES = () => window.DFWhyNotes || {};

  // ---------- The switch ----------
  // Kept on this phone for every notebook in the suite (they share its storage).
  const SWITCH = 'df-guide';
  function guideOn() {
    try { return localStorage.getItem(SWITCH) !== 'off'; } catch (e) { return true; }
  }
  function setGuide(on) {
    try { localStorage.setItem(SWITCH, on ? 'on' : 'off'); } catch (e) { /* storage blocked: stays as it was */ }
  }

  // ---------- Next-step cards ----------
  // The cards already pressed (its main button or NOT NOW), newest last.
  const DONE = 'df-next-done';
  const KEEP = 200;
  function doneList() {
    try {
      const v = JSON.parse(localStorage.getItem(DONE));
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
    } catch (e) { return []; }
  }
  function settleNext(id) {
    const list = doneList().filter((x) => x !== id);
    list.push(String(id));
    try { localStorage.setItem(DONE, JSON.stringify(list.slice(-KEEP))); } catch (e) { /* storage blocked: shows again */ }
  }
  const nextSettled = (id) => doneList().includes(id);
  // Whether a card shows: id, the card's own; key, its hand-off's switch
  // (connect.js HANDOFFS); link, the hand-off it follows, if there is one.
  function showNext({ id, key, link } = {}) {
    if (!id || !guideOn() || nextSettled(id)) return false;
    if (key && !C().connectOn(key)) return false;
    return !(link && (link.openedAt || link.tuckedAt));
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // A next-step card, the same in every notebook: NEXT STEP with the two
  // notebooks' minis, a title, one dim line, then one button (to href, in the
  // receiving notebook's colours) and NOT NOW.
  function nextHtml({ id, from, to, title, line = '', main, href }) {
    const nb = C().NOTEBOOKS[to] || { bg: '#313D45', fg: '#FFFFFF' };
    return `<section class="df-next" data-next="${esc(id)}" aria-label="Next step">
      <div class="df-slip-head"><span class="df-next-label">Next step</span>${C().pairHtml(from, to)}</div>
      <p class="df-slip-title">${esc(title)}</p>
      ${line ? `<p class="df-slip-line">${esc(line)}</p>` : ''}
      <div class="df-slip-actions"><a class="df-slip-main df-next-main" href="${esc(href)}" style="background:${nb.bg};color:${nb.fg}" data-next-open>${esc(main)}</a><button type="button" class="df-slip-later" data-next-later>Not now</button></div>
    </section>`;
  }

  // ---------- Why notes ----------
  const whyNote = (key) => NOTES()[key] || null;
  // WHY, and its paragraph folded under it. A note not written yet says where
  // it goes, dimmer, so it never reads as his words.
  function whyHtml(key) {
    const n = whyNote(key);
    if (!n || !guideOn()) return '';
    const text = String(n.text || '').trim();
    const words = text || `Why note to write: ${n.where}.`;
    return `<div class="df-why" data-why-key="${esc(key)}"><button type="button" class="df-why-btn" data-why aria-expanded="false">Why</button><p class="df-why-text${text ? '' : ' df-why-empty'}" hidden>${esc(words)}</p></div>`;
  }

  // ---------- Taps ----------
  // One listener for the whole page (on capture, so a sheet's own listener
  // can't stop it): WHY unfolds its paragraph or folds it again; a card's
  // button or NOT NOW settles it (NOT NOW also takes it away; the button
  // goes on to the other notebook).
  function onTap(e) {
    const t = e.target;
    if (!t || !t.closest) return;
    const why = t.closest('[data-why]');
    if (why) {
      const text = why.parentElement.querySelector('.df-why-text');
      const open = why.getAttribute('aria-expanded') !== 'true';
      why.setAttribute('aria-expanded', String(open));
      text.hidden = !open;
      return;
    }
    const card = t.closest('[data-next]');
    if (!card) return;
    if (t.closest('[data-next-later]')) {
      settleNext(card.dataset.next);
      // A card that's a next step only for now (data-next-stays: Rounds' PASSED
      // TO REF) stays, without its next-step parts; any other goes.
      if (card.hasAttribute('data-next-stays')) {
        card.querySelectorAll('[data-next-only]').forEach((el) => el.remove());
        card.removeAttribute('data-next');
      } else card.remove();
    } else if (t.closest('[data-next-open]')) {
      settleNext(card.dataset.next);
    }
  }
  function wire(doc = document) {
    if (doc.dfGuideWired) return false;
    doc.dfGuideWired = true;
    doc.addEventListener('click', onTap, true);
    return true;
  }
  wire();

  window.DFGuide = { guideOn, setGuide, settleNext, nextSettled, showNext, nextHtml, whyNote, whyHtml, onTap, wire };
})();
