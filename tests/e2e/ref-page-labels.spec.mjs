// What a board page is for, and Ready to send? (Starky, 18 Dec). Adding a
// page asks what it's for (Story, Styling, Makeup, Hair, Location, or none)
// above the layouts; the label shows in the page count and changes from
// More. Before Export, a board that uses labels and misses some gets Ready
// to send?, with one tap to add each missing page; the shoot's elevator
// pitch counts as the story. A board with no labels exports as it always did.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('ref-labels-seeded')) return;
  sessionStorage.setItem('ref-labels-seeded', '1');
  localStorage.setItem('ref-notebook-tags', 'off'); // Ref's labels: not what's tested, and its model is big
  const shoots = [{ id: 's1', title: 'Rooftop', category: 'portfolio_building', status: 'planning', date: '2027-01-20', elevatorPitch: 'The night before the big fight.',
    location: { name: '', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
    talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false }];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
}
const settle = (page) => page.waitForTimeout(500);
const sheet = (page, title) => page.locator('.sheet', { has: page.locator('.sheet-header h2', { hasText: title }) });
const savedPages = (page) => page.evaluate(() => new Promise((ok) => {
  const req = indexedDB.open('ref-notebook');
  req.onsuccess = () => { const g = req.result.transaction('boards').objectStore('boards').get('b1'); g.onsuccess = () => { ok(g.result.pages); req.result.close(); }; };
}));

test('a new page says what it is for, and Ready to send? adds what the board is missing', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/boards', { returning: true });
  await ctx.addInitScript(seed);
  await page.reload();
  await expect(page.locator('.boards-adds [data-import]')).toBeVisible();
  await page.evaluate(() => new Promise((ok) => {
    const req = indexedDB.open('ref-notebook');
    req.onsuccess = () => {
      const t = req.result.transaction('boards', 'readwrite');
      t.objectStore('boards').put({ id: 'b1', name: 'Rooftop board', shape: 'portrait', pages: [{ template: 'lp-grid-4', images: [null, null, null, null] }], createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' });
      t.oncomplete = () => { req.result.close(); ok(); };
    };
  }));
  await page.evaluate(() => window.DFData.saveLink({ fromApp: 'ref', fromId: 'b1', toApp: 'the-eye', toId: 's1', type: 'moodboard', name: 'Rooftop board' }));
  await page.goto('/ref/#/board/b1');
  await expect(page.locator('[data-at]')).toHaveText('Page 1 of 1');

  // No labels yet: Export goes straight to its choices, as it always did.
  await page.locator('[data-t=export]').click();
  await expect(sheet(page, 'Export')).toBeVisible();
  await expect(sheet(page, 'Ready to send?')).toHaveCount(0);
  await settle(page);
  await sheet(page, 'Export').locator('[data-close]').click();

  // ADD A PAGE: what it's for first (none picked), then the layout.
  await page.locator('[data-add]').click();
  const add = sheet(page, 'New page');
  await expect(add.locator('.page-labels .chip')).toHaveText(['None', 'Story', 'Styling', 'Makeup', 'Hair', 'Location']);
  await expect(add.locator('[data-label=""]')).toHaveAttribute('aria-checked', 'true');
  await settle(page);
  await add.locator('[data-label="styling"]').click();
  await expect(add.locator('[data-label="styling"]')).toHaveAttribute('aria-checked', 'true');
  await expect(add.locator('[data-label=""]')).toHaveAttribute('aria-checked', 'false');
  await add.locator('.opt-card').first().click();
  await expect(page.locator('[data-at]')).toHaveText('Page 2 of 2 · Styling');
  await expect.poll(async () => (await savedPages(page)).map((p) => p.label || '')).toEqual(['', 'styling']);

  // Export now checks first: the pitch counts as the story.
  await page.locator('[data-t=export]').click();
  const ready = sheet(page, 'Ready to send?');
  await expect(ready.locator('.choice-label')).toHaveText(['Add a makeup page', 'Add a hair page', 'Add a location page', 'Story', 'Styling', 'Export as it is']);
  await expect(ready.locator('.choice', { hasText: 'Story' }).locator('.choice-detail')).toHaveText('From the pitch: The night before the big fight.');
  await expect(ready.locator('.choice', { hasText: 'Styling' }).locator('.choice-detail')).toHaveText('Page 2');
  await settle(page);
  await ready.locator('.choice', { hasText: 'Add a makeup page' }).click();
  const addMakeup = sheet(page, 'New page');
  await expect(addMakeup.locator('[data-label="makeup"]')).toHaveAttribute('aria-checked', 'true');
  await settle(page);
  await addMakeup.locator('.opt-card').first().click();
  await expect(page.locator('[data-at]')).toHaveText('Page 3 of 3 · Makeup');

  // More changes what this page is for.
  await page.locator('[data-t=more]').click();
  await settle(page);
  await sheet(page, 'Page 3').locator('.choice', { hasText: "What it's for" }).click();
  const what = sheet(page, "What's this page for?");
  await expect(what.locator('.choice-label')).toHaveText(['None', 'Story', 'Styling', 'Makeup', 'Hair', 'Location']);
  await settle(page);
  await what.locator('.choice', { hasText: 'Hair' }).click();
  await expect(page.locator('[data-at]')).toHaveText('Page 3 of 3 · Hair');

  // It never stands in the way: Export as it is goes on to the choices.
  await page.locator('[data-t=export]').click();
  await expect(ready.locator('.choice-label')).toHaveText(['Add a makeup page', 'Add a location page', 'Story', 'Styling', 'Hair', 'Export as it is']);
  await settle(page);
  await ready.locator('.choice', { hasText: 'Export as it is' }).click();
  await expect(sheet(page, 'Export').locator('.choice-label').first()).toHaveText('Images');
  expect(problems).toEqual([]);
  await ctx.close();
});
