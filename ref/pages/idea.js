// One idea (Starky, 10 Dec): its name in the band, what kind it is
// (Technique, Prop or Concept: tap to set, tap again to clear), a note, the
// photos that inspire it, from the phone (into the library and tagged, or
// just this idea), the shoots in The Eye it was tried on and the finals there
// that show it, and START A BOARD, a mood board made of its photos. Who it's
// for, someone you know, dream of or just met: components/idea-dream.js.
import * as db from '../data/db.js';
import { photoById, thumbUrl } from '../data/library.js';
import { KINDS, cleanIdea, withPhotos, withoutPhoto, withBoard, ownShoot, triedOn, finalsKey, examplesOf } from '../data/ideas.js';
import { shootOff } from '../data/shoot-off.js';
import { readEyePhotos, wholeList } from '../data/eye-faces.js';
import { paginate } from '../data/templates.js';
import { withNewFonts } from '../data/board-fonts.js';
import { pickFiles } from '../data/photos.js';
import { bringIn } from '../components/bring-in.js';
import { fileSheet } from '../components/filing.js';
import { withTextDefaults } from '../components/textsize.js';
import { choiceSheet, promptSheet } from '../components/dialogs.js';
import { toast } from '../components/toast.js';
import { ICONS } from '../components/icons.js';
import { esc, shortDate, debounce } from '../components/util.js';
import { shortBandHtml } from '../components/band.js';
import { watchTopEdge } from '../components/top-edge.js';
import { openViewer } from './viewer.js';
import { defaultShape } from './options.js';
import { eyeShoots, deleteIdea } from './ideas.js';
import { wireDream } from '../components/idea-dream.js';

const SMALL_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="7" y1="7" x2="17" y2="17"/><line x1="17" y1="7" x2="7" y2="17"/></svg>';

