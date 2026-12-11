// SHOOTING TOGETHER SOON? on a person's page (Starky, 5 Dec: "Yes, let's
// shoot" read as vague; as a question, with the next steps to pick from).
// They said yes, as a collaborator (Starky, 7 Dec: a collaborator who wants
// to shoot again isn't a client): a Regular, with Working together next.
// As a client: a Client now, with PLAN THE MOOD BOARD next (11 Dec; was SAY THANKS FOR THE YES) (the same Yes
// as after a pitch, pages/person-pitch.js). Not yet: the one sheet opens on
// a Pitch to write to them. Not now: nothing changes. The page's menu opens
// it too, so a yes can be changed from client to collaborator and back.
import { choiceSheet } from '../components/dialogs.js';
import { toast } from '../components/toast.js';
import { firstName } from '../data/fill.js';
import { savePerson } from '../data/db.js';
import { answerCollab, saidCollab } from '../data/pitch.js';
import { takeBackFromRef } from '../data/to-ref.js';
import { dayOf } from '../data/dates.js';
import { answer } from './person-pitch.js';
import { writeTo } from './move-done.js';

// A collaborator's yes: saved, and a client yes passed to Ref before taken back.
export async function answerAsCollaborator(p) {
  if (saidCollab(p)) return p;
  const after = answerCollab(p, dayOf());
  await savePerson(after);
  if (p.pitch && p.pitch.answer === 'yes') await takeBackFromRef(p).catch(() => {});
  return after;
}

export async function openShootAsk(p, pitched, redraw) {
  const who = firstName(p.name) || 'They';
  const was = p.pitch ? p.pitch.answer : '';
  const pick = await choiceSheet({
    title: 'Shooting together soon?',
    options: [
      { key: 'collab', label: `Yes, as a collaborator`, current: was === 'collab', detail: 'A Regular, with Working together next to plan it.' },
      { key: 'yes', label: `Yes, as a client`, current: was === 'yes', detail: 'A Client now, with the mood board to plan next.' },
      { key: 'pitch', label: 'Not yet. Pitch them', detail: 'Write the pitch now.' },
      { key: 'no', label: 'Not now', detail: 'Nothing changes.' },
    ],
  });
  if (pick === 'collab') { await answerAsCollaborator(p); await redraw(); toast(`${who} is a collaborator. Working together is next.`); }
  else if (pick === 'yes') { await answer(p, 'yes', pitched); await redraw(); toast(`${who} is a Client now. Plan the mood board next.`); }
  else if (pick === 'pitch') writeTo(p, redraw, { chip: 'pitch' });
}
