// The board's Export (Starky, 21 Nov: images, not just a PDF). It asks which:
// IMAGES, each page a picture (saved to Photos or shared on a phone, a ZIP
// on a computer, as Layouts saves its slides), or a PDF, one file of them.
// Every page is drawn at full size from the photos, at its own size. Send to
// shoot is here too (Starky, 7 Dec: one button for both), not in More.
import { pageToCanvas } from '../components/board-page.js';
import { pageSize, exportWidth } from '../data/page-size.js';
import { makePdf } from '../data/pdf.js';
import { handOver } from '../components/hand-over.js';
import { choiceSheet } from '../components/dialogs.js';
import { toast, hideToast } from '../components/toast.js';
import { slug, canvasToBlob } from '../components/util.js';
import { exportLine, tell } from '../data/brain-lines.js';
import { sendToShoot, goAheadWith } from '../data/sendshoot.js';

// Left out while Mood boards is switched off (the shelf's HOW THEY CONNECT).
const sending = () => !window.DFConnect || window.DFConnect.connectOn('moodboards');

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function addExport(ed) {
  Object.assign(ed, { exportBoard });

  async function exportBoard() {
    if (ed.readyCheck && !(await ed.readyCheck(true))) return;
    const n = ed.board.pages.length;
    const key = await choiceSheet({ title: sending() ? 'Export or send' : 'Export', options: [
      { key: 'images', label: 'Images', detail: `${count(n, 'picture', 'pictures')}, one for each page. For Photos or to send` },
      { key: 'pdf', label: 'PDF', detail: 'One file of every page. To print or send' },
      ...(sending() ? [{ key: 'send', label: 'Send to shoot', detail: 'Put this board on a shoot in The Eye' }] : []),
    ] });
    if (!key) return;
    await ed.persist.flush?.();
    if (key === 'send') { await sendToShoot(ed.board); return; }
    if (!(await goAheadWith(ed.board))) return;
    const made = await drawPages(key === 'pdf' ? 0.88 : 0.92, key === 'pdf' ? 'PDF' : 'images');
    if (!made) return;
    tell(exportLine(key, n));
    if (key === 'pdf') ready(pdfFile(made), 'Your PDF is ready');
    else ready(made.map((m, i) => m.file(i)), 'Your images are ready');
  }

  // Each page as a JPEG: [{ blob, w, h (points), pxW, pxH, file(i) }], or null.
  async function drawPages(quality, word) {
    const out = [];
    const base = slug(ed.board.name);
    try {
      for (let i = 0; i < ed.board.pages.length; i++) {
        toast(`Making page ${i + 1} of ${ed.board.pages.length}`, { ms: 60000 });
        const page = ed.board.pages[i], s = pageSize(ed.board, page);
        const c = await pageToCanvas(ed.board, page, exportWidth(s));
        const blob = await canvasToBlob(c, 'image/jpeg', quality);
        out.push({ blob, w: s.W * 72, h: s.H * 72, pxW: c.width, pxH: c.height, file: (k) => new File([blob], `${base}-${String(k + 1).padStart(2, '0')}.jpg`, { type: 'image/jpeg' }) });
        c.width = c.height = 0;
      }
    } catch (e) {
      console.error(e);
      toast(`Could not make the ${word}`);
      return null;
    }
    hideToast();
    return out;
  }
  const pdfFile = (made) => [new File([makePdf(made.map((m) => ({ w: m.w, h: m.h, pxW: m.pxW, pxH: m.pxH, jpeg: m.blob })))], `${slug(ed.board.name)}.pdf`, { type: 'application/pdf' })];

  const ready = (files, title) => handOver(files, { title, name: ed.board.name, pages: ed.board.pages.length });
}
