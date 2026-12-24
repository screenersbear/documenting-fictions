// Shoots' groups fold (Starky, 23 Dec: "the shoot sections in SHOOTS screen
// should be able to be nested"): a tap on a group's heading tucks its shoots
// away, and it stays so on this device. The delivered group's heading says
// what its shoots wait for; the status itself is still Delivered.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';
import { eyeSection } from './_wide.mjs';

function seed() {
  if (sessionStorage.getItem('eye-fold-seeded')) return;
  sessionStorage.setItem('eye-fold-seeded', '1');
  const shoot = (id, title, status) => ({ id, title, category: 'headshot', status, date: '2026-10-20', startTime: '10:00', endTime: '12:00',
    location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], talents: [], teamMembers: [], shotList: [], lightingSetups: [],
    shootingNotes: '', lessonsLearned: '', archived: false });
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [shoot('a', 'Firehouse', 'planning'), shoot('b', 'Winter story', 'planning'), shoot('c', 'Noor Haddad', 'delivered')],
    projects: [], journalEntries: [], frameworks: [] }));
}
const fold = (page, name) => page.locator('#shootList').getByRole('button', { name });
const row = (page, title) => page.locator('#shootList .shoot-row', { hasText: title });

async function toShoots(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await eyeSection(page, 'shoots');
}
async function openShoots(browser, testInfo) {
  const w = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await w.ctx.addInitScript(seed);
  await w.page.goto('/the-eye/');
  await toShoots(w.page);
  return w;
}

test('a tap on a group\'s heading folds its shoots away, kept after a reload, and opens them again', async ({ browser }, testInfo) => {
  const { page, problems, ctx } = await openShoots(browser, testInfo);
  const planning = fold(page, /^Active planning 2/i);
  await expect(planning).toHaveAttribute('aria-expanded', 'true');
  await planning.click();
  await expect(planning).toHaveAttribute('aria-expanded', 'false');
  await expect(row(page, 'Firehouse')).toBeHidden();
  await expect(row(page, 'Winter story')).toBeHidden();
  await expect(row(page, 'Noor Haddad')).toBeVisible();

  await page.reload();
  await toShoots(page);
  await expect(planning).toHaveAttribute('aria-expanded', 'false');
  await expect(row(page, 'Firehouse')).toBeHidden();

  await planning.click();
  await expect(row(page, 'Firehouse')).toBeVisible();
  await page.reload();
  await toShoots(page);
  await expect(row(page, 'Firehouse')).toBeVisible();
  expect(problems).toEqual([]);
  await ctx.close();
});

test('groups by shoot date and by category fold too, each on its own', async ({ browser }, testInfo) => {
  const { page, problems, ctx } = await openShoots(browser, testInfo);
  const sortBy = async (key) => { await page.click('#shootSortToggle'); await page.click(`#shootSortOptions [data-sort="${key}"]`); };
  for (const key of ['shoot_date', 'category']) {
    await sortBy(key);
    const heading = page.locator('#shootList .group-fold');
    await expect(heading).toHaveCount(1);
    await heading.click();
    await expect(row(page, 'Firehouse')).toBeHidden();
  }
  await sortBy('status');
  await expect(row(page, 'Firehouse')).toBeVisible();
  expect(problems).toEqual([]);
  await ctx.close();
});

test('the delivered group reads Delivered but missing reflections; the status stays Delivered', async ({ browser }, testInfo) => {
  const { page, problems, ctx } = await openShoots(browser, testInfo);
  await expect(fold(page, /^Delivered but missing reflections 1/i)).toBeVisible();
  await row(page, 'Noor Haddad').click();
  await expect(page.locator('#shootStatusTagText')).toHaveText('Delivered');
  expect(problems).toEqual([]);
  await ctx.close();
});
