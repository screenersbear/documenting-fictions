// An idea from Ref tried on a shoot (Starky, 10 Dec): kept on the shoot as
// triedIdeas (components/idea-shots.js), which Ref reads to show where each
// idea was tried. It's tried when its shot is checked, on the shoot page or
// in Shoot mode, when Tried it is tapped on its card in Shoot mode, or when
// a final is marked as showing it. How it went, from the reflection helper,
// is kept on it too (its how). A shot's mark, beside its words.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addIdeaTried = function addIdeaTried(ed) {
  Object.assign(ed, { markIdeaTried, noteIdeaHow, ideaMarkHtml });

  // Saved on the shoot itself; the open shoot page saves first, so a new
  // shoot is there to keep it, and its next save keeps it too.
  function markIdeaTried(shootId, idea) {
    if (!idea || !idea.id) return false;
    if (ed.shootPageOpenOn(shootId)) ed.saveShootNow();
    const shoot = ed.state.shoots.find(s => s.id === shootId);
    if (!shoot || ed.triedHere(shoot, idea.id)) return false;
    shoot.triedIdeas = ed.withTried(shoot.triedIdeas, idea, new Date().toISOString());
    ed.saveState();
    return true;
  }

  // How it went, in his words, on the shoot's tried idea (tried from now if
  // it wasn't, as a ticked shot).
  function noteIdeaHow(shootId, idea, how) {
    if (!idea || !idea.id) return false;
    if (ed.shootPageOpenOn(shootId)) ed.saveShootNow();
    const shoot = ed.state.shoots.find(s => s.id === shootId);
    if (!shoot) return false;
    shoot.triedIdeas = ed.withTriedHow(shoot.triedIdeas, idea, how, new Date().toISOString());
    ed.saveState();
    return true;
  }

  // A shot made from an idea: a small thought mark, as Ref's Ideas.
  function ideaMarkHtml(item) {
    if (!item || !item.ideaId) return '';
    return `<span class="shot-idea-mark" title="From Ideas" aria-label="From Ideas: ${ed.escapeHtml(item.ideaName || item.text || '')}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><circle cx="19.5" cy="19.5" r="2.5"/></svg></span>`;
  }
};
