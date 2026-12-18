// A shoot started from Ref (Starky, 18 Dec): on a mood board for someone with
// no shoot coming, Ref's Start a shoot for them leaves a link here
// (makeShoot, still to make) and stays in Ref. The next time The Eye opens,
// it makes the shoot quietly: named for the board, with them as its talent
// (and their handle), the board on it. Ref's own + New shoot links (opened
// here at once) that never got made are dropped after a day; these wait.
// Plain records (no page), so it's unit tested
// (tests/unit/the-eye/board-shoot.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addBoardShoot = function addBoardShoot(ed) {
  const DAY = 86400000;
  const text = v => (typeof v === 'string' ? v.trim() : '');
  const list = v => (Array.isArray(v) ? v : []);

  // Ref's links asking for a shoot to be made.
  const boardShootsToMake = links => list(links).filter(l => l && l.pending && l.makeShoot);

  // + New shoot links left over a day that never got made (now: a time in ms).
  const staleBoardLinks = (links, now) => list(links)
    .filter(l => l && l.pending && !l.makeShoot && now - Date.parse(l.createdAt) > DAY).map(l => l.id);

  // The new shoot: a blank one, named for the board, with its person on it.
  function shootFromBoardLink(link) {
    const shoot = { ...ed.blankShootRecord(ed.uid()), title: text(link.name) };
    const c = link.client || {};
    // As Ref's + New shoot brings a client along (pages/shoot/moodboard.js).
    if (text(c.name)) {
      shoot.talents = [{ id: ed.uid(), name: text(c.name), socialHandles: text(c.handle) ? [{ platform: 'instagram', handle: text(c.handle) }] : [], photo: '' }];
    }
    return shoot;
  }

  Object.assign(ed, { boardShootsToMake, staleBoardLinks, shootFromBoardLink });
};
