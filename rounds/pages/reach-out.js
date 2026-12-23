// + CONNECTION on Today (Tightening Rounds, rounds/06 and 07, 16 Nov; was
// REACH OUT until 20 Nov): someone you know, from a search over everyone
// (components/person-search.js), the most recently in touch first. Picking
// someone opens the one sheet for them (pages/one-sheet.js), on their next
// move's kind, or Check in. Someone new has a button of its own beside it
// since 23 Dec (+ SOMEONE NEW, pages/add-person.js).
import { openSheet } from '../components/sheet.js';
import { esc } from '../components/util.js';
import { searchBoxHtml, wireSearch } from '../components/person-search.js';
import { listPeople, listMoves } from '../data/db.js';
import { writeTo } from './move-done.js';

export async function openReachOut(redraw) {
  const [people, lines] = await Promise.all([listPeople(), listMoves()]);
  const s = openSheet({
    title: 'New connection',
    className: 'reach-sheet',
    body: `${searchBoxHtml('Search by name or handle')}<div class="pick-list" data-found></div><p class="note" data-none hidden></p>`,
  });
  const none = s.body.querySelector('[data-none]');
  wireSearch(s.body, people, lines, {
    onPick: (p) => { s.close(); writeTo(p, redraw); },
    onType: (t) => {
      none.hidden = !!s.body.querySelector('[data-pick]');
      none.innerHTML = `No one matches "${esc(t)}".`;
    },
  });
  return s;
}
