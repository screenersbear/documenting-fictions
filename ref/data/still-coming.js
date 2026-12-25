// Which of a board's photos are still on their way from another device: they're
// on its pages, but their files aren't here yet, so a page drawn now would have
// blank places (24 Dec: they were sent and exported blank, with no word). A
// photo that's deleted is taken off every board, so one without a file is one
// still to come.

// The photos still to come, each once. getFile(id): its file, when it's here.
export async function stillComing(board, getFile) {
  const pages = board && Array.isArray(board.pages) ? board.pages : [];
  const ids = new Set(pages.flatMap((p) => (p && p.images) || []).filter((im) => im && im.id).map((im) => im.id));
  const out = [];
  for (const id of ids) if (!(await getFile(id))) out.push(id);
  return out;
}

// What the sheet says about n of them.
export const comingWords = (n) => (n === 1
  ? 'One photo is still on its way from your other device. Its place would be blank.'
  : `${n} photos are still on their way from your other device. Their places would be blank.`);
