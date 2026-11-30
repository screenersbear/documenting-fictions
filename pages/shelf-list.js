// The list on the shelf (round 2, list/05): the button left of the
// magnifier (index.html) opens the sheet of what's pending in every notebook
// (shared/components/pending-sheet.js), in the shelf's order. A row opens its
// notebook at it, the way a tab on a book does. The shared files come after
// the shelf's own, so this waits for them.
// (Loaded before app.js, which runs it in its turn.)
window.ShelfParts = window.ShelfParts || {};
window.ShelfParts.addList = function addList(ed) {
  const openOther = (app, params) => {
    const i = ed.BOOKS.findIndex((b) => b.id === app);
    if (i >= 0) ed.openBook(i, params);
  };
  setTimeout(() => {
    if (window.DFList) window.DFList.setup({ here: 'shelf', suite: true, openOther });
  }, 0);
};
