// Who an idea is for (Starky, 18 Dec; anyone since 23 Dec): on an idea's
// page, the people and brands it's for, each a chip with an x to take it
// off, and + ADD SOMEONE: from Rounds' Dream list, from the people in your
// notebooks, or someone new, who gets a page in Rounds and, marked a dream
// person, joins the Dream list (components/person-picker.js is the sheet).
// The lists and the ask for Rounds: data/dream-ideas.js.
import * as db from '../data/db.js';
import { readDream, dreamOf, withDream, withoutDream, dreamIds, keepDreamIdeas, ideaPeople, withPerson, withoutPerson, dreamNamed, newPersonAsk, addToDreamCopy } from '../data/dream-ideas.js';
import { pickPerson } from './person-picker.js';
import { toast } from './toast.js';
import { ICONS } from './icons.js';
import { esc } from './util.js';

const SMALL_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="7" y1="7" x2="17" y2="17"/><line x1="17" y1="7" x2="7" y2="17"/></svg>';
const D = () => window.DFData;

// box: where it's drawn; idea(): the idea now; save(fields): saves it;
// again(): draws the whole page, for when sync drew it anew while someone
// was being picked, and this box is no longer the one on screen.
export function wireDream(box, idea, save, again) {
  if (!box) return;
  const chip = (e, off) => `<span class="idea-dream-chip"><span>${esc(e.name)}</span><button type="button" ${off}="${esc(e.id)}" aria-label="Take ${esc(e.name)} off">${SMALL_X}</button></span>`;
  const draw = () => {
    const dream = dreamOf(idea(), readDream(localStorage));
    const people = ideaPeople(idea());
    box.innerHTML = `<span class="idea-label">Who it's for</span>
      <div class="idea-dream">${dream.map((e) => chip(e, 'data-dream-off')).join('')}${people.map((p) => chip(p, 'data-person-off')).join('')}
      <button type="button" class="list-act idea-dream-add" data-dream-add>${ICONS.plus}Add someone</button></div>`;
  };
  const changed = async (next) => {
    await save({ dream: dreamIds(next), people: ideaPeople(next) });
    keepDreamIdeas(localStorage, await db.listIdeas());
    if (box.isConnected) draw(); else again();
  };
  // Someone new: asked of Rounds, and on this idea straight away.
  async function make(who) {
    const listed = dreamNamed(readDream(localStorage), who.name);
    if (listed) return withDream(idea(), listed.id);
    const ask = newPersonAsk(who, D().uid);
    await D().askRounds('ref', ask);
    toast(ask.dreamId ? `${ask.name} is on your Dream list in Rounds` : `${ask.name} is in Rounds`);
    if (ask.dreamId && addToDreamCopy(localStorage, ask)) return withDream(idea(), ask.dreamId);
    const found = { name: ask.name, instagram: ask.handle, roundsId: ask.personId };
    return withPerson(idea(), { id: D().findPerson(await D().gatherPeople([found]), found).id, name: ask.name });
  }
  async function add() {
    const got = await pickPerson({ idea: { dream: dreamIds(idea()), people: ideaPeople(idea()).map((p) => p.id) } });
    if (!got) return;
    if (got.make) { await changed(await make(got.make)); return; }
    if (got.dream) { await changed(withDream(idea(), got.dream)); return; }
    const listed = dreamNamed(readDream(localStorage), got.name);
    await changed(listed ? withDream(idea(), listed.id) : withPerson(idea(), { id: got.id, name: got.name || `@${got.instagram || got.tiktok}` }));
  }
  box.addEventListener('click', (e) => {
    const off = e.target.closest('[data-dream-off]');
    const personOff = e.target.closest('[data-person-off]');
    if (off) changed(withoutDream(idea(), off.dataset.dreamOff)).catch(console.error);
    else if (personOff) changed(withoutPerson(idea(), personOff.dataset.personOff)).catch(console.error);
    else if (e.target.closest('[data-dream-add]')) add().catch(console.error);
  });
  draw();
}
