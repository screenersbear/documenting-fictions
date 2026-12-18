// A wild card put on the shot list (Starky, 18 Dec): in Shoot mode, the Wild
// card's "Add to shot list" puts the card on the list as a shot, marked as a
// wild card; checking it off counts as trying it, so the shoot's front page
// counts it and the reflection helper asks how it went.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

test('a wild card added to the shot list is marked, and once checked the reflection asks about it', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  await ctx.addInitScript((today) => {
    if (sessionStorage.getItem('eye-wild-shot-seeded')) return;
    sessionStorage.setItem('eye-wild-shot-seeded', '1');
    const shoots = [{ id: 'w1', title: 'Spring lookbook', category: 'portfolio_building', status: 'waiting_to_shoot', date: today, startTime: '00:00', endTime: '23:59',
      location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no', talents: [], teamMembers: [],
      shotList: [{ text: 'Wide by the window', checked: false }], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false }];
    localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
  }, day);
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots[0]);

  await page.goto('/the-eye/?shoot=w1');
  await page.locator('#shootNextBtn').click();
  await expect(page.locator('#shootModeOverlay')).toBeVisible();
  await page.locator('#shootModeWildCardBtn').click();
  const card = page.locator('#shootModeWildCardOverlay');
  await expect(card).toBeVisible();
  const words = (await card.locator('#shootModeWildCardText').textContent()).trim();
  await expect(card.locator('#shootModeWildCardOnList')).toBeHidden();
  await card.locator('#shootModeWildCardAddBtn').click();
  // Added: the button gives way to the line saying so; Tried it stays.
  await expect(card.locator('#shootModeWildCardAddBtn')).toBeHidden();
  await expect(card.locator('#shootModeWildCardOnList')).toBeVisible();
  await expect(card.locator('#shootModeWildCardTriedBtn')).toBeVisible();
  expect((await saved()).shotList).toEqual([{ text: 'Wide by the window', checked: false }, { text: words, checked: false, wildCard: words }]);
  await card.locator('#shootModeWildCardOkBtn').click();
  await expect(card).toBeHidden();

  const rows = page.locator('#shootModeShotList .shoot-mode-shot-row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).locator('.shot-wild-card-mark')).toHaveCount(0);
  await expect(rows.nth(1).locator('.shot-wild-card-mark')).toHaveCount(1);
  await expect(rows.nth(1).locator('.shot-text')).toHaveValue(words);
  await rows.nth(1).locator('.shoot-mode-shot-check').check();
  await expect.poll(async () => (await saved()).shotList[1].checked).toBe(true);
  // Checked off, it counts as tried: nothing more to tap on its card.
  expect((await saved()).triedWildCards).toBeUndefined();

  // Out of Shoot mode, on the shoot page: marked on its list too.
  await page.evaluate(() => localStorage.removeItem('dailies_shoot_mode_shoot_v1'));
  await page.goto('/the-eye/?shoot=w1');
  await expect(page.locator('#shootFront .shot-wild-card-mark')).toHaveCount(1);
  await page.locator('#shootFront [data-page="shotListHeading"]').first().click();
  await expect(page.locator('#shotListItems .shot-wild-card-mark')).toHaveCount(1);

  // Back in Shoot mode, Done shooting: walked through the reflection, it
  // asks how the wild card went.
  await page.locator('#shootNextBtn').click();
  await expect(page.locator('#shootModeOverlay')).toBeVisible();
  await page.locator('#shootModeDoneBtn').click();
  await expect(page.locator('#postShootPromptWalkBtn')).toBeVisible();
  await page.locator('#postShootPromptWalkBtn').click();
  await expect(page.locator('#reflectHelperOverlay')).toBeVisible();
  const ask = `You tried “${words}” Did it give you anything?`;
  for (let i = 0; i < 15 && (await page.locator('#reflectHelperText').textContent()) !== ask; i++) {
    await page.locator('#reflectHelperNextBtn').click();
  }
  await expect(page.locator('#reflectHelperText')).toHaveText(ask);
  await page.locator('#reflectHelperCloseBtn').click();
  await ctx.close();
});
