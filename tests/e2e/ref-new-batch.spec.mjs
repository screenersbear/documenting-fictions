// Ref, 4 Dec (Starky): each time it opens it asks for anything new from your
// photos, a batch is tagged right away, then Add another batch for the next
// tag. Easy to put away, and it can be turned off (and on again in Options).
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const settle = (page) => page.waitForTimeout(500); // sheets ignore taps for their first 450ms
const photo = async (page, name, color) => {
  const url = await page.evaluate((c) => { const el = document.createElement('canvas'); el.width = 300; el.height = 400; const x = el.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 300, 400); return el.toDataURL('image/jpeg', 0.8); }, color);
  return { name, mimeType: 'image/jpeg', buffer: Buffer.from(url.split(',')[1], 'base64') };
};
const sheetCalled = (page, title) => page.locator('.sheet', { has: page.locator('h2', { hasText: title }) });
const store = (page, name) => page.evaluate((n) => new Promise((ok) => {
  const req = indexedDB.open('ref-notebook');
  req.onsuccess = () => { const g = req.result.transaction(n).objectStore(n).getAll(); g.onsuccess = () => { ok(g.result); req.result.close(); }; };
}), name);
// Someone who has opened Ref before, with the ask on (the clicker's saved
// settings turn it off, so they aren't used here) and Ref's own labels off.
async function opened(browser, testInfo, path = '/ref/#/boards') {
  const o = await freshPage(browser, testInfo, '/ref/');
  await o.page.evaluate(() => {
    for (const k of ['df-suite-welcomed-ref', 'df-way-back-seen-ref', 'ref-notebook-intro-seen']) localStorage.setItem(k, '1');
    localStorage.setItem('ref-notebook-tags', 'off');
  });
  await o.page.goto('about:blank'); // a new hash alone isn't Ref opening again
  await o.page.goto(path);
  return o;
}
async function tagNew(page, sheet, name) {
  await settle(page);
  await sheet.locator('[data-new]').click();
  const ask = sheetCalled(page, 'New tag');
  await ask.locator('input').fill(name);
  await settle(page);
  await ask.locator('button[type=submit]').click();
  await expect(ask).toHaveCount(0);
  await sheet.locator('[data-save]').click();
}

test('asks as Ref opens, tags a batch, then another batch under another tag', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await opened(browser, testInfo);
  const ask = sheetCalled(page, 'Anything new?');
  await expect(ask).toBeVisible({ timeout: 5000 });
  await expect(ask.locator('.sheet-message')).toHaveText('Want to add new photos to your collection?');
  await expect(ask.locator('button')).toHaveText(['', 'Not now', 'Yes', 'Don’t ask when Ref opens']);
  await settle(page);
  let chooser = page.waitForEvent('filechooser');
  await ask.locator('[data-yes]').click();
  await (await chooser).setFiles([await photo(page, 'a.jpg', '#C9A27A'), await photo(page, 'b.jpg', '#2A6F97'), await photo(page, 'c.jpg', '#9C2E4B')]);
  let tag = sheetCalled(page, 'Tag this batch of 3');
  await expect(tag).toBeVisible({ timeout: 15000 });
  await expect(tag.locator('.nb-strip img')).toHaveCount(3);
  await tagNew(page, tag, 'Portraits');
  let done = sheetCalled(page, 'Batch in');
  await expect(done.locator('[data-batch-words]')).toHaveText('3 photos tagged Portraits.');
  await expect(done.locator('.nb-strip img')).toHaveCount(3);
  await settle(page);
  chooser = page.waitForEvent('filechooser');
  await done.locator('[data-again]').click();
  await (await chooser).setFiles([await photo(page, 'd.jpg', '#5B8C5A'), await photo(page, 'e.jpg', '#F2B134')]);
  tag = sheetCalled(page, 'Tag this batch of 2');
  await expect(tag).toBeVisible({ timeout: 15000 });
  await tagNew(page, tag, 'Studio');
  done = sheetCalled(page, 'Batch in');
  await expect(done.locator('[data-batch-words]')).toHaveText('2 photos tagged Studio.');
  await settle(page);
  await done.locator('[data-done]').click();
  await expect(page.locator('.sheet')).toHaveCount(0);
  const folders = await store(page, 'folders');
  const photos = await store(page, 'photos');
  const idOf = (n) => folders.find((f) => f.name === n).id;
  expect(photos.length).toBe(5);
  expect(photos.filter((p) => p.folderIds.includes(idOf('Portraits'))).map((p) => p.name).sort()).toEqual(['a', 'b', 'c']);
  expect(photos.filter((p) => p.folderIds.includes(idOf('Studio'))).map((p) => p.name).sort()).toEqual(['d', 'e']);
  // Opened again: the photos already in are shown, with how many.
  await page.reload();
  const again = sheetCalled(page, 'Anything new?');
  await expect(again).toBeVisible({ timeout: 5000 });
  await expect(again.locator('.nb-strip img')).toHaveCount(5);
  await expect(again.locator('.sheet-message')).toHaveText('Want to add new photos to your collection?');
  expect(problems).toEqual([]);
  await ctx.close();
});

