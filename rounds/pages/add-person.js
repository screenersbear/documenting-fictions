// ADD SOMEONE (rounds/NOTES.md): a name, their handle (after a fixed @,
// components/handle-field.js), one line about where you met. They start as New, with a Say hello; Edit has the rest.
// DREAM PERSON, ticked, puts them on your Dream list too, and ADD +
// CONNECTION goes straight on to the one sheet for them (both 23 Dec).
import { openSheet } from '../components/sheet.js';
import { toast } from '../components/toast.js';
import { uuid, esc } from '../components/util.js';
import { TICK } from '../components/icons.js';
import { handleFieldHtml, wireHandles } from '../components/handle-field.js';
import { newPerson } from '../data/person.js';
import { savePerson } from '../data/db.js';
import { withPerson } from '../data/dream.js';
import { getDream, saveDream } from '../data/dream-store.js';
import { dayOf } from '../data/dates.js';

// onAdded(person, connect) runs once they're saved; connect: ADD +
// CONNECTION was the button, so their one sheet comes next (each screen
// opens it its own way). where: filled in already (Met anyone new? after an
// event, pages/event-ask.js).
export function openAddPerson(onAdded, { where = '' } = {}) {
  const s = openSheet({
    title: 'Add someone',
    body: `
      <form class="form" data-form>
        <label class="field"><span class="field-label">Name</span><input type="text" name="name" autocomplete="off" required /></label>
        ${handleFieldHtml('Instagram', 'instagram')}
        <label class="field"><span class="field-label">Where you met</span><input type="text" name="where" value="${esc(where)}" autocomplete="off" placeholder="The Brooklyn portrait meetup" /></label>
        <label class="save-msg"><input type="checkbox" class="save-msg-input" name="dream" /><span class="save-msg-box" aria-hidden="true">${TICK}</span>
          <span class="save-msg-words">Dream person<span class="save-msg-sub">Puts them on your Dream list too.</span></span></label>
        <div class="sheet-actions add-actions">
          <button type="submit" class="btn primary">Add</button>
          <button type="button" class="btn secondary" data-connect>Add + connection</button>
        </div>
      </form>`,
  });
  const form = s.body.querySelector('form');
  wireHandles(form);
  let connect = false;
  form.querySelector('[data-connect]').addEventListener('click', () => { connect = true; form.requestSubmit(); connect = false; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const then = connect;
    const { dream, ...f } = Object.fromEntries(new FormData(form));
    if (!f.name.trim()) { form.name.focus(); return; }
    const p = newPerson({ ...f, id: uuid() }, dayOf());
    await savePerson(p);
    if (dream) await saveDream(withPerson(await getDream(), p, `dr-${uuid()}`));
    s.close();
    toast(dream ? `${p.name} is in Rounds, and on your Dream list.` : `${p.name} is in Rounds.`);
    onAdded(p, then);
  });
  return s;
}
