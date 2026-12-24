// A shoot's page beside its list (Starky, 18 Dec; DESIGN.md 9.11). The Eye is
// still on the shoot's page, exactly as on a phone: this only says so on the
// page (<html data-beside="shoots">, or "archive") while that page is open
// over Shoots or the Archive, and the wide window's styles
// (styles/desktop-beside.css) keep the list in view at its left. It also
// marks the open shoot's row, says where the front page splits into its
// second column, and its third on a big monitor (components/front-split.js), keeps the list's place as the
// window goes wide and narrow, and makes Escape do what Back does.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addBeside = function addBeside(ed) {
  const root = document.documentElement;
  const overlay = ed.shootModalOverlay;
  const wizard = document.getElementById('shootWizard');
  const cards = document.getElementById('shootFrontCards');
  const LISTS = { shoots: 'view-shoots', archive: 'view-archive' };
  // The styles say when the window is wide enough (--beside: 1 in their media query).
  const wide = () => getComputedStyle(root).getPropertyValue('--beside').trim() === '1';
  const column = () => document.getElementById(LISTS[root.dataset.beside] || '');

  // The open shoot's row, in whichever list is showing.
  function markRow() {
    const open = root.dataset.beside ? ed.currentShootId : '';
    document.querySelectorAll('#app [data-shoot]').forEach((row) => row.classList.toggle('is-open', !!open && row.dataset.shoot === open));
  }

  // The front page's columns. Every part of it (the status card and its
  // why, each card, The details) is marked left or right of where the page
  // splits; the styles set them half the width, the right ones at the right,
  // and lift the first right one up beside the first left one (--front-left,
  // set here until their tops meet). Plain blocks moved over:
  // the same in every browser, and the phone's one column when it's narrow.
  const front = document.getElementById('shootFront');
  const HEAD = '.shoot-front-title, .shoot-front-when, .shoot-front-cards';
  const frontParts = () => [...front.children].flatMap(el => (el === cards ? [...cards.children] : el.matches(HEAD) ? [] : [el]));
  // Two columns, or three on a big monitor (styles/desktop-big.css sets --front-cols).
  const colsNow = () => (getComputedStyle(front).getPropertyValue('--front-cols').trim() === '3' ? 3 : 2);
  let cols = 0;
  function markSplit() {
    cols = colsNow();
    const parts = frontParts();
    const heads = parts.filter(el => el.matches('.front-title-row, .front-title'));
    const [second = parts.length, third = parts.length] = ed.frontColumns(heads.map(h => parts.indexOf(h)),
      heads.map(h => (h.querySelector('.front-title') || h).textContent), cards.children.length, cols);
    front.classList.toggle('in-three', cols === 3);
    parts.forEach((el, i) => {
      el.classList.toggle('col-left', i < second);
      el.classList.toggle('col-mid', cols === 3 && i >= second && i < third);
      el.classList.toggle('col-right', cols === 3 ? i >= third : i >= second);
    });
    measureSplit();
  }
  const lifts = { '--front-left': 0, '--front-mid': 0 };
  // How far a column's first part still is from the top of the left one: lifted by that much more.
  function liftUp(el, name, top) {
    const off = el.getBoundingClientRect().top - top;
    if (Math.abs(off) <= 0.5) return;
    lifts[name] += off;
    front.style.setProperty(name, `${lifts[name].toFixed(1)}px`);
  }
  function measureSplit() {
    if (colsNow() !== cols) { markSplit(); return; } // the window crossed into or out of three columns
    const all = frontParts();
    const parts = all.filter(el => el.getClientRects().length);
    const left = parts.find(el => el.classList.contains('col-left'));
    // The first part showing in each column after the first (one that's put away can't be lifted).
    const two = parts.find(el => el.classList.contains(cols === 3 ? 'col-mid' : 'col-right'));
    const three = cols === 3 ? parts.find(el => el.classList.contains('col-right')) : undefined;
    all.forEach((el) => { el.classList.toggle('col-two', el === two); el.classList.toggle('col-three', el === three); });
    // Only while the styles have the page in columns (the other parts moved over).
    if (!left || !(two || three) || getComputedStyle(two || three).marginLeft === '0px') return;
    const top = left.getBoundingClientRect().top;
    if (two) liftUp(two, '--front-left', top);
    if (three) liftUp(three, '--front-mid', top);
    // As tall as the tallest of the columns that others were lifted past.
    const foot = Math.max(...parts.map(el => el.getBoundingClientRect().bottom));
    front.style.setProperty('--front-tall', `${Math.ceil(foot - front.getBoundingClientRect().top)}px`);
  }
  if (window.ResizeObserver) new ResizeObserver(measureSplit).observe(front);

  // The list keeps its place: scrolled as the page was when the shoot opened.
  function placeColumn() {
    const col = column();
    if (!col || !wide()) return;
    col.scrollTop = ed.bodyScrollLockY;
    const row = col.querySelector('.is-open');
    if (row) row.scrollIntoView({ block: 'nearest' });
  }

  function sync() {
    const on = !overlay.hidden && wizard.hidden && LISTS[ed.currentScreen()] ? ed.currentScreen() : '';
    const was = root.dataset.beside || '';
    if (on) root.dataset.beside = on; else delete root.dataset.beside;
    markRow();
    if (on !== was) measureSplit(); // beside a list the page has room for fewer columns
    if (on && on !== was) placeColumn();
  }
  new MutationObserver(sync).observe(overlay, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(sync).observe(wizard, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['data-view'] });
  ['shootList', 'archiveList'].forEach(id => new MutationObserver(markRow).observe(document.getElementById(id), { childList: true, subtree: true }));
  new MutationObserver(markSplit).observe(cards, { childList: true });
  new MutationObserver(measureSplit).observe(front, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  markSplit();

  // Scrolling the list beside a shoot is scrolling the page under it: the
  // phone's screen opens there too once the window is narrow or the shoot shuts.
  Object.values(LISTS).forEach((id) => {
    document.getElementById(id).addEventListener('scroll', (e) => {
      if (root.dataset.beside && wide() && ed.bodyScrollLockCount > 0) ed.scrollPageTo(e.currentTarget.scrollTop);
    }, { passive: true });
  });
  let wasWide = wide();
  window.addEventListener('resize', () => {
    const now = wide();
    if (now && !wasWide) placeColumn();
    wasWide = now;
  });

  // With the list beside it, a tap there (another shoot, its menu, New
  // shoot) or on the rail first shuts the open shoot the way Back does, so
  // what was typed is saved before anything else opens.
  const LEAVES = '[data-shoot], .row-more-btn, #addShootBtn, .archive-slideshow, .tabbar button';
  document.addEventListener('click', (e) => {
    if (!root.dataset.beside || !wide() || overlay.hidden) return;
    if (e.target.closest('.modal-overlay') || !e.target.closest(LEAVES)) return;
    // Its own row again: it's open already.
    if (e.target.closest('[data-shoot].is-open') && !e.target.closest('.row-more-btn')) { e.stopPropagation(); return; }
    ed.closeShootModal();
  }, true);

  // Anything else that opens a shoot while one is open beside the list (a
  // row of the pending list, a report) does the same first.
  const openShoot = ed.openShootModal;
  ed.openShootModal = function openShootBeside(id) {
    if (root.dataset.beside && wide() && !overlay.hidden && id !== ed.currentShootId) ed.closeShootModal();
    return openShoot.call(this, id);
  };

  // What's saved while the page is open (a new shoot, a new name or status)
  // shows in the list beside it, where a phone would show it on going back.
  let listing = 0;
  const saveState = ed.saveState;
  ed.saveState = function saveStateAndList(...args) {
    const out = saveState.apply(this, args);
    if (root.dataset.beside && wide()) {
      clearTimeout(listing);
      listing = setTimeout(() => { if (root.dataset.beside === 'shoots') ed.renderShoots(); else if (root.dataset.beside === 'archive') ed.renderArchive(); }, 300);
    }
    return out;
  };

  // Escape: Back (to the front page from one of its parts, then to the list
  // alone). Heard first, so a popup that's open takes its own Escape and the
  // page behind it stays.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !root.dataset.beside || !wide()) return;
    const popups = [...document.querySelectorAll('.modal-overlay:not([hidden]), .sheet-overlay')].filter(el => el !== overlay);
    if (popups.length) return;
    e.preventDefault();
    document.getElementById('shootBandBack').click();
  }, true);
};
