// Examples of an idea (Starky, 10 Dec): after a batch of finals is added
// and the sheets before it close, for each idea this shoot tried
// (components/idea-shots.js) the app asks "Were any of these an example of
// it?". No closes it; Yes marks the one new final, or opens the new finals
// to pick which. A marked final keeps the idea's id (ideaIds), and Ref
// shows it on the idea as an example.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addIdeaExamples = function addIdeaExamples(ed) {
  Object.assign(ed, { offerIdeaExamples, markIdeaExamples });
  const $ = id => document.getElementById(id);
  const overlay = $('ideaExamplesOverlay');
  const TICK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="5 12.5 10 17 19 7"/></svg>';
  let open = null; // { srcs, picked: Set of indexes, done(picked srcs or []) }

  // The shoot's finals with these (by their picture) marked as showing the idea.
  async function markIdeaExamples(shootId, idea, srcs, on = true) {
    const key = ed.finalImagesKey(shootId);
    const finals = await ed.idbGetImages(key);
    let n = 0;
    const next = finals.map((f) => {
      if (!f || !srcs.includes(f.src) || ed.showsIdea(f, idea.id) === on) return f;
      n++;
      return ed.withIdeaOn(f, idea.id, on);
    });
    if (n) await ed.idbSetImages(key, next);
    if (on && n) ed.markIdeaTried(shootId, idea);
    if (n && ed.shootPageOpenOn(shootId)) ed.renderFinalImages(); // their marks
    return n;
  }

  // The picker: resolves with the picked pictures ([] for Not now).
  function pick(idea, srcs) {
    return new Promise((done) => {
      open = { srcs, picked: new Set(), done };
      $('ideaExamplesTitle').textContent = idea.name;
      $('ideaExamplesLine').textContent = 'Pick the ones that show it.';
      draw();
      overlay.hidden = false;
    });
  }

  function draw() {
    const { srcs, picked } = open;
    $('ideaExamplesGrid').innerHTML = srcs.map((src, i) => `<button type="button" class="finals-ref-pick" role="checkbox" aria-checked="${picked.has(i)}" aria-label="Final ${i + 1}" data-pick="${i}">
      <img src="${src}" alt="" /><span class="finals-ref-tick">${picked.has(i) ? TICK : ''}</span></button>`).join('');
    const mark = $('ideaExamplesMark');
    mark.disabled = !picked.size;
    mark.textContent = picked.size > 1 ? `Mark ${picked.size} as examples` : 'Mark as example';
  }

  function shut(srcs) {
    if (!open) return;
    const { done } = open;
    overlay.hidden = true;
    $('ideaExamplesGrid').innerHTML = '';
    open = null;
    done(srcs);
  }

  // srcs: the new finals' pictures, as saved.
  async function offerIdeaExamples(shootId, srcs) {
    if (!srcs || !srcs.length) return;
    if (ed.shootPageOpenOn(shootId)) ed.saveShootNow(); // shots checked just now count
    const s = ed.state.shoots.find(x => x.id === shootId);
    if (!s || ed.isVideoCategory(s.category)) return;
    for (const idea of ed.ideasTried(s)) {
      const yes = await ed.askConfirm({
        title: ed.exampleQuestion(idea.name, srcs.length),
        text: 'You tried it on this shoot. Examples show on the idea in Ref.',
        confirmLabel: 'Yes',
        cancelLabel: 'No',
      });
      if (!yes) continue;
      const chosen = srcs.length === 1 ? srcs : await pick(idea, srcs);
      if (!chosen.length) continue;
      const n = await markIdeaExamples(shootId, idea, chosen).catch((e) => { ed.noteStorageFull(e); return 0; });
      if (n) ed.showToast(`${n === 1 ? 'Marked as an example' : `${n} marked as examples`} of ${idea.name}`);
    }
  }

  $('ideaExamplesGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b || !open) return;
    const i = Number(b.dataset.pick);
    if (open.picked.has(i)) open.picked.delete(i); else open.picked.add(i);
    draw();
  });
  $('ideaExamplesMark').addEventListener('click', () => {
    if (open) shut([...open.picked].sort((a, b) => a - b).map(i => open.srcs[i]));
  });
  $('ideaExamplesLater').addEventListener('click', () => shut([]));
  $('ideaExamplesClose').addEventListener('click', () => shut([]));
  overlay.addEventListener('click', (e) => { if (e.target === overlay) shut([]); });
};
