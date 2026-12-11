// Starter lists in The Eye (the guided layer, plan of 5 Dec): while a
// shoot's shot list is empty, START FROM THE <KIND> LIST fills it from its
// kind's list (must-haves starred) and puts the "before the day" lines at the
// end of Shooting notes. The lists change, and delete, in Options; a deleted
// list stays deleted. Off with Guide me.
// (The logic: tests/unit/the-eye/starter-lists.test.mjs.)
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-starter-seeded')) return;
  sessionStorage.setItem('eye-starter-seeded', '1');
  const shoot = (id, title, category) => ({ id, title, category, status: 'planning', date: '2026-12-20', startTime: '10:00', endTime: '12:00',
    location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
    talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: 'Bring the grey paper.', lessonsLearned: '', archived: false });
  const shoots = [shoot('h1', 'Noor headshots', 'headshot'), shoot('f1', 'Garden family', 'family')];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [], frameworks: [] }));
}

async function openShoot(browser, testInfo, id) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto(`/the-eye/?shoot=${id}`);
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#shootFront [data-page="shotListHeading"]').first().click();
  return { ctx, page, problems };
}
// The Eye reopens the last shoot by itself, so it's closed with its own Back.
async function closeShoot(page) {
  const shoot = page.locator('#shootModalOverlay');
  for (let i = 0; i < 4 && await shoot.isVisible(); i++) {
    await page.locator('#shootBandBack').click();
    await page.waitForTimeout(400);
  }
  await expect(shoot).toBeHidden();
}
const saved = (page, id) => page.evaluate((sid) => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots.find((s) => s.id === sid), id);

test('an empty shot list starts from its kind\'s list, and the chip goes', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await openShoot(browser, testInfo, 'h1');
  const chip = page.locator('#shotStarterSlot .starter-chip');
  await expect(chip).toHaveText('Start from the headshot list');
  await chip.click();
  await expect(chip).toHaveCount(0);
  await expect(page.locator('#shotListItems .shot-text').first()).toHaveValue('Straight on, chest up, a soft smile');
  await expect(page.locator('#shotListItems .star-shot.starred')).toHaveCount(3);
  await expect(page.locator('#shootShootingNotes')).toHaveValue(/^Bring the grey paper\.\n\nBefore the day\n- Ask what the headshots are for/);
  await expect.poll(async () => (await saved(page, 'h1')).shotList.length, { timeout: 8000 }).toBe(7);
  expect((await saved(page, 'h1')).shotList.some((s) => s.checked)).toBe(false);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('a list changed in Options is the one a shoot starts from, and a deleted list stays deleted', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await openShoot(browser, testInfo, 'f1');
  await expect(page.locator('#shotStarterSlot .starter-chip')).toHaveText('Start from the family list');
  await closeShoot(page);
  await page.click('#appMenuBtn');
  await page.click('#starterListsBtn');
  const rows = page.locator('#starterListsRows');
  await expect(rows.locator('[data-kind="family"] .opt-row-sub')).toHaveText('7 shots, a draft');
  await rows.locator('[data-kind="family"]').click();
  await page.locator('#starterShotsText').fill('* All of them, laughing\nThe kids alone');
  await page.locator('#starterBeforeText').fill('Ask about naps');
  await page.click('#starterListSaveBtn');
  await expect(rows.locator('[data-kind="family"] .opt-row-sub')).toHaveText('2 shots, yours');
  await rows.locator('[data-kind="headshot"]').click();
  await page.click('#starterListDeleteBtn');
  await expect(rows.locator('[data-kind="headshot"] .opt-row-sub')).toHaveText('Deleted. Tap to bring the draft back');
  await page.click('#starterListsCloseBtn');
  await expect(page.locator('#appMenuOverlay')).toBeVisible();

  await page.goto('/the-eye/?shoot=f1');
  await page.locator('#shootFront [data-page="shotListHeading"]').first().click();
  await page.locator('#shotStarterSlot .starter-chip').click();
  await expect(page.locator('#shotListItems .shot-text')).toHaveCount(2);
  await expect(page.locator('#shootShootingNotes')).toHaveValue('Bring the grey paper.\n\nBefore the day\n- Ask about naps');

  await page.goto('/the-eye/?shoot=h1');
  await page.locator('#shootFront [data-page="shotListHeading"]').first().click();
  await expect(page.locator('#addShotBtn')).toBeVisible();
  await expect(page.locator('#shotStarterSlot .starter-chip')).toHaveCount(0);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('with Guide me off there is no chip', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await ctx.addInitScript(() => localStorage.setItem('df-guide', 'off'));
  await page.goto('/the-eye/?shoot=h1');
  await page.locator('#shootFront [data-page="shotListHeading"]').first().click();
  await expect(page.locator('#addShotBtn')).toBeVisible();
  await expect(page.locator('#shotStarterSlot .starter-chip')).toHaveCount(0);
  await ctx.close();
});
