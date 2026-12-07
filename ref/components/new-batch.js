// The sheets that ask for new photos each time Ref opens (Starky, 4 Dec):
// "Anything new?" with the newest photos already in, then a batch picked from
// the phone's photos, tagged right away (the usual Tag sheet, with the batch
// shown), then "Add another batch" for the next tag. Not now, the ring or a
// tap outside puts it away; Don't ask turns it off (back on in Options).
// The choices and words are in data/new-batch.js.
import { lib, photoById } from '../data/library.js';
import { pickFiles } from '../data/photos.js';
import { askOn, setAsk, shouldAsk, newestFirst, batchWords, tagsOfBatch, ASK_WORDS } from '../data/new-batch.js';
import { openSheet, sheetIsOpen } from './sheet.js';
import { bringIn } from './bring-in.js';
import { fileSheet, stripHtml } from './filing.js';
import { hideToast, toast } from './toast.js';
import { esc } from './util.js';

const store = () => { try { return window.localStorage; } catch { return null; } };
export const asksOnOpen = () => askOn(store());
export const setAsksOnOpen = (on) => setAsk(store(), on);

// Tags, or a tag's page, drawn again once the batches are in.
const redraw = () => {
  if (/^#\/(folders|folder\/)/.test(location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange'));
};

// The picker is opened straight from the tap (or iOS blocks it); this takes
// what was picked in, asks for its tags, then offers the next batch.
async function takeBatch(picked) {
  const files = await picked;
  if (!files.length) { redraw(); return; }
  const r = await bringIn(files, { say: false });
  hideToast();
  const ids = r.photos.map((p) => p.id);
  if (ids.length) await fileSheet(ids, { title: ids.length === 1 ? 'Tag this photo' : `Tag this batch of ${ids.length}`, preview: true, say: false });
  const now = ids.map(photoById).filter(Boolean);
  batchIn(now, batchWords(now.length, tagsOfBatch(now, lib.folders), r.failed.length));
}

function batchIn(photos, words) {
  let again = false;
  const s = openSheet({
    title: 'Batch in', className: 'sheet-small nb-sheet',
    body: `${stripHtml(photos.slice(0, 8))}<p class="sheet-message" data-batch-words>${esc(words)}</p>
      <div class="sheet-actions"><button type="button" class="btn secondary" data-done>Done</button><button type="button" class="btn primary" data-again>Add another batch</button></div>`,
    onClose: () => { if (!again) redraw(); },
  });
  s.body.querySelector('[data-done]').addEventListener('click', () => s.close());
  s.body.querySelector('[data-again]').addEventListener('click', () => {
    again = true;
    const picked = pickFiles();
    s.close();
    takeBatch(picked).catch(fail);
  });
}

const fail = (e) => { console.error(e); toast('Those photos could not come in. Try once more.'); };

// "Anything new?": the newest photos in Ref, the question, Not now or Yes
// (Yes opens the phone's photos at once),
// and a quiet way to stop asking.
export function askForNew() {
  const s = openSheet({
    title: 'Anything new?', className: 'sheet-small nb-sheet',
    body: `${stripHtml(newestFirst(lib.photos, 8))}<p class="sheet-message">${esc(ASK_WORDS)}</p>
      <div class="sheet-actions"><button type="button" class="btn secondary" data-no>Not now</button><button type="button" class="btn primary" data-yes>Yes</button></div>
      <button type="button" class="nb-off" data-ask-off>Don’t ask when Ref opens</button>`,
  });
  s.body.querySelector('[data-no]').addEventListener('click', () => s.close());
  s.body.querySelector('[data-yes]').addEventListener('click', () => {
    const picked = pickFiles(); // straight from the tap, or iOS blocks it
    s.close();
    takeBatch(picked).catch(fail);
  });
  s.body.querySelector('[data-ask-off]').addEventListener('click', () => {
    setAsksOnOpen(false);
    s.close();
    // Said plainly, for long enough to read, with Undo (Starky, 7 Dec: easy to press by mistake).
    toast('Ref won’t ask again. Bring it back in Options (the ☰ menu), under Photos.', { ms: 7000, action: { label: 'Undo', run: () => setAsksOnOpen(true) } });
  });
  return s;
}

// As Ref opens (app.js, once a page of the notebook is up): asks, unless
// that's turned off, the first visit's cards are up, another notebook sent
// it somewhere, a sheet is open, or the page moved on to a board.
export function askOnOpen({ firstVisit = false, handedOff = false } = {}) {
  if (!shouldAsk({ on: asksOnOpen(), firstVisit, handedOff, sheetOpen: sheetIsOpen() || !!document.querySelector('.sheet-overlay'), hash: location.hash })) return null;
  return askForNew();
}
