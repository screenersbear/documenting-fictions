// A project's popup has CHANGE COVER PHOTO (Starky, 1 Dec: "allow changing
// project photo"): straight to the phone's photos, the cover crop, and the
// photo goes on every day in the project, so its box in Shoots shows it.
// (Which shoots change is unit tested: tests/unit/the-eye/project-cover.)
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-cover-seeded')) return;
  sessionStorage.setItem('eye-cover-seeded', '1');
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const shoot = (o) => ({ title: '', category: 'portfolio_building', status: 'planning', startTime: '10:00', endTime: '18:00', location: { name: 'Studio', address: '' },
    references: [], frameworkTags: [], moodboardComplete: false, teamRequired: '', talents: [], teamMembers: [],
    shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, projectId: 'p1', ...o });
  const shoots = [shoot({ id: 'd1', title: 'Day one', date: day(5) }), shoot({ id: 'd2', title: 'Day two', date: day(6) })];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [{ id: 'p1', name: 'Lookbook' }], journalEntries: [] }));
}

// A green photo, as a phone would hand it over.
const photo = async (page) => Buffer.from((await page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 300; c.height = 400;
  const g = c.getContext('2d'); g.fillStyle = '#7FA79A'; g.fillRect(0, 0, 300, 400);
  return c.toDataURL('image/png');
})).split(',')[1], 'base64');

test('CHANGE COVER PHOTO in a project puts the photo on its box', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.click('.tabbar .tab[data-view="shoots"]');
  await page.waitForFunction(() => !document.querySelector('.nb-turn, .nb-slide'), null, { timeout: 3000 });
  const box = page.locator('#view-shoots .shoot-row', { hasText: 'Lookbook' });
  await expect(box.locator('.shoot-thumb img')).toHaveCount(0);
  await box.click();
  await expect(page.locator('#projectDetailOverlay')).toBeVisible();
  const chooser = page.waitForEvent('filechooser');
  await page.click('#projectPhotoBtn');
  await (await chooser).setFiles({ name: 'cover.png', mimeType: 'image/png', buffer: await photo(page) });
  await expect(page.locator('#projectPhotoCropOverlay')).toBeVisible();
  await expect(page.locator('#cropModalTitle')).toHaveText('Set cover photo');
  await page.click('#cropConfirmBtn');
  await expect(page.locator('#projectPhotoCropOverlay')).toBeHidden();
  await page.click('#projectDetailCloseBtn');
  await expect(box.locator('.shoot-thumb img')).toHaveCount(1);
  // Both days have it, and keep it after a reload.
  await page.reload();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.click('.tabbar .tab[data-view="shoots"]');
  await expect(page.locator('#view-shoots .shoot-row', { hasText: 'Lookbook' }).locator('.shoot-thumb img')).toHaveCount(1);
  await page.locator('#view-shoots .shoot-row', { hasText: 'Lookbook' }).click();
  await expect(page.locator('#projectDetailList .shoot-row-compact')).toHaveCount(2);
  expect(problems).toEqual([]);
  await ctx.close();
});
