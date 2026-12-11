// AUTO FILL in the Layouts editor (Starky, 10 Dec): "can an option to auto
// fill be a button after adding images or the selection for each layout".
// It lays the tray out the way Moebius does, never moves a photo already in
// a box, and Undo takes it back.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

// A phone-sized screen, then a new blank Feed 3:4 layout (as layouts-editor-fill).
async function newLayout(browser, testInfo) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
  await page.setViewportSize({ width: 390, height: 664 });
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  // A sheet ignores taps for its first 450ms (components/sheet.js).
  await page.waitForTimeout(500);
  await page.locator('.size-card[aria-label="Feed post 3:4"]').click();
  await page.locator('[data-next]').click();
  await page.locator('[data-next]').click();
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('.strip-frames .fr')).toHaveCount(1);
  return { ctx, page, problems };
}

// n tall photos added from the phone. Not waited for: it may stop at a sheet.
const addPhotos = (page, n) => page.evaluate(async (n) => {
  const files = [];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('canvas');
    c.width = 60; c.height = 80;
    const g = c.getContext('2d');
    g.fillStyle = `hsl(${i * 50}, 60%, 50%)`;
    g.fillRect(0, 0, 60, 80);
    files.push(new File([await new Promise((ok) => c.toBlob(ok, 'image/png'))], `p${i}.png`, { type: 'image/png' }));
  }
  window.__done = window.__editor.importInto(files, []);
}, n);
const state = (page) => page.evaluate(() => {
  const p = window.__editor.p;
  return { slides: p.slides, placed: p.frames.filter((f) => f.photoId).map((f) => f.photoId), photos: p.photoIds.length, frames: p.frames.length };
});

test('Layouts editor: AUTO FILL after adding photos lays them all out, opener to close; Undo takes it back', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  await addPhotos(page, 6);
  const sheet = page.locator('.sheet-small');
  await expect(sheet.locator('h2')).toHaveText('More photos than boxes');
  const auto = sheet.locator('.choice[data-key="auto"]');
  await expect(auto.locator('.choice-label')).toHaveText('Auto fill');
  await expect(auto.locator('.choice-detail')).toHaveText('The 6 photos in the tray laid out: a big opener, a smaller breather, pairs and grids, a big close.');
  await page.waitForTimeout(500);
  await auto.click();
  await page.evaluate(() => window.__done);
  // Moebius's run for six tall photos: opener, breather, single, a pair side by side, close.
  const after = await state(page);
  expect(after.slides).toBe(5);
  expect(after.placed).toHaveLength(6);
  expect(new Set(after.placed).size).toBe(6);
  await expect(page.locator('.strip-frames .fr.is-empty')).toHaveCount(0);
  await expect(page.locator('#toast')).toContainText('6 photos laid out on 5 slides. Undo takes it back.');
  // Undo: the one empty box again, the photos waiting in the tray.
  await page.evaluate(() => window.__editor.undo());
  expect(await state(page)).toEqual({ slides: 1, placed: [], photos: 6, frames: 1 });
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Layouts editor: AUTO FILL in the ••• menu adds pages at the end and leaves a placed photo where it is', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  // One photo fills the one box; three more wait in the tray.
  await addPhotos(page, 1);
  await page.evaluate(() => window.__done);
  await addPhotos(page, 3);
  await page.waitForTimeout(500);
  await page.locator('.sheet-small .choice[data-key="tray"]').click();
  await page.evaluate(() => window.__done);
  const first = await page.evaluate(() => ({ ...window.__editor.p.frames[0] }));
  expect((await state(page)).placed).toHaveLength(1);
  await page.locator('.ed-tools .tool[data-act="more"]').click();
  await page.waitForTimeout(500);
  const auto = page.locator('.sheet-small .choice[data-key="auto"]');
  await expect(auto.locator('.choice-detail')).toHaveText('The 3 photos in the tray laid out on new slides at the end: a big opener, a smaller breather, pairs and grids, a big close.');
  await auto.click();
  const after = await state(page);
  expect(after.slides).toBe(4);
  expect(after.placed).toHaveLength(4);
  expect(await page.evaluate(() => window.__editor.p.frames[0])).toEqual(first);
  // Nothing left in the tray, so the menu has no AUTO FILL.
  await page.locator('.ed-tools .tool[data-act="more"]').click();
  await page.waitForTimeout(500);
  await expect(page.locator('.sheet-small .choice[data-key="auto"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__editor.undo());
  expect(await state(page)).toMatchObject({ slides: 1, placed: [first.photoId], photos: 4 });
  expect(problems).toEqual([]);
  await ctx.close();
});
