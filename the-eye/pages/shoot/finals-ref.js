// Send finals to Ref? (round 2, connect/18). Right after final images are
// added to a shoot, in the suite, a sheet shows the new ones in a grid of
// three, none picked; tapping picks one (Ref's blue ring and a tick). TAGS
// under them go with everything sent (components/finals-tags.js); + Tag
// adds your own. SEND N TO REF passes the picked finals on: a 'finals-ref'
// link in df-links with their pictures and the tags, which Ref brings in as
// its own photos the next time it opens (ref/data/finals-in.js). The sheet
// stays open for the next batch, with its own tags (Starky, 23 Dec: "some of
// them might go in different categories"): the ones sent are marked SENT, and
// it closes when all have gone, or with DONE (NOT NOW before any went). The
// shoot's More keeps Send finals to Ref (all its finals) for later; after a
// send from there too, New profile picture? follows. Nothing is sent without
// picking.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addFinalsToRef = function addFinalsToRef(ed) {
  Object.assign(ed, { offerFinalsToRef });
  const D = () => ed.refApi;
  const $ = id => document.getElementById(id);
  const overlay = $('finalsRefOverlay');
  const TICK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="5 12.5 10 17 19 7"/></svg>';
  const PLUS = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
  // { shootId, title, images, picked and sent: Sets of indexes, start: the tags
  // each batch starts with, tags, typing, then }
  let open = null;

  const here = () => !!(D() && D().inSuite() && window.DFConnect);
  const shootOf = id => ed.state.shoots.find(s => s.id === id);

  // The sheet, for these finals of the shoot ([{ src }]). then, if given,
  // runs once it's closed (or at once when it doesn't open), with how many went.
  function offerFinalsToRef(shootId, images, then) {
    const after = typeof then === 'function' ? then : () => {};
    if (!here() || !images || !images.length) { after(0); return; }
    if (ed.shootPageOpenOn(shootId)) ed.saveShootNow(); // the people and kind as they are now
    const s = shootOf(shootId);
    if (!s || ed.isVideoCategory(s.category)) { after(0); return; }
    const start = ed.finalsTags(s);
    open = { shootId, title: s.title || ed.shootDisplayName(s), images, picked: new Set(), sent: new Set(), start, tags: start, typing: false, then: after };
    $('finalsRefPair').innerHTML = window.DFConnect.pairHtml('the-eye', 'ref');
    draw();
    overlay.hidden = false;
  }

  function draw() {
    const { picked, sent, images } = open;
    const n = picked.size;
    $('finalsRefLine').textContent = ed.finalsLine(n, images.length, sent.size);
    $('finalsRefGrid').innerHTML = images.map((img, i) => (sent.has(i)
      ? `<button type="button" class="finals-ref-pick" disabled aria-label="Final ${i + 1}, sent to Ref"><img src="${img.src}" alt="" /><span class="finals-ref-sent">Sent</span></button>`
      : `<button type="button" class="finals-ref-pick" role="checkbox" aria-checked="${picked.has(i)}" aria-label="Final ${i + 1}" data-pick="${i}">
      <img src="${img.src}" alt="" /><span class="finals-ref-tick">${picked.has(i) ? TICK : ''}</span></button>`)).join('');
    drawTags();
    $('finalsRefSend').textContent = ed.sendFinalsWords(n);
    $('finalsRefSend').disabled = !n;
    $('finalsRefLater').textContent = ed.finalsLaterWords(sent.size);
  }
  function drawTags() {
    $('finalsRefTags').innerHTML = open.tags.map((t, i) => `<button type="button" class="finals-ref-tag" aria-pressed="${t.on}" data-tag="${i}">${ed.escapeHtml(t.name)}</button>`).join('')
      + (open.typing ? '<input type="text" class="finals-ref-new" id="finalsRefNew" maxlength="40" placeholder="New tag" aria-label="New tag" autocomplete="off" enterkeyhint="done" />'
        : `<button type="button" class="finals-ref-tag finals-ref-add" data-add-tag>${PLUS}Tag</button>`);
    if (open.typing) $('finalsRefNew').focus();
  }
  function addTyped(input) {
    open.tags = ed.withTag(open.tags, input.value);
    open.typing = false;
    drawTags();
  }

  function shut() {
    if (!open) return;
    const { then, sent } = open;
    overlay.hidden = true;
    $('finalsRefGrid').innerHTML = '';
    open = null;
    // Said once, on closing: a toast in between would sit over the tags.
    if (sent.size) ed.showToast(`${sent.size} going to Ref. They come in when Ref opens.`);
    then(sent.size);
  }
  // The picked finals as pictures for the link: the bytes The Eye keeps.
  async function picturesOf(list, title) {
    return Promise.all(list.map(async (img, i) => {
      const blob = await (await fetch(img.src)).blob();
      return { type: blob.type || 'image/jpeg', bytes: await blob.arrayBuffer(), name: `${title || 'Final'} ${i + 1}` };
    }));
  }
  async function send() {
    const sheet = open;
    const { shootId, title, images, sent } = sheet;
    const batch = [...sheet.picked].sort((a, b) => a - b);
    const list = batch.map(i => images[i]);
    const tags = ed.tagsOn(sheet.tags);
    // Marked sent straight away, so a second tap can't send them twice; the
    // next batch starts with none picked and its own tags.
    batch.forEach(i => sent.add(i));
    sheet.picked = new Set();
    sheet.tags = ed.nextBatchTags(sheet.start, sheet.tags);
    draw();
    try {
      const photos = await picturesOf(list, title);
      await D().saveLink({ fromApp: 'the-eye', fromId: shootId, toApp: 'ref', toId: '', type: 'finals-ref', title, count: photos.length, tags, importedAt: null }, { photos });
    } catch (e) {
      console.error(e);
      ed.showToast("The finals couldn't be sent to Ref");
      batch.forEach(i => sent.delete(i)); // there to try again
      if (open === sheet) draw();
      return;
    }
    if (open === sheet && sent.size === images.length) shut(); // all gone
  }

  $('finalsRefGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    const i = Number(b.dataset.pick);
    if (open.picked.has(i)) open.picked.delete(i); else open.picked.add(i);
    draw();
  });
  $('finalsRefTags').addEventListener('click', (e) => {
    const t = e.target.closest('[data-tag]');
    if (t) { const i = Number(t.dataset.tag); open.tags = open.tags.map((x, k) => (k === i ? { ...x, on: !x.on } : x)); drawTags(); return; }
    if (e.target.closest('[data-add-tag]')) { open.typing = true; drawTags(); }
  });
  $('finalsRefTags').addEventListener('keydown', (e) => {
    if (e.target.id === 'finalsRefNew' && e.key === 'Enter') { e.preventDefault(); addTyped(e.target); }
  });
  $('finalsRefTags').addEventListener('focusout', (e) => { if (e.target.id === 'finalsRefNew' && open) setTimeout(() => { if (open && open.typing) addTyped(e.target); }, 0); });
  $('finalsRefLater').addEventListener('click', () => shut());
  $('finalsRefClose').addEventListener('click', () => shut());
  $('finalsRefSend').addEventListener('click', () => { if (open && open.picked.size) send(); });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) shut(); });

  // The shoot's More: Send finals to Ref, for all its finals, when it has some.
  const item = $('shootMoreFinalsRefBtn');
  const divider = $('shootMoreFinalsRefDivider');
  $('shootBandMore').addEventListener('click', () => {
    item.hidden = divider.hidden = true;
    const id = ed.currentShootId;
    if (!here() || !id || ed.isVideoCategory($('shootCategory').value)) return;
    ed.idbGetImages(ed.finalImagesKey(id)).then((imgs) => { if (imgs.length && id === ed.currentShootId) item.hidden = divider.hidden = false; }).catch(() => {});
  });
  item.addEventListener('click', () => {
    $('shootMoreOverlay').hidden = true;
    const id = ed.currentShootId;
    ed.idbGetImages(ed.finalImagesKey(id)).then(imgs => offerFinalsToRef(id, imgs, n => { if (n) ed.offerProfilePhotos(id, imgs); })).catch(() => {});
  });
};
