// New profile picture? (Starky, 2 Dec and 23 Dec). Each time final images are
// added, once Send finals to Ref? is done with (or straight away outside the
// suite), and after sending from the shoot's More, a sheet asks about
// everyone on the shoot, one or several: their names as chips (the first picked), the finals under them.
// Tapping a final opens the usual crop (talent's 4:5); its Save puts the
// photo on that person on every shoot they're on (components/profile-photos.js)
// and moves to the next person. NOT NOW / DONE closes it. Nothing changes
// without a crop. Then (then), the next question, if any: the examples
// of the shoot's ideas (pages/shoot/idea-examples.js).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addShootProfilePhotos = function addShootProfilePhotos(ed) {
  Object.assign(ed, { offerProfilePhotos });
  const $ = id => document.getElementById(id);
  const overlay = $('profilePhotosOverlay');
  const TICK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="5 12.5 10 17 19 7"/></svg>';
  let open = null; // { shootId, images, people, at: index of the person picked, done: Set of ids, then }
  let openedAt = 0; // when the sheet last opened (performance.now())

  // The sheet, for these finals of the shoot ([{ src }]).
  function offerProfilePhotos(shootId, images, then) {
    const after = typeof then === 'function' ? then : () => {};
    if (!images || !images.length) { after(); return; }
    if (ed.shootPageOpenOn(shootId)) ed.saveShootNow(); // the people as they are now
    const s = ed.state.shoots.find(x => x.id === shootId);
    if (!s || ed.isVideoCategory(s.category)) { after(); return; }
    const people = ed.peopleToAsk(s.talents);
    if (!people.length) { after(); return; }
    open = { shootId, images, people, at: 0, done: new Set(), then: after };
    draw();
    openedAt = performance.now();
    overlay.hidden = false;
  }

  function draw() {
    const { people, at, done, images } = open;
    $('profilePhotosPeople').innerHTML = people.map((p, i) => `<button type="button" class="finals-ref-tag profile-photos-person" aria-pressed="${i === at}" data-person="${i}">${p.photo ? `<img src="${p.photo}" alt="" />` : ''}${ed.escapeHtml(p.name)}${done.has(p.id) ? TICK : ''}</button>`).join('');
    $('profilePhotosLine').textContent = ed.profileLine(people[at].name);
    $('profilePhotosGrid').innerHTML = images.map((img, i) => `<button type="button" class="finals-ref-pick" aria-label="Final ${i + 1}" data-final="${i}"><img src="${img.src}" alt="" /></button>`).join('');
    $('profilePhotosDone').textContent = ed.profileDoneWords(done.size);
  }

  function shut() {
    if (!open) return;
    const { then } = open;
    overlay.hidden = true;
    $('profilePhotosGrid').innerHTML = '';
    open = null;
    then();
  }

  // The cropped photo onto the picked person, here and on their other shoots.
  function usePhoto(person, photo) {
    if (!open) return;
    const { shootId } = open;
    const { shoots, keys } = ed.withPersonPhoto(ed.state.shoots, shootId, person.id, photo);
    if (!keys.length) return;
    ed.state.shoots = shoots;
    keys.forEach(k => ed.savePhotoToIdb(ed.talentPhotoKey(k.shootId, k.talentId), photo).catch(ed.noteStorageFull));
    // The open shoot's people are the form's: they change with it, and are
    // saved together, like the talent popup's Save (pages/shoot/talent-popup.js).
    if (ed.shootPageOpenOn(shootId)) {
      const mine = shoots.find(s => s.id === shootId).talents;
      ed.currentTalents = ed.currentTalents.map(t => mine.find(m => m && t && m.id === t.id) || t);
      ed.renderTalents();
      clearTimeout(ed.shootSaveTimer);
      if (!ed.autosaveShoot()) ed.saveState();
    } else ed.saveState();
    ed.renderAll();
    person.photo = photo;
    open.done.add(person.id);
    ed.showToast(`${person.name}'s photo is updated.`);
    const next = open.people.findIndex(p => !open.done.has(p.id));
    if (next === -1) { shut(); return; }
    open.at = next;
    draw();
  }

  // Send to Ref sits where Not now is here, so the second tap of a double tap
  // on it would close the question before it's been seen: for its first
  // moment the sheet takes no taps (as the app's confirm does, components/confirm.js).
  overlay.addEventListener('click', (e) => { if (performance.now() - openedAt < 400) e.stopPropagation(); }, true);
  $('profilePhotosPeople').addEventListener('click', (e) => {
    const b = e.target.closest('[data-person]');
    if (!b || !open) return;
    open.at = Number(b.dataset.person);
    draw();
  });
  $('profilePhotosGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-final]');
    if (!b || !open) return;
    const person = open.people[open.at];
    ed.openProjectPhotoCrop(open.images[Number(b.dataset.final)].src, 'talent', photo => usePhoto(person, photo));
  });
  $('profilePhotosDone').addEventListener('click', shut);
  $('profilePhotosClose').addEventListener('click', shut);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) shut(); });
};
