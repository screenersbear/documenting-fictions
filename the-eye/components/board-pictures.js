// Every picture on a shoot's mood board, in the order it's shown: the boards
// from Ref first (each page a picture), then the board's own photos. SHARE on
// the mood board (pages/shoot/moodboard-share.js) and the call sheet's Mood
// board section (pages/pdf/shoot-pdf-team.js) both send this, so a board made
// in Ref is never left out of one of them (Starky, 7 Dec).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addBoardPictures = function addBoardPictures(ed) {
  Object.assign(ed, { boardPictureSrcs, moodboardPictures, boardPicturesKey });

  // [src]: Ref's pages (boards as ed.refBoardsFor gives them), then the
  // board's own photos, leaving out any with no picture.
  function boardPictureSrcs(boards, images) {
    const pages = (Array.isArray(boards) ? boards : []).flatMap(b => (b && Array.isArray(b.pages) ? b.pages : []));
    const own = (Array.isArray(images) ? images : []).map(i => i && i.src);
    return [...pages, ...own].filter(src => typeof src === 'string' && src !== '');
  }

  // { srcs, urls }: the pictures, and the addresses made for Ref's pages, for
  // whoever shows them to let go of. Without Ref (or when it can't be read)
  // only the board's own photos.
  async function moodboardPictures(shootId) {
    const urls = [];
    const boards = ed.refApi ? await ed.refBoardsFor(shootId, urls).catch(() => []) : [];
    const images = await ed.idbGetImages(shootId);
    return { srcs: boardPictureSrcs(boards, images), urls };
  }

  // A short line that changes whenever the Ref boards sent to the shoot do
  // (one made, changed or taken away), for the call sheet to know when to
  // build again. '' without Ref.
  async function boardPicturesKey(shootId) {
    if (!ed.refApi) return '';
    const links = await ed.refApi.linksWhere({ toApp: 'the-eye', type: 'moodboard', toId: shootId }).catch(() => []);
    return links.map(l => `${l.id}@${l.updatedAt || ''}`).join('|');
  }
};
