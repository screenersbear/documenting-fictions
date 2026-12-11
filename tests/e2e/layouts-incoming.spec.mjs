// Layouts in two sections (Starky, 6 Dec): LAYOUTS, every layout, and
// INCOMING, the posts made from a shoot's finals in The Eye, each hand-off
// with LOOK THEM OVER. The section bar at the foot (DESIGN.md 9.4) switches;
// Incoming is on the left (Starky, 10 Dec), so a swipe right goes to
// Incoming, left comes back. And the strip by the
// clock is the band's colour, not white: iOS 26 takes it from the notebook
// fixed at the top of the screen.
import { test, expect, chromium } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

// A shoot's finals as The Eye keeps them, and the hand-off (as layouts-from-eye).
async function passFinals(page, n) {
  return page.evaluate(async (n) => {
    const src = (i) => {
      const c = document.createElement('canvas');
      c.width = 60; c.height = 80;
      const x = c.getContext('2d');
      x.fillStyle = `hsl(${i * 47} 60% 55%)`;
      x.fillRect(0, 0, 60, 80);
      return c.toDataURL('image/jpeg', 0.8);
    };
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('starky-moodboards', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('images');
      req.onsuccess = () => {
        const tx = req.result.transaction('images', 'readwrite');
        tx.objectStore('images').put(Array.from({ length: n }, (_, i) => ({ src: src(i), caption: '' })), 'r1__final');
        tx.oncomplete = () => { req.result.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
    return (await window.DFData.saveLink({ type: 'finals', fromApp: 'the-eye', fromId: 'r1', toApp: 'contact-sheet', toId: '', title: 'Rooftop portraits', count: n, caption: 'Rooftop' })).id;
  }, n);
}

// Layouts keeps photos as Blobs, which Playwright's WebKit can't (see layouts-from-eye).
async function openLayouts(browser, testInfo, path = '/contact-sheet/#/contents') {
  const own = browser.browserType().name() === 'webkit' ? await chromium.launch() : null;
  const { ctx, page, problems } = await freshPage(own || browser, testInfo, path, { returning: true });
  await page.setViewportSize({ width: 390, height: 844 });
  const close = async () => { await ctx.close(); if (own) await own.close(); };
  return { page, problems, close };
}

const here = (page) => page.locator('.cs-sections .sec[aria-current="page"]');

test('the section bar: LAYOUTS and INCOMING, a tap switches, and the band says where you are', async ({ browser }, testInfo) => {
  const { page, problems, close } = await openLayouts(browser, testInfo);
  const bar = page.locator('.cs-sections');
  await expect(bar.locator('.sec')).toHaveText(['Incoming', 'Layouts']);
  await expect(here(page)).toHaveText('Layouts');
  await expect(page.locator('.band-line b')).toHaveText('All layouts');
  await bar.locator('.sec-incoming').click();
  await expect(page).toHaveURL(/#\/incoming$/);
  await expect(here(page)).toHaveText('Incoming');
  await expect(page.locator('.band-line b')).toHaveText('Incoming');
  await expect(page.locator('.in-empty p')).toHaveText("Nothing in yet. When you pass a shoot's finals on from The Eye, the posts made from them land here.");
  await expect(page.locator('.list-head')).toHaveCount(0);
  await bar.locator('.sec-layouts').click();
  await expect(page).toHaveURL(/#\/contents$/);
  await expect(page.locator('.list-head')).toBeVisible();
  expect(problems).toEqual([]);
  await close();
});

test('opened straight at Incoming, it shows Incoming', async ({ browser }, testInfo) => {
  const { page, problems, close } = await openLayouts(browser, testInfo, '/contact-sheet/#/incoming');
  await expect(here(page)).toHaveText('Incoming');
  await expect(page.locator('.in-empty')).toBeVisible();
  expect(problems).toEqual([]);
  await close();
});

test('a swipe right goes to Incoming, left comes back; the arrow keys too', async ({ browser }, testInfo) => {
  const { page, problems, close } = await openLayouts(browser, testInfo);
  await expect(page.locator('.list-head')).toBeVisible();
  const swipe = async (from, to) => {
    await page.mouse.move(from, 400);
    await page.mouse.down();
    for (let k = 1; k <= 8; k++) await page.mouse.move(from + ((to - from) * k) / 8, 402);
    await page.mouse.up();
  };
  await swipe(40, 330);
  await expect(page).toHaveURL(/#\/incoming$/);
  await swipe(330, 40);
  await expect(page).toHaveURL(/#\/contents$/);
  await swipe(330, 40); // on from the last: stays
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/#\/contents$/);
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/#\/incoming$/);
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/#\/contents$/);
  expect(problems).toEqual([]);
  await close();
});

test("Incoming: a shoot's finals as its posts, newest first, still there once looked over; LOOK THEM OVER opens them", async ({ browser }, testInfo) => {
  const { page, problems, close } = await openLayouts(browser, testInfo);
  await expect(page.locator('.list-head')).toBeVisible();
  await passFinals(page, 6);
  await page.reload();
  await expect(page.locator('.toc-list .toc-row')).toHaveCount(2, { timeout: 15000 });
  // Shoot news is only in Incoming (Starky, 7 Dec): no slip on Layouts.
  await expect(page.locator('.df-slip')).toHaveCount(0);
  await page.locator('.cs-sections .sec-incoming').click();
  // Not looked over yet: its slip, at the top of Incoming.
  const slip = page.locator('.toc-page .df-slip');
  await expect(slip).toBeVisible();
  await expect(page.locator('.in-group')).toHaveCount(0);
  await expect(page.locator('.in-empty')).toHaveCount(0);
  await slip.locator('[data-slip-later]').click();
  await expect(slip).toHaveCount(0);
  // Tucked away, it's listed below with its posts.
  const group = page.locator('.in-group');
  await expect(group).toHaveCount(1);
  await expect(group.locator('.df-slip-tag')).toHaveText('From The Eye');
  await expect(group.locator('.df-slip-when')).toHaveText('Today');
  await expect(group.locator('.in-title')).toHaveText('Rooftop portraits');
  await expect(group.locator('.in-line')).toHaveText('6 finals · 2 posts');
  await expect(group.locator('.toc-name')).toHaveText(['Rooftop portraits, carousel', 'Rooftop portraits, single']);
  await expect(group.locator('.toc-strip img')).toHaveCount(2);
  await group.locator('[data-in-open]').click();
  await expect(page.locator('.sheet-posts')).toBeVisible();
  await expect(page.locator('.sheet-posts .posts-post')).toHaveCount(2);
  await page.waitForTimeout(500);
  await page.locator('.sheet-posts .band-short [data-close]').click();
  await expect(page.locator('.sheet-posts')).toHaveCount(0);
  // Looked over, it stays in Incoming.
  await page.reload();
  await expect(page.locator('.in-group')).toHaveCount(1);
  await page.locator('.cs-sections .sec-layouts').click();
  await expect(page.locator('.toc-list .toc-row')).toHaveCount(2);
  await expect(page.locator('.df-slip')).toHaveCount(0);
  // A row in Incoming opens its layout to edit.
  await page.locator('.cs-sections .sec-incoming').click();
  await page.locator('.in-group .toc-open').first().click();
  await expect(page).toHaveURL(/#\/edit\//);
  expect(problems).toEqual([]);
  await close();
});

test('CLEAR asks first, then takes a hand-off off Incoming; its posts stay in Layouts with their photos', async ({ browser }, testInfo) => {
  const { page, problems, close } = await openLayouts(browser, testInfo);
  await expect(page.locator('.list-head')).toBeVisible();
  await passFinals(page, 6);
  await page.reload();
  await expect(page.locator('.toc-list .toc-row')).toHaveCount(2, { timeout: 15000 });
  await page.locator('.cs-sections .sec-incoming').click();
  await page.locator('.toc-page .df-slip [data-slip-later]').click();
  const group = page.locator('.in-group');
  await expect(group).toHaveCount(1);
  // No: nothing changes.
  await group.locator('[data-in-clear]').click();
  const sheet = page.locator('.sheet-small');
  await expect(sheet.locator('.sheet-message')).toHaveText('It comes off Incoming. Its 2 posts stay in your layouts, photos and all.');
  // A sheet ignores taps for its first 450ms (components/sheet.js).
  await page.waitForTimeout(500);
  await sheet.locator('[data-no]').click();
  await expect(sheet).toHaveCount(0);
  await expect(group).toHaveCount(1);
  // Yes: off Incoming, for good.
  await group.locator('[data-in-clear]').click();
  await expect(sheet).toHaveCount(1);
  await page.waitForTimeout(500);
  await page.locator('.sheet-small [data-yes]').click();
  await expect(group).toHaveCount(0);
  await expect(page.locator('.in-empty')).toBeVisible();
  await page.reload();
  await expect(page.locator('.in-group')).toHaveCount(0);
  // The posts are still in Layouts, with their strips.
  await page.locator('.cs-sections .sec-layouts').click();
  await expect(page.locator('.toc-list .toc-row')).toHaveCount(2);
  await expect(page.locator('.toc-list .toc-strip img')).toHaveCount(2);
  expect(problems).toEqual([]);
  await close();
});

test('the strip by the clock takes the band colour on the home page (iOS 26 reads the page and the notebook fixed at the top)', async ({ browser }, testInfo) => {
  const { page, problems, close } = await openLayouts(browser, testInfo);
  await expect(page.locator('.nb.is-reading')).toBeVisible();
  const colours = () => page.evaluate(() => {
    const nb = getComputedStyle(document.querySelector('.nb')).backgroundColor;
    const band = getComputedStyle(document.querySelector('.band')).backgroundColor;
    const body = getComputedStyle(document.body).backgroundColor;
    return { nb, band, body };
  });
  await expect.poll(async () => { const c = await colours(); return c.nb === c.band && c.body === c.band; }).toBe(true);
  expect((await colours()).nb).not.toBe('rgba(0, 0, 0, 0)');
  // The page itself stays paper.
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.nb-toc')).backgroundColor)).toBe('rgb(250, 250, 247)');
  // A page of its own (the posts, export) does the same.
  await page.locator('.list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const o = getComputedStyle(document.querySelector('.sheet-overlay')).backgroundColor;
    const band = getComputedStyle(document.querySelector('.sheet-guide .band')).backgroundColor;
    return o === band;
  })).toBe(true);
  expect(problems).toEqual([]);
  await close();
});
