// A person's ... menu (04-person): Edit, a photo (users can add one for
// team members too: The Eye only has talent photos; cropped first since 20
// Nov, pages/person-photo.js), Shooting together soon? (pages/shoot-ask.js,
// always there since 20 Nov, so a yes can be changed),
// Add a promise (pages/promise-add.js, 21 Nov), On the Dream list (18 Dec,
// pages/dream-sheet.js), Merge with... (rounds/11), Let go, which keeps everything (or Bring
// back), and Delete, which asks first and can't be undone (16 Nov), naming
// their open promises and saying their mood board in Ref stays (pitfalls,
// 21 Nov: data/delete-words.js).
import { choiceSheet, confirmSheet } from '../components/dialogs.js';
import { removePhoto, hasOwnPhoto } from '../components/photo.js';
import { changePhoto } from './person-photo.js';
import { toast } from '../components/toast.js';
import { savePerson } from '../data/db.js';
import { deletePerson } from '../data/people-store.js';
import { forgetPhoto } from '../components/photo.js';
import { letGo, bringBack } from '../data/person.js';
import { dayOf } from '../data/dates.js';
import { openEdit } from './person-edit.js';
import { openShootAsk } from './shoot-ask.js';
import { saidYes } from '../data/shoot-yes.js';
import { openMergeWith } from './merge-sheet.js';
import { openAddPromise } from './promise-add.js';
import { deleteWords } from '../data/delete-words.js';
import { refLinkFor } from '../data/to-ref.js';
import { openDreamSheet } from './dream-sheet.js';
import { getDream } from '../data/dream-store.js';
import { entryFor } from '../data/dream.js';

export async function openPersonMenu(p, redraw) {
  const own = await hasOwnPhoto(p);
  const said = saidYes(p);
  const dream = entryFor(await getDream().catch(() => []), p);
  const pick = await choiceSheet({
    title: p.name,
    options: [
      { key: 'edit', label: 'Edit' },
      { key: 'photo', label: own ? 'Change the photo' : 'Choose a photo' },
      ...(own ? [{ key: 'unphoto', label: 'Remove the photo' }] : []),
      ...(p.letGo ? [] : [{ key: 'yes', label: 'Shooting together soon?', current: said, detail: said ? 'They said yes.' : '' }]),
      { key: 'promise', label: 'Add a promise' },
      { key: 'dream', label: dream ? 'On your Dream list' : 'Add to the Dream list', current: !!dream },
      { key: 'merge', label: 'Merge with...' },
      p.letGo ? { key: 'back', label: 'Bring back' } : { key: 'go', label: 'Let go' },
      { key: 'delete', label: 'Delete', danger: true, skip: true },
    ],
  });
  if (pick === 'edit') openEdit(p, redraw);
  else if (pick === 'photo') await changePhoto(p, redraw);
  else if (pick === 'unphoto') { await removePhoto(p); redraw(); }
  else if (pick === 'yes') await openShootAsk(p, redraw);
  else if (pick === 'promise') openAddPromise(p, redraw);
  else if (pick === 'dream') openDreamSheet(redraw, dream ? { entry: dream } : { person: p });
  else if (pick === 'merge') openMergeWith(p, (kept) => (kept.id === p.id ? redraw() : (location.hash = `#/person/${encodeURIComponent(kept.id)}`)));
  else if (pick === 'delete') {
    const link = await refLinkFor(p).catch(() => null);
    const yes = await confirmSheet({ title: `Delete ${p.name}?`, message: deleteWords(p, !!(link && link.toId)), confirmLabel: 'Delete', danger: true });
    if (!yes) return;
    await deletePerson(p);
    forgetPhoto(p.id);
    location.hash = '#/people';
    toast('Deleted, with everything logged with them.');
  } else if (pick === 'back') { await savePerson(bringBack(p, dayOf())); redraw(); }
  else if (pick === 'go') {
    const yes = await confirmSheet({ title: `Let ${p.name} go?`, message: 'They leave Today and your list of people. Everything about them is kept, and you can bring them back.', confirmLabel: 'Let go' });
    if (yes) { await savePerson(letGo(p)); redraw(); }
  }
}
