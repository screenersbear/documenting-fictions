// The new-shoot guide: finishing or leaving it.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addNewShootWizardEnd = function addNewShootWizardEnd(ed) {
  Object.assign(ed, { endShootWizard });
  // Every way out: Done, Done for now, Back from the first chapter, the
  // post-shoot prompt's Yes, closeShootModal and openShootModal. Idempotent. `closing` skips the
  // landing-on-the-page work, since a close/reopen does its own next.
  function endShootWizard(opts) {
    const closing = !!(opts && opts.closing);
    ed.shootWizardPendingId = null;
    clearTimeout(ed.shootWizardStartTimer);
    if (!ed.shootWizardActive) return;
    ed.closeConceptHelper();
    ed.blurShootWizardFocus();
    ed.restoreShootWizardBlocks();
    ed.shootWizardActive = false;
    ed.shootWizardAgain = false;
    ed.shootWizardOnly = false;
    ed.shootWizardStepKey = null;
    const wizard = document.getElementById('shootWizard');
    wizard.hidden = true;
    wizard.classList.remove('shoot-wizard-compact');
    ed.setShootPageInert(false);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', ed.syncShootWizardViewport);
      window.visualViewport.removeEventListener('scroll', ed.syncShootWizardViewport);
    }
    const modalEl = ed.shootModalOverlay.querySelector('.modal');
    modalEl.style.overflow = '';
    if (closing) return;
    // Everything was last measured at the card's width; the page is wider.
    ed.syncAllShootFormFields();
    ed.autoSizeAllListTextareas();
    // Instant, not smooth: smooth scrolling doesn't run in a background tab.
    modalEl.scrollTop = 0;
    ed.updateShootModalTitleFromScroll();
    ed.breakShootPages();
    // Done (or Skip): the shoot's front page, with what was filled in.
    ed.showShootPage('front');
  }

  document.getElementById('shootWizardBackBtn').addEventListener('click', () => {
    if (!ed.shootWizardActive) return;
    // Back from the first chapter (or the only one) leaves, like Done for now.
    const prev = ed.adjacentShootWizardStep(-1);
    if (prev) ed.showShootWizardStep(prev.key);
    else endShootWizard();
  });

  document.getElementById('shootWizardNextBtn').addEventListener('click', () => {
    if (!ed.shootWizardActive) return;
    const next = ed.adjacentShootWizardStep(1);
    if (next) ed.showShootWizardStep(next.key);
    // Done, on the last chapter: the shoot's page, with what's filled in.
    else endShootWizard();
  });

  // Done for now: what's filled in is already on the page, which opens.
  document.getElementById('shootWizardExitBtn').addEventListener('click', () => endShootWizard());
  // Skip: on to the next chapter without answering this one.
  document.getElementById('shootWizardSkipBtn').addEventListener('click', () => {
    if (!ed.shootWizardActive) return;
    const next = ed.adjacentShootWizardStep(1);
    if (next) ed.showShootWizardStep(next.key);
    else endShootWizard();
  });

  // "I'll do it myself", on a new shoot's first chapter: out of the guide,
  // onto this shoot's page. Every New shoot still starts in the guide
  // (Starky, 19 Dec), so nothing is remembered.
  document.getElementById('shootWizardMyselfBtn').addEventListener('click', () => endShootWizard());
};