export async function ideaScreen(view, id) {
  const found = await db.getIdea(id);
  if (!found) { location.hash = '#/ideas'; return; }
  let idea = cleanIdea(found);
  const { shoots, name } = eyeShoots();
  const tried = triedOn(idea.id, shoots, name);
  const boardNames = new Map((await db.listBoards()).map((b) => [b.id, b.name]));
  // Its own shoot in The Eye, or that it's on its way there.
  const shootLine = () => {
    const d = window.DFData;
    if (!d || !d.inSuite()) return '';
    const s = ownShoot(idea, shoots);
    if (s) return `<p class="idea-boards idea-shoot">Its shoot in The Eye: <a href="${esc(d.notebookUrl('the-eye', { shoot: s.id }))}">${esc(name(s))}</a>${shootOff(s) ? ` <span class="flag flag-off">${shootOff(s)}</span>` : ''}</p>`;
    const had = idea.shootId || (d.eyeState()?.ideaShoots || []).includes(idea.id);
    return idea.putAway || had || tried.length ? '' : '<p class="idea-boards idea-shoot">It becomes an Idea shoot in The Eye the next time you open it.</p>';
  };
  // Onto the idea as it's kept now: sync may have changed it since it was drawn.
  const save = async (fields) => { idea = cleanIdea(await db.saveIdea({ ...idea, ...await db.getIdea(id), ...fields })); return idea; };

  const draw = () => {
    const photos = idea.photoIds.map(photoById).filter(Boolean);
    const boards = idea.boardIds.filter((b) => boardNames.has(b));
    view.innerHTML = `
      <div class="screen has-band">
        <div class="scroll idea-page">
          ${shortBandHtml({ name: idea.name, back: '#/ideas', backLabel: 'Ideas', more: `More for ${idea.name}` })}
          ${idea.putAway ? '<p class="note idea-away-note">Put away: The Eye doesn\'t show it. Bring it back from the menu.</p>' : ''}
          <div class="idea-kinds" role="group" aria-label="What kind of idea">
            ${KINDS.map((k) => `<button type="button" class="idea-kind" data-kind="${k.key}" aria-pressed="${idea.kind === k.key}">${k.name}</button>`).join('')}
          </div>
          <label class="idea-note-wrap"><span class="idea-label">Note</span>
            <textarea class="idea-note" rows="3" placeholder="What it is, how you'd do it">${esc(idea.note)}</textarea>
          </label>
          <div class="idea-dream-box" data-dream-box></div>
          <div class="list-head"><h2>Photos <span>${photos.length}</span></h2><button type="button" class="list-act" data-add-photos>${ICONS.plus}Photos</button></div>
          <div class="list-rule"></div>
          ${photos.length ? `<div class="idea-photos">${photos.map((p, n) => `
            <div class="idea-photo"><button type="button" class="idea-photo-open" data-open="${n}" aria-label="Open photo ${n + 1}"><img src="${thumbUrl(p)}" alt="" loading="lazy" /></button>
            <button type="button" class="idea-photo-off" data-off="${esc(p.id)}" aria-label="Take photo ${n + 1} off this idea">${SMALL_X}</button></div>`).join('')}</div>`
          : '<p class="note">Add the photos that inspire it, from your phone.</p>'}
          <div class="big-btn-row idea-board">
            <button type="button" class="big-btn big-btn-line" data-start-board ${photos.length ? '' : 'disabled'}><span class="big-btn-plus" aria-hidden="true">${ICONS.plus}</span><span class="big-btn-words"><b>Start a board</b><span>a mood board of these photos</span></span></button>
          </div>
          ${boards.length ? `<p class="idea-boards">Boards from it: ${boards.map((b) => `<a href="#/board/${encodeURIComponent(b)}">${esc(boardNames.get(b))}</a>`).join(', ')}</p>` : ''}
          ${shootLine()}
          <div class="list-head"><h2>Tried <span>${tried.length}</span></h2></div>
          <div class="list-rule"></div>
          ${tried.length ? `<ul class="idea-tried">${tried.map((t) => `<li><span class="idea-tried-row"><span>${esc(t.name)}</span><span class="idea-when">${esc(t.at ? shortDate(t.at) : '')}</span></span>${t.how ? `<span class="idea-how">${esc(t.how)}</span>` : ''}</li>`).join('')}</ul>`
          : '<p class="note">Not tried yet. In The Eye, add it to a shot list, or tap Tried it in Shoot mode.</p>'}
          <div class="idea-examples" data-examples></div>
        </div>
      </div>`;
    watchTopEdge(view);
    wire(photos);
    showExamples();
  };

  // The finals marked as showing it, read from The Eye's own database.
  async function showExamples() {
    if (!tried.length) return;
    const got = await readEyePhotos(tried.map((t) => finalsKey(t.shootId)), undefined, wholeList);
    const byShoot = {};
    for (const t of tried) if (got.has(finalsKey(t.shootId))) byShoot[t.shootId] = got.get(finalsKey(t.shootId));
    const ex = examplesOf(idea.id, byShoot);
    const box = view.querySelector('[data-examples]');
    if (!box || !ex.length) return;
    box.innerHTML = `<div class="list-head"><h2>Examples <span>${ex.length}</span></h2></div><div class="list-rule"></div>
      <div class="idea-photos">${ex.map((e) => `<div class="idea-photo"><img src="${esc(e.src)}" alt="" loading="lazy" /></div>`).join('')}</div>`;
  }

  function wire(photos) {
    view.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', async () => {
      await save({ kind: idea.kind === b.dataset.kind ? '' : b.dataset.kind });
      view.querySelectorAll('[data-kind]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.kind === idea.kind)));
    }));
    const note = view.querySelector('.idea-note');
    const keep = debounce(() => { save({ note: note.value }).catch(console.error); }, 600);
    note.addEventListener('input', keep);
    note.addEventListener('blur', () => { if (note.value !== idea.note) save({ note: note.value }).catch(console.error); });
    view.querySelector('[data-add-photos]').addEventListener('click', () => { addPhotos().catch(console.error); });
    wireDream(view.querySelector('[data-dream-box]'), () => idea, save, () => { if (location.hash === `#/idea/${encodeURIComponent(id)}`) draw(); });
    view.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
      openViewer(photos.map((p) => p.id), Number(b.dataset.open), () => draw());
    }));
    view.querySelectorAll('[data-off]').forEach((b) => b.addEventListener('click', async () => {
      await save(withoutPhoto(idea, b.dataset.off));
      draw();
    }));
    view.querySelector('[data-start-board]').addEventListener('click', () => { startBoard(photos).catch(console.error); });
    view.querySelector('[data-band-more]').addEventListener('click', () => { more().catch(console.error); });
  }

  // + PHOTOS, as a board's: into your library (then tag them), or just this idea.
  async function addPhotos() {
    const files = await pickFiles(); // straight from the tap, or iOS blocks it
    if (!files.length) return;
    const many = files.length === 1 ? 'this photo' : `these ${files.length} photos`;
    const where = await choiceSheet({ title: `Where should ${many} go?`, options: [
      { key: 'library', label: 'Add to your library', detail: 'Tag them, and use them on any board' },
      { key: 'idea', label: 'Just this idea', detail: 'Only on this idea, not in your library' },
    ] });
    if (!where) return;
    const mine = where === 'idea';
    const r = await bringIn(files, { say: false, ...(mine ? { extra: { ideaOnly: idea.id } } : {}) });
    const ids = r.photos.map((p) => p.id);
    await save(withPhotos(idea, ids));
    draw();
    const n = ids.length;
    toast([`${n} ${n === 1 ? 'photo' : 'photos'} added`, r.failed.length ? `${r.failed.length} could not be read` : ''].filter(Boolean).join(', '));
    if (!mine && n) await fileSheet(ids, { title: n === 1 ? 'Tag the new photo' : `Tag the ${n} new photos`, preview: true });
  }

  // A mood board of its photos, four to a page, named for the idea; then it opens.
  async function startBoard(photos) {
    if (!photos.length) return;
    const shape = defaultShape();
    const pages = paginate(shape, 'four', photos.map((p) => p.id)).map((p) => withTextDefaults({ ...p, images: p.images.map((x) => (x ? { id: x } : null)) }));
    const b = await db.saveBoard(withNewFonts({ name: idea.name, shape, style: 'four', pages, fromIdea: idea.id }));
    await save(withBoard(idea, b.id));
    location.hash = `#/board/${encodeURIComponent(b.id)}`;
  }

  async function more() {
    const key = await choiceSheet({ title: idea.name, options: [
      { key: 'rename', label: 'Rename' },
      idea.putAway ? { key: 'back', label: 'Bring back', detail: 'Into the ideas to try' } : { key: 'away', label: 'Put away', detail: 'Kept, but not shown in The Eye' },
      { key: 'delete', label: 'Delete', danger: true },
    ] });
    if (key === 'rename') {
      const n = await promptSheet({ title: 'Rename idea', value: idea.name });
      if (n) { await save({ name: n }); draw(); }
    } else if (key === 'away' || key === 'back') { await save({ putAway: key === 'away' }); draw(); }
    else if (key === 'delete') await deleteIdea(idea, () => { location.hash = '#/ideas'; });
  }

  draw();
}
