// The Eye open in two tabs (24 Dec): the one left open saved its old copy
// over the shoots made in the other. And photos added to one shoot while
// they're still being made smaller belong to it, not to the shoot opened
// meanwhile.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const shoot = (id, title) => ({ id, title, category: 'test_shoot', status: 'editing', date: '2026-11-17', deadline: '2026-12-09', startTime: '', endTime: '',
  location: { name: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no', teamMembers: [],
  shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, talents: [] });
const PIC = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function seed(shoots) {
  if (localStorage.getItem('two-windows-seeded')) return;
  localStorage.setItem('two-windows-seeded', '1');
  localStorage.setItem('ref-notebook-tags', 'off');
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
}
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots);
const category = (page, value) => page.locator('#shootCategory').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, value);

test('a tab left open never writes over what another tab saved', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true, serviceWorkers: 'block' });
  await ctx.addInitScript(seed, [shoot('k', 'one'), shoot('j', 'two')]);
  await page.goto('/the-eye/?shoot=k');
  await expect(page.locator('#shootFront')).toBeVisible();
  const other = await ctx.newPage();
  await other.goto('/the-eye/?shoot=j');
  await expect(other.locator('#shootFront')).toBeVisible();
  await category(other, 'portfolio_building');
  await expect.poll(async () => (await saved(other)).find((s) => s.id === 'j').category).toBe('portfolio_building');
  await category(page, 'portfolio_building');
  await expect.poll(async () => (await saved(page)).map((s) => s.category)).toEqual(['portfolio_building', 'portfolio_building']);
  await ctx.close();
});

test('photos still being made smaller stay with their own shoot', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true, serviceWorkers: 'block' });
  await ctx.addInitScript(seed, [shoot('k', 'one'), shoot('j', 'two')]);
  // Reading a picked photo takes a moment, as a big one does.
  await ctx.addInitScript(() => {
    const read = FileReader.prototype.readAsDataURL;
    FileReader.prototype.readAsDataURL = function slow(f) { setTimeout(() => read.call(this, f), 2500); };
  });
  await page.goto('/the-eye/?shoot=k');
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#finalImagesFileInput').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(PIC, 'base64') });
  await page.locator('#saveShootBtn').evaluate((b) => b.click());
  await expect(page.locator('#shootModalOverlay')).toBeHidden();
  await page.locator('.shoot-row, .shoot-card, [data-id="j"]').filter({ hasText: 'two' }).first().click();
  await expect(page.locator('#shootFront')).toBeVisible();
  const finals = () => page.evaluate(() => new Promise((done) => {
    const r = indexedDB.open('starky-moodboards');
    r.onsuccess = () => {
      const db = r.result; const out = {};
      const names = [...db.objectStoreNames]; let left = names.length;
      names.forEach((n) => { const k = db.transaction(n).objectStore(n).getAllKeys(); k.onsuccess = () => { out[n] = k.result.map(String); if (!--left) { db.close(); done(Object.values(out).flat()); } }; });
    };
  }));
  await expect.poll(async () => (await finals()).filter((k) => k.startsWith('k')).length, { timeout: 15000 }).toBeGreaterThanOrEqual(2);
  expect((await finals()).filter((k) => k.startsWith('j') || k.startsWith('null'))).toEqual([]);
  await ctx.close();
});
