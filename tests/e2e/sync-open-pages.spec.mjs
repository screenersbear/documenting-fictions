// Ref and Layouts keep in step whatever is open on screen (Starky, 22 Dec:
// load everything whenever the app is open, the most recent change winning).
// A layout or a board left open used to hold sync back until it was shut.
// The other device is stood in for by changing the fake GitHub's files.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';
import { fakeGitHub, REPO } from './_rounds-github.mjs';

// Service workers blocked: in WebKit their requests get past the fake GitHub.
async function start(browser, testInfo, path) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, path, { returning: true, serviceWorkers: 'block' });
  const gh = await fakeGitHub(ctx);
  await page.setViewportSize({ width: 390, height: 664 });
  return { ctx, page, problems, gh };
}
const withKey = async (page, problems) => {
  await page.evaluate((repo) => window.DFSync.setSyncKey(repo, 'test-key'), REPO);
  await page.reload();
  problems.length = 0; // reloading cuts off icons still on their way
};
const now = () => new Date().toISOString();
// Changes one record of a list in a synced file, as the other device would.
const change = (gh, file, list, fn) => gh.change(file, (f) => ({ ...f, savedAt: now(), edited: {}, data: { ...f.data, [list]: f.data[list].map((r) => ({ ...r, ...fn(r), updatedAt: now() })) } }));

test('Layouts: a layout left open sends its changes, and shows the ones made on the other device', async ({ browser }, testInfo) => {
  test.setTimeout(120000);
  const { ctx, page, problems, gh } = await start(browser, testInfo, '/contact-sheet/#/contents');
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  await page.waitForTimeout(500);
  await page.locator('.size-card[aria-label="Feed post 3:4"]').click();
  await page.locator('[data-next]').click();
  await page.locator('[data-next]').click();
  await page.locator('[data-skip-title]').click(); // Title: none
  await page.locator('[data-later]').click(); // Photos: none yet
  await expect(page).toHaveURL(/#\/edit\//);
  await withKey(page, problems);
  const file = 'layouts/layouts.json';
  const there = () => gh.json(file)?.data?.projects?.[0];
  await expect.poll(() => !!there(), { timeout: 20000 }).toBe(true);
  // Changed here, the layout still open: it goes out.
  await page.locator('.ed-under [data-act="add-slide"]').click();
  await page.waitForTimeout(500);
  await page.locator('.sheet-wide .layout-opt').first().click();
  await expect(page.locator('.ed-line [data-where]')).toHaveText(/2 of 2/);
  await expect.poll(() => there().slides, { timeout: 20000 }).toBe(2);
  // Renamed on the other device: it shows here, on the slide it was on.
  change(gh, file, 'projects', () => ({ name: 'Named on the Mac' }));
  await expect(page.locator('.ed-name-btn')).toHaveText('Named on the Mac', { timeout: 30000 });
  await expect(page.locator('.ed-line [data-where]')).toHaveText(/2 of 2/);
  // Shut: nothing old is saved over it.
  await page.evaluate(() => { location.hash = '#/contents'; });
  await page.waitForTimeout(7000);
  expect(there().name).toBe('Named on the Mac');
  expect(there().slides).toBe(2);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Ref: a board open on screen shows a change made on the other device, and a sheet over it waits', async ({ browser }, testInfo) => {
  test.setTimeout(120000);
  const { ctx, page, problems, gh } = await start(browser, testInfo, '/ref/#/boards');
  await page.evaluate((at) => new Promise((ok) => {
    const req = indexedDB.open('ref-notebook');
    req.onsuccess = () => {
      const t = req.result.transaction('boards', 'readwrite');
      t.objectStore('boards').put({ id: 'b1', name: 'Red room', pages: [{ template: 'one', images: [null] }], createdAt: at, updatedAt: at });
      t.oncomplete = () => { req.result.close(); ok(); };
    };
  }), now());
  await page.goto('/ref/#/board/b1');
  await withKey(page, problems);
  const file = 'ref/ref.json';
  await expect.poll(() => gh.json(file)?.data?.boards?.[0]?.name, { timeout: 20000 }).toBe('Red room');
  await expect(page.locator('.board-name')).toContainText('Red room');
  // Its name sheet open: what comes in waits for it.
  await page.locator('.board-name').click();
  await expect(page.locator('.sheet-overlay')).toBeVisible();
  change(gh, file, 'boards', () => ({ name: 'Blue room' }));
  await page.waitForTimeout(7000);
  await expect(page.locator('.sheet-overlay')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.sheet-overlay')).toHaveCount(0);
  await expect(page.locator('.board-name')).toContainText('Blue room', { timeout: 20000 });
  // Being drawn again, or left, never saves the old copy over it.
  await page.evaluate(() => { location.hash = '#/boards'; });
  await page.waitForTimeout(7000);
  expect(gh.json(file).data.boards[0].name).toBe('Blue room');
  expect(problems).toEqual([]);
  await ctx.close();
});

test("Layouts: the contents page doesn't shut an open sheet when something comes in, and shows it after", async ({ browser }, testInfo) => {
  test.setTimeout(120000);
  const { ctx, page, problems, gh } = await start(browser, testInfo, '/contact-sheet/#/contents');
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  await page.waitForTimeout(500);
  await page.locator('.size-card[aria-label="Feed post 3:4"]').click();
  await page.locator('[data-next]').click();
  await page.locator('[data-next]').click();
  await page.locator('[data-skip-title]').click(); // Title: none
  await page.locator('[data-later]').click();
  await expect(page).toHaveURL(/#\/edit\//);
  await page.goto('/contact-sheet/#/contents');
  await withKey(page, problems);
  const file = 'layouts/layouts.json';
  await expect.poll(() => !!gh.json(file)?.data?.projects?.[0], { timeout: 20000 }).toBe(true);
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-overlay')).toBeVisible();
  change(gh, file, 'projects', () => ({ name: 'Named on the Mac' }));
  await page.waitForTimeout(7000);
  await expect(page.locator('.sheet-overlay')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.sheet-overlay')).toHaveCount(0);
  await expect(page.getByText('Named on the Mac').first()).toBeVisible({ timeout: 20000 });
  expect(problems).toEqual([]);
  await ctx.close();
});
