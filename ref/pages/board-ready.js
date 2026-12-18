// Ready to send? (Starky, 18 Dec): a light look at what the board covers,
// from the labels on its pages (data/page-labels.js) and the shoot's
// elevator pitch for the story. Each thing missing is one tap to add a page
// for it. It comes up before Export only on a board that uses labels and
// still misses something, and from More any time; it never stops the export.
import { choiceSheet } from '../components/dialogs.js';
import { toast } from '../components/toast.js';
import { boardPitch } from '../components/board-pitch.js';
import { boardCover, isCovered, missingFrom, whereWords, asksBeforeExport } from '../data/page-labels.js';

export function addReady(ed) {
  Object.assign(ed, { readyCheck });

  // true: go on (to the export); false: he's adding a page instead.
  async function readyCheck(beforeExport) {
    const cover = boardCover(ed.board, await boardPitch(ed.board.id, ed.eyeShoot));
    const missing = missingFrom(cover);
    if (beforeExport && !asksBeforeExport(cover)) return true;
    if (!missing.length) { toast('Story, styling, makeup, hair and location: all here'); return true; }
    const have = cover.filter(isCovered);
    const key = await choiceSheet({
      title: 'Ready to send?',
      message: have.length ? 'Tap anything missing to add a page for it.' : 'Nothing labelled yet. Tap one to add a page for it.',
      options: [
        ...missing.map((c) => ({ key: `add:${c.id}`, label: `Add a ${c.name.toLowerCase()} page`, detail: c.id === 'story' ? 'No story page, and no pitch on the shoot' : 'Not on the board yet' })),
        ...(have.length ? [{ heading: 'Already here' }, ...have.map((c) => ({ key: `at:${c.id}`, label: c.name, detail: whereWords(c), current: true }))] : []),
        { key: 'go', label: beforeExport ? 'Export as it is' : 'Looks good' },
      ],
    });
    if (key && key.startsWith('add:')) { ed.addPage(key.slice(4)); return false; }
    if (key && key.startsWith('at:')) {
      const c = cover.find((x) => x.id === key.slice(3));
      if (c.pages.length) ed.goTo(c.pages[0] - 1, c.pages[0] - 1 > ed.at ? 1 : -1);
      return false;
    }
    return true; // Export as it is, Looks good, or closed: never in the way
  }
}
