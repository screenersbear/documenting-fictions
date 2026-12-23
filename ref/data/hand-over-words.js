// What the sheet that hands over finished files says and offers: a board's
// Export, a tag's PDF. On a computer, Save to computer comes first, with Share
// beside it where the browser can (Starky, 23 Dec); on a phone it's the one
// button for the share sheet. Only words
// (unit tested: tests/unit/ref/hand-over-words.test.mjs).
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// files: how many; bytes: their size together; pages: a PDF's pages, or
// nothing for images; computer: a mouse, not a finger; share: the browser can
// share them. Gives { line, buttons: [{ act: 'save' | 'share', label }] }, the
// main button last.
export function handOverWords({ files, bytes, pages, computer, share }) {
  const pdf = !!pages;
  const zip = files > 1;
  const size = `${pdf ? count(pages, 'page', 'pages') : count(files, 'image', 'images')}, ${(bytes / 1048576).toFixed(1)} MB.`;
  if (computer) {
    const save = { act: 'save', label: 'Save to computer' };
    return { line: zip ? `${size} Saved together as one ZIP.` : size, buttons: share ? [{ act: 'share', label: 'Share' }, save] : [save] };
  }
  if (share) return { line: size, buttons: [{ act: 'share', label: pdf ? 'Save or share' : `Save ${zip ? `all ${files}` : 'it'} or share` }] };
  return { line: size, buttons: [{ act: 'save', label: zip ? `Download ${files} as ZIP` : 'Download' }] };
}
