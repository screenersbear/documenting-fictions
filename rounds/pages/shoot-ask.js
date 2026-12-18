// SHOOTING TOGETHER SOON? on a person's page (Starky, 5 Dec: a question,
// with the next steps to pick from; 18 Dec: no more "as a client", the
// pitch left with it). Yes: a Collaborator, with PLAN THE MOOD BOARD next,
// passed to Ref for a board (data/shoot-yes.js). Not yet: the one sheet
// opens on Working together, to reach out to make something. Not now:
// back to how they were before a yes. The page's menu opens it too.
import { choiceSheet } from '../components/dialogs.js';
import { toast } from '../components/toast.js';
import { firstName } from '../data/fill.js';
import { savePerson } from '../data/db.js';
import { answerYes, answerNotNow, saidYes } from '../data/shoot-yes.js';
import { passToRef, takeBackFromRef } from '../data/to-ref.js';
import { dayOf } from '../data/dates.js';
import { writeTo } from './move-done.js';

// An answer: saved, and a yes passed to Ref (or taken back from it, if Ref
// hasn't started their board).
export async function answer(person, key) {
  const yes = key === 'yes';
  if (yes === saidYes(person) && (yes || person.pitch)) return person;
  const after = yes ? answerYes(person, dayOf()) : answerNotNow(person, dayOf());
  await savePerson(after);
  if (yes) await passToRef(after).catch(() => null);
  else if (saidYes(person)) await takeBackFromRef(person).catch(() => {});
  return after;
}

export async function openShootAsk(p, redraw) {
  const who = firstName(p.name) || 'They';
  const yes = saidYes(p);
  const pick = await choiceSheet({
    title: 'Shooting together soon?',
    options: [
      { key: 'yes', label: 'Yes', current: yes, detail: 'A collaborator, with the mood board to plan next.' },
      { key: 'reach', label: 'Not yet. Reach out to make something', detail: 'Write to them now.' },
      { key: 'no', label: 'Not now', current: !!p.pitch && p.pitch.answer === 'no', detail: yes ? 'Back to how they were.' : 'Nothing changes.' },
    ],
  });
  if (pick === 'yes') { await answer(p, 'yes'); await redraw(); toast(`${who} is a collaborator. Plan the mood board next.`); }
  else if (pick === 'no') { await answer(p, 'no'); await redraw(); }
  else if (pick === 'reach') writeTo(p, redraw, { chip: 'together' });
}
