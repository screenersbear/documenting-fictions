// The Layouts editor, streamlined (Starky, 1 Dec): "remove any page flipping
// effects; make photo fill as much of the editing screen as possible; when
// you tap to add a picture, just open the phone collection; when you make a
// box frame, allow the user to move it, not resize it."
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

// A phone-sized screen, then a new blank Feed 3:4 layout.
async function newLayout(browser, testInfo) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
  await page.setViewportSize({ width: 390, height: 664 });
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  // A sheet ignores taps for its first 450ms (components/sheet.js).
  await page.waitForTimeout(500);
  await page.locator('.size-card[aria-label="Feed post 3:4"]').click();
  await page.locator('[data-next]').click();
  await expect(page.locator('.tpl-pick-name').first()).toHaveText('Blank');
  await page.locator('[data-next]').click();
  await page.locator('[data-skip-title]').click(); // Title: none
  await page.locator('[data-later]').click(); // Photos: none yet
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('.strip-frames .fr')).toHaveCount(1);
  return { ctx, page, problems };
}

test('Layouts editor: on a phone one slide fills the width, in the middle', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  const fr = await page.locator('.strip-frames .fr').first().boundingBox();
  // Most of the 390px screen, with the same room on each side.
  expect(fr.width).toBeGreaterThan(280);
  expect(Math.abs(fr.x - (390 - fr.x - fr.width))).toBeLessThan(3);
  // The name sits under it, and the + that adds a slide (Starky, 11 Dec;
  // until then Add a slide was only in SLIDES).
  await expect(page.locator('.ed-name-btn')).toBeVisible();
  await expect(page.locator('.ed-under [data-act="add-slide"]')).toBeVisible();
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Layouts editor: going to another spread has no page-turn effect', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  // Slides are added from the SLIDES sheet.
  await page.locator('.ed-tools .tool[data-act="slides"]').click();
  await page.waitForTimeout(500);
  for (let n = 0; n < 2; n++) {
    await page.locator('[data-add]').click();
    await page.waitForTimeout(500);
    await page.locator('.layout-opt').first().click();
    await page.waitForTimeout(300);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('.sheet-overlay')).toHaveCount(0);
  await expect(page.locator('.ed-line [data-where]')).toHaveText(/of 3/);
  // The third slide is on the next spread: it's there at once, nothing moving.
  const now = await page.evaluate(() => {
    window.__editor.showSlide(2);
    const inner = document.querySelector('[data-inner]');
    return { spread: window.__editor.spread, flipping: window.__editor.flipping, transform: inner.style.transform, opacity: inner.style.opacity };
  });
  expect(now).toEqual({ spread: 1, flipping: false, transform: '', opacity: '' });
  await expect(page.locator('.ed-line [data-where]')).toHaveText(/3 of 3/);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Layouts editor: double-tapping an empty box opens the photos at once', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  // Put a photo in the draft first, so there would have been something to pick.
  await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 60; c.height = 80;
    c.getContext('2d').fillRect(0, 0, 60, 80);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    await window.__editor.importInto([new File([blob], 'a.png', { type: 'image/png' })], []);
  });
  // A Box with nothing in it.
  await page.mouse.click(4, 300);
  await page.locator('[data-act="add-frame"]').click();
  const box = page.locator('.strip-frames .fr.is-empty').last();
  await expect(box).toBeVisible();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), box.dblclick()]);
  expect(chooser).toBeTruthy();
  await expect(page.locator('.sheet-overlay')).toHaveCount(0);
  expect(problems).toEqual([]);
  await ctx.close();
});

// Starky, 10 Dec: "when you tap a box, you should be able to move the picture
// without pinching instead of moving the box. The template placing should
// stay where it is; the only change to it should be the Fit button."
test('Layouts editor: dragging a picked box moves its photo, never the box', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  // A wide photo in the tall box, so there is room to slide it sideways. It
  // goes straight into the editor's memory: WebKit's test browser can't keep
  // a picture in the database, so a real import would leave the box empty.
  await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 80;
    c.getContext('2d').fillRect(0, 0, 240, 80);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    const ed = window.__editor;
    ed.photos.wide = { id: 'wide', projectId: ed.p.id, name: 'wide.png', type: 'image/png', width: 240, height: 80, preview: blob, previewW: 240, previewH: 80, thumb: blob };
    ed.p.photoIds.push('wide');
    Object.assign(ed.p.frames[0], { photoId: 'wide', crop: { cx: 0.5, cy: 0.5, zoom: 1, rot: 0 } });
    ed.render();
  });
  const frameOf = () => page.evaluate(() => window.__editor.p.frames[0]).then((f) => ({ x: f.x, y: f.y, w: f.w, h: f.h, cx: f.crop.cx ?? 0.5 }));
  const fr = page.locator('.strip-frames .fr').first();
  await fr.click();
  await expect(page.locator('.sel')).toBeVisible();
  // No handles to resize it by, and no x on it (Empty this box is in Swap).
  await expect(page.locator('.sel .handle, [data-h], .sel-x, [data-act="take-out"]')).toHaveCount(0);
  const before = await frameOf();
  const r = await fr.boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2 + 40, r.y + r.height / 2 + 30, { steps: 6 });
  await page.mouse.up();
  const after = await frameOf();
  // The box is where the template put it; the photo slid right (less of its
  // left side hidden), without Adjust or a pinch.
  expect({ x: after.x, y: after.y, w: after.w, h: after.h }).toEqual({ x: before.x, y: before.y, w: before.w, h: before.h });
  expect(after.cx).toBeLessThan(before.cx);
  // The arrows move the photo too, and leave the box alone.
  await page.keyboard.press('Shift+ArrowLeft');
  await expect.poll(() => frameOf().then((f) => f.cx)).toBeGreaterThan(after.cx);
  expect(await frameOf()).toMatchObject({ x: before.x, y: before.y, w: before.w, h: before.h });
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Layouts editor: dragging a picked empty box scrolls, the box stays put', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  await page.mouse.click(4, 300);
  await page.locator('[data-act="add-frame"]').click();
  const sizeOf = () => page.evaluate(() => window.__editor.p.frames.at(-1)).then((f) => ({ x: f.x, y: f.y, w: f.w, h: f.h }));
  const before = await sizeOf();
  await expect(page.locator('.sel')).toBeVisible();
  const r = await page.locator('.strip-frames .fr').last().boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2 - 30, r.y + r.height / 2 + 40, { steps: 6 });
  await page.mouse.up();
  expect(await sizeOf()).toEqual(before);
  await page.keyboard.press('Shift+ArrowRight');
  expect(await sizeOf()).toEqual(before);
  expect(problems).toEqual([]);
  await ctx.close();
});
