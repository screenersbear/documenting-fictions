// Press and hold a card's photo to change it (Starky, 6 Dec): a shoot's row
// opens Change project photo (its mood board to pick from, or the phone's
// photos); a project's box goes to the phone's photos for its cover. A
// quick tap still opens the shoot. And The details on a shoot's page come
// in Starky's order (tests/unit/the-eye/detail-order for every stage).
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-hold-seeded')) return;
  sessionStorage.setItem('eye-hold-seeded', '1');
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const shoot = (o) => ({ title: '', category: 'editorial', status: 'planning', startTime: '10:00', endTime: '12:00', location: { name: 'Studio', address: '' },
    references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no', talents: [], teamMembers: [],
    shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, projectId: '', ...o });
  const shoots = [shoot({ id: 's1', title: 'Solo portraits', date: day(9) }),
    shoot({ id: 'd1', title: 'Day one', date: day(5), projectId: 'p1' }), shoot({ id: 'd2', title: 'Day two', date: day(6), projectId: 'p1' })];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [{ id: 'p1', name: 'Lookbook' }], journalEntries: [] }));
}

async function open(browser, testInfo) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.click('.tabbar .tab[data-view="shoots"]');
  await page.waitForFunction(() => !document.querySelector('.nb-turn, .nb-slide'), null, { timeout: 3000 });
  return { ctx, page, problems };
}

async function hold(page, el, ms = 700) {
  const b = await el.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

test("holding a shoot's photo opens Change project photo, not the shoot", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await open(browser, testInfo);
  const row = page.locator('#view-shoots .shoot-row', { hasText: 'Solo portraits' });
  await hold(page, row.locator('.shoot-thumb'));
  await expect(page.locator('#projectPhotoPickerGrid')).toBeVisible();
  await expect(page.locator('#projectPhotoPickerGrid')).toHaveText('No photos yet.');
  await expect(page.locator('#shootFront')).toBeHidden();
  expect(problems).toEqual([]);
  await ctx.close();
});

test("a quick tap on the photo still opens the shoot, with The details in Starky's order", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await open(browser, testInfo);
  const row = page.locator('#view-shoots .shoot-row', { hasText: 'Solo portraits' });
  await hold(page, row.locator('.shoot-thumb'), 60);
  await expect(page.locator('#shootFront')).toBeVisible();
  await expect(page.locator('#shootDetailRows .detail-label')).toHaveText(
    ['Category', 'Whose shoot is it?', 'Logistics', 'Talent', 'Team', 'Direction', 'Mood board', 'Shot list', 'Deadline', 'Reflection'],
  );
  expect(problems).toEqual([]);
  await ctx.close();
});

test("holding a project's photo goes to the phone's photos for its cover", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await open(browser, testInfo);
  const box = page.locator('#view-shoots .shoot-row', { hasText: 'Lookbook' });
  const chooser = page.waitForEvent('filechooser', { timeout: 4000 });
  await hold(page, box.locator('.shoot-thumb'));
  await chooser;
  await expect(page.locator('#projectDetailOverlay')).toBeVisible();
  expect(problems).toEqual([]);
  await ctx.close();
});
