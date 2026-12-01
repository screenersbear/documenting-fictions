// Handing finished files over: a sheet with one button, a new tap, because
// iOS won't open the share sheet after a long wait. On a phone it saves or
// shares them; on a computer it downloads them, several as one ZIP. Used by a
// board's Export and a tag's PDF.
import { openSheet } from './sheet.js';
import { slug, downloadBlob } from './util.js';

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const shareable = (files) => { try { return !!navigator.canShare?.({ files }); } catch { return false; } };

// files: File[]; title: the sheet's; name: what they're of (the share's
// title, the ZIP's name); pages: how many pages a PDF has.
export function handOver(files, { title, name, pages }) {
  const mb = (files.reduce((t, f) => t + f.size, 0) / 1048576).toFixed(1);
  const pdf = files[0].type === 'application/pdf';
  const what = pdf ? count(pages, 'page', 'pages') : count(files.length, 'image', 'images');
  const share = shareable(files);
  const label = share ? (pdf ? 'Save or share' : `Save ${files.length === 1 ? 'it' : `all ${files.length}`} or share`) : files.length > 1 ? `Download ${files.length} as ZIP` : 'Download';
  const sh = openSheet({ title, className: 'sheet-small', body: `<p class="sheet-message">${what}, ${mb} MB.</p><div class="sheet-actions one"><button type="button" class="btn primary" data-send>${label}</button></div>` });
  sh.body.querySelector('[data-send]').addEventListener('click', async () => {
    if (share) {
      try { await navigator.share({ files, title: name }); } catch {}
    } else if (files.length === 1) downloadBlob(files[0], files[0].name);
    else downloadBlob(await zipFile(files), `${slug(name)}.zip`);
    sh.close();
  });
}

// Several files as one ZIP, with the zip writer the backups use.
async function zipFile(files) {
  const P = window.DFDataParts;
  const entries = [];
  for (const f of files) entries.push({ name: f.name, blob: f, crc: await P.crcOf(f) });
  return P.zipOf(entries);
}
