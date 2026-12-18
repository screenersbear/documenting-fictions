// contact-sheet/components/layout-pitch.js: the shoot's elevator pitch under
// a layout's name, for a layout made from that shoot's finals (Starky, 18 Dec).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { showLayoutPitch } from '../../../contact-sheet/components/layout-pitch.js';

const editor = () => { const nameEl = document.createElement('div'); nameEl.className = 'ed-under'; return { nameEl, layout: vi.fn(), destroyed: false }; };
const fake = (link, pitch = 'The night before the big fight.') => ({
  getLink: vi.fn(async () => link),
  eyePitchOf: vi.fn(() => pitch),
});
afterEach(() => { delete window.DFData; });

describe('showLayoutPitch', () => {
  it("adds the shoot's pitch under the name and lays the editor out again", async () => {
    window.DFData = fake({ id: 'L1', fromId: 's1' });
    const ed = editor();
    await showLayoutPitch(ed, { fromEye: 'L1' });
    expect(window.DFData.getLink).toHaveBeenCalledWith('L1');
    expect(window.DFData.eyePitchOf).toHaveBeenCalledWith([], 's1');
    const p = ed.nameEl.querySelector('p.ed-pitch');
    expect(p.textContent).toBe('The night before the big fight.');
    expect(ed.nameEl.classList.contains('has-pitch')).toBe(true);
    expect(ed.layout).toHaveBeenCalledTimes(1);
  });
  it("adds nothing to a layout that wasn't made from a shoot", async () => {
    window.DFData = fake({ id: 'L1', fromId: 's1' });
    const ed = editor();
    await showLayoutPitch(ed, {});
    expect(ed.nameEl.children.length).toBe(0);
    expect(window.DFData.getLink).not.toHaveBeenCalled();
    expect(ed.layout).not.toHaveBeenCalled();
  });
  it('adds nothing when the shoot has no pitch, its hand-off is gone or cannot be read', async () => {
    for (const d of [fake({ fromId: 's1' }, ''), fake(null), { getLink: async () => { throw new Error('no'); }, eyePitchOf: () => 'x' }]) {
      window.DFData = d;
      const ed = editor();
      await showLayoutPitch(ed, { fromEye: 'L1' });
      expect(ed.nameEl.children.length).toBe(0);
      expect(ed.nameEl.className).toBe('ed-under');
      expect(ed.layout).not.toHaveBeenCalled();
    }
  });
  it('adds nothing once the editor has closed', async () => {
    window.DFData = fake({ fromId: 's1' });
    const ed = editor();
    ed.destroyed = true;
    await showLayoutPitch(ed, { fromEye: 'L1' });
    expect(ed.nameEl.children.length).toBe(0);
    expect(ed.layout).not.toHaveBeenCalled();
  });
  it('adds nothing on Layouts on its own (no DFData, or one without these helpers)', async () => {
    for (const d of [undefined, { eyePitchOf: () => 'x' }, { getLink: async () => ({ fromId: 's1' }) }]) {
      if (d) window.DFData = d; else delete window.DFData;
      const ed = editor();
      await showLayoutPitch(ed, { fromEye: 'L1' });
      expect(ed.nameEl.children.length).toBe(0);
    }
  });
});
