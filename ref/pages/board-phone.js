// + PHOTOS at the start of a board's tray (Starky, 21 Nov), as Layouts has
// it: photos picked from the phone fill the page's empty spots in order; the
// rest wait in the tray. First it asks (Starky, 7 Dec): into your library,
// then tag them (they come in to Incoming as usual, data/photos.js, and the
// tray turns to All), or just this board (kept out of the library, and the
// tray turns to THIS BOARD, where only they are).
import { pickFiles } from '../data/photos.js';
import { bringIn } from '../components/bring-in.js';
import { fileSheet } from '../components/filing.js';
import { choiceSheet } from '../components/dialogs.js';
import { pageTemplate } from '../components/board-page.js';
import { toast } from '../components/toast.js';

export const BOARD_TRAY = 'this-board';

export function addFromPhone(ed) {
  Object.assign(ed, { fromPhone });

  async function fromPhone() {
    const files = await pickFiles(); // straight from the tap, or iOS blocks it
    if (!files.length) return;
    const many = files.length === 1 ? 'this photo' : `these ${files.length} photos`;
    const where = await choiceSheet({ title: `Where should ${many} go?`, options: [
      { key: 'library', label: 'Add to your library', detail: 'Tag them, and use them on any board' },
      { key: 'board', label: 'Just this board', detail: 'Only on this mood board, not in your library' },
    ] });
    if (!where) return;
    const mine = where === 'board';
    const r = await bringIn(files, { say: false, ...(mine ? { extra: { boardOnly: ed.board.id } } : {}) });
    const ids = r.photos.map((p) => p.id);
    const placed = fill(ids);
    ed.setTray(mine ? BOARD_TRAY : 'all');
    const n = r.photos.length;
    const words = [`${n} ${n === 1 ? 'photo' : 'photos'} added${mine ? ' to this board' : ''}`, placed ? `${placed} on this page` : '', r.failed.length ? `${r.failed.length} could not be read` : ''];
    toast(words.filter(Boolean).join(', '));
    if (!mine && n) { await fileSheet(ids, { title: n === 1 ? 'Tag the new photo' : `Tag the ${n} new photos`, preview: true }); ed.drawTray(); }
  }

  // The page's empty spots, in order, take the new photos. How many it took.
  function fill(ids) {
    const page = ed.page(), t = pageTemplate(ed.board, page);
    const empty = t.slots.map((_, i) => i).filter((i) => !page.images[i]);
    const n = Math.min(empty.length, ids.length);
    if (!n) return 0;
    ed.snapshot();
    for (let k = 0; k < n; k++) {
      while (page.images.length <= empty[k]) page.images.push(null);
      page.images[empty[k]] = { id: ids[k] };
    }
    ed.sel = -1;
    ed.persist();
    ed.drawPage();
    return n;
  }
}
