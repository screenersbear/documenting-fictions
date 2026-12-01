// Promises on Today (Starky, 1 Dec: "promises show up as a card on the main
// page as well on the day they're due"): a card for each open promise due
// today, or late and still open (data/promises.js dueBy), above the day's
// moves. Who promised, when, what, and who it's with; a tap opens what to
// do with it (pages/promise-sheet.js), as on the Promises tab.
import { photoHtml } from '../components/photo.js';
import { esc } from '../components/util.js';
import { CHEV } from '../components/icons.js';
import { dueBy, promiseWhen, isLate } from '../data/promises.js';
import { openPromiseActions } from './promise-sheet.js';

function cardHtml({ person, promise }, today) {
  const who = promise.mine === false ? 'They promised' : 'You promised';
  return `<button type="button" class="today-prom" data-promise="${esc(promise.id)}" data-person="${esc(person.id)}">${photoHtml(person, 'small')}
    <span class="prom-words"><span class="today-prom-tag${isLate(promise, today) ? ' is-late' : ''}">${esc(`${who} · ${promiseWhen(promise, today)}`)}</span>
    <span class="prom-what">${esc(promise.what)}</span><span class="prom-line">${esc(person.name)}</span></span>${CHEV}</button>`;
}

// The cards ('' when nothing is due).
export function todayPromisesHtml(people, today) {
  const items = dueBy(people, today);
  return items.length ? `<div class="today-proms" aria-label="Promises due">${items.map((x) => cardHtml(x, today)).join('')}</div>` : '';
}

export function wireTodayPromises(view, people, today, redraw) {
  view.querySelector('.today-proms')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-promise]');
    const item = b && dueBy(people, today).find((x) => x.promise.id === b.dataset.promise && x.person.id === b.dataset.person);
    if (item) openPromiseActions(item.person, item.promise, redraw);
  });
}
