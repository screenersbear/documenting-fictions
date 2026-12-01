// Making a PDF of a whole tag (Starky, 1 Dec), from the tag's ... menu. A
// sheet shows every photo in it, in the tag's order; tapping one takes it out
// (tap again to put it back). Then each photo left in is one page, at its own
// shape, and the PDF is handed over to save or share.
import { fullUrl, photosIn, sortList, sortOf, thumbUrl } from '../data/library.js';
import { keptPhotos, flipOut, pagePoints, keptWords, pdfName } from '../data/tag-pdf.js';
import { makePdf } from '../data/pdf.js';
import { openSheet } from '../components/sheet.js';
import { handOver } from '../components/hand-over.js';
import { toast, hideToast } from '../components/toast.js';
import { ICONS } from '../components/icons.js';
import { esc, loadImage, canvasToBlob } from '../components/util.js';

const MAX_PX = 2400; // the long side Ref keeps every photo at

export function tagPdf(folder) {
  const photos = sortList(photosIn(folder.id), sortOf(folder.id));
  if (!photos.length) return;
  let out = new Set();
  const tile = (p) => `<button type="button" class="pdf-pick" data-id="${esc(p.id)}" aria-pressed="true" aria-label="${esc(p.name || 'Photo')}"><img src="${thumbUrl(p)}" alt="" decoding="async" draggable="false" /><span class="pdf-out" aria-hidden="true">${ICONS.x}</span></button>`;
  const sh = openSheet({
    title: `PDF of ${folder.name}`,
    className: 'pdf-sheet',
    body: `
      <p class="sheet-message pdf-words"></p>
      <div class="pdf-picks">${photos.map(tile).join('')}</div>
      <div class="sheet-actions one"><button type="button" class="btn primary" data-make>Make the PDF</button></div>`,
  });
  const words = sh.body.querySelector('.pdf-words');
  const make = sh.body.querySelector('[data-make]');
  const paint = () => {
    const kept = keptPhotos(photos, out).length;
    words.textContent = `${keptWords(kept, photos.length)}, one to a page. Tap a photo to leave it out.`;
    make.disabled = !kept;
  };
  sh.body.querySelector('.pdf-picks').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    out = flipOut(out, b.dataset.id);
    b.setAttribute('aria-pressed', String(!out.has(b.dataset.id)));
    paint();
  });
  make.addEventListener('click', async () => {
    const kept = keptPhotos(photos, out);
    if (!kept.length) return;
    sh.close();
    const pages = await drawPages(kept);
    if (!pages) return;
    const file = new File([makePdf(pages)], pdfName(folder.name), { type: 'application/pdf' });
    handOver([file], { title: 'Your PDF is ready', name: folder.name, pages: pages.length });
  });
  paint();
}

// Each photo as a full-size JPEG page: [{ w, h (points), pxW, pxH, jpeg }], or null.
async function drawPages(list) {
  const pages = [];
  try {
    for (let i = 0; i < list.length; i++) {
      toast(`Making page ${i + 1} of ${list.length}`, { ms: 60000 });
      const img = await loadImage(await fullUrl(list[i].id));
      const k = Math.min(1, MAX_PX / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#FFFFFF'; // a see-through photo is on white, not black, once it's a JPEG
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const jpeg = await canvasToBlob(c, 'image/jpeg', 0.88);
      pages.push({ ...pagePoints(c.width, c.height), pxW: c.width, pxH: c.height, jpeg });
      c.width = c.height = 0; // iOS has a small budget for canvases
    }
  } catch (e) {
    console.error(e);
    toast('Could not make the PDF');
    return null;
  }
  hideToast();
  return pages;
}
