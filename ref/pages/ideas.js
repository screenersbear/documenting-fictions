// Ideas (Starky, 10 Dec): shots he wants to try, a technique, a prop or a
// concept, each with the photos that inspire it. A card each: its first
// photos in a strip, its name, its kind as a flag, how many photos and the
// shoots in The Eye it was tried on. NEW IDEA at the top, then Still to
// try, then Tried (on a shoot in The Eye, Starky 18 Dec); the ones put away
// wait at the foot. The Eye shows the ones to try while making a shot list
// and in Shoot mode (the-eye/data/ref-ideas.js).
import * as db from '../data/db.js';
import { photoById, thumbUrl } from '../data/library.js';
import { ideaLists, kindName, newIdea, ownShoot, splitTried, triedOn } from '../data/ideas.js';
import { shootOff } from '../data/shoot-off.js';
import { readDream, whoFor, forLine, keepDreamIdeas } from '../data/dream-ideas.js';
import { remember, undoLast } from '../components/undo.js';
import { choiceSheet, confirmSheet, promptSheet } from '../components/dialogs.js';
import { toast } from '../components/toast.js';
import { ICONS } from '../components/icons.js';
import { esc } from '../components/util.js';
import { bandHtml } from '../components/band.js';
import { watchTopEdge } from '../components/top-edge.js';

// The Eye's shoots and how it names one, inside Documenting Fictions (none outside it).
export function eyeShoots() {
  const d = window.DFData;
  const state = d && d.eyeState ? d.eyeState() : null;
  return { shoots: state && Array.isArray(state.shoots) ? state.shoots : [], name: (s) => (d ? d.eyeShootName(s, 'title') : '') };
}

// Asks for a name, saves the new idea and opens it.
export async function startIdea() {
  const name = await promptSheet({ title: 'New idea', label: 'What do you want to try?', placeholder: 'A shot, a light, a prop', confirmLabel: 'Add' });
  if (!name) return null;
  const i = await db.saveIdea(newIdea(name));
  location.hash = `#/idea/${encodeURIComponent(i.id)}`;
  return i;
}

export async function ideasScreen(view) {
  const { out, away } = ideaLists(await db.listIdeas());
  const { shoots, name } = eyeShoots();
  const dream = readDream(localStorage); // who each is for (Rounds' Dream list)
  keepDreamIdeas(localStorage, [...out, ...away]);
  const { toTry, tried } = splitTried(out, shoots);
  const card = (i) => {
    const forWho = forLine(whoFor(i, dream));
    const photos = i.photoIds.map(photoById).filter(Boolean);
    const href = `#/idea/${encodeURIComponent(i.id)}`;
    const tried = triedOn(i.id, shoots, name).length;
    const meta = [`${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}`, tried ? `Tried on ${tried} ${tried === 1 ? 'shoot' : 'shoots'}` : ''].filter(Boolean).join(' · ');
    const off = shootOff(ownShoot(i, shoots)); // its shoot in The Eye, postponed or canceled there
    const strip = photos.slice(0, 3).map((p) => `<img src="${thumbUrl(p)}" alt="" loading="lazy" />`).join('');
    return `
      <div class="idea-card${i.putAway ? ' is-away' : ''}" data-i>
        <a class="idea-strip n${Math.min(photos.length, 3)}" href="${href}" aria-label="Open ${esc(i.name)}">${strip || `<span class="idea-blank">${esc(i.name)}</span>`}</a>
        <div class="card-info">
          <a class="card-words" href="${href}">
            <span class="card-name">${esc(i.name)}</span>
            ${forWho ? `<span class="card-for">${esc(forWho)}</span>` : ''}
            <span class="card-meta">${esc(meta)}</span>
            ${i.kind || off ? `<span class="flags">${i.kind ? `<span class="flag">${esc(kindName(i.kind))}</span>` : ''}${off ? `<span class="flag flag-off">Shoot ${off.toLowerCase()}</span>` : ''}</span>` : ''}
          </a>
          <button type="button" class="icon-btn card-more" data-more="${esc(i.id)}" aria-label="More for ${esc(i.name)}">${ICONS.more}</button>
        </div>
      </div>`;
  };
  view.innerHTML = `
    <div class="screen has-band">
      <div class="scroll">
        ${bandHtml({ title: 'Ideas', place: 'Ref' })}
        <div class="big-btn-row ideas-adds">
          <button type="button" class="big-btn big-btn-book" data-new-idea><span class="big-btn-plus" aria-hidden="true">${ICONS.plus}</span><span class="big-btn-words"><b>New idea</b><span>a shot you want to try</span></span></button>
        </div>
        <div class="list-head ideas-to-try-head"><h2>Still to try <span>${toTry.length}</span></h2></div>
        <div class="list-rule"></div>
        <div class="idea-cards">${toTry.map(card).join('')}</div>
        ${!out.length ? '<p class="note">Keep the shots you want to try here: a light, a prop, a concept, with photos from your phone. The Eye shows them while you make a shot list.</p>' : ''}
        ${out.length && !toTry.length ? '<p class="note">Every idea here has been tried. Add a new one to keep going.</p>' : ''}
        ${tried.length ? `<div class="list-head ideas-tried-head"><h2>Tried <span>${tried.length}</span></h2></div>
        <div class="list-rule"></div>
        <div class="idea-cards">${tried.map(card).join('')}</div>` : ''}
        ${away.length ? `<div class="list-head ideas-away-head"><h2>Put away <span>${away.length}</span></h2></div>
        <div class="list-rule"></div>
        <div class="idea-cards">${away.map(card).join('')}</div>` : ''}
      </div>
    </div>`;
  watchTopEdge(view);
  view.querySelector('[data-new-idea]').addEventListener('click', () => { startIdea().catch(console.error); });
  const again = () => { if ((location.hash || '') === '#/ideas') ideasScreen(view); };
  view.querySelectorAll('[data-more]').forEach((btn) => btn.addEventListener('click', async () => {
    const i = [...out, ...away].find((x) => x.id === btn.dataset.more);
    const key = await choiceSheet({ title: i.name, options: [
      i.putAway ? { key: 'back', label: 'Bring back', detail: 'Into the ideas to try' } : { key: 'away', label: 'Put away', detail: 'Kept, but not shown in The Eye' },
      { key: 'rename', label: 'Rename' },
      { key: 'delete', label: 'Delete', danger: true },
    ] });
    if (key === 'away' || key === 'back') { await db.saveIdea({ ...i, putAway: key === 'away' }); again(); }
    else if (key === 'rename') {
      const n = await promptSheet({ title: 'Rename idea', value: i.name });
      if (n) { await db.saveIdea({ ...i, name: n }); again(); }
    } else if (key === 'delete') await deleteIdea(i, again);
  }));
}

// Deletes an idea, after asking, with Undo. Its photos in the library stay;
// the ones brought in for it alone go with it.
export async function deleteIdea(i, after) {
  const own = i.photoIds.filter((id) => photoById(id)?.ideaOnly === i.id);
  const message = `<b>${esc(i.name)}</b> will be gone.${own.length ? ` The ${own.length === 1 ? 'photo' : `${own.length} photos`} added just for it go too.` : ''} Photos in your library stay.`;
  if (!(await confirmSheet({ title: 'Delete this idea?', message, confirmLabel: 'Delete', danger: true }))) return false;
  const kept = await db.keepForUndo(own);
  await db.deleteIdea(i.id);
  after();
  remember('deleting an idea', async () => { await db.putBack(kept); await db.saveIdea(i); });
  toast('Idea deleted', { action: { label: 'Undo', run: () => undoLast().then(after) } });
  return true;
}
