// An idea started from the shelf (Starky, 18 Dec): the pencil's New idea and
// its bubble's "Got an idea for Noor yet?" (?idea=1, with &dream=<id> for
// who it's for) ask its name; words jotted in the pencil's box and sent to
// Ref (?idea=<the words>) become one straight away, named from them. Then
// the idea opens. The words: data/dream-ideas.js.
import * as db from '../data/db.js';
import { newIdea } from '../data/ideas.js';
import { readDream, ideaFromWords, withDream, keepDreamIdeas } from '../data/dream-ideas.js';
import { promptSheet } from '../components/dialogs.js';
import { toast } from '../components/toast.js';

export async function ideaFromShelf(param, dreamId = '') {
  const who = readDream(localStorage).find((e) => e.id === dreamId) || null;
  let name = '';
  let note = '';
  if (param === '1') {
    const first = who ? who.name.split(' ')[0] : '';
    name = await promptSheet({ title: 'New idea', label: first ? `What would you try with ${first}?` : 'What do you want to try?', placeholder: 'A shot, a light, a prop', confirmLabel: 'Add' });
  } else ({ name, note } = ideaFromWords(param));
  if (!name) return null;
  let idea = { ...newIdea(name), note };
  if (who) idea = withDream(idea, who.id);
  const saved = await db.saveIdea(idea);
  keepDreamIdeas(localStorage, await db.listIdeas());
  location.hash = `#/idea/${encodeURIComponent(saved.id)}`;
  if (param !== '1') toast('Your note is a new idea');
  return saved;
}
