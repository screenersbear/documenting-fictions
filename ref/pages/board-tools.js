// The board's tools bar and the page's own buttons: the layout sheet, a new
// page (what it's for, if anything, then its layout, as in Layouts: Starky,
// 21 Nov and 18 Dec), deleting a page (its x, or More), and the page's menu
// (move, duplicate, what it's for, Ready to send?, delete).
// Export, with Send to shoot for the whole board since 7 Dec, is in
// board-export.js.
import { withTextDefaults } from '../components/textsize.js';
import { pageSize, layoutsFor, nextSize } from '../data/page-size.js';
import { openSheet } from '../components/sheet.js';
import { choiceSheet, confirmSheet } from '../components/dialogs.js';
import { esc, clone } from '../components/util.js';
import { cardHtml } from '../components/option-card.js';
import { layoutLine, tell } from '../data/brain-lines.js';
import { offOf } from '../data/shoot-off.js';
import { canCallOff, askBoardOff, putBoardBackOn, backOnWords, onNoShoot } from './board-off.js';
import { PAGE_LABELS, labelOf, withLabel } from '../data/page-labels.js';


// A layout drawn small, for a page of this size.
function layoutPicture(size, t) {
  const W = 60, H = (60 * size.H) / size.W;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:${size.W > size.H ? 80 : 60}px" aria-hidden="true"><rect class="paper-r" width="${W}" height="${H}"/>${t.slots.map((b) => `<rect x="${b.x * W}" y="${b.y * H}" width="${b.w * W}" height="${b.h * H}"/>`).join('')}</svg>`;
}

