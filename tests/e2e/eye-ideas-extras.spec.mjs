// The three Ideas extras (Starky, 10 Dec: "Build the three extras"): the
// IDEAS sheet puts the ideas that fit the shoot's tags first; the reflection
// helper asks how a tried idea went, and Ref shows the answer on the idea;
// a final that shows an idea wears its mark, and the picture viewer names it.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const SHOOT = { id: 'p1', title: 'Rooftop editorial', category: 'editorial', status: 'delivered', date: '2026-11-07', startTime: '14:00', endTime: '16:30',
  location: { name: 'Rooftop', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
  talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', whatWentRight: '', couldBeBetter: '', lessonsLearned: '', archived: false };

function seedEye([key, shoot]) {
  if (sessionStorage.getItem(key)) return;
  sessionStorage.setItem(key, '1');
  localStorage.setItem('ref-notebook-tags', 'off');
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [shoot], projects: [], journalEntries: [], frameworks: [] }));
}
const refReady = (page) => page.evaluate(() => new Promise((ok) => {
  const req = indexedDB.open('ref-notebook');
  req.onsuccess = () => { const ready = req.result.objectStoreNames.contains('ideas'); req.result.close(); ok(ready); };
  req.onerror = () => ok(false);
}));
// Puts records into Ref's stores: { store: [record, ...] }.
const putRef = (page, recs) => page.evaluate((all) => new Promise((ok) => {
  const req = indexedDB.open('ref-notebook');
  req.onsuccess = () => {
    const t = req.result.transaction(Object.keys(all), 'readwrite');
    for (const [store, list] of Object.entries(all)) for (const r of list) t.objectStore(store).put(r);
    t.oncomplete = () => { req.result.close(); ok(); };
  };
}), recs);
const idea = (id, name, note, updatedAt, photoIds = []) => ({ id, name, kind: '', note, photoIds, boardIds: [], putAway: false, createdAt: updatedAt, updatedAt });
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots[0]);

test("the IDEAS sheet puts the ideas that fit the shoot's tags first", async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/ref/#/ideas', { returning: true });
  await ctx.addInitScript(seedEye, ['eye-extras-fit', SHOOT]);
  await expect.poll(() => refReady(page)).toBe(true);
  await putRef(page, {
    folders: [{ id: 'f1', name: 'editorial' }],
    photos: [{ id: 'ph1', folderIds: ['f1'], tags: [], palette: [] }],
    ideas: [
      idea('i1', 'Hands', '', '2026-12-09T00:00:00.000Z'),
      idea('i2', 'Lace veil', '', '2026-12-05T00:00:00.000Z', ['ph1']),
      idea('i3', 'Mirror up high', 'Rooftop, editorial light', '2026-12-01T00:00:00.000Z'),
    ],
  });

  await page.goto('/the-eye/?shoot=p1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#shootFront [data-page="shotListHeading"]').first().click();
  await page.locator('#shotIdeasBtn').click();
  const sheet = page.locator('#ideasSheetOverlay');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.ideas-sheet-name')).toHaveText(['Mirror up high', 'Lace veil', 'Hands']);
  await expect(sheet.locator('.ideas-sheet-fits')).toHaveText(['Fits Editorial and Rooftop', 'Fits Editorial']);
  await expect(page.locator('#ideasSheetLine')).toContainText("The ones that fit this shoot's tags come first.");
  await page.locator('#ideasSheetDone').click();
  await expect(sheet).toBeHidden();
  await ctx.close();
});

