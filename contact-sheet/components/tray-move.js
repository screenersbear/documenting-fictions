// Which way a press on the editor's photo tray is going (pages/editor-tray-drag.js).
// The tray is a row under the page on a phone and a column at the page's
// left on a wide window (Starky, 18 Dec; styles/desktop-editor.css): a move
// toward the page (up from the row, right from the column) lifts the photo
// out to drop on a box, and a move along the tray scrolls it. Plain numbers
// in, a word out, so it's unit tested (tests/unit/contact-sheet/tray-move.test.mjs).
const LIFT = 12; // px toward the page before a photo lifts
const SLIDE = 6; // px along the tray before it scrolls

// dx, dy: how far the pointer has gone since the press. onPhoto: the press
// began on a photo. column: the tray is the column at the left.
// 'drag', 'scroll', or null while it's still too early to tell.
export function trayMove(dx, dy, onPhoto, column) {
  const out = column ? dx : -dy;
  const along = column ? dy : dx;
  const across = column ? dx : dy;
  if (onPhoto && out >= LIFT && out >= Math.abs(along)) return 'drag';
  if (Math.abs(along) >= SLIDE && Math.abs(along) >= Math.abs(across)) return 'scroll';
  return null;
}

// How far a tray can scroll: along the row to its last photo, or down the column.
export function trayRoom(column, { scrollHeight = 0, clientHeight = 0, clientWidth = 0, lastEnd = 0 } = {}) {
  return Math.max(0, column ? scrollHeight - clientHeight : lastEnd - clientWidth);
}
