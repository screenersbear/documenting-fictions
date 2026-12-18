// contact-sheet/components/tray-move.js: which way a press on the editor's
// photo tray is going, as a row under the page (a phone) and as a column at
// its left (a wide window, 18 Dec).
import { describe, it, expect } from 'vitest';
import { trayMove, trayRoom } from '../../../contact-sheet/components/tray-move.js';

describe('trayMove, the row under the page', () => {
  it('up from a photo lifts it out, from 12px', () => {
    expect(trayMove(0, -12, true, false)).toBe('drag');
    expect(trayMove(0, -11, true, false)).toBe(null);
    expect(trayMove(0, -200, true, false)).toBe('drag');
  });
  it('up and across: a drag only while it goes more up than across', () => {
    expect(trayMove(12, -12, true, false)).toBe('drag');
    expect(trayMove(-12, -12, true, false)).toBe('drag');
    expect(trayMove(13, -12, true, false)).toBe('scroll');
    expect(trayMove(-13, -12, true, false)).toBe('scroll');
  });
  it('sideways scrolls the row, from 6px, either way', () => {
    expect(trayMove(6, 0, true, false)).toBe('scroll');
    expect(trayMove(-6, 0, true, false)).toBe('scroll');
    expect(trayMove(5, 0, true, false)).toBe(null);
    expect(trayMove(-5, 0, true, false)).toBe(null);
  });
  it('sideways and down: a scroll only while it goes more along than down', () => {
    expect(trayMove(6, 6, true, false)).toBe('scroll');
    expect(trayMove(6, 7, true, false)).toBe(null);
    expect(trayMove(-6, -7, false, false)).toBe(null);
  });
  it('down does nothing', () => {
    expect(trayMove(0, 40, true, false)).toBe(null);
  });
  it('a press that began off a photo never lifts one', () => {
    expect(trayMove(0, -40, false, false)).toBe(null);
    expect(trayMove(8, -3, false, false)).toBe('scroll');
  });
  it('no move yet: too early to tell', () => {
    expect(trayMove(0, 0, true, false)).toBe(null);
    expect(trayMove(0, 0, false, false)).toBe(null);
  });
});

describe('trayMove, the column at the left', () => {
  it('right from a photo, toward the page, lifts it out, from 12px', () => {
    expect(trayMove(12, 0, true, true)).toBe('drag');
    expect(trayMove(11, 0, true, true)).toBe(null);
    expect(trayMove(300, 0, true, true)).toBe('drag');
  });
  it('right and down: a drag only while it goes more right than down', () => {
    expect(trayMove(12, 12, true, true)).toBe('drag');
    expect(trayMove(12, -12, true, true)).toBe('drag');
    expect(trayMove(12, 13, true, true)).toBe('scroll');
    expect(trayMove(12, -13, true, true)).toBe('scroll');
  });
  it('up or down scrolls the column, from 6px', () => {
    expect(trayMove(0, 6, true, true)).toBe('scroll');
    expect(trayMove(0, -6, true, true)).toBe('scroll');
    expect(trayMove(0, 5, true, true)).toBe(null);
    expect(trayMove(0, -5, true, true)).toBe(null);
  });
  it('down and left: a scroll only while it goes more along than across', () => {
    expect(trayMove(-6, 6, true, true)).toBe('scroll');
    expect(trayMove(-7, 6, true, true)).toBe(null);
    expect(trayMove(7, -6, false, true)).toBe(null);
  });
  it('left, away from the page, does nothing', () => {
    expect(trayMove(-40, 0, true, true)).toBe(null);
  });
  it('up no longer lifts a photo, as it does from the row', () => {
    expect(trayMove(0, -40, true, true)).toBe('scroll');
  });
  it('a press that began off a photo never lifts one', () => {
    expect(trayMove(40, 0, false, true)).toBe(null);
    expect(trayMove(3, 8, false, true)).toBe('scroll');
  });
});

describe('trayRoom', () => {
  it('the row: from its last photo\'s end back to its width', () => {
    expect(trayRoom(false, { lastEnd: 900, clientWidth: 300, scrollHeight: 5000, clientHeight: 10 })).toBe(600);
  });
  it('the column: its height past what shows', () => {
    expect(trayRoom(true, { scrollHeight: 1200, clientHeight: 700, lastEnd: 9000, clientWidth: 10 })).toBe(500);
  });
  it('everything in view: no room, never less than none', () => {
    expect(trayRoom(false, { lastEnd: 200, clientWidth: 300 })).toBe(0);
    expect(trayRoom(true, { scrollHeight: 400, clientHeight: 700 })).toBe(0);
    expect(trayRoom(false, { lastEnd: 300, clientWidth: 300 })).toBe(0);
    expect(trayRoom(true, { scrollHeight: 700, clientHeight: 700 })).toBe(0);
  });
  it('an empty tray, or sizes left out: none', () => {
    expect(trayRoom(false, {})).toBe(0);
    expect(trayRoom(true, {})).toBe(0);
    expect(trayRoom(false)).toBe(0);
    expect(trayRoom(true)).toBe(0);
  });
  it('a size left out counts as nothing', () => {
    expect(trayRoom(false, { lastEnd: 500 })).toBe(500);
    expect(trayRoom(true, { scrollHeight: 500 })).toBe(500);
    expect(trayRoom(false, { clientWidth: 500 })).toBe(0);
    expect(trayRoom(true, { clientHeight: 500 })).toBe(0);
  });
});