test('the reflection helper asks how a tried idea went, and Ref shows the answer', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/ref/#/ideas', { returning: true });
  const shoot = { ...SHOOT, triedIdeas: [{ id: 'i1', name: 'Mirror on the floor', at: '2026-11-07T15:00:00.000Z' }] };
  await ctx.addInitScript(seedEye, ['eye-extras-how', shoot]);
  await expect.poll(() => refReady(page)).toBe(true);
  await putRef(page, { ideas: [idea('i1', 'Mirror on the floor', '', '2026-12-01T00:00:00.000Z')] });

  await page.goto('/the-eye/?shoot=p1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#shootFront [data-page="postShootHeading"]').first().click();
  await page.locator('#reflectHelperBtn').click();
  const helper = page.locator('#reflectHelperOverlay');
  await expect(helper).toBeVisible();
  const ask = 'You tried the idea “Mirror on the floor”. How did it go?';
  for (let i = 0; i < 15 && (await page.locator('#reflectHelperText').textContent()) !== ask; i++) {
    await page.locator('#reflectHelperNextBtn').click();
  }
  await expect(page.locator('#reflectHelperText')).toHaveText(ask);
  await expect(page.locator('#reflectHelperTitle')).toHaveText('Lessons for next time');
  await page.locator('#reflectHelperInput').fill('Worked, keep it low');
  await page.locator('#reflectHelperCloseBtn').click();
  await expect(helper).toBeHidden();
  await expect(page.locator('#shootLessonsLearned')).toHaveValue(/On the idea “Mirror on the floor”: worked, keep it low\./);
  await expect.poll(async () => (await saved(page)).triedIdeas.map((t) => [t.id, t.how])).toEqual([['i1', 'Worked, keep it low']]);

  // Asked once: opened again, it doesn't ask about that idea.
  await page.locator('#reflectHelperBtn').click();
  await expect(helper).toBeVisible();
  for (let i = 0; i < 15 && !(await page.locator('#reflectHelperNextBtn').textContent()).includes('Finish'); i++) {
    await expect(page.locator('#reflectHelperText')).not.toHaveText(ask);
    await page.locator('#reflectHelperNextBtn').click();
  }
  await expect(page.locator('#reflectHelperText')).not.toHaveText(ask);
  await page.locator('#reflectHelperCloseBtn').click();

  await page.goto('/ref/#/idea/i1');
  await expect(page.locator('.idea-tried li')).toContainText('Rooftop editorial');
  await expect(page.locator('.idea-tried .idea-how')).toHaveText('Worked, keep it low');
  await ctx.close();
});

test('a final that shows an idea wears its mark, and the viewer names the idea', async ({ browser }, testInfo) => {
  const shoot = { ...SHOOT, triedIdeas: [{ id: 'i1', name: 'Mirror on the floor', at: '2026-11-07T15:00:00.000Z' }] };
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seedEye, ['eye-extras-mark', shoot]);
  await page.goto('/the-eye/?shoot=p1');
  await expect(page.locator('#shootFront')).toBeVisible();
  // Two finals, the first marked as showing the idea.
  await page.evaluate(() => new Promise((ok) => {
    const srcs = ['#C98A57', '#7FA79A'].map((c) => {
      const cv = document.createElement('canvas');
      cv.width = 40; cv.height = 50;
      const x = cv.getContext('2d');
      x.fillStyle = c; x.fillRect(0, 0, 40, 50);
      return cv.toDataURL('image/jpeg', 0.8);
    });
    const req = indexedDB.open('starky-moodboards');
    req.onsuccess = () => {
      const t = req.result.transaction('images', 'readwrite');
      t.objectStore('images').put([{ src: srcs[0], ideaIds: ['i1'] }, { src: srcs[1] }], 'p1__final');
      t.oncomplete = () => { req.result.close(); ok(); };
    };
  }));
  await page.reload();
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#shootFront [data-page="postShootHeading"]').first().click();
  const grid = page.locator('#finalImagesGrid');
  await expect(grid.locator('.moodboard-thumb')).toHaveCount(2);
  await expect(grid.locator('.final-idea-mark')).toHaveCount(1);
  await expect(grid.locator('.moodboard-thumb').first().locator('.final-idea-mark')).toHaveAttribute('aria-label', 'Shows Mirror on the floor');

  const viewer = page.locator('#imageViewerOverlay');
  await grid.locator('.moodboard-thumb img').first().click();
  await expect(viewer).toBeVisible();
  await expect(page.locator('#imageViewerIdeas')).toHaveText('Shows Mirror on the floor');
  await page.locator('#closeImageViewer').click();
  await expect(viewer).toBeHidden();

  // The second, marked from its own ••• menu, gets the mark too.
  await grid.locator('.moodboard-thumb img').nth(1).click();
  await expect(viewer).toBeVisible();
  await expect(page.locator('#imageViewerIdeas')).toBeHidden();
  await page.locator('#imageViewerMenuBtn').click();
  await page.locator('#ideaFromViewer').click();
  await page.locator('#ideaFlagList [data-flag-idea="i1"]').click();
  await expect(page.locator('#ideaFlagList [data-flag-idea="i1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#imageViewerIdeas')).toHaveText('Shows Mirror on the floor');
  await page.locator('#ideaFlagDone').click();
  await page.locator('#closeImageViewer').click();
  await expect(grid.locator('.final-idea-mark')).toHaveCount(2);
  await ctx.close();
});
