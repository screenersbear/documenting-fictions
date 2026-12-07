// Follow up on the photos (Starky, 7 Dec): once a shoot in The Eye is
// delivered, its talent get one Rounds card three days later, FOLLOW UP ON
// THE PHOTOS, with the shoot's name in its message. Done, they're back in
// their usual moves (a Check in later). Once per shoot.
import { test, expect } from '@playwright/test';
import { openRounds, goTo, opened, useMessage, doneNoSheet } from './_rounds.mjs';

// Rooftop portraits, delivered three days ago, with June Park.
function deliveredShoot() {
  if (sessionStorage.getItem('rounds-delivered-seeded')) return;
  sessionStorage.setItem('rounds-delivered-seeded', '1');
  const pad = (n) => String(n).padStart(2, '0');
  const d = new Date(); d.setDate(d.getDate() - 3);
  const shoot = {
    id: 's1', title: 'Rooftop portraits', status: 'delivered', date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, deliveredAt: d.toISOString(),
    talents: [{ id: 't1', name: 'June Park', socialHandles: [{ platform: 'instagram', handle: 'junepark.jpg' }] }],
    teamMembers: [],
  };
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [shoot], projects: [], journalEntries: [] }));
}

test('a delivered shoot gives its talent FOLLOW UP ON THE PHOTOS; done, a Check in comes next', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await openRounds(browser, testInfo, '/rounds/', deliveredShoot);
  const card = page.locator('#view .card.top');
  await expect(card.locator('.card-name')).toHaveText('June Park');
  await expect(card.locator('.tag')).toHaveText('Follow up on the photos');
  await expect(card.locator('.card-why')).toHaveText('The Rooftop portraits photos went out. Ask how June likes them, and plan the next one.');
  await page.screenshot({ path: testInfo.outputPath('today.png') });
  await card.click();
  const move = await opened(page, 'June Park');
  await useMessage(move, 'follow-up on the photos', "Hi June! Hope you're loving the photos from Rooftop portraits. It was so good making them with you. Want to plan the next one?");
  await move.locator('[data-done]').click();
  await doneNoSheet(page);
  await goTo(page, 'people');
  await page.locator('#view .person-card', { hasText: 'June Park' }).click();
  await expect(page.locator('#view .person-next-what')).toHaveText('Check in');
  // Opened again: no second follow up.
  await page.evaluate(() => { location.hash = '#/today'; });
  await page.reload();
  await expect(page.locator('#view .band')).toBeVisible();
  await page.waitForTimeout(800);
  await expect(page.locator('#view .tag', { hasText: 'Follow up on the photos' })).toHaveCount(0);
  expect(problems).toEqual([]);
  await ctx.close();
});
