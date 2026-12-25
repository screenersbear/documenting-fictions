// Photos in and out of a chapter: bringing them in from the phone, filling
// the empty frames, and taking them out of the tray.
import { MAX_SLIDES, pageWord } from '../data/formats.js';
import { newFrame, defaultCrop } from '../data/templates.js';
import { anchorSlide, insertSlide } from '../data/slides.js';
import { slideBox } from '../data/slide-layouts.js';
import { isEmpty } from '../data/sync-shape.js';
import { askToPersist, getProject, saveProject } from '../data/db.js';
import { importFiles } from '../data/photos.js';
import { addedWords, failedWords } from '../data/photo-words.js';
import { openLayout, photosToBring } from '../data/open-layout.js';
import { pickPhotos, sayBringing } from '../components/pick-photos.js';
import { openSheet } from '../components/sheet.js';
import { choiceSheet } from '../components/dialogs.js';
import { toast, hideToast } from '../components/toast.js';
import { ICONS } from '../components/icons.js';
import { addAutoFill } from './editor-auto-fill.js';

export function addPhotosInOut(ed) {
  Object.assign(ed, { importInto, addPhotos, openSwap, trayTap, takePhoto, bringFirst });
  addAutoFill(ed);
  // ---------- Photos in and out ----------
  // targetIds: the frames to fill first, in order (one id or a list).
  // (While photos come in, sync leaves this layout as it is: data/open-layout.js.)
  async function importInto(files, targetIds = []) {
    ed.importing += 1;
    try { await bringIn(files, targetIds); } finally { ed.importing -= 1; }
  }
  async function bringIn(files, targetIds) {
    askToPersist();
    // A count on screen, and each photo in the tray as it comes in.
    const { photos: added, failed: unopened, skipped } = await importFiles(ed.p.id, files, sayBringing, (r) => (ed.destroyed ? listLate(r) : takePhoto(r)));
    const failed = unopened.length + skipped;
    const say = (placed) => {
      const words = addedWords({ added: added.length, placed, failed });
      if (words) toast(words, { ms: failed ? 6000 : 3200 });
      else hideToast();
    };
    if (ed.destroyed) return say(0);
    added.forEach(list); // an Undo meanwhile may have taken some out of the tray
    const inBoxes = () => new Set(ed.p.frames.map((f) => f.photoId));
    const already = inBoxes(); // put in a box by hand while the rest came in
    const queue = added.map((r) => r.id).filter((id) => !already.has(id));
    const targets = [].concat(targetIds || []).map((id) => ed.frameById(id)).filter(Boolean);
    for (const f of targets) if (queue.length) ed.putPhoto(f, queue.shift());
    const fillEmpty = () => {
      if (!targets.length) for (const f of ed.emptyFrames()) if (queue.length) ed.putPhoto(f, queue.shift());
    };
    const open = targets.length ? 0 : ed.emptyFrames().length;
    const extra = queue.length - open;
    ed.render();
    let laidOut = false; // auto fill says its own words
    if (extra > 0 && ed.p.slides < MAX_SLIDES) {
      if (failed) toast(failedWords(failed), { ms: 6000 });
      else hideToast();
      // Nothing is placed until this is answered, so keeping them in the
      // tray leaves the pages exactly as they were.
      const room = Math.min(extra, MAX_SLIDES - ed.p.slides);
      const word = pageWord(ed.p, room !== 1);
      const photosLine = queue.length === 1 ? 'One photo' : `${queue.length} photos`;
      const key = await choiceSheet({
        title: 'More photos than boxes',
        message: open ? `${photosLine}, ${open === 1 ? 'one empty box' : `${open} empty boxes`}.` : `${photosLine} without a box.`,
        options: [
          { key: 'slides', label: `Add ${room} ${word}`, detail: open ? `Fills the empty boxes, then one photo on each new ${pageWord(ed.p)}.` : `One photo on each new ${pageWord(ed.p)}.` },
          ed.autoFillOption(),
          { key: 'tray', label: 'Keep them in the tray', detail: 'Nothing goes on the pages yet.' },
        ].filter(Boolean),
      });
      if (key === 'auto' && !ed.destroyed) laidOut = ed.autoFill();
      else if (key === 'slides' && !ed.destroyed) {
        fillEmpty();
        for (let n = 0; n < room && queue.length; n++) {
          ed.apply(insertSlide(ed.p, ed.p.slides));
          const b = slideBox(ed.p, ed.p.slides - 1);
          ed.p.frames.push(newFrame(b.x, b.y, b.w, b.h, queue.shift()));
        }
        ed.fitIfNeeded();
        ed.render();
      }
    } else {
      fillEmpty();
      ed.render();
    }
    if (ed.destroyed) return;
    ed.commit();
    const boxed = inBoxes();
    if (!laidOut) say(added.filter((r) => boxed.has(r.id)).length);
  }

  function list(r) {
    ed.photos[r.id] = r;
    if (!ed.p.photoIds.includes(r.id)) ed.p.photoIds.push(r.id);
  }
  // One photo, in: into the tray and saved at once, so leaving the layout
  // while the rest come in keeps it.
  function takePhoto(r) {
    list(r);
    if (!ed.trayDrag.rec && !ed.trayDrag.ghost) ed.renderTray();
    ed.saveSoon();
  }
  // One that came in after this layout was shut: into its tray all the same
  // (on screen, if it has been opened again).
  async function listLate(r) {
    const open = openLayout();
    if (open && open.id === ed.p.id) return open.take(r);
    const p = await getProject(ed.p.id);
    if (p) await saveProject({ ...p, photoIds: [...(p.photoIds || []), r.id] });
  }

  // From the phone's photos into the layout. Sync leaves the layout as it is
  // from the moment the picker opens: drawing it again would lose them.
  async function pickInto(targetIds, multiple = true) {
    ed.importing += 1;
    try {
      const files = await pickPhotos({ multiple });
      if (files.length) await importInto(files, targetIds);
    } finally { ed.importing -= 1; }
  }
  function addPhotos() { return pickInto([]); }
  function bringFirst() {
    const files = photosToBring(ed.p.id);
    if (files.length) importInto(files);
  }

  // The frames one pick fills: the tapped frame first, then the other empty
  // frames on its slide, top to bottom. A frame with a photo is a swap: one.
  function slideTargets(f) {
    if (f.photoId) return [f.id];
    const k = anchorSlide(f, ed.p.slides);
    const rest = ed.p.frames
      .filter((o) => o !== f && isEmpty(o) && anchorSlide(o, ed.p.slides) === k)
      .sort((a, b) => a.y - b.y || a.x - b.x);
    return [f.id, ...rest.map((o) => o.id)];
  }

  // Three columns, each photo at its own shape, filled shortest column first
  // so the order still reads left to right.
  function pickColumns(list, current) {
    const cols = [[], [], []];
    const tall = [0, 0, 0];
    for (const pid of list) {
      const ph = ed.photos[pid];
      const i = tall.indexOf(Math.min(...tall));
      cols[i].push(`<button type="button" class="pick-photo${pid === current ? ' is-current' : ''}" data-pid="${pid}" style="aspect-ratio:${ph.width || 1} / ${ph.height || 1}"><img src="${ed.thumbOf(pid)}" alt="" draggable="false" />${ph.kind === 'video' ? `<span class="tray-vid">${ICONS.play}</span>` : ''}</button>`);
      tall[i] += (ph.height || 1) / (ph.width || 1);
    }
    return `<div class="pick-grid">${cols.map((c) => `<div class="pick-col">${c.join('')}</div>`).join('')}</div>`;
  }

  function openSwap(fid) {
    const f = ed.frameById(fid);
    if (!f) return;
    const targets = slideTargets(f);
    const list = ed.p.photoIds.filter((pid) => ed.photos[pid]);
    // An empty box goes straight to the phone's photos (Starky, 1 Dec), and
    // fills the other empty boxes on its slide too; photos already in the
    // draft go in from the tray. A box with a photo gets the swap sheet.
    if (!list.length || !f.photoId) {
      pickInto(targets, targets.length > 1);
      return;
    }
    const s = openSheet({
      title: 'Swap photo',
      body: `
        ${pickColumns(list, f.photoId)}
        <div class="button-stack">
          <button type="button" class="small-btn primary" data-new>+ From camera roll</button>
          <button type="button" class="small-btn secondary" data-empty>Empty this box</button>
        </div>`,
    });
    s.body.querySelectorAll('[data-pid]').forEach((b) =>
      b.addEventListener('click', () => {
        const fr = ed.frameById(fid);
        if (fr) ed.putPhoto(fr, b.dataset.pid);
        s.close();
        ed.render();
        ed.commit();
      })
    );
    s.body.querySelector('[data-new]').addEventListener('click', () => {
      s.close();
      pickInto(targets, false);
    });
    s.body.querySelector('[data-empty]').addEventListener('click', () => {
      const fr = ed.frameById(fid);
      if (fr) {
        fr.photoId = null;
        fr.crop = defaultCrop();
      }
      ed.photoMode = false;
      s.close();
      ed.render();
      ed.commit();
    });
  }

  function trayTap(pid) {
    const f = ed.selFrame() || ed.emptyFrames()[0];
    if (!f) return;
    ed.putPhoto(f, pid);
    ed.sel = f.id;
    ed.render();
    ed.commit();
  }
}
