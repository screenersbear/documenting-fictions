// Who an idea is for (Starky, 18 Dec): on an idea's page, the people and
// brands from Rounds' Dream list it's for, each a chip with an x to take it
// off, and + FROM YOUR DREAM LIST to add one. With no Dream list yet, a line
// on where it's kept. The lists: data/dream-ideas.js.
import * as db from '../data/db.js';
import { readDream, dreamOf, withDream, withoutDream, dreamIds, keepDreamIdeas } from '../data/dream-ideas.js';
import { choiceSheet } from './dialogs.js';
import { ICONS } from './icons.js';
import { esc } from './util.js';

const SMALL_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="7" y1="7" x2="17" y2="17"/><line x1="17" y1="7" x2="7" y2="17"/></svg>';

// box: where it's drawn; idea(): the idea now; save(fields): saves it.
export function wireDream(box, idea, save) {
  if (!box) return;
  const draw = () => {
    const dream = readDream(localStorage);
    const on = dreamOf(idea(), dream);
    const left = dream.filter((e) => !dreamIds(idea()).includes(e.id));
    box.innerHTML = `<span class="idea-label">Who it's for</span>
      <div class="idea-dream">${on.map((e) => `<span class="idea-dream-chip"><span>${esc(e.name)}</span><button type="button" data-dream-off="${esc(e.id)}" aria-label="Take ${esc(e.name)} off">${SMALL_X}</button></span>`).join('')}
      ${left.length ? `<button type="button" class="list-act idea-dream-add" data-dream-add>${ICONS.plus}From your Dream list</button>` : ''}</div>
      ${!dream.length ? '<p class="note">Who you dream of working with goes on the Dream list in Rounds. Tag this idea with them here.</p>' : ''}`;
  };
  const changed = async (next) => {
    await save({ dream: next.dream });
    keepDreamIdeas(localStorage, await db.listIdeas());
    draw();
  };
  box.addEventListener('click', async (e) => {
    const off = e.target.closest('[data-dream-off]');
    if (off) { await changed(withoutDream(idea(), off.dataset.dreamOff)); return; }
    if (!e.target.closest('[data-dream-add]')) return;
    const left = readDream(localStorage).filter((x) => !dreamIds(idea()).includes(x.id));
    const key = await choiceSheet({ title: "Who it's for", options: left.map((x) => ({ key: x.id, label: x.name, detail: [x.kind === 'brand' ? 'Brand' : '', x.why].filter(Boolean).join(' · ') })) });
    if (key) await changed(withDream(idea(), key));
  });
  draw();
}
