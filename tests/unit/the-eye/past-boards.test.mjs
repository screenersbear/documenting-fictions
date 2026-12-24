// the-eye/components/past-boards.js: PAST MOOD BOARD's shoots (Starky, 7 Dec),
// the words on each, and the name and file a saved picture gets.
import { describe, it, expect, beforeEach } from 'vitest';

let ed;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
beforeEach(async () => {
  delete window.EyeParts;
  await import('../../../the-eye/components/past-boards.js?' + Math.random());
  await import('../../../the-eye/components/same-talent.js?' + Math.random());
  ed = app([]);
});
function app(shoots) {
  const e = {
    state: { shoots },
    isPostCaptureStatus: (st) => ['captured', 'delivered'].includes(st),
    dayWords: (d) => { const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${Number(m[2])} ${MONTHS[Number(m[1]) - 1]}` : ''; },
    shootDisplayName: (s) => (s.talents && s.talents[0] && s.talents[0].name) || 'Untitled shoot',
  };
  window.EyeParts.addSameTalent(e);
  window.EyeParts.addPastBoards(e);
  return e;
}
const june = { name: 'June Park' };
const shoot = (id, o) => ({ id, title: id, status: 'waiting_to_shoot', date: '2026-08-12', talents: [{ name: ' june  PARK ' }], ...o });

describe('pastBoardShoots', () => {
  it('finds their earlier shoots, newest first', () => {
    ed = app([shoot('a', { date: '2026-03-01' }), shoot('b', { date: '2026-09-01' }), shoot('now', { date: '2026-12-10' })]);
    expect(ed.pastBoardShoots('now', [june], '2026-12-10', '2026-12-07').map(s => s.id)).toEqual(['b', 'a']);
  });
  it('leaves out this shoot, other people, and shoots on or after its day', () => {
    ed = app([shoot('now'), shoot('same', { date: '2026-12-10' }), shoot('later', { date: '2027-01-02' }), shoot('other', { talents: [{ name: 'Ana' }] })]);
    expect(ed.pastBoardShoots('now', [june], '2026-12-10', '2026-12-07')).toEqual([]);
  });
  it('counts a shoot already shot with no day, but not one shot after this one', () => {
    ed = app([shoot('shot', { status: 'captured', date: '' }), shoot('done', { status: 'delivered', date: '2027-02-01' }), shoot('plan', { date: '' })]);
    expect(ed.pastBoardShoots('now', [june], '2026-12-10', '2026-12-07').map(s => s.id)).toEqual(['shot']);
  });
  it('uses today when this shoot has no day yet', () => {
    ed = app([shoot('before', { date: '2026-12-06' }), shoot('after', { date: '2026-12-08' })]);
    expect(ed.pastBoardShoots('now', [june], '', '2026-12-07').map(s => s.id)).toEqual(['before']);
  });
  it('finds nothing with no day to count from and nothing shot', () => {
    ed = app([shoot('a')]);
    expect(ed.pastBoardShoots('now', [june], '', '')).toEqual([]);
  });
  it('matches any of several talents, once each', () => {
    ed = app([shoot('a', { talents: [{ name: 'Ana' }, { name: 'June Park' }] }), shoot('b', { talents: [{ name: 'ana' }] })]);
    expect(ed.pastBoardShoots('now', [june, { name: 'Ana ' }], '2026-12-10').map(s => s.id).sort()).toEqual(['a', 'b']);
  });
  it('finds nothing with no talents, blank names or bad input', () => {
    ed = app([shoot('a', { talents: [null, june] }), null, { id: 'x' }]);
    expect(ed.pastBoardShoots('now', [], '2026-12-10')).toEqual([]);
    expect(ed.pastBoardShoots('now', [{ name: '  ' }, null], '2026-12-10')).toEqual([]);
    expect(ed.pastBoardShoots('now', null, '2026-12-10')).toEqual([]);
    expect(ed.pastBoardShoots('now', [june], '2026-12-10').map(s => s.id)).toEqual(['a']);
  });
  it('copes with no shoots list, and puts shoots without a day last', () => {
    ed = app(undefined);
    expect(ed.pastBoardShoots('now', [june], '2026-12-10')).toEqual([]);
    ed = app([shoot('none', { status: 'captured', date: '' }), shoot('dated', { status: 'captured', date: '2025-01-01' }), shoot('none2', { status: 'delivered', date: undefined })]);
    expect(ed.pastBoardShoots('now', [june], '2026-12-10').map(s => s.id)).toEqual(['dated', 'none', 'none2']);
  });
});

describe('pastBoardWords', () => {
  it('names the shoot, its day with the year, and how many pictures', () => {
    expect(ed.pastBoardWords(shoot('Rooftop', { date: '2025-11-07' }), 12)).toEqual({ name: 'Rooftop', line: '7 Nov 2025 · 12 pictures' });
  });
  it("falls back to the app's name for a shoot with no title", () => {
    expect(ed.pastBoardWords(shoot('A', { title: '  ' }), 2).name).toBe(' june  PARK ');
    expect(ed.pastBoardWords({ id: 'x', date: '2026-01-05' }, 2)).toEqual({ name: 'Untitled shoot', line: '5 Jan 2026 · 2 pictures' });
  });
  it('says one picture, and leaves out a missing day', () => {
    expect(ed.pastBoardWords(shoot('A', { date: '' }), 1)).toEqual({ name: 'A', line: '1 picture' });
  });
  it('treats a bad count as none', () => {
    expect(ed.pastBoardWords(shoot('A'), 'lots').line).toBe('12 Aug 2026 · 0 pictures');
    expect(ed.pastBoardWords(shoot('A'), -3).line).toBe('12 Aug 2026 · 0 pictures');
  });
});

describe('pictureFileName', () => {
  it('numbers a picture from 1 and ends it for its kind', () => {
    expect(ed.pictureFileName('June Park mood board', 2, 'image/png')).toBe('June Park mood board 03.png');
  });
  it('leaves the number off for a single picture, and says jpg for an unknown kind', () => {
    expect(ed.pictureFileName('Board', -1, '')).toBe('Board.jpg');
    expect(ed.pictureFileName('Board', 1.5, 'image/tiff')).toBe('Board.jpg');
    expect(ed.pictureFileName('Board', 0, 'IMAGE/JPEG')).toBe('Board 01.jpg');
  });
  it('takes out characters a file name cannot have', () => {
    expect(ed.pictureFileName('June — 7/11 · "Rooftop"  ', 9, 'image/webp')).toBe('June - 711 - Rooftop 10.webp');
    expect(ed.pictureFileName('', 0, 'image/gif')).toBe('picture 01.gif');
    expect(ed.pictureFileName(null, 120, 'image/heic')).toBe('picture 121.heic');
  });
});

describe('pictureFile', () => {
  it('makes a file from a base64 data URL', async () => {
    const f = ed.pictureFile('data:image/png;base64,' + btoa('abc'), 'Board', 0);
    expect(f.name).toBe('Board 01.png');
    expect(f.type).toBe('image/png');
    expect(f.size).toBe(3);
  });
  it('makes a file from a plain data URL, as a JPEG when no kind is given', () => {
    const f = ed.pictureFile('data:,a%20b', 'Board', -1);
    expect(f.name).toBe('Board.jpg');
    expect(f.type).toBe('image/jpeg');
    expect(f.size).toBe(3);
  });
  it('gives null for any other address, or broken data', () => {
    expect(ed.pictureFile('blob:http://x/1', 'B', 0)).toBeNull();
    expect(ed.pictureFile('', 'B', 0)).toBeNull();
    expect(ed.pictureFile(null, 'B', 0)).toBeNull();
    expect(ed.pictureFile('data:image/png;base64,***', 'B', 0)).toBeNull();
    expect(ed.pictureFile('data:,%E0%A4%A', 'B', 0)).toBeNull();
  });
});

describe('two people with one name (24 Dec)', () => {
  const alex = (h) => ({ name: 'Alex Kim', socialHandles: h ? [{ platform: 'instagram', handle: h }] : [] });
  it('only their own shoots count, told apart by their handles', () => {
    ed = app([shoot('one', { date: '2026-03-01', talents: [alex('alex.one')] }), shoot('two', { date: '2026-04-01', talents: [alex('alex.two')] }), shoot('none', { date: '2026-05-01', talents: [alex()] })]);
    expect(ed.pastBoardShoots('now', [alex('alex.two')], '2026-12-10', '2026-12-07').map(s => s.id)).toEqual(['none', 'two']);
  });
});
