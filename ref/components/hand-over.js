// Handing finished files over: a sheet with its own button, a new tap, because
// iOS won't open the share sheet after a long wait. On a phone it saves or
// shares them; on a computer it saves them there, several as one ZIP, or
// shares them. Used by a board's Export and a tag's PDF.
import { openSheet } from './sheet.js';
import { slug, downloadBlob, isPhone } from './util.js';
import { handOverWords } from '../data/hand-over-words.js';

const shareable = (files) => { try { return !!navigator.canShare?.({ files }); } catch { return false; } };

// files: File[]; title: the sheet's; name: what they're of (the share's
// title, the ZIP's name); pages: how many pages a PDF has.
export function handOver(files, { title, name, pages }) {
  const { line, buttons } = handOverWords({
    files: files.length,
    bytes: files.reduce((t, f) => t + f.size, 0),
    pages: files[0].type === 'application/pdf' ? pages : 0,
    computer: !isPhone(),
    share: shareable(files),
  });
  const main = buttons.length - 1;
  const sh = openSheet({ title, className: 'sheet-small', body: `<p class="sheet-message">${line}</p><div class="sheet-actions${main ? '' : ' one'}">${buttons.map((b, i) => `<button type="button" class="btn ${i === main ? 'primary' : 'secondary'}" data-send="${b.act}">${b.label}</button>`).join('')}</div>` });
  sh.body.querySelectorAll('[data-send]').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.send === 'share') {
      try { await navigator.share({ files, title: name }); } catch {}
    } else if (files.length === 1) downloadBlob(files[0], files[0].name);
    else downloadBlob(await zipFile(files), `${slug(name)}.zip`);
    sh.close();
  }));
}

// Several files as one ZIP, with the zip writer the backups use.
async function zipFile(files) {
  const P = window.DFDataParts;
  const entries = [];
  for (const f of files) entries.push({ name: f.name, blob: f, crc: await P.crcOf(f) });
  return P.zipOf(entries);
}
