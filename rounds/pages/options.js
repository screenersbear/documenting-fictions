// Options, from the band's menu: Your messages (the starter message for each
// kind of move, pages/messages.js; on the section bar until 21 Nov), how many moves a day (three, at most five),
// the days off, Sync (through GitHub), Import people, Bring in
// from Callback (ONE-TIME, Starky's own move: out again when it's done; inside the suite
// only, never in Rounds on its own), Back up and Restore a backup (pages/backup.js), and
// How it works. (Work days, there for pitches and follow ups, and the newsletter
// lists to export left on 18 Dec.)
import { openSheet } from '../components/sheet.js';
import { CHEV } from '../components/icons.js';
import { getSetting, setSetting } from '../data/db.js';
import { PER_DAY, MOST, perDayOf } from '../data/today.js';
import { paceLine, tell } from '../data/brain-lines.js';
import { WEEK, daysOffOf, toggleOff } from '../data/work-days.js';
import { openImport } from './import.js';
import { openFromCallback } from './from-callback.js'; // ONE-TIME: out when Starky's move from Callback is done
import { openIntro } from './intro.js';
import { syncRowHtml, openSync } from './sync-sheet.js';
import { backUp, restoreBackup } from './backup.js';

const row = (attr, label, detail = '') => `<button type="button" class="choice" ${attr}><span class="choice-text"><span class="choice-label">${label}</span>${detail ? `<span class="choice-detail">${detail}</span>` : ''}</span>${CHEV}</button>`;

// onChange: something Today or People shows has changed.
// autoHandler: what to do after each sync, once sync is turned on here.
export async function openOptions(onChange, autoHandler) {
  const [perDay, workDays, daysOff, syncRow] = await Promise.all([getSetting('perDay', PER_DAY), getSetting('workDays', null), getSetting('daysOff', null), syncRowHtml()]);
  let n = perDayOf(perDay);
  let off = daysOffOf(daysOff);
  const chips = (on, attr) => WEEK.map(([d, name]) => `<button type="button" class="day-chip${on.includes(d) ? ' on' : ''}" ${attr}="${d}" aria-pressed="${on.includes(d)}">${name}</button>`).join('');
  const s = openSheet({
    title: 'Options',
    body: `
      <div class="switch-row"><span>Moves a day</span>
        <span class="stepper"><button type="button" data-step="-1" aria-label="Fewer"><span>−</span></button><output data-n>${n}</output><button type="button" data-step="1" aria-label="More"><span>+</span></button></span></div>
      <div class="work-days"><span class="field-label">Days off</span><div class="day-chips" data-chips="off">${chips(off, 'data-off')}</div><p class="work-days-note">Nothing comes up on these days.</p></div>
      <div class="choice-list">
        ${row('data-messages', 'Your messages', 'The words each kind of move starts with')}
        ${syncRow}
        ${row('data-import', 'Import people', 'From a CSV file')}
        ${window.DF_SUITE ? row('data-callback', 'Bring in from Callback', 'From a Callback backup') : ''}
        ${row('data-brain', 'For the brain', 'What Rounds writes down for it, and your switches')}
        ${row('data-backup', 'Back up')}
        ${row('data-restore', 'Restore a backup')}
        ${row('data-intro', 'How it works')}
      </div>`,
  });
  const out = s.body.querySelector('[data-n]');
  s.body.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.off) {
      off = toggleOff(off, Number(b.dataset.off), workDays);
      s.body.querySelector('[data-chips="off"]').innerHTML = chips(off, 'data-off');
      await setSetting('daysOff', off);
      onChange();
    } else if (b.dataset.step) {
      const to = Math.min(MOST, Math.max(1, n + Number(b.dataset.step)));
      if (to === n) return;
      n = to;
      out.textContent = String(n);
      await setSetting('perDay', n);
      tell(paceLine(n));
      onChange();
    } else if (b.matches('[data-messages]')) { s.close(); location.hash = '#/messages'; }
    else if (b.matches('[data-import]')) { s.close(); openImport(onChange); }
    else if (b.matches('[data-callback]')) { s.close(); openFromCallback(onChange); } // ONE-TIME, with its row above
    else if (b.matches('[data-sync]')) { s.close(); openSync(onChange, autoHandler); }
    else if (b.matches('[data-intro]')) { s.close(); openIntro(); }
    else if (b.matches('[data-brain]')) { s.close(); window.DFBrainSheet?.open({ here: 'rounds' }); }
    else if (b.matches('[data-backup]')) backUp();
    else if (b.matches('[data-restore]')) restoreBackup(() => s.close());
  });
  return s;
}
