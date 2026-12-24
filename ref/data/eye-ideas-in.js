// Brings The Eye's ideas into Ref, once (Starky, 23 Dec; which and how:
// data/eye-ideas.js). Runs after Ref's first sync turn, so ones another
// device brought in are here already. The Eye is only read.
import * as db from './db.js';
import { importFiles } from './photos.js';
import { readEyePhotos, wholeList } from './eye-faces.js';
import { shootsToBring, peopleOnShoot, pictureKeys, picturesOf, ideaFromShoot, ideaIdFor, readDone, keepDone } from './eye-ideas.js';

// Resolves how many came in.
export async function takeEyeIdeas() {
  const D = window.DFData;
  const state = D && D.inSuite() ? D.eyeState() : null;
  const shoots = shootsToBring(state && state.shoots, await db.listIdeas(), readDone(localStorage));
  if (!shoots.length) return 0;
  const rows = await readEyePhotos(shoots.flatMap((s) => pictureKeys(s.id)), undefined, wholeList);
  for (const s of shoots) {
    const files = await Promise.all(picturesOf(s.id, rows).map(async (src, n) => new File([await (await fetch(src)).blob()], `${s.title || 'Idea'} ${n + 1}.jpg`, { type: 'image/jpeg' })));
    const { photos } = await importFiles(files, null, { ideaOnly: ideaIdFor(s.id) });
    const found = peopleOnShoot(s);
    const records = found.length ? await D.gatherPeople(found) : [];
    const people = found.map((f) => ({ id: D.findPerson(records, f)?.id, name: f.name })).filter((p) => p.id);
    await db.saveIdea(ideaFromShoot(s, photos.map((p) => p.id), people));
    keepDone(localStorage, s.id);
  }
  return shoots.length;
}
