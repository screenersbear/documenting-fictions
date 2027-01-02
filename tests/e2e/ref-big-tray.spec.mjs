// Ref: turning a board's pages with a big library (Starky, 1 Jan: "it seemed
// to be lagging as I was trying to swipe through pages in my mood boards").
// Every turn drew the whole tray again, over 5,000 photos since his references
// came in. Now a turn leaves the tray alone, and the tray draws a part at a time.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const MANY = 700;

// A library of 700 photos (the newest is m699), and a board with m699 on page 1 and m698 on page 2.
async function openBoard(browser, testInfo, size = { width: 390, height: 844 }) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/folders', { returning: true });
  await ctx.addInitScript(() => localStorage.setItem('ref-notebook-tags', 'off'));
  await page.setViewportSize(size);
  await page.evaluate((n) => new Promise((ok) => {
    const req = indexedDB.open('ref-notebook');
    req.onsuccess = () => {
      const t = req.result.transaction(['photos', 'folders', 'boards'], 'readwrite');
      const day = (i) => new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString();
      for (let i = 0; i < n; i++) t.objectStore('photos').put({ id: `m${i}`, name: `m${i}.jpg`, width: 300, height: 400, folderIds: i < 3 ? ['few'] : [], favorite: false, tags: [], palette: [], createdAt: day(i), updatedAt: day(i) });
      t.objectStore('folders').put({ id: 'few', name: 'Few', createdAt: day(0) });
      t.objectStore('boards').put({ id: 'b1', name: 'Big', shape: 'letter-portrait', createdAt: day(0), updatedAt: day(0),
        pages: [n - 1, n - 2].map((i) => ({ template: 'lp-grid-4', images: [{ id: `m${i}` }] })) });
      t.oncomplete = () => { req.result.close(); ok(); };
    };
  }), MANY);
  await page.goto('/ref/#/board/b1');
  await page.reload();
  await expect(page.locator('.editor .page')).toBeVisible();
  await expect(page.locator('[data-tray] [data-photo]').first()).toBeAttached();
  problems.length = 0; // an icon still coming in when the page was opened again
  return { ctx, page, problems };
}

async function swipe(page, dx) {
  const b = await page.locator('.stage').boundingBox();
  const x = b.x + b.width / 2 - dx / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 4 });
  await page.mouse.up();
}
const tiles = (page) => page.locator('[data-tray] [data-photo]');

test.describe('Ref: a board with a big library', () => {
  test('turning the page keeps the tray that is there, and dims that page\'s photos', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await openBoard(browser, testInfo);
    expect(await tiles(page).count()).toBeLessThan(MANY); // a part of it, not all
    await expect(page.locator('[data-tray] .used')).toHaveAttribute('data-photo', 'm699');
    await page.evaluate(() => { window.__tile = document.querySelector('[data-photo="m699"]'); window.__chip = document.querySelector('[data-source="few"]'); });
    await page.locator('[data-tray]').evaluate((el) => { el.scrollLeft = 200; });
    await swipe(page, -160);
    await expect(page.locator('[data-at]')).toHaveText('Page 2 of 2');
    await expect(page.locator('[data-tray] .used')).toHaveAttribute('data-photo', 'm698');
    expect(await page.evaluate(() => window.__tile.isConnected && window.__chip.isConnected)).toBe(true);
    expect(await page.locator('[data-tray]').evaluate((el) => el.scrollLeft)).toBe(200);
    await swipe(page, 160);
    await expect(page.locator('[data-at]')).toHaveText('Page 1 of 2');
    await expect(page.locator('[data-tray] .used')).toHaveAttribute('data-photo', 'm699');
    expect(problems).toEqual([]);
    await ctx.close();
  });

  for (const [name, size] of [['a phone', { width: 390, height: 844 }], ['a computer', { width: 1280, height: 800 }]]) {
    test(`scrolling the tray on ${name} brings in every photo, in order`, async ({ browser }, testInfo) => {
      const { ctx, page } = await openBoard(browser, testInfo, size);
      await expect.poll(async () => {
        await page.evaluate(() => document.querySelector('[data-tray] [data-photo]:last-child').scrollIntoView());
        return tiles(page).count();
      }, { intervals: [50], timeout: 15000 }).toBe(MANY);
      const ids = await tiles(page).evaluateAll((els) => els.map((e) => e.dataset.photo));
      expect(ids).toEqual(Array.from({ length: MANY }, (_, i) => `m${MANY - 1 - i}`));
      // The last of them still goes on the page; the tray stays where it was.
      await page.locator('[data-photo="m0"]').click();
      await expect(page.locator('[data-photo="m0"]')).toHaveClass(/used/);
      await expect(page.locator('[data-photo="m0"]')).toBeInViewport();
      // Another tag starts at its beginning.
      await page.locator('[data-source="few"]').click();
      await expect(tiles(page)).toHaveCount(3);
      await ctx.close();
    });
  }
});
