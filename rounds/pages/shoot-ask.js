// SHOOTING TOGETHER SOON? on a person's page (Starky, 5 Dec: "Yes, let's
// shoot" read as vague; as a question, with the next steps to pick from).
// They said yes: a Client now, with SAY THANKS FOR THE YES next (the same
// Yes as after a pitch, pages/person-pitch.js). Not yet: the one sheet
// opens on a Pitch to write to them. Not now: nothing changes.
import { choiceSheet } from '../components/dialogs.js';
import { toast } from '../components/toast.js';
import { firstName } from '../data/fill.js';
import { answer } from './person-pitch.js';
import { writeTo } from './move-done.js';

export async function openShootAsk(p, pitched, redraw) {
  const who = firstName(p.name) || 'They';
  const pick = await choiceSheet({
    title: 'Shooting together soon?',
    options: [
      { key: 'yes', label: `Yes, ${who} said yes`, detail: 'A Client now, with a thank-you for the yes next.' },
      { key: 'pitch', label: 'Not yet. Pitch them', detail: 'Write the pitch now.' },
      { key: 'no', label: 'Not now', detail: 'Nothing changes.' },
    ],
  });
  if (pick === 'yes') { await answer(p, 'yes', pitched); await redraw(); toast(`${who} is a Client now. Say thanks for the yes next.`); }
  else if (pick === 'pitch') writeTo(p, redraw, { chip: 'pitch' });
}
