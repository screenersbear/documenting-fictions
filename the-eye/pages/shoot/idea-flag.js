// Shows an idea (Starky, 10 Dec: "keep the option to flag a single image"):
// in the picture viewer, a final's ••• has Shows an idea, which opens the
// ideas as pills, the ones this shoot tried first, then the rest kept in
// Ref. Tapping one marks this final as an example of it, or no longer
// (its ideaIds); marking it also keeps the idea as tried on this shoot.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addIdeaFlag = function addIdeaFlag(ed) {
  const $ = id => document.getElementById(id);
  const overlay = $('ideaFlagOverlay');
  const SUFFIX = '__final';
  let open = null; // { shootId, key, index, final, ideas }

  const finalsKey = () => (typeof ed.viewerKey === 'string' && ed.viewerKey.endsWith(SUFFIX) ? ed.viewerKey : '');

  // This shoot's tried ideas first, then Ref's others ({ id, name }).
  function ideaChoices(shoot, fromRef) {
    const out = ed.ideasTried(shoot).map(t => ({ ...(fromRef.find(i => i.id === t.id) || {}), id: t.id, name: t.name }));
    fromRef.forEach((i) => { if (!out.some(o => o.id === i.id)) out.push(i); });
    return out;
  }

  async function openSheet() {
    const key = finalsKey();
    if (!key) return;
    const shootId = key.slice(0, -SUFFIX.length);
    if (ed.shootPageOpenOn(shootId)) ed.saveShootNow();
    const shoot = ed.state.shoots.find(s => s.id === shootId);
    const index = ed.viewerIndex;
    const finals = await ed.idbGetImages(key);
    if (!shoot || !finals[index]) return;
    open = { shootId, key, index, final: finals[index], ideas: ideaChoices(shoot, await ed.refIdeas()) };
    $('imageViewerMenu').hidden = true;
    draw();
    overlay.hidden = false;
  }

  function draw() {
    const { ideas, final } = open;
    $('ideaFlagLine').textContent = ideas.length
      ? 'Tap the ideas this final is an example of.'
      : "No ideas yet. Keep the shots you want to try in Ref's Ideas, and they show up here.";
    $('ideaFlagList').innerHTML = ideas.map(i => `<button type="button" class="finals-ref-tag" aria-pressed="${ed.showsIdea(final, i.id)}" data-flag-idea="${ed.escapeHtml(i.id)}">${ed.escapeHtml(i.name)}</button>`).join('');
  }

  async function toggle(id) {
    const idea = open && open.ideas.find(i => i.id === id);
    if (!idea) return;
    const { key, index, shootId } = open;
    const finals = await ed.idbGetImages(key);
    if (!finals[index]) return;
    const on = !ed.showsIdea(finals[index], id);
    finals[index] = ed.withIdeaOn(finals[index], id, on);
    await ed.idbSetImages(key, finals);
    if (on) ed.markIdeaTried(shootId, idea);
    if (ed.shootPageOpenOn(shootId)) ed.renderFinalImages(); // its mark
    if (!open) return;
    open.final = finals[index];
    ed.viewerImages = finals;
    ed.renderViewerIdeas();
    draw();
  }

  const shut = () => { overlay.hidden = true; open = null; };

  // Shown in the ••• menu for finals only, as it opens.
  $('imageViewerMenuBtn').addEventListener('click', () => { $('ideaFromViewer').hidden = !finalsKey(); });
  $('ideaFromViewer').addEventListener('click', () => { openSheet().catch(console.error); });
  $('ideaFlagList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-flag-idea]');
    if (b) toggle(b.dataset.flagIdea).catch(ed.noteStorageFull);
  });
  $('ideaFlagDone').addEventListener('click', shut);
  $('ideaFlagClose').addEventListener('click', shut);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) shut(); });
};