export function addTools(ed) {
  Object.assign(ed, { layoutSheet, addPage, deletePage, moreSheet });
  // The layouts for a page as cards (the one it has, on); first, any put
  // ahead of them ({ id, name, t }), with none on.
  const cards = (page, on, first = []) => {
    const size = pageSize(ed.board, page);
    const list = [...first, ...layoutsFor(ed.board, page).map((t) => ({ id: t.id, name: t.name, t }))];
    return `<div class="opt-cards" role="radiogroup" aria-label="Layout">${list.map((o, n) => cardHtml({
      attr: `data-tpl="${esc(o.id)}" data-n="${n}"`, on: !first.length && o.id === on,
      picture: layoutPicture(size, o.t), name: o.name,
    })).join('')}</div>`;
  };
  // ---- Sheets ----
  function layoutSheet() {
    const sh = openSheet({ title: 'Layout', body: cards(ed.page(), ed.page().template) });
    sh.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tpl]');
      if (!b) return;
      ed.snapshot();
      ed.page().template = b.dataset.tpl;
      ed.sel = -1;
      ed.persist(); sh.close(); ed.drawPage();
      tell(layoutLine({ name: layoutsFor(ed.board, ed.page()).find((t) => t.id === b.dataset.tpl)?.name, shape: ed.board.shape }));
    });
  }
  // What the page is for, as a row of chips (none on for none).
  const labelRow = (on) => `<p class="field-label page-labels-head">What's it for?</p><div class="page-labels" role="radiogroup" aria-label="What it's for">${
    [{ id: '', name: 'None' }, ...PAGE_LABELS].map((l) => `<button type="button" class="chip${l.id === on ? ' on' : ''}" role="radio" aria-checked="${l.id === on}" data-label="${l.id}">${l.name}</button>`).join('')
  }</div><p class="field-label page-labels-head">Layout</p>`;
  // ADD A PAGE: what it's for (optional, or set already by Ready to send?),
  // then which layout (like this page, or any), then the page, after the one
  // on screen. An imported board's new page is this page's size.
  function addPage(label = '') {
    const cur = ed.page();
    const size = nextSize(ed.board, cur);
    const probe = size ? { size, images: [] } : { images: [] };
    const like = layoutsFor(ed.board, probe).find((t) => t.id === cur.template) || layoutsFor(ed.board, probe)[0];
    const n = ed.at + 1;
    let picked = label;
    const sh = openSheet({ title: 'New page', body: labelRow(picked) + cards(probe, null, [{ id: like.id, name: 'Like this page', t: like }]) });
    sh.body.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-label]');
      if (chip) {
        picked = chip.dataset.label;
        sh.body.querySelectorAll('[data-label]').forEach((c) => { const on = c === chip; c.classList.toggle('on', on); c.setAttribute('aria-checked', String(on)); });
        return;
      }
      const b = e.target.closest('[data-tpl]');
      if (!b) return;
      ed.snapshot();
      const page = withLabel(withTextDefaults({ template: b.dataset.tpl, images: [], section: cur.section, ...(size ? { size } : {}) }), picked);
      ed.board.pages.splice(n, 0, page);
      ed.persist(); sh.close();
      ed.goTo(n, 1);
      tell(layoutLine({ name: layoutsFor(ed.board, probe).find((t) => t.id === b.dataset.tpl)?.name, shape: ed.board.shape, added: true }));
    });
  }
  // The page's x (or More, Delete page): asks first, and Undo brings it back.
  async function deletePage() {
    if (ed.board.pages.length < 2) return;
    if (!(await confirmSheet({ title: `Delete page ${ed.at + 1}?`, message: 'Its photos stay in the notebook.', confirmLabel: 'Delete', danger: true }))) return;
    ed.snapshot();
    ed.board.pages.splice(ed.at, 1);
    ed.at = Math.min(ed.at, ed.board.pages.length - 1);
    ed.sel = -1; ed.tsel = null; ed.closePanel();
    ed.persist(); ed.drawPage(); ed.drawTray();
  }
  // What it's for, changed from the page (More).
  async function labelSheet() {
    const now = labelOf(ed.page())?.id || '';
    const key = await choiceSheet({ title: "What's this page for?", options: [{ id: '', name: 'None' }, ...PAGE_LABELS].map((l) => ({ key: l.id || 'none', label: l.name, current: l.id === now })) });
    if (!key || (key === 'none' ? '' : key) === now) return;
    ed.snapshot();
    ed.board.pages[ed.at] = withLabel(ed.page(), key);
    ed.persist(); ed.drawPage();
  }
  async function moreSheet() {
    const key = await choiceSheet({
      title: `Page ${ed.at + 1}`,
      options: [
        ...(ed.at > 0 ? [{ key: 'up', label: 'Move earlier' }] : []),
        ...(ed.at < ed.board.pages.length - 1 ? [{ key: 'down', label: 'Move later' }] : []),
        { key: 'dup', label: 'Duplicate page' },
        { key: 'label', label: "What it's for", detail: labelOf(ed.page())?.name || 'Nothing picked' },
        { key: 'ready', label: 'Ready to send?', detail: 'What the board covers so far' },
        ...(offOf(ed.board) && (await onNoShoot(ed.board)) ? [{ key: 'on', label: backOnWords(ed.board), detail: 'The shoot this board is for' }] : []),
        ...((await canCallOff(ed.board)) ? [{ key: 'off', label: 'Postpone or cancel', detail: 'The shoot this board is for' }] : []),
        ...(ed.board.pages.length > 1 ? [{ key: 'delete', label: 'Delete page', danger: true }] : []),
      ],
    });
    if (!key) return;
    if (key === 'delete') { await deletePage(); return; }
    if (key === 'ready') { await ed.readyCheck(false); return; }
    if (key === 'off' || key === 'on') {
      const now = await (key === 'off' ? askBoardOff(ed.board) : putBoardBackOn(ed.board.id));
      if (!now) return;
      for (const k of ['off', 'offAt', 'client']) { if (now[k] === undefined) delete ed.board[k]; else ed.board[k] = now[k]; } // so the board's next save keeps it
      await ed.showOff();
      return;
    }
    if (key === 'label') { await labelSheet(); return; }
    ed.snapshot();
    if (key === 'up' || key === 'down') {
      const j = key === 'up' ? ed.at - 1 : ed.at + 1;
      [ed.board.pages[ed.at], ed.board.pages[j]] = [ed.board.pages[j], ed.board.pages[ed.at]];
      ed.at = j;
    } else if (key === 'dup') {
      ed.board.pages.splice(ed.at + 1, 0, clone(ed.page()));
      ed.at += 1;
    }
    ed.sel = -1;
    ed.persist(); ed.drawPage(); ed.drawTray();
  }
}
