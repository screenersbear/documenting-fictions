// IDEAS beside + Add shot (Starky, 10 Dec): a look at the ideas kept in
// Ref (data/ref-ideas.js), each with its first photos, its kind and its
// note, the ones that fit this shoot's tags first (components/idea-fit.js). ADD TO SHOT LIST puts it on this shoot's list as a shot marked as
// coming from it (components/idea-shots.js); then, if it has photos, the
// app asks whether they go on the mood board too, each as its own image.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addIdeasSheet = function addIdeasSheet(ed) {
  Object.assign(ed, { ideaCardHtml, addIdeaPhotosToBoard });
  const $ = id => document.getElementById(id);
  const overlay = $('ideasSheetOverlay');
  let open = null; // { ideas, thumbs: Map photo id -> address }

  // One idea as a card: up to four photos, its name and kind, the shoot's
  // tags it fits, its note.
  function ideaCardHtml(idea, thumbs, action) {
    const pics = idea.photoIds.slice(0, 4).map(id => thumbs.get(id)).filter(Boolean);
    const kind = ed.ideaKindName(idea.kind);
    return `<div class="ideas-sheet-card">
      ${pics.length ? `<div class="ideas-sheet-strip">${pics.map(src => `<img src="${src}" alt="" />`).join('')}</div>` : ''}
      <p class="ideas-sheet-name">${ed.escapeHtml(idea.name)}${kind ? ` <span class="ideas-sheet-kind">${kind}</span>` : ''}</p>
      ${idea.fits && idea.fits.length ? `<p class="ideas-sheet-fits">${ed.escapeHtml(ed.fitsWords(idea.fits))}</p>` : ''}
      ${idea.note ? `<p class="ideas-sheet-note">${ed.escapeHtml(idea.note)}</p>` : ''}
      ${action}
    </div>`;
  }

  async function openSheet() {
    // The tags as the page holds them now, saved or not.
    const ideas = ed.ideasByTags(await ed.refIdeas(), ed.shootTagNames(ed.gatherShootFormData()));
    const thumbs = await ed.refIdeaPictures([...new Set(ideas.flatMap(i => i.photoIds.slice(0, 4)))]);
    open = { ideas, thumbs };
    draw();
    overlay.hidden = false;
  }

  function draw() {
    const { ideas, thumbs } = open;
    const fit = ideas.some(i => i.fits.length);
    $('ideasSheetLine').textContent = ideas.length
      ? `${fit ? "The ones that fit this shoot's tags come first. " : ''}Tap Add to put one on this shot list.`
      : "No ideas yet. Keep the shots you want to try in Ref's Ideas, and they show up here.";
    $('ideasSheetList').innerHTML = ideas.map((idea) => {
      const on = ed.currentShotList.some(s => s && s.ideaId === idea.id);
      const action = on
        ? '<p class="ideas-sheet-on">On the shot list</p>'
        : `<button type="button" class="finals-ref-tag ideas-sheet-add" data-add-idea="${ed.escapeHtml(idea.id)}">Add to shot list</button>`;
      return ideaCardHtml(idea, thumbs, action);
    }).join('');
  }

  function shut() {
    overlay.hidden = true;
    $('ideasSheetList').innerHTML = '';
    open = null;
  }

  // The idea's photos onto this shoot's mood board, each as its own image
  // with the idea's name as its caption, made smaller like the board's own.
  async function addIdeaPhotosToBoard(shootId, idea) {
    const blobs = await ed.refIdeaPictures(idea.photoIds, true);
    const srcs = await Promise.all([...blobs.values()].map(b => ed.resizeImageFile(b, 1280, 0.72)));
    if (!srcs.length) return 0;
    const existing = await ed.idbGetImages(shootId);
    await ed.idbSetImages(shootId, existing.concat(srcs.map(src => ({ src, caption: idea.name }))));
    if (ed.currentShootId === shootId && !ed.shootModalOverlay.hidden) {
      ed.shootHasImages = true;
      ed.scheduleShootAutosave();
      ed.renderMoodboard();
    }
    ed.onShootImagesChanged(shootId, { board: true });
    return srcs.length;
  }

  async function add(id) {
    const idea = open && open.ideas.find(i => i.id === id);
    if (!idea) return;
    const r = ed.withIdeaShot(ed.currentShotList, idea);
    if (!r.added) return;
    ed.currentShotList = r.list;
    ed.renderShotList();
    ed.scheduleShootAutosave();
    draw();
    const n = idea.photoIds.length;
    if (!n) { ed.showToast(`${idea.name} is on the shot list`); return; }
    const shootId = ed.currentShootId;
    overlay.hidden = true; // the question on its own, then back to the ideas
    const yes = await ed.askConfirm({
      title: 'Add its photos to the mood board?',
      text: `${n === 1 ? 'The photo' : `The ${n} photos`} from ${idea.name} go on this shoot's mood board, each as its own image.`,
      confirmLabel: n === 1 ? 'Add photo' : 'Add photos',
      cancelLabel: 'Not now',
    });
    if (open) overlay.hidden = false;
    if (!yes) return;
    const added = await addIdeaPhotosToBoard(shootId, idea).catch((e) => { ed.noteStorageFull(e); return 0; });
    ed.showToast(added ? `${added} ${added === 1 ? 'photo' : 'photos'} added to the mood board` : "Those photos couldn't be read");
  }

  $('shotIdeasBtn').addEventListener('click', () => { openSheet().catch(console.error); });
  $('ideasSheetList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-add-idea]');
    if (b) add(b.dataset.addIdea).catch(console.error);
  });
  $('ideasSheetClose').addEventListener('click', shut);
  $('ideasSheetDone').addEventListener('click', shut);
};
