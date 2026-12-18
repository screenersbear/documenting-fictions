// The wide window and a phone on the same sync (Starky, 18 Dec; DESIGN.md
// 9.11: the side by side layout is layout only). Two devices, one at
// 1440 x 900 with a page open beside its list and one at a phone's size,
// share a repository (a fake GitHub, tests/e2e/_rounds-github.mjs): a change
// made on the wide window shows on the phone, and the other way.
import { test, expect, chromium } from '@playwright/test';
import { cfg } from './_helpers.mjs';
import { WIDE, PHONE, eyeSection } from './_wide.mjs';
import { fakeGitHub, REPO } from './_rounds-github.mjs';
import { weekdayDate, opened, options, importCsv } from './_rounds.mjs';

// A device: its own storage, the shared repository, no service worker (in
// WebKit its requests would get past the fake GitHub). The wide layout wants
// a mouse, which WebKit made to look like an iPhone can't report, so on that
// project both devices are Chromium.
async function device(b, baseURL, viewport, gh, seeds = []) {
  const ctx = await b.newContext({ baseURL, viewport, hasTouch: false, isMobile: false, serviceWorkers: 'block' });
  await ctx.addInitScript((saved) => { for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v); }, cfg.returningVisitor?.localStorage || {});
  for (const [fn, arg] of seeds) await ctx.addInitScript(fn, arg);
  const shared = await fakeGitHub(ctx, {}, gh);
  return { ctx, page: await ctx.newPage(), gh: shared };
}
const engine = async (browser) => (browser.browserType().name() === 'webkit' ? chromium.launch() : null);

// ---------- The Eye ----------
const shoot = (id, title) => ({ id, title, category: 'test_shoot', status: 'editing', date: '2026-11-17', startTime: '', endTime: '',
  location: { name: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no', teamMembers: [],
  shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, talents: [], deadline: '2027-01-30' });
function eyeSeed(shoots) {
  if (sessionStorage.getItem('wide-sync-seeded')) return;
  sessionStorage.setItem('wide-sync-seeded', '1');
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
}
const localShoot = (page, id) => page.evaluate((i) => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots.find((s) => s.id === i), id);
const setCategory = (page, value) => page.locator('#shootCategory').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, value);

test('The Eye: a change on the wide window shows on a phone on the same sync, and the other way', async ({ browser, baseURL }) => {
  test.setTimeout(180000);
  const own = await engine(browser);
  const shoots = [shoot('k', 'Kristen Lorello'), shoot('j', 'Jane Ramos')];
  const mac = await device(own || browser, baseURL, WIDE, null, [[eyeSeed, shoots]]);
  const phone = await device(own || browser, baseURL, PHONE, mac.gh, [[eyeSeed, shoots]]);
  for (const d of [mac, phone]) {
    await d.page.goto('/the-eye/');
    await d.page.evaluate((repo) => window.DFSync.setSyncKey(repo, 'test-key'), REPO);
    await d.page.reload();
    await d.page.waitForLoadState('networkidle').catch(() => {});
  }
  // The wide window: Kristen's shoot open beside the Shoots list.
  await eyeSection(mac.page, 'shoots');
  await mac.page.locator('#shootList .shoot-row', { hasText: 'Kristen Lorello' }).click();
  await expect(mac.page.locator('html')).toHaveAttribute('data-beside', 'shoots');
  await expect.poll(() => (mac.gh.json('the-eye/the-eye.json')?.data?.shoots || []).length, { timeout: 40000 }).toBe(2);
  // Changed there, in the pane: it reaches the phone.
  await setCategory(mac.page, 'portfolio_building');
  await expect.poll(() => localShoot(phone.page, 'k').then((s) => s.category), { timeout: 60000 }).toBe('portfolio_building');
  // The phone changes the other shoot, on its page, and goes back to the list.
  await phone.page.click('.tabbar .tab[data-view="shoots"]');
  await phone.page.locator('#view-shoots .shoot-row', { hasText: 'Jane Ramos' }).first().click();
  await expect(phone.page.locator('#shootFrontTitle')).toHaveText('Jane Ramos');
  await setCategory(phone.page, 'editorial');
  await phone.page.click('#shootBandBack');
  // It reaches the wide window, whose shoot is still open beside its list.
  await expect.poll(() => localShoot(mac.page, 'j').then((s) => s.category), { timeout: 60000 }).toBe('editorial');
  await expect(mac.page.locator('html')).toHaveAttribute('data-beside', 'shoots');
  await expect(mac.page.locator('#shootFrontTitle')).toHaveText('Kristen Lorello');
  await expect(mac.page.locator('#shootList .shoot-row.is-open .shoot-row-title')).toHaveText('Kristen Lorello');
  expect((await localShoot(mac.page, 'k')).category).toBe('portfolio_building');
  await mac.ctx.close();
  await phone.ctx.close();
  if (own) await own.close();
});

