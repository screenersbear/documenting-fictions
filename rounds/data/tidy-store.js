// Rounds opening: anyone saved before 18 Dec made to fit the three groups
// and the moves left (data/plan.js, tidyPerson): a Client is a
// Collaborator now, a Prospect is New, and a pitch or follow up still
// planned becomes their group's first move. Only those who changed are
// saved, once. Nothing about them is lost: their history stays as it was.
import { listPeople, savePeople } from './db.js';
import { tidyPerson } from './plan.js';
import { dayOf } from './dates.js';

export async function tidyPeople(today = dayOf()) {
  const people = await listPeople();
  const changed = people.map((p) => tidyPerson(p, today)).filter((p, i) => p !== people[i]);
  if (changed.length) await savePeople(changed);
  return changed.length;
}
