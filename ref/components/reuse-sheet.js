// Use it again, on a board in Past shoots (Starky, 23 Dec): first a card
// that says what it does, then one that asks for the copy's name and which
// shoot it's for, if any. Nothing is made until the second one's button.
// Resolves { name, shootId } (shootId null for no shoot yet), or null when
// he backs out of either. The rows look like Send to shoot's (send-sheet.css).
import { openSheet } from './sheet.js';
import { confirmSheet } from './dialogs.js';
import { CAMERA } from './shoot-picker.js';
import { esc } from './util.js';

// shoots: [{ id, name, line, photo }], or null when boards can't go to shoots here.
export async function askReuse({ boardName, name, shoots }) {
  const go = await confirmSheet({
    title: 'Use it again',
    message: `This makes a copy of <b>${esc(boardName)}</b>, with the same pages and photos, to change for another shoot. The original stays in Past shoots, just as it was.`,
    confirmLabel: 'Continue',
  });
  return go ? askNameAndShoot(name, shoots) : null;
}

function askNameAndShoot(name, shoots) {
  return new Promise((resolve) => {
    let answer = null;
    let pick = '';
    const row = (id, title, line, photo) => `
      <button type="button" class="send-shoot" role="radio" aria-checked="${id === pick}" data-shoot="${esc(id)}">
        <span class="send-thumb">${photo ? `<img src="${esc(photo)}" alt="" />` : CAMERA}</span>
        <span class="send-words"><span class="send-name">${esc(title)}</span><span class="send-line">${esc(line)}</span></span>
        <span class="send-radio" aria-hidden="true"></span>
      </button>`;
    const s = openSheet({
      title: 'Your copy',
      className: 'send-sheet reuse-sheet',
      body: `
        <form class="form" data-form>
          <label class="field">
            <span class="field-label">Name</span>
            <input type="text" name="v" value="${esc(name)}" maxlength="80" autocomplete="off" enterkeyhint="done" />
          </label>
          ${shoots ? `<span class="field-label choice-heading">Add it to a shoot</span>
          <div class="send-list" role="radiogroup" aria-label="Shoot">
            ${row('', 'No shoot yet', shoots.length ? 'You can send it to one later' : 'None coming up in The Eye')}
            ${shoots.map((x) => row(x.id, x.name, x.line, x.photo)).join('')}
          </div>` : ''}
          <div class="sheet-actions one"><button type="submit" class="btn primary">Make the copy</button></div>
        </form>`,
      onClose: () => resolve(answer),
    });
    const input = s.body.querySelector('input');
    s.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-shoot]');
      if (!b) return;
      pick = b.dataset.shoot;
      s.body.querySelectorAll('[data-shoot]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    });
    s.body.querySelector('[data-form]').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value.trim();
      if (!v) { input.focus(); return; }
      answer = { name: v, shootId: pick || null };
      s.close();
    });
  });
}
