// Plan the mood board (Starky, 11 Dec): what a yes to a shoot asks now, in
// place of a thank-you. From their card on Today (or anywhere their due move
// opens: pages/move-done.js). Need a mood board? MOOD BOARD BY a day (a week
// from today to start), SET THE DATE: a promise of it by then. NO MOOD
// BOARD: the move done, nothing more (data/board-plan.js).
import { openSheet } from '../components/sheet.js';
import { esc } from '../components/util.js';
import { firstName } from '../data/fill.js';
import { dayOf } from '../data/dates.js';
import { boardDay, planBoard } from '../data/board-plan.js';
import { whenBox } from './moment-sheet.js';

// after(done, due): once it's saved, with what Undo needs and the day ('' for none).
export function openBoardPlan(person, { after = async () => {} } = {}) {
  const today = dayOf();
  let due = boardDay('', today);
  const s = openSheet({
    title: `Mood board for ${firstName(person.name) || 'them'}`,
    className: 'sheet-small moment-sheet board-plan',
    body: `<p class="note">They said yes to a shoot. Need a mood board for it?</p>
      <label class="label moment-label" for="boardDay">Mood board by</label>
      <span class="moment-when"><span class="moment-when-words"></span><input type="date" id="boardDay" min="${esc(today)}" value="${esc(due)}" /></span>
      <div class="moment-btns"><button type="button" class="btn primary" data-board-set>Set the date</button>
      <button type="button" class="text-btn" data-board-none>No mood board</button></div>`,
  });
  const words = s.body.querySelector('.moment-when-words');
  const draw = () => { words.textContent = whenBox(due, today); };
  draw();
  s.body.querySelector('#boardDay').addEventListener('change', (e) => {
    due = boardDay(e.target.value, today); // cleared, or a day gone: a week on
    e.target.value = due;
    draw();
  });
  s.body.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b || !(b.matches('[data-board-set]') || b.matches('[data-board-none]'))) return;
    b.disabled = true;
    const day = b.matches('[data-board-set]') ? due : '';
    const done = await planBoard(person, day);
    s.close();
    await after(done, day);
  });
  return s;
}
