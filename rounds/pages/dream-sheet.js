// Adding to the Dream list, or changing an entry (data/dream.js): NAME,
// PERSON or BRAND, WHY (one line), and AN IDEA FOR THEM (optional). From
// someone's page in Rounds it starts with them. Remove, for an entry
// already there, asks first.
import { openSheet } from '../components/sheet.js';
import { confirmSheet } from '../components/dialogs.js';
import { esc, uuid } from '../components/util.js';
import { DREAM_KINDS, putEntry, dropEntry } from '../data/dream.js';
import { getDream, saveDream } from '../data/dream-store.js';

const field = (label, name, value, more = '') => `<label class="field"><span class="field-label">${label}</span><input type="text" name="${name}" value="${esc(value)}" autocomplete="off" ${more} /></label>`;
const kindChip = (k, on) => `<button type="button" class="pick-chip${on ? ' on' : ''}" data-kind="${k}" aria-pressed="${on}">${DREAM_KINDS[k]}</button>`;

// entry: the one to change (none for a new one); person: someone in Rounds to start with.
export function openDreamSheet(after, { entry = null, person = null } = {}) {
  const e = entry || { id: '', name: person ? person.name : '', kind: 'person', why: '', idea: '', personId: person ? person.id : '' };
  let kind = e.kind;
  const s = openSheet({
    title: entry ? e.name : 'Someone you dream of',
    className: 'sheet-small dream-sheet',
    body: `<div class="form">
      ${field('Name', 'name', e.name, 'maxlength="80" placeholder="A person or a brand"')}
      <div class="pick-chips dream-kinds">${Object.keys(DREAM_KINDS).map((k) => kindChip(k, k === kind)).join('')}</div>
      ${field('Why', 'why', e.why, 'maxlength="140" placeholder="One line on why"')}
      ${field('An idea for them (optional)', 'idea', e.idea, 'maxlength="140" placeholder="Portraits in their own studio"')}
      </div>
      <div class="moment-btns"><button type="button" class="btn primary" data-save ${e.name ? '' : 'disabled'}>${entry ? 'Save' : 'Add to the list'}</button>
      ${entry ? '<button type="button" class="btn secondary" data-remove>Take off the list</button>' : ''}</div>`,
  });
  const $ = (sel) => s.body.querySelector(sel);
  const value = (name) => $(`[name="${name}"]`).value;
  $('[name="name"]').addEventListener('input', (ev) => { $('[data-save]').disabled = !ev.target.value.trim(); });
  s.body.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-kind]');
    if (!b) return;
    kind = b.dataset.kind;
    s.body.querySelectorAll('[data-kind]').forEach((c) => { const on = c.dataset.kind === kind; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
  });
  $('[data-save]').addEventListener('click', async () => {
    const next = { ...e, id: e.id || `dr-${uuid()}`, name: value('name'), kind, why: value('why'), idea: value('idea') };
    s.close();
    await saveDream(putEntry(await getDream(), next));
    await after();
  });
  $('[data-remove]')?.addEventListener('click', async () => {
    s.close();
    const yes = await confirmSheet({ title: `Take ${e.name} off the list?`, message: 'Ideas in Ref tagged with them keep their tag.', confirmLabel: 'Take off' });
    if (!yes) return;
    await saveDream(dropEntry(await getDream(), e.id));
    await after();
  });
  return s;
}
