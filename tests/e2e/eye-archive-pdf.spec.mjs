// Export previous shoots (24 Dec): the shoots may be deleted after it, so the
// PDF has every word and picture a shoot keeps. It used to leave out "How
// you'll know you got it", the boards sent from Ref, the captions, whose each
// talent photo is, and the note that compares the finals with the board.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// Builds the PDF in the page and gives its lines of text, and its pictures.
async function pdfOf(browser, testInfo, shoot, photos, boards) {
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await page.goto('/the-eye/');
  const out = await page.evaluate(async ({ PIC, shoot, photos, boards }) => {
    const { EyeParts } = window;
    const wrote = [];
    let pictures = 0;
    const ed = {
      state: { frameworks: [] }, CATEGORY_LABELS: {}, STATUS_LABELS: {}, TEAM_ROLE_OPTIONS: [], SOCIAL_PLATFORM_OPTIONS: [],
      hasText: (v) => typeof v === 'string' && v.trim() !== '', prettyDate: (d) => d, prettyTime: (t) => t, formatDateDots: (d) => d,
      primaryTalentName: () => '', isOriginalPlanDate: () => false, formatLocationDisplayNoCountry: () => '', videoDeliverableFields: () => [],
      showToast: () => {},
      storyBoxLabel: (c, k) => k, moodboardTerm: () => 'Mood board', isVideoCategory: () => false,
      projectPhotoKey: (id) => `${id}__cover`, finalImagesKey: (id) => `${id}__final`, talentPhotoKey: (id, t) => `${id}__talent_${t}`,
      photoFromEntries: (e) => (e[0] ? e[0].src : null),
      idbGetImages: async (k) => (photos[k] || []).map((caption) => ({ src: PIC, caption })),
      loadLib: async (src) => {
        await new Promise((done, no) => { const s = document.createElement('script'); s.src = src; s.onload = done; s.onerror = no; document.head.append(s); });
        const { jsPDF } = window.jspdf;
        return { jsPDF: function make(o) {
          const doc = new jsPDF(o);
          const { text, addImage } = doc;
          doc.text = (words, x, y, ...rest) => { wrote.push({ words: String(words), page: doc.getNumberOfPages(), y }); return text.call(doc, words, x, y, ...rest); };
          doc.addImage = (...a) => { pictures++; return addImage.apply(doc, a); };
          return doc;
        } };
      },
    };
    const bytes = new Uint8Array(await (await fetch(PIC)).arrayBuffer());
    if (boards) ed.refApi = {
      linksWhere: async () => { if (boards === 'broken') throw new Error('unreadable'); return boards.map((b) => ({ id: b.name, name: b.name })); },
      linkPictures: async (id) => { const b = boards.find((x) => x.name === id); return b.gone ? null : { cover: { bytes }, pages: Array.from({ length: b.pages }, () => ({ bytes, type: 'image/png' })) }; },
      pictureUrl: window.DFData.pictureUrl,
    };
    for (const part of ['addPdfLetters', 'addPdfHelpers', 'addPdfArchiveImages', 'addPdfArchivePdf', 'addBoardCompare']) EyeParts[part](ed);
    try { await ed.buildArchivePdf([shoot]); } catch (e) { return { error: e.message }; }
    return { wrote, text: wrote.map((w) => w.words).join('\n'), pictures: pictures - 1 }; // less the logo
  }, { PIC, shoot, photos, boards });
  await ctx.close();
  return out;
}
const SHOOT = { id: 's', title: 'Rooftop', date: '2026-11-17', gotIt: 'When she laughs', compareNote: 'Warmer than the board', talents: [{ id: 't', name: 'Jane Ramos' }] };

test('the archive PDF has the answers, the Ref boards, the captions and the names', async ({ browser }, testInfo) => {
  const { text, pictures } = await pdfOf(browser, testInfo, SHOOT, { s__talent_t: [''], s: ['Window light'], s__final: ['The one', ''] },
    [{ name: 'Golden hour', pages: 2 }, { name: 'Cover only', pages: 0 }, { name: 'Not here', gone: true }]);
  expect(text).toContain("How you'll know you got it: \nWhen she laughs");
  expect(text).toContain('Finals and the mood board: \nWarmer than the board');
  expect(text).toMatch(/Talent photos:\nJane Ramos/);
  expect(text).toMatch(/Mood board, Golden hour:\nMood board, Cover only:\nMood board, Not here: \nits pages aren't on this device\./);
  expect(text).toMatch(/Mood board:\nWindow light/);
  expect(text).toMatch(/Final images:\nThe one/);
  expect(pictures).toBe(1 + 2 + 1 + 1 + 2);
});

test("names with letters the PDF's typeface lacks are written plain, not as nonsense", async ({ browser }, testInfo) => {
  const { text } = await pdfOf(browser, testInfo, { ...SHOOT, talents: [{ id: 't', name: 'Łukasz Yıldız' }] }, { s__talent_t: [''] });
  expect(text).toMatch(/Talent photos:\nLukasz Yildiz/);
});

test('a board that cannot be read stops the PDF, so nothing is offered for deletion', async ({ browser }, testInfo) => {
  expect(await pdfOf(browser, testInfo, SHOOT, {}, 'broken')).toEqual({ error: 'unreadable' });
});

test('a very long caption runs on to the next page, and none of it is cut off', async ({ browser }, testInfo) => {
  const { wrote, text } = await pdfOf(browser, testInfo, { id: 's', title: 'Rooftop' }, { s__final: [Array.from({ length: 900 }, (_, i) => `w${i}`).join(' ')] });
  expect(text.split(/\s+/).filter((w) => /^w\d+$/.test(w))).toHaveLength(900);
  expect(Math.max(...wrote.map((w) => w.y))).toBeLessThan(792 - 40);
  expect(Math.max(...wrote.map((w) => w.page))).toBeGreaterThan(1);
});
