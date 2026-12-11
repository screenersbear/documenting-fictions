// AUTO FILL in the editor: the tray laid out the way Moebius lays a
// carousel out (data/auto-fill.js), offered after adding photos and in the
// layout's ••• menu (Starky, 10 Dec). Undo takes it back in one step: the
// layout is saved to history just before, with the photos still in the tray.
import { autoFill as autoFillLayout, trayIds, autoFillDetail, nothingPlaced } from '../data/auto-fill.js';
import { pageWord } from '../data/formats.js';
import { toast } from '../components/toast.js';

export function addAutoFill(ed) {
  Object.assign(ed, { autoFill, autoFillOption });

  // The choice for a menu, or null with nothing in the tray.
  function autoFillOption() {
    const n = trayIds(ed.p).length;
    return n ? { key: 'auto', label: 'Auto fill', detail: autoFillDetail(ed.p, n) } : null;
  }

  // Lays the tray out. True when photos went into boxes.
  function autoFill() {
    const before = nothingPlaced(ed.p) ? 0 : ed.p.slides;
    const r = autoFillLayout(ed.p, ed.photos);
    if (!r.placed) {
      if (r.left.length) toast(`No room for another ${pageWord(ed.p)}.`);
      return false;
    }
    ed.commit();
    ed.apply(r.project);
    if (ed.sel && !ed.frameById(ed.sel)) {
      ed.sel = null;
      ed.photoMode = false;
    }
    ed.fitIfNeeded();
    ed.render();
    ed.commit();
    const added = ed.p.slides - before;
    const pages = ` on ${added}${before ? ' new' : ''} ${pageWord(ed.p, added !== 1)}`;
    const left = r.left.length ? ` ${r.left.length === 1 ? 'One stays' : `${r.left.length} stay`} in the tray.` : '';
    toast(`${r.placed === 1 ? 'One photo' : `${r.placed} photos`} laid out${pages}. Undo takes it back.${left}`, { ms: 4000 });
    return true;
  }
}
