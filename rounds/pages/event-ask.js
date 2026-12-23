// Met anyone new? on Today (Starky, 6 Dec): a card from The Eye for each
// event shot in the last two weeks (data/event-asks.js). ADD A PERSON opens
// Add someone with where you met already filled in; once they're in, the
// card stays, saying how many so far, with ADD ANOTHER. DONE puts it away.
// Inside the suite only: on its own, Rounds has no The Eye beside it.
import { esc } from '../components/util.js';
import { eyeShoots } from '../data/eye.js';
import { getSetting, setSetting } from '../data/db.js';
import { eventAsks, noteAdded, noteDone, askWords } from '../data/event-asks.js';
import { dayOf } from '../data/dates.js';
import { openAddPerson } from './add-person.js';
import { writeTo } from './move-done.js';

const KEY = 'eventAsks';
const tag = () => (window.DFConnect && window.DFConnect.tagHtml ? window.DFConnect.tagHtml('the-eye') : '');

async function waitingAsks() {
  const shoots = eyeShoots();
  if (!shoots.length) return [];
  return eventAsks(shoots, await getSetting(KEY, {}), dayOf());
}

function cardHtml(item) {
  const w = askWords(item);
  return `<section class="df-slip rd-event-ask" data-event-ask="${esc(item.shootId)}" aria-label="${esc(w.title)}">
    <div class="df-slip-head">${tag()}</div>
    <p class="df-slip-title">${esc(w.title)}</p>
    <p class="df-slip-line">${esc(w.line)}</p>
    <div class="df-slip-actions"><button type="button" class="df-slip-main" data-event-add>${esc(w.main)}</button><button type="button" class="df-slip-later" data-event-done>Done</button></div>
  </section>`;
}

// The cards, as markup ('' when there's nothing to ask).
export async function eventAsksHtml() {
  return (await waitingAsks()).map(cardHtml).join('');
}

export function wireEventAsks(view, redraw) {
  view.querySelectorAll('[data-event-ask]').forEach((card) => card.addEventListener('click', async (e) => {
    const add = e.target.closest('[data-event-add]');
    const done = e.target.closest('[data-event-done]');
    if (!add && !done) return;
    const id = card.dataset.eventAsk;
    if (done) {
      await setSetting(KEY, noteDone(await getSetting(KEY, {}), id));
      card.remove();
      return;
    }
    const item = (await waitingAsks()).find((x) => x.shootId === id);
    if (!item) return;
    openAddPerson(async (p, connect) => {
      await setSetting(KEY, noteAdded(await getSetting(KEY, {}), id));
      await redraw();
      if (connect) writeTo(p, redraw);
    }, { where: askWords(item).where });
  }));
}