test('a batch left untagged says so, and Not now puts the ask away until Ref opens again', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await opened(browser, testInfo, '/ref/#/folders');
  const ask = sheetCalled(page, 'Anything new?');
  await expect(ask).toBeVisible({ timeout: 5000 });
  await settle(page);
  const chooser = page.waitForEvent('filechooser');
  await ask.locator('[data-yes]').click();
  await (await chooser).setFiles([await photo(page, 'a.jpg', '#C9A27A')]);
  const tag = sheetCalled(page, 'Tag this photo');
  await expect(tag).toBeVisible({ timeout: 15000 });
  await settle(page);
  await tag.locator('[data-close]').click();
  const done = sheetCalled(page, 'Batch in');
  await expect(done.locator('[data-batch-words]')).toHaveText('1 photo in Incoming, not tagged yet.');
  await settle(page);
  await done.locator('[data-close]').click();
  await expect(page.locator('.sheet')).toHaveCount(0);
  await expect(page.locator('.tag-row.special').first().locator('.tag-count')).toHaveText('1'); // Tags drawn again
  await page.reload();
  await expect(ask).toBeVisible({ timeout: 5000 });
  await settle(page);
  await ask.locator('[data-no]').click();
  await expect(ask).toHaveCount(0);
  await page.goto('/ref/#/boards');
  await page.waitForTimeout(1500);
  await expect(ask).toHaveCount(0);
  expect(problems).toEqual([]);
  await ctx.close();
});

test("Don't ask turns it off, and Options turns it back on", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await opened(browser, testInfo);
  const ask = sheetCalled(page, 'Anything new?');
  await expect(ask).toBeVisible({ timeout: 5000 });
  await settle(page);
  await ask.locator('[data-ask-off]').click();
  await expect(ask).toHaveCount(0);
  await expect(page.locator('#toast span')).toHaveText('Ref won’t ask again. Bring it back in Options (the ☰ menu), under Photos.');
  await expect(page.locator('#toast .toast-action')).toHaveText('Undo');
  await page.reload();
  await page.waitForTimeout(1800);
  await expect(ask).toHaveCount(0);
  await page.locator('[data-app-menu]').first().click();
  const options = sheetCalled(page, 'Options');
  const sw = options.locator('[data-ask-new]');
  await expect(sw).not.toBeChecked();
  await expect(options.locator('[data-ask-line]')).toHaveText('Off. Add photos from Tags');
  await settle(page);
  await sw.check();
  await expect(options.locator('[data-ask-line]')).toHaveText('On. Pick a batch and tag it each time Ref opens');
  await page.reload();
  await expect(ask).toBeVisible({ timeout: 5000 });
  expect(problems).toEqual([]);
  await ctx.close();
});

test('asks when Ref opens on its own, at Incoming (Starky, 23 Dec)', async ({ browser }, testInfo) => {
  const { ctx, page } = await opened(browser, testInfo, '/ref/');
  await expect(sheetCalled(page, 'Anything new?')).toBeVisible({ timeout: 5000 });
  await expect(page).toHaveURL(/#\/incoming$/);
  await ctx.close();
});

test('stays away on a first visit and when The Eye opens a board', async ({ browser }, testInfo) => {
  const first = await freshPage(browser, testInfo, '/ref/');
  await expect(first.page.locator('.sheet').first()).toBeVisible({ timeout: 5000 });
  await first.page.waitForTimeout(1500);
  await expect(sheetCalled(first.page, 'Anything new?')).toHaveCount(0);
  await first.ctx.close();
  const { ctx, page } = await opened(browser, testInfo, '/ref/?board=nothing-here');
  await page.waitForTimeout(2000);
  await expect(sheetCalled(page, 'Anything new?')).toHaveCount(0);
  await ctx.close();
});

test('in the viewer, a tag above the colors opens that tag in the library (Starky, 6 Dec)', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await opened(browser, testInfo);
  const ask = sheetCalled(page, 'Anything new?');
  await expect(ask).toBeVisible({ timeout: 5000 });
  await settle(page);
  const chooser = page.waitForEvent('filechooser');
  await ask.locator('[data-yes]').click();
  await (await chooser).setFiles([await photo(page, 'a.jpg', '#C9A27A')]);
  const tag = sheetCalled(page, 'Tag this photo');
  await expect(tag).toBeVisible({ timeout: 15000 });
  await tagNew(page, tag, 'Portraits');
  const done = sheetCalled(page, 'Batch in');
  await settle(page);
  await done.locator('[data-done]').click();
  await expect(done).toHaveCount(0);
  const [f] = (await store(page, 'folders')).filter((x) => x.name === 'Portraits');
  // The photo opened from All photos: its tag takes you to Portraits' page.
  await page.evaluate(() => { location.hash = '#/folder/all'; });
  await page.locator('#view .tile[data-i="0"]').click();
  const chip = page.locator('.viewer .v-tags [data-go-tag]');
  await expect(chip).toHaveText(['Portraits']);
  await chip.click();
  await expect(page.locator('.viewer')).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`#/folder/${f.id}$`));
  await expect(page.locator('#view .tile[data-i="0"]')).toBeVisible();
  expect(problems).toEqual([]);
  await ctx.close();
});
