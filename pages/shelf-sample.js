// The sample shoot on the shelf (the guided layer, plan of 5 Dec): offered
// once to someone new ("See a sample shoot first?"), kept in Options as Show
// me a sample shoot, with Clear the sample once there is one. Starting it
// puts the sample away under its own names (data/sample-store.js) and opens
// Rounds at Noor, the walk's first stop (shared/data/sample-walk.js). Back
// here the walk ends: the shelf is always yours.
// (Loaded before app.js, which runs it in its turn.)
window.ShelfParts = window.ShelfParts || {};
window.ShelfParts.addSample = function addSample(ed) {
  'use strict';
  Object.assign(ed, { sampleRowsHtml, startSample, clearSample, offerSample });
  const OFFERED = 'df-sample-offered';
  const ss = () => { try { return window.sessionStorage; } catch (e) { return null; } };
  const ready = () => !!(window.DFSample && window.DFSampleStore && window.DFSampleWalk && window.DFSamplePictures && ss());
  const has = () => { try { return window.DFSampleStore.has(window); } catch (e) { return false; } };

  // Options' rows (shelf-options.js): Show me, then Clear once there's one.
  function sampleRowsHtml(chev) {
    if (!ready()) return '';
    return `<button type="button" class="opt-row" data-sample-start><span>Show me a sample shoot</span>${chev}</button>${has() ? '<button type="button" class="opt-row" data-sample-clear><span>Clear the sample</span></button>' : ''}`;
  }

  let starting = false;
  async function startSample() {
    if (!ready() || starting) return;
    starting = true;
    try {
      const built = window.DFSample.build(new Date(), window.DFSamplePictures.draw());
      await window.DFSampleStore.seed(window, built);
      window.DFSampleWalk.begin(ss());
      location.href = window.DFSampleWalk.stopUrl(1);
    } catch (e) {
      console.error(e);
      ed.toast("The sample couldn't be set up just now");
    } finally {
      starting = false;
    }
  }

  async function clearSample() {
    if (!ready()) return;
    try { await window.DFSampleStore.clear(window); ed.toast('The sample is cleared'); } catch (e) { console.error(e); ed.toast("The sample couldn't be cleared just now"); }
  }

  // Once, for someone new: no notebook opened yet, Guide me on, never offered.
  function isNew() {
    try {
      if (localStorage.getItem(OFFERED) === '1') return false;
      return !['ref', 'the-eye', 'contact-sheet', 'rounds'].some((id) => localStorage.getItem(`df-suite-welcomed-${id}`) === '1');
    } catch (e) { return false; }
  }
  function offerSample() {
    if (!ready() || !isNew() || (window.DFGuide && !window.DFGuide.guideOn())) return false;
    if (document.querySelector('.sheet-dim')) return false;
    try { localStorage.setItem(OFFERED, '1'); } catch (e) { /* asked again next time */ }
    const dim = document.createElement('div');
    dim.className = 'sheet-dim';
    dim.innerHTML = `<div class="sheet sample-offer" role="dialog" aria-modal="true" aria-labelledby="sampleOfferTitle">
      <h2 id="sampleOfferTitle">See a sample shoot first?</h2>
      <p>Walk one made-up shoot through all four notebooks: a yes in Rounds, a board in Ref, the shoot in The Eye and its posts in Layouts. Nothing of yours is touched.</p>
      <div class="opt-foot"><button type="button" class="sheet-btn" data-sample-later>Not now</button><button type="button" class="sheet-btn primary" data-sample-start>Show me</button></div>
      <p class="opt-note sheet-note">It's in Options any time.</p></div>`;
    document.body.appendChild(dim);
    requestAnimationFrame(() => dim.classList.add('in'));
    const hide = () => { dim.classList.remove('in'); setTimeout(() => dim.remove(), 220); };
    dim.addEventListener('click', (e) => {
      if (e.target.closest('[data-sample-start]')) { startSample(); return; }
      if (e.target === dim || e.target.closest('[data-sample-later]')) hide();
    });
    return true;
  }

  // The shelf is yours: a walk still on in this tab ends here. (Looked at
  // once everything is loaded: the sample's files come after app.js.)
  setTimeout(() => {
    const s = ss();
    if (s && window.DFSampleWalk && window.DFSampleWalk.walking(s)) {
      window.DFSampleWalk.end(s);
      setTimeout(() => ed.toast('That was the sample. Options has it any time.'), 900);
    } else {
      setTimeout(offerSample, 900);
    }
  }, 0);
};