// ---------- Rounds ----------
async function turnOnSync(page) {
  const s = await options(page);
  await s.locator('[data-sync]').click();
  const setup = await opened(page, 'Turn on sync');
  await setup.locator('input[name="repo"]').fill(`https://github.com/${REPO}`);
  await setup.locator('input[name="token"]').fill('test-key');
  await setup.locator('[data-save]').click();
  await expect(setup).toHaveCount(0);
  await expect(page.locator('#toast')).toContainText('Sync is on.');
}
async function addMoment(page, what, note) {
  await page.click('#view [data-moment]');
  const m = await opened(page, 'A moment with');
  await m.locator(`[data-what="${what}"]`).click();
  await m.locator('.moment-note').fill(note);
  await m.locator('[data-save]').click();
  await expect(m).toHaveCount(0);
}

test('Rounds: a moment added on the wide window shows on a phone on the same sync, and the other way', async ({ browser, baseURL }) => {
  test.setTimeout(180000);
  const own = await engine(browser);
  const mac = await device(own || browser, baseURL, WIDE, null, [[weekdayDate]]);
  const phone = await device(own || browser, baseURL, PHONE, mac.gh, [[weekdayDate]]);
  // The wide window has Ana and turns sync on; the phone turns it on and gets her.
  await mac.page.goto('/rounds/');
  await expect(mac.page.locator('#view .band')).toBeVisible();
  await importCsv(mac.page, 'name,group,instagram\nAna Lima,regular,@analima\n');
  await (await opened(mac.page, 'Import people')).locator('[data-add]').click();
  await expect(mac.page.locator('#toast')).toContainText('1 person added.');
  await turnOnSync(mac.page);
  await expect.poll(() => (mac.gh.json('rounds.json')?.people || mac.gh.json('rounds.json')?.data?.people || []).length, { timeout: 40000 }).toBe(1);
  await phone.page.goto('/rounds/');
  await expect(phone.page.locator('#view .band')).toBeVisible();
  await turnOnSync(phone.page);
  await phone.page.click('#navbar .sec-people');
  await expect(phone.page.locator('#view .person-card', { hasText: 'Ana Lima' })).toBeVisible({ timeout: 40000 });

  // The wide window: Ana's page beside People; a moment added there.
  await mac.page.click('#navbar .sec-people');
  await mac.page.locator('#view .person-card', { hasText: 'Ana Lima' }).click();
  await expect(mac.page.locator('html')).toHaveAttribute('data-beside', 'people');
  await addMoment(mac.page, 'photos', 'Sent the teasers.');
  await expect(mac.page.locator('#view .so-far-what')).toHaveText(['Sent photos']);
  // It reaches the phone: her page there has it in SO FAR.
  await phone.page.locator('#view .person-card', { hasText: 'Ana Lima' }).click();
  await expect(phone.page.locator('#view .person-name')).toHaveText('Ana Lima');
  await expect(phone.page.locator('#view .so-far-note')).toHaveText(['Sent the teasers.'], { timeout: 60000 });
  // The phone adds one; the wide window's page, still open beside People, shows both.
  await addMoment(phone.page, 'call', 'Rang about January.');
  await expect(mac.page.locator('#view .so-far-note')).toHaveText(['Rang about January.', 'Sent the teasers.'], { timeout: 60000 });
  await expect(mac.page.locator('html')).toHaveAttribute('data-beside', 'people');
  await expect(mac.page.locator('#listPane .person-card.is-open')).toContainText('Ana Lima');
  await mac.ctx.close();
  await phone.ctx.close();
  if (own) await own.close();
});
