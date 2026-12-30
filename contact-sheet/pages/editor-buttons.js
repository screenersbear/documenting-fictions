// The editor's buttons and sliders: what each one does when it's used.
import { pageWord } from '../data/formats.js';
import { slideMeant } from '../data/slides.js';
import { clampedCrop, clampZoom } from '../components/placement.js';
import { tiltedCrop } from '../components/turning.js';
import { openExport } from './export.js';

export function addButtons(ed) {
  // ---------- Buttons ----------
  // view and document outlive this editor, so their listeners come off
  // with it (one signal for all of them).
  const off = new AbortController(); ed.off = off;
  const exportNow = (opts) => {
    ed.commitSoon.flush();
    ed.saveSoon.flush();
    openExport(ed.p, ed.photos, opts);
  };
  // In both three-dot menus (Starky, 30 Dec): the slide on screen, on its own.
  const thisSlide = () => slideMeant(ed.p, ed.selFrame(), ed.visibleSlide());
  ed.exportOneOption = () => ({ key: 'export-one', label: `Export just this ${pageWord(ed.p)}`, detail: `Only ${pageWord(ed.p)} ${thisSlide() + 1}, at full size.` });
  ed.exportOne = () => exportNow({ only: [thisSlide()] });
  ed.view.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (b && !b.disabled) {
      const a = b.dataset.act;
      if (a === 'back') ed.leave();
      else if (a === 'undo') ed.undo();
      else if (a === 'redo') ed.redo();
      else if (a === 'more') ed.topMore();
      else if (a === 'rename') ed.rename();
      else if (a === 'export') {
        exportNow();
      } else if (a === 'add-frame') ed.addFrame();
      else if (a === 'slides') ed.openSlides();
      else if (a === 'add-slide') ed.addSlideNow();
      else if (a === 'layout') ed.layoutThisSlide();
      else if (a === 'adjust') {
        ed.photoMode = !ed.photoMode;
        ed.placeSel();
        ed.renderTools();
        ed.renderAdjust();
      } else if (a === 'adjust-done') {
        ed.photoMode = false;
        ed.placeSel();
        ed.renderTools();
        ed.renderAdjust();
      } else if (a === 'rotate') ed.rotateSel();
      else if (a === 'swap') ed.openSwap(ed.sel);
      else if (a === 'fit') ed.fitSel();
      else if (a === 'frame-more') ed.frameMore();
      else if (a === 'delete') ed.deleteSel();
      else if (a === 'add-photos') ed.addPhotos();
      else if (a === 'del-slide') ed.deleteSlide(Number(b.dataset.k));
      return;
    }
    const t = e.target.closest('.tray-item');
    if (t && !ed.trayDrag.suppressClick) ed.trayTap(t.dataset.pid);
  }, { signal: off.signal });

  ed.zoomInput.addEventListener('input', () => {
    const f = ed.selFrame();
    if (!f || !f.photoId) return;
    f.crop = { ...f.crop, zoom: clampZoom(f, ed.photos[f.photoId], Number(ed.zoomInput.value)) };
    f.crop = clampedCrop(f, ed.photos[f.photoId]);
    ed.placeFrame(f);
  });
  ed.zoomInput.addEventListener('change', ed.commit);

  // Every step of one drag starts from the photo as it was, so sliding back
  // puts it back.
  let tilting = null;
  ed.tiltInput.addEventListener('input', () => {
    const f = ed.selFrame();
    if (!f || !f.photoId) return;
    if (!tilting || tilting.id !== f.id) tilting = { id: f.id, crop: f.crop };
    f.crop = tiltedCrop(f, ed.photos[f.photoId], tilting.crop, Number(ed.tiltInput.value));
    ed.placeFrame(f);
    ed.renderAdjust();
  });
  ed.tiltInput.addEventListener('change', () => {
    tilting = null;
    ed.commit();
  });
}
