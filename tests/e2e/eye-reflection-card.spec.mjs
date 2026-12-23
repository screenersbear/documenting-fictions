// The reflection card on a shot shoot's front page (Starky, 23 Dec): Walk me
// through it opens the helper's questions, Write reflection opens the
// Reflection page to write it straight in. No Why, no Later: the card stays
// until something's written.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

async function openShoot(browser, testInfo, status) {
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript((st) => {
    if (sessionStorage.getItem('eye-reflect-seeded')) return;
    sessionStorage.setItem('eye-reflect-seeded', '1');
    const shoots = [{ id: 'r1', title: 'Spring lookbook', category: 'portfolio_building', status: st, date: '2026-01-05', deadline: '2026-02-01',
      location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no', talents: [], teamMembers: [],
      shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false }];
    localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
  }, status);
  await page.goto('/the-eye/?shoot=r1');
  const card = page.locator('#shootFrontCards .front-reflect');
  await expect(card).toBeVisible();
  return { ctx, page, card };
}

for (const status of ['captured', 'editing', 'delivered']) {
  test(`${status}: the card has its two buttons side by side, inside it`, async ({ browser }, testInfo) => {
    const { ctx, card } = await openShoot(browser, testInfo, status);
    await expect(card.locator('button')).toHaveText(['Walk me through it', 'Write reflection']);
    // Measured in one go, and again if the page redrew the card meanwhile.
    await expect(async () => {
      const [box, walk, write] = await card.evaluate(el => [el, ...el.querySelectorAll('button')].map(x => x.getBoundingClientRect().toJSON()));
      expect(write.y).toBeCloseTo(walk.y, 0);
      expect(write.x).toBeGreaterThanOrEqual(walk.right + 7);
      expect(walk.height).toBeCloseTo(44, 0);
      expect(write.height).toBeCloseTo(44, 0);
      expect(walk.x).toBeGreaterThanOrEqual(box.x + 15);
      expect(write.right).toBeLessThanOrEqual(box.right - 15);
    }).toPass({ timeout: 5000 });
    await ctx.close();
  });
}

test('Write reflection opens the Reflection page, and the card goes once something is written', async ({ browser }, testInfo) => {
  const { ctx, page, card } = await openShoot(browser, testInfo, 'captured');
  await card.locator('[data-act="write"]').click();
  await expect(page.locator('#shootWentRight')).toBeVisible();
  await expect(page.locator('#reflectHelperOverlay')).toBeHidden();
  await page.evaluate(() => {
    const box = document.getElementById('shootWentRight');
    box.value = 'The window light';
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots[0].whatWentRight)).toBe('The window light');
  await page.locator('#shootBandBack').click();
  await expect(page.locator('#shootFrontCards .front-proofs')).toBeVisible();
  await expect(card).toHaveCount(0);
  await ctx.close();
});

test('Walk me through it opens the helper', async ({ browser }, testInfo) => {
  const { ctx, page, card } = await openShoot(browser, testInfo, 'captured');
  await card.locator('[data-act="reflect"]').click();
  await expect(page.locator('#reflectHelperOverlay')).toBeVisible();
  await ctx.close();
});
