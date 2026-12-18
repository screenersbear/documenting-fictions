// ref/components/board-pitch.js: the shoot's elevator pitch on its mood
// board, one quiet line, read only (Starky, 18 Dec).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { showBoardPitch, boardPitch } from '../../../ref/components/board-pitch.js';

const line = () => { const p = document.createElement('p'); p.hidden = false; p.textContent = 'old'; return p; };
const fake = (links, pitches) => ({
  linksWhere: vi.fn(async () => links),
  eyePitchOf: vi.fn((ids, first) => pitches(ids, first)),
});
afterEach(() => { delete window.DFData; });

describe('showBoardPitch', () => {
  it("shows the pitch of the board's shoots, asking for its own links only", async () => {
    window.DFData = fake([{ toId: 's1' }, { toId: 's2' }], (ids, first) => `${ids.join('+')} from ${first}`);
    const el = line();
    await showBoardPitch(el, 'b1', 's2');
    expect(window.DFData.linksWhere).toHaveBeenCalledWith({ fromApp: 'ref', fromId: 'b1', toApp: 'the-eye', type: 'moodboard' });
    expect(el.textContent).toBe('s1+s2 from s2');
    expect(el.hidden).toBe(false);
  });
  it('hides the line when no shoot has a pitch', async () => {
    window.DFData = fake([], () => '');
    const el = line();
    await showBoardPitch(el, 'b1', '');
    expect(el.textContent).toBe('');
    expect(el.hidden).toBe(true);
  });
  it('hides the line when the links cannot be read', async () => {
    window.DFData = { linksWhere: async () => { throw new Error('no'); }, eyePitchOf: () => 'never' };
    const el = line();
    await showBoardPitch(el, 'b1');
    expect(el.textContent).toBe('');
    expect(el.hidden).toBe(true);
  });
  it("leaves the line hidden on a Ref on its own (no DFData, or one that can't read The Eye)", async () => {
    let el = line();
    await showBoardPitch(el, 'b1');
    expect(el.hidden).toBe(true);
    expect(el.textContent).toBe('old');
    window.DFData = { linksWhere: async () => [] };
    el = line();
    await showBoardPitch(el, 'b1');
    expect(el.hidden).toBe(true);
    window.DFData = { eyePitchOf: () => 'x' };
    el = line();
    await showBoardPitch(el, 'b1');
    expect(el.hidden).toBe(true);
  });
});

describe('boardPitch', () => {
  it("gives the pitch for the board's shoots", async () => {
    window.DFData = fake([{ toId: 's1' }], (ids, first) => `${ids.join('+')}/${first}`);
    expect(await boardPitch('b1', 's1')).toBe('s1/s1');
  });
  it("is empty on a Ref on its own, or when the links can't be read", async () => {
    expect(await boardPitch('b1')).toBe('');
    window.DFData = { eyePitchOf: () => 'x' };
    expect(await boardPitch('b1')).toBe('');
    window.DFData = { linksWhere: async () => { throw new Error('no'); }, eyePitchOf: () => 'x' };
    expect(await boardPitch('b1')).toBe('');
  });
});
