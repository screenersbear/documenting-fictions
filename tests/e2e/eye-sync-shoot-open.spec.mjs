// The Eye keeps syncing while a shoot's page is open (bug, 9 Dec): edits
// made on the Mac app to Kristen Lorello's shoot never reached the phone.
// The shoot's page was left open, and The Eye reopens it by itself, so every
// sync turn was skipped, for two days. Now the words still go out with the
// page open, and the other device's changes to other shoots come in; only a
// pull that changes the open shoot waits for the page to close.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';
import { fakeGitHub, REPO } from './_rounds-github.mjs';

const FILE = 'the-eye/the-eye.json';
// Service workers blocked: in WebKit their requests get past the fake GitHub.
const shoot = (id, title, extra) => ({ id, title, category: 'test_shoot', status: 'editing', date: '2026-11-17', startTime: '', endTime: '',
  location: { name: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no', teamMembers: [],
  shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, talents: [], ...extra });

function seed(shoots) {
  if (sessionStorage.getItem('eye-sync-open-seeded')) return;
  sessionStorage.setItem('eye-sync-open-seeded', '1');
  localStorage.setItem('ref-notebook-tags', 'off');
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
}

const remoteShoot = (gh, id) => (gh.json(FILE)?.data?.shoots || []).find((s) => s.id === id);
const localShoot = (page, id) => page.evaluate((i) => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots.find((s) => s.id === i), id);

test('with a shoot page left open, its edits still sync and other shoots come in', async ({ browser }, testInfo) => {
  test.setTimeout(90000);
  const shoots = [shoot('k', 'kristen lorello'), shoot('j', 'jane ramos')];
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true, serviceWorkers: 'block' });
  const gh = await fakeGitHub(ctx);
  await ctx.addInitScript(seed, shoots);
  await page.goto('/the-eye/');
  await page.evaluate((repo) => window.DFSync.setSyncKey(repo, 'test-key'), REPO);
  // The first sync sends the notebook up.
  await page.goto('/the-eye/?shoot=k');
  await expect(page.locator('#shootFront')).toBeVisible();
  await expect.poll(() => remoteShoot(gh, 'k')?.title, { timeout: 30000 }).toBe('kristen lorello');

  // The phone delivers the other shoot; here the open shoot's category changes.
  gh.change(FILE, (f) => ({ ...f, data: { ...f.data, shoots: f.data.shoots.map((s) => (s.id === 'j' ? { ...s, status: 'delivered' } : s)) } }));
  await page.locator('#shootCategory').evaluate((el) => { el.value = 'portfolio_building'; el.dispatchEvent(new Event('change', { bubbles: true })); });
  await expect.poll(() => localShoot(page, 'k').then((s) => s.category)).toBe('portfolio_building');

  // Both travel while the page stays open.
  await expect(page.locator('#shootModalOverlay')).toBeVisible();
  await expect.poll(() => localShoot(page, 'j').then((s) => s.status), { timeout: 40000 }).toBe('delivered');
  await expect.poll(() => remoteShoot(gh, 'k')?.category, { timeout: 40000 }).toBe('portfolio_building');
  expect(remoteShoot(gh, 'j').status).toBe('delivered');
  await expect(page.locator('#shootModalOverlay')).toBeVisible();
  await expect(page.locator('#shootCategory')).toHaveValue('portfolio_building');
  await ctx.close();
});

test('a pull that changes the open shoot waits until its page closes', async ({ browser }, testInfo) => {
  test.setTimeout(90000);
  // A deadline already set, so closing the page asks nothing.
  const shoots = [shoot('k', 'kristen lorello', { deadline: '2026-12-09' }), shoot('j', 'jane ramos')];
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true, serviceWorkers: 'block' });
  const gh = await fakeGitHub(ctx);
  await ctx.addInitScript(seed, shoots);
  await page.goto('/the-eye/');
  await page.evaluate((repo) => window.DFSync.setSyncKey(repo, 'test-key'), REPO);
  await page.goto('/the-eye/?shoot=k');
  await expect(page.locator('#shootFront')).toBeVisible();
  await expect.poll(() => remoteShoot(gh, 'k')?.title, { timeout: 30000 }).toBe('kristen lorello');

  gh.change(FILE, (f) => ({ ...f, data: { ...f.data, shoots: f.data.shoots.map((s) => (s.id === 'k' ? { ...s, deadline: '2026-12-14' } : s)) } }));
  // Two sync turns go by with the page open: the deadline is held back.
  await page.waitForTimeout(32000);
  expect((await localShoot(page, 'k')).deadline).toBe('2026-12-09');
  // Closed, it comes in.
  await page.locator('#saveShootBtn').evaluate((b) => b.click());
  await expect(page.locator('#shootModalOverlay')).toBeHidden();
  await expect.poll(() => localShoot(page, 'k').then((s) => s.deadline), { timeout: 40000 }).toBe('2026-12-14');
  await ctx.close();
});
