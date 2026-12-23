// Edit, from a person's ... menu (04-person): their name, groups
// (Collaborator, New, Met at an event: chips that turn on together, as
// people/NOTES.md has it, 15 Nov; three since 18 Dec), handles (after a
// fixed @, components/handle-field.js), where you met, a note and an email.
// (The newsletter lists and the address left on 18 Dec; what's saved of
// them stays.) No phone numbers (rounds/NOTES.md).
import { openSheet } from '../components/sheet.js';
import { esc } from '../components/util.js';
import { handleFieldHtml, wireHandles } from '../components/handle-field.js';
import { getPerson, savePerson } from '../data/db.js';
import { mergeFields } from '../data/merge.js';
import { applyEdit } from '../data/person.js';
import { passEdit } from '../data/pass-edit.js';
import { GROUPS, GROUP_KEYS, groupsOf, toggleGroup } from '../data/plan.js';
import { dayOf } from '../data/dates.js';

const field = (label, name, value, more = '') => `<label class="field"><span class="field-label">${label}</span><input type="text" name="${name}" value="${esc(value)}" autocomplete="off" ${more} /></label>`;
const GROUP_WORDS = {
  regular: 'People you make things with. A check-in every six weeks.',
  new: 'Just met, or shot once. Thanks or hello, then a check-in.',
  guest: 'People you met at an event. One friendly note.',
};

// The chips (the pill chips of styles/done-note.css), and a line on what
// the groups that are on do.
const chipsHtml = (on) => GROUP_KEYS.map((k) => `<button type="button" class="pick-chip${on.includes(k) ? ' on' : ''}" data-group="${k}" aria-pressed="${on.includes(k)}">${GROUPS[k]}</button>`).join('');
const wordsOf = (on) => on.map((k) => GROUP_WORDS[k]).join(' ');

export function openEdit(p, onSaved) {
  let groups = groupsOf(p);
  const s = openSheet({
    title: 'Edit',
    body: `
      <form class="form" data-form>
        ${field('Name', 'name', p.name, 'required')}
        <div class="field"><span class="field-label" id="groupsLabel">Groups</span>
          <div class="pick-chips edit-groups" role="group" aria-labelledby="groupsLabel">${chipsHtml(groups)}</div>
          <p class="edit-groups-words" data-group-words>${esc(wordsOf(groups))}</p></div>
        ${handleFieldHtml('Instagram', 'instagram', p.instagram)}
        ${handleFieldHtml('TikTok', 'tiktok', p.tiktok)}
        ${field('Website', 'website', p.website, 'autocapitalize="off" spellcheck="false" inputmode="url"')}
        ${field('Where you met', 'where', p.where)}
        <label class="field"><span class="field-label">Note</span><textarea name="note" rows="2">${esc(p.note)}</textarea></label>
        ${field('Email', 'email', p.email, 'autocapitalize="off" spellcheck="false" inputmode="email"')}
        <div class="sheet-actions">
          <button type="button" class="btn secondary" data-close>Cancel</button>
          <button type="submit" class="btn primary">Save</button>
        </div>
      </form>`,
  });
  const form = s.body.querySelector('form');
  wireHandles(form);
  const chips = s.body.querySelector('.edit-groups');
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('[data-group]');
    if (!b) return;
    groups = toggleGroup(groups, b.dataset.group);
    chips.innerHTML = chipsHtml(groups);
    s.body.querySelector('[data-group-words]').textContent = wordsOf(groups);
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    // Only what was changed on the form: something that came from another
    // device while it was open is kept (22 Dec).
    const wanted = applyEdit(p, { ...f, groups }, dayOf());
    const live = await getPerson(p.id);
    const edited = live ? { ...mergeFields(p, wanted, live).merged, id: p.id, createdAt: p.createdAt, updatedAt: live.updatedAt } : wanted;
    await savePerson(edited);
    passEdit(p, edited).catch(() => {}); // The Eye and Ref follow a new name or handle
    s.close();
    onSaved(edited);
  });
  return s;
}
