// PAST MOOD BOARD (Starky, 7 Dec): planning a shoot with someone you've shot
// before, a button on its mood board shows the board from last time. These
// pick which shoots count, and the words on each; the button and its card
// are pages/shoot/past-board.js. Also the name a picture saves under, for
// the image viewer's Save image (components/image-viewer.js).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addPastBoards = function addPastBoards(ed) {
  Object.assign(ed, { pastBoardShoots, pastBoardWords, pictureFileName, pictureFile });
  const norm = n => String(n || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic' };

  // The other shoots with any of these talents (by name) dated before this
  // one (or before today, when it has no day yet), and any already shot with
  // no day on it, newest first. Shoots with no day come last.
  function pastBoardShoots(shootId, talents, date, today) {
    const names = new Set((Array.isArray(talents) ? talents : []).map(t => norm(t && t.name)).filter(Boolean));
    if (!names.size) return [];
    const until = date || today || '';
    return (ed.state.shoots || [])
      .filter(s => s && s.id !== shootId && (s.talents || []).some(t => names.has(norm(t && t.name))))
      .filter(s => (s.date ? !!until && s.date < until : ed.isPostCaptureStatus(s.status)))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  // A shoot's row on the card: { name, line } ("7 Nov 2025 · 12 pictures").
  // Its title first: every row is the same person, so their name says nothing.
  function pastBoardWords(s, count) {
    const n = Math.max(0, Number(count) || 0);
    const day = ed.dayWords(s.date);
    const year = /^\d{4}/.test(s.date || '') ? s.date.slice(0, 4) : '';
    return {
      name: String(s.title || '').trim() || ed.shootDisplayName(s),
      line: [day && `${day} ${year}`, `${n} ${n === 1 ? 'picture' : 'pictures'}`].filter(Boolean).join(' · '),
    };
  }

  // "June Park mood board 03.jpg": the shoot's name, the picture's place
  // (from 1), and the ending its kind has.
  function pictureFileName(base, idx, type) {
    const name = String(base || '').replace(/[—·]/g, '-').replace(/[^\w\- .]+/g, '').replace(/\s+/g, ' ').trim() || 'picture';
    const at = Number.isInteger(idx) && idx >= 0 ? ` ${String(idx + 1).padStart(2, '0')}` : '';
    return `${name}${at}.${EXT[String(type || '').toLowerCase()] || 'jpg'}`;
  }

  // A picture held as a data URL, as a File, made at once: an iPhone only
  // opens its share sheet straight from a tap. null for any other address.
  function pictureFile(src, base, idx) {
    const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(String(src || ''));
    if (!m) return null;
    const type = m[1] || 'image/jpeg';
    let bytes;
    try {
      const raw = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
      bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    } catch (e) { return null; }
    return new File([bytes], pictureFileName(base, idx, type), { type });
  }
};
