// The Eye keeps syncing while a shoot's page is open (bug, 9 Dec): edits
// made on the Mac app to Kristen Lorello's shoot never reached the phone.
// The shoot's page was left open, and The Eye reopens it by itself, so every
// sync turn was skipped, for two days. Now the words still go out with the
// page open, and everything from the other device comes in, the open shoot
// and its photos too (Starky, 22 Dec: opening the app is enough, with nothing
// to close first). Only words being typed on that page hold its shoot back.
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

const PHOTOS = 'the-eye/photos.json';
// A tiny real picture, and the name The Eye gives it (components/sync-images.js).
const PIC = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function openKristen(browser, testInfo) {
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true, serviceWorkers: 'block' });
  const gh = await fakeGitHub(ctx);
  // A deadline already set, so closing the page asks nothing.
  await ctx.addInitScript(seed, [shoot('k', 'kristen lorello', { deadline: '2026-12-09' }), shoot('j', 'jane ramos')]);
  await page.goto('/the-eye/');
  await page.evaluate((repo) => window.DFSync.setSyncKey(repo, 'test-key'), REPO);
  await page.goto('/the-eye/?shoot=k');
  await expect(page.locator('#shootFront')).toBeVisible();
  await expect.poll(() => remoteShoot(gh, 'k')?.title, { timeout: 30000 }).toBe('kristen lorello');
  const change = (id, more) => gh.change(FILE, (f) => ({ ...f, savedAt: new Date().toISOString(), data: { ...f.data, shoots: f.data.shoots.map((s) => (s.id === id ? { ...s, ...more } : s)) } }));
  return { ctx, page, gh, change };
}

test('a change to the open shoot comes in on its page, and closing it keeps it', async ({ browser }, testInfo) => {
  test.setTimeout(90000);
  const { ctx, page, gh, change } = await openKristen(browser, testInfo);
  change('k', { deadline: '2026-12-14', shotList: [{ id: 's1', text: 'Wide by the window' }] });
  await expect(page.locator('#shootDeadline')).toHaveValue('2026-12-14', { timeout: 30000 });
  await expect(page.locator('#shootModalOverlay')).toBeVisible();
  await expect(page.locator('#shootFront')).toBeVisible();
  // Closing the page saves the shoot whole (7 Dec: it wiped the Mac's shot list that way).
  await page.locator('#saveShootBtn').evaluate((b) => b.click());
  await expect(page.locator('#shootModalOverlay')).toBeHidden();
  await page.waitForTimeout(6000);
  for (const s of [await localShoot(page, 'k'), remoteShoot(gh, 'k')]) {
    expect(s.deadline).toBe('2026-12-14');
    expect(s.shotList.map((x) => x.text)).toEqual(['Wide by the window']);
  }
  await ctx.close();
});

test('words being typed on the open page are never replaced; once left, both changes are there', async ({ browser }, testInfo) => {
  test.setTimeout(90000);
  const { ctx, page, gh, change } = await openKristen(browser, testInfo);
  // A box on the page, with the cursor in it.
  await page.evaluate(() => {
    const el = document.getElementById('shootShootingNotes');
    document.getElementById('shootForm').append(el);
    el.readOnly = false;
    el.focus();
    el.value = 'Bring the red';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  change('k', { deadline: '2026-12-14' });
  await page.waitForTimeout(12000);
  expect(await page.locator('#shootShootingNotes').inputValue()).toBe('Bring the red');
  expect((await localShoot(page, 'k')).deadline).toBe('2026-12-09');
  await page.evaluate(() => { document.activeElement.blur(); });
  await expect(page.locator('#shootDeadline')).toHaveValue('2026-12-14', { timeout: 30000 });
  await expect.poll(() => remoteShoot(gh, 'k').shootingNotes, { timeout: 30000 }).toBe('Bring the red');
  expect(remoteShoot(gh, 'k').deadline).toBe('2026-12-14');
  expect((await localShoot(page, 'k')).shootingNotes).toBe('Bring the red');
  await ctx.close();
});

test('finals added on the Mac come in with the shoot page open, and go out from it', async ({ browser }, testInfo) => {
  test.setTimeout(120000);
  const { ctx, page, gh } = await openKristen(browser, testInfo);
  const add = (name) => page.locator('#finalImagesFileInput').setInputFiles({ name, mimeType: 'image/png', buffer: Buffer.from(PIC, 'base64') });
  await add('here.png');
  const finals = () => (gh.json(PHOTOS)?.data?.images || []).find((r) => r.id === 'k__final')?.items || [];
  // Its page still open, the final goes out.
  await expect.poll(() => finals().length, { timeout: 40000 }).toBe(1);
  // (The questions after adding finals, one after another: not now.)
  const popup = page.locator('.modal-overlay:not([hidden]):not(#shootModalOverlay)');
  await expect(popup).toBeVisible();
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(popup).toHaveCount(0);
  // The Mac adds one: its picture first, then the row.
  const h = await page.evaluate((b64) => new Promise((ok) => { const ed = {}; window.EyeParts.addSyncImages(ed); ok(ed.hashText(b64)); }), PIC);
  gh.files[`the-eye/photos/${h}.jpg`] = { raw: Buffer.from(PIC, 'base64'), sha: 'mac-pic' };
  gh.change(PHOTOS, (f) => ({ ...f, savedAt: new Date().toISOString(), data: { images: f.data.images.map((r) => (r.id === 'k__final' ? { ...r, items: [...r.items, { h, t: 'image/png', caption: 'From the Mac' }] } : r)) } }));
  await expect(page.locator('#finalImagesGrid img')).toHaveCount(2, { timeout: 40000 });
  await expect(page.locator('#shootModalOverlay')).toBeVisible();
  await ctx.close();
});
