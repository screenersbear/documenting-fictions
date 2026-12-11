// A move done, and what the toast offers after it (Tightening Rounds, 16
// Nov). WRITE TO, or DONE on a Today card, opens the one sheet
// (pages/one-sheet.js), which saves everything at once: "Done." with UNDO
// ("Done, with a promise." with one made; "Done. Marked as kept." from KEPT
// IT on one of yours: keeps).
// (Since 18 Nov a swipe only flips through the cards: pages/today.js.)
import { toast } from '../components/toast.js';
import { undoOneMove } from '../data/one-move-store.js';
import { doneWords } from '../data/move-promise.js';
import { openOneMove } from './one-sheet.js';
import { openBoardPlan } from './board-plan.js';
import { boardWords } from '../data/board-plan.js';

// The one sheet for someone; once it's saved, gone(done) (the card going,
// for their due move) and the screen drawn again. chip: WHAT KIND to start
// on; keeps and keptOnly: as the one sheet takes them.
// A yes due (and nothing else asked for): Plan the mood board instead (pages/board-plan.js, 11 Dec).
export function writeTo(person, redraw, { chip, gone = () => null, keeps = null, keptOnly } = {}) {
  if (!chip && !keeps && !person.letGo && person.next?.kind === 'yes') {
    return openBoardPlan(person, {
      after: async (done, due) => {
        await gone(done);
        await redraw();
        toast(boardWords(due), { action: { label: 'Undo', run: () => undoOneMove(done).then(redraw) } });
      },
    });
  }
  return openOneMove(person, {
    chip,
    keeps,
    keptOnly,
    after: async (done) => {
      await gone(done);
      await redraw();
      toast(doneWords(done), { action: { label: 'Undo', run: () => undoOneMove(done).then(redraw) } });
    },
  });
}
