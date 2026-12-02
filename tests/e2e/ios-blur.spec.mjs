// Since iOS 26 (Starky, 2 Dec), the home-screen app blurs a strip under the
// clock that reaches about 43pt below the status bar, and the shelf's title,
// list and search sat in it. Installed on an iPhone, they now sit below it.
// (Chromium has no status bar: --test-safe-top stands in for iOS's 47px.)
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const SAFE = 47, STRIP = 52;

function asIPhoneApp() {
  Object.defineProperty(navigator, 'standalone', { get: () => true });
  Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' });
  document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--test-safe-top', '47px'));
}
const tops = (page) => page.evaluate(() => ['.shelf-title', '[data-pending]', '#searchBtn'].map((s) => document.querySelector(s).getBoundingClientRect().top));

test('installed on an iPhone, the title, list and search sit below the blurred strip', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/', { returning: true });
  await ctx.addInitScript(asIPhoneApp);
  await page.goto('/?still');
  await page.waitForTimeout(300);
  for (const top of await tops(page)) expect(top).toBeGreaterThanOrEqual(SAFE + STRIP - 14); // the buttons' 44px tap areas start 14px above the words
  await ctx.close();
});

test('in a browser, the top stays where it was', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/', { returning: true });
  await page.goto('/?still');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.querySelector('.shelf-title').getBoundingClientRect().top)).toBe(16);
  await ctx.close();
});

// Each notebook's top room (its own name for it), measured: the status bar
// and the strip on an iPhone app, the status bar alone in a browser.
const NOTEBOOKS = [['ref', '--safe-t'], ['rounds', '--safe-t'], ['contact-sheet', '--sa-t'], ['the-eye', '--sa-top']];
const room = (page, v) => page.evaluate((v) => {
  const d = document.createElement('div');
  d.style.cssText = `position: fixed; top: 0; height: 0; padding-top: var(${v});`;
  document.body.append(d);
  const h = d.getBoundingClientRect().height; d.remove(); return h;
}, v);
for (const [app, v] of NOTEBOOKS) {
  test(`${app}: installed on an iPhone, the top starts below the blurred strip; in a browser it stays`, async ({ browser }, testInfo) => {
    const iphone = await freshPage(browser, testInfo, `/${app}/`, { returning: true });
    await iphone.ctx.addInitScript(asIPhoneApp);
    await iphone.page.goto(`/${app}/`);
    await iphone.page.waitForLoadState('domcontentloaded');
    await expect(iphone.page.locator('html')).toHaveClass(/ios-app/);
    expect(await room(iphone.page, v)).toBe(SAFE + STRIP);
    await iphone.ctx.close();
    const plain = await freshPage(browser, testInfo, `/${app}/`, { returning: true });
    await plain.page.goto(`/${app}/`);
    await expect(plain.page.locator('html')).not.toHaveClass(/ios-app/);
    expect(await room(plain.page, v)).toBe(0);
    await plain.ctx.close();
  });
}

// For a new install (Starky, 2 Dec): iOS's own plain status bar, which the
// page starts below, so nothing sits under the clock to blur. iOS reads it
// only when the icon is added; an older install keeps the see-through bar
// and the room above.
for (const path of ['/', '/the-eye/', '/rounds/', '/ref/', '/contact-sheet/']) {
  test(`${path} asks iOS for the plain status bar`, async ({ page }) => {
    const html = await (await page.request.get(`${path}index.html`)).text();
    expect(html).toMatch(/<meta name="apple-mobile-web-app-status-bar-style" content="default" \/>/);
  });
}
