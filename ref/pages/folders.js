// Tags: Incoming, Favorites and All photos, then your own tags, then the
// tags that came with your references (Starky, 23 Dec), then what
// Ref found in the photos (Starky, 21 Nov), each with its newest photo and
// how many it holds, on one page that scrolls. Add photos brings some in
// from the phone without opening a tag first. Each part folds shut with a
// tap on its heading, and stays so on this phone (Starky, 7 Dec: data/folds.js).
import { lib, thumbUrl, photosIn, folderById, sortList } from '../data/library.js';
import { isReference } from '../data/sync-shape.js';
import { foundTags } from '../data/found-tags.js';
import { pickFiles } from '../data/photos.js';
import { newFolder } from '../components/filing.js';
import { bringIn, addedWords } from '../components/bring-in.js';
import { toast } from '../components/toast.js';
import { currentGuide, moveGuide } from '../components/guide-note.js';
import { afterImport } from '../data/first-guide.js';
import { ICONS } from '../components/icons.js';
import { esc } from '../components/util.js';
import { bandHtml } from '../components/band.js';
import { readFolds, toggleFold } from '../data/folds.js';
import { watchTopEdge } from '../components/top-edge.js';

const CHEVRON = '<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 5 16 12 9 19"/></svg>';
const FOLD_CHEV = '<svg class="fold-chev" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 5 16 12 9 19"/></svg>';
const SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><line x1="16" y1="16" x2="20.5" y2="20.5"/></svg>';

export function foldersScreen(view) {
  const row = (f, cls = '') => {
    const list = sortList(photosIn(f.id), 'newest');
    return `
      <a class="tag-row ${cls}" href="#/folder/${encodeURIComponent(f.id)}" data-t data-name="${esc(f.name.toLowerCase())}">
        <span class="tag-thumb">${list[0] ? `<img src="${thumbUrl(list[0])}" alt="" loading="lazy" />` : ''}</span>
        <span class="tag-name">${esc(f.name)}</span>
        <span class="tag-count" aria-label="${list.length} ${list.length === 1 ? 'photo' : 'photos'}">${list.length.toLocaleString()}</span>
        ${CHEVRON}
      </a>`;
  };
  const found = foundTags(lib.photos);
  const mine = lib.folders.filter((f) => !isReference(f));
  const refs = lib.folders.filter(isReference);
  const folds = readFolds();
  // A part's heading, as the switch that folds it, and its rows under it.
  const head = (key, name, n) => `<h2><button type="button" class="fold-head" data-fold="${key}" aria-expanded="${!folds.includes(key)}">${name} <span>${n}</span>${FOLD_CHEV}</button></h2>`;
  const body = (key, rows) => `<div class="fold-body${folds.includes(key) ? ' is-folded' : ''}" data-fold-body="${key}">${rows}</div>`;
  view.innerHTML = `
    <div class="screen has-band">
      <div class="scroll tag-rows">
        ${bandHtml({ title: 'Tags', place: 'Ref' })}
        ${lib.folders.length + found.length > 8 ? `<label class="find-box">${SEARCH}<input class="find" type="search" placeholder="Find a tag" autocomplete="off" /></label>` : ''}
        <div class="list-head tag-photos-head">${head('photos', 'Your photos', lib.photos.length.toLocaleString())}<button type="button" class="list-act" data-add>${ICONS.plus}Add photos</button></div>
        <div class="list-rule tag-top"></div>
        ${body('photos', row(folderById('incoming'), 'special') + row(folderById('favorites'), 'special') + row(folderById('all'), 'special'))}
        <div class="list-head tag-mine-head" data-mine>${head('mine', 'Your tags', mine.length)}<button type="button" class="list-act" data-new>${ICONS.plus}New tag</button></div>
        <div class="list-rule" data-mine></div>
        ${body('mine', mine.map((f) => row(f, 'mine')).join(''))}
        ${refs.length ? `<div class="list-head tag-refs-head" data-refs>${head('refs', 'From your references', refs.length)}</div>
        <div class="list-rule" data-refs></div>
        ${body('refs', refs.map((f) => row(f, 'refs')).join(''))}` : ''}
        ${found.length ? `<div class="list-head tag-found-head" data-found>${head('found', 'Found in your photos', found.length)}</div>
        <div class="list-rule" data-found></div>
        ${body('found', found.map((f) => row(f, 'found')).join(''))}` : ''}
      </div>
    </div>`;
  watchTopEdge(view);
  const rows = [...view.querySelectorAll('[data-t]')];
  const make = async () => { if (await newFolder()) foldersScreen(view); };
  view.querySelector('[data-new]')?.addEventListener('click', make);
  // Straight from the tap, or iOS blocks the picker.
  view.querySelector('[data-add]')?.addEventListener('click', () => pickFiles().then(async (files) => {
    if (!files.length) return;
    const r = await bringIn(files, { say: false });
    moveGuide(afterImport(currentGuide(), r.photos.length));
    if (location.hash === '#/folders') foldersScreen(view);
    toast(addedWords(r), r.photos.length ? { action: { label: 'See them', run: () => { location.hash = '#/folder/incoming'; } } } : {});
  }));
  // A tap on a part's heading folds it shut, or opens it again.
  view.querySelectorAll('[data-fold]').forEach((b) => b.addEventListener('click', () => {
    const shut = toggleFold(b.dataset.fold).includes(b.dataset.fold);
    b.setAttribute('aria-expanded', String(!shut));
    view.querySelector(`[data-fold-body="${b.dataset.fold}"]`).classList.toggle('is-folded', shut);
  }));
  // Finding shows only the tags that match, folded parts too.
  view.querySelector('.find')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    view.querySelector('.tag-rows').classList.toggle('finding', !!q);
    rows.forEach((r) => { r.hidden = !!q && !r.dataset.name.includes(q); });
  });
}
