// Ref, 1 Dec (Starky): a PDF of a whole tag, taking out any photos first,
// and the top of Mood boards and Tags once their band has scrolled away.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { freshPage } from './_helpers.mjs';

const settle = (page) => page.waitForTimeout(500); // sheets ignore taps for their first 450ms
const photo = async (page, name, w, h, color) => {
  const url = await page.evaluate(([w, h, color]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, w, h); return c.toDataURL('image/jpeg', 0.8); }, [w, h, color]);
  return { name, mimeType: 'image/jpeg', buffer: Buffer.from(url.split(',')[1], 'base64') };
};
const tagsOff = () => localStorage.setItem('ref-notebook-tags', 'off');
// Chromium on a Mac can share files (Web Share), which a test can't answer; the download path is the one checked here.
const noShare = () => { navigator.canShare = () => false; };
const putFolders = (page, rows) => page.evaluate((list) => new Promise((ok) => {
  const req = indexedDB.open('ref-notebook');
  req.onsuccess = () => { const t = req.result.transaction('folders', 'readwrite'); list.forEach((r) => t.objectStore('folders').put(r)); t.oncomplete = () => { req.result.close(); ok(); }; };
}), rows);
const tags = (n) => Array.from({ length: n }, (_, i) => ({ id: `f${i}`, name: `Tag ${i}`, createdAt: '2026-11-21T10:00:00.000Z', updatedAt: '2026-11-21T10:00:00.000Z' }));

async function withPhotos(browser, testInfo) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/folders', { returning: true });
  await ctx.addInitScript(tagsOff);
  await ctx.addInitScript(noShare);
  await page.reload();
  const chooser = page.waitForEvent('filechooser');
  await page.locator('.tag-photos-head [data-add]').click();
  await (await chooser).setFiles([await photo(page, 'a.jpg', 300, 400, '#C9A27A'), await photo(page, 'b.jpg', 400, 300, '#336699'), await photo(page, 'c.jpg', 300, 300, '#993333')]);
  await expect(page.locator('#toast')).toContainText('3 photos added', { timeout: 15000 });
  return { ctx, page, problems };
}

test('a whole tag as a PDF, with any photo taken out first', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await withPhotos(browser, testInfo);
  await page.goto('/ref/#/folder/all');
  await expect(page.locator('.grid .tile[data-i]')).toHaveCount(3);
  // All photos has a menu now it has photos, with just Make a PDF in it.
  await page.locator('[data-band-more]').click();
  await settle(page);
  await expect(page.locator('.sheet .choice-label')).toHaveText(['Make a PDF']);
  await page.locator('.sheet .choice', { hasText: 'Make a PDF' }).click();
  await settle(page);
  const sheet = page.locator('.pdf-sheet');
  await expect(sheet.locator('h2')).toHaveText('PDF of All photos');
  const picks = sheet.locator('.pdf-pick');
  await expect(picks).toHaveCount(3);
  await expect(sheet.locator('.pdf-words')).toHaveText('All 3 photos, one to a page. Tap a photo to leave it out.');
  // Out, back in, out again; every one out leaves nothing to make.
  await picks.nth(0).click();
  await expect(picks.nth(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(sheet.locator('.pdf-words')).toContainText('2 of 3 photos');
  await picks.nth(0).click();
  await expect(picks.nth(0)).toHaveAttribute('aria-pressed', 'true');
  for (const i of [0, 1, 2]) await picks.nth(i).click();
  await expect(sheet.locator('.pdf-words')).toContainText('Nothing left in');
  await expect(sheet.locator('[data-make]')).toBeDisabled();
  await picks.nth(2).click();
  await picks.nth(0).click();
  await expect(sheet.locator('.pdf-words')).toContainText('2 of 3 photos');
  await sheet.locator('[data-make]').click();
  const ready = page.locator('.sheet', { has: page.locator('h2', { hasText: 'Your PDF is ready' }) });
  await expect(ready).toBeVisible({ timeout: 15000 });
  await expect(ready.locator('.sheet-message')).toContainText('2 pages');
  await settle(page);
  const download = page.waitForEvent('download');
  await ready.locator('[data-send]').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('all-photos.pdf');
  const bytes = readFileSync(await file.path()).toString('latin1');
  expect(bytes.startsWith('%PDF-1.4')).toBe(true);
  expect(bytes.match(/\/Type \/Page /g)).toHaveLength(2);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('an empty Incoming, Favorites or All photos has no menu; your own empty tag has no Make a PDF', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/folders', { returning: true });
  await ctx.addInitScript(tagsOff);
  await putFolders(page, tags(1));
  for (const id of ['incoming', 'favorites', 'all']) {
    await page.goto(`/ref/#/folder/${id}`);
    await expect(page.locator('.band-short')).toBeVisible();
    await expect(page.locator('[data-band-more]')).toHaveCount(0);
  }
  await page.goto('/ref/#/folder/f0');
  await page.locator('[data-band-more]').click();
  await settle(page);
  await expect(page.locator('.sheet .choice-label')).toHaveText(['Rename', 'Delete tag']);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('scrolled past the band, the top keeps the band\'s foot', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/folders', { returning: true });
  await ctx.addInitScript(tagsOff);
  await putFolders(page, tags(30));
  await page.reload();
  const screen = page.locator('#view > .screen.has-band');
  const edge = screen.locator('> .band-edge');
  await expect(edge).toHaveCount(1);
  await expect(screen).not.toHaveClass(/band-gone/);
  await expect(edge).toHaveCSS('opacity', '0');
  await screen.locator('> .scroll').evaluate((s) => { s.scrollTop = 40; });
  await page.waitForTimeout(200);
  await expect(screen).not.toHaveClass(/band-gone/);
  await screen.locator('> .scroll').evaluate((s) => { s.scrollTop = 600; });
  await expect(screen).toHaveClass(/band-gone/);
  await expect(edge).toHaveCSS('opacity', '1');
  const box = await edge.boundingBox();
  const frameTop = await page.locator('#frame').evaluate((f) => f.getBoundingClientRect().top);
  expect(box.y).toBe(frameTop);
  expect(box.height).toBe(18);
  await screen.locator('> .scroll').evaluate((s) => { s.scrollTop = 0; });
  await expect(screen).not.toHaveClass(/band-gone/);
  // Mood boards has it too.
  await page.goto('/ref/#/boards');
  await expect(page.locator('#view > .screen.has-band > .band-edge')).toHaveCount(1);
  expect(problems).toEqual([]);
  await ctx.close();
});
