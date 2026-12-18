// Under the shelf: the name of the notebook in front, a line about it, a dot
// for each notebook (the one in front long), and the pencil (write, find or
// change: pages/shelf-options.js). Changed as the shelf turns. (Loaded before app.js.)
window.ShelfParts = window.ShelfParts || {};
window.ShelfParts.addCaption = function addCaption(ed) {
  'use strict';
  const name = document.getElementById('frontName');
  const line = document.getElementById('frontLine');
  const dots = document.getElementById('frontDots');
  dots.innerHTML = ed.BOOKS.map(() => '<span></span>').join('');
  // The pencil (18 Dec, where the Options disc was): a disc in the front
  // notebook's colour with a pencil in its partner colour, and no count.
  ed.optionsBtn.className = 'opts-disc pencil-btn';
  ed.optionsBtn.setAttribute('aria-label', 'Write, find or change');
  ed.optionsBtn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/><line x1="14" y1="6" x2="18" y2="10"/></svg>';
  let shown = '';
  // Called on every frame of a turn (pages/shelf-turntable.js render), so it
  // only writes when the book in front (or its colour) changes.
  ed.caption = function caption() {
    const at = ed.mod(Math.round(ed.pos));
    const b = ed.BOOKS[at], k = ed.colorOf(b), c = ed.COLORS[k];
    if (`${at} ${k}` === shown) return;
    shown = `${at} ${k}`;
    ed.optionsBtn.style.setProperty('--disc', c.band);
    ed.optionsBtn.style.setProperty('--dots', ed.partnerOf(b, k));
    name.textContent = b.short;
    line.textContent = b.line;
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === at));
  };
};
