// Part by part, with the sample shoot (Starky, 18 Dec: "make sure each part
// of the page still corresponds to their own screens in the mobile
// version"). SHOW ME A SAMPLE SHOOT is walked on a wide window: each of its
// five stops opens at Noor's part with the walk's card in view, and at each
// stop every pane's parts (its words and controls, in reading order) are
// listed at 1440 x 900 and again at a phone's 390 x 844 and compared. The
// only differences allowed are the ones in DESIGN.md 9.11: no Back (nor the
// place it names) in a pane with its list beside it, and an empty box's
// "Click a photo at the left" for "Tap a photo below".
import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cfg, watch } from './_helpers.mjs';
import { WIDE, PHONE, parts, box, eyeSection } from './_wide.mjs';

const card = (page) => page.locator('.df-walk');
const withoutBack = (list, place) => list.filter((p) => !/^\[(button|a)\] Back$/.test(p) && p !== place);
const tapForClick = (list) => list.map((p) => (p === 'Tap a photo below' ? 'Click a photo at the left' : p));

test('the sample walk on a wide window: five stops at Noor\'s part, every pane the phone\'s screen part for part', async ({ browser, baseURL }) => {
  test.setTimeout(150000);
  // Layouts keeps the posts' photos as Blobs, which Playwright's WebKit can't
  // keep (sample-shoot.spec.mjs), so on the iPhone project this runs in Chromium.
  const own = browser.browserType().name() === 'webkit' ? await chromium.launch() : null;
  const ctx = await (own || browser).newContext({ baseURL, viewport: WIDE, hasTouch: false, isMobile: false });
  await ctx.addInitScript((saved) => { for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v); }, cfg.returningVisitor?.localStorage || {});
  const page = await ctx.newPage();
  const problems = watch(page, new URL(baseURL).origin);
  const lists = {};
  // One pane at both sizes. atPhone: gets the phone to that pane's screen, and back (for a list that's off the phone's screen while its page is open).
  const compare = async (name, root, { allow = (l) => l, phoneRoot = root, toPhone = null, back = null } = {}) => {
    const wide = await parts(page, root);
    expect(wide, `${name}: on the wide window`).not.toBeNull();
    await page.setViewportSize(PHONE);
    await page.waitForTimeout(400);
    if (toPhone) { await toPhone(); await page.waitForTimeout(400); } // a screen fades in as it's drawn
    const phone = await parts(page, phoneRoot);
    lists[name] = { wide, phone };
    expect(allow(phone), `${name}: the phone's parts, in order`).toEqual(wide);
    if (back) await back();
    await page.setViewportSize(WIDE);
    await page.waitForTimeout(400);
  };
  // The walk's card: whole, inside the window.
  const cardInView = async (label) => {
    await expect(card(page).locator('.df-walk-label')).toHaveText(label, { timeout: 20000 });
    await page.waitForTimeout(700); // it settles into place once the notebook has drawn
    const c = await box(page, '.df-walk');
    expect(c.y, `${label}: the card's top is in the window`).toBeGreaterThanOrEqual(0);
    expect(c.bottom, `${label}: the card's foot is in the window`).toBeLessThanOrEqual(WIDE.height);
    expect(c.x).toBeGreaterThanOrEqual(0);
  };
  const next = async () => { await card(page).locator('[data-walk-main]').click(); };
  const hash = (h) => page.evaluate((to) => { location.hash = to; }, h);

  await page.goto('/');
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.click('#optionsBtn');
  await page.locator('.sheet.opts [data-sample-start]').click();

  // 1. Rounds, at Noor: her page beside People (where Back goes).
  await expect(page).toHaveURL(/\/rounds\/.*person.sample-noor/);
  await cardInView('Sample · 1 of 5 · Rounds');
  await expect(page.locator('#view .person-name')).toHaveText('Noor Haddad');
  await expect(page.locator('html')).toHaveAttribute('data-beside', 'people');
  await compare('Rounds, a person', '#view', { allow: (l) => withoutBack(l, 'People') });
  await compare('Rounds, People beside her', '#listPane', { phoneRoot: '#view', toPhone: () => hash('#/people').then(() => expect(page.locator('#view .people-grid')).toBeVisible()),
    back: () => hash('#/person/sample-noor').then(() => expect(page.locator('#view .person-name')).toHaveText('Noor Haddad')) });

  // 2. Ref: her board, the tray at the left.
  await next();
  await cardInView('Sample · 2 of 5 · Ref');
  await expect(page.locator('.editor [data-rename]')).toHaveText('Noor Haddad');
  expect((await box(page, '.editor .tray-box')).w).toBe(372);
  await compare('Ref, a board', '.screen.editor', { allow: tapForClick });

  // 3. The Eye: her delivered shoot (from the Overview: the whole window), then beside Shoots.
  await next();
  await cardInView('Sample · 3 of 5 · The Eye');
  await expect(page.locator('#shootFrontTitle')).toHaveText('Noor Haddad');
  await expect(page.locator('#shootFrontCards .report-thumb')).toHaveCount(6);
  await compare('The Eye, a shoot from the Overview', '#shootModalOverlay');
  await page.click('#shootBandBack');
  await eyeSection(page, 'shoots');
  await page.locator('#shootList .shoot-row', { hasText: 'Noor Haddad' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-beside', 'shoots');
  await expect(page.locator('#shootFrontCards .report-thumb')).toHaveCount(6);
  await compare('The Eye, a shoot beside Shoots', '#shootModalOverlay', { allow: (l) => withoutBack(l, 'Shoots') });
  await compare('The Eye, Shoots beside it', '#view-shoots', { toPhone: () => page.click('#shootBandBack'),
    back: async () => { await page.setViewportSize(WIDE); await page.locator('#shootList .shoot-row', { hasText: 'Noor Haddad' }).click(); await expect(page.locator('#shootFrontTitle')).toHaveText('Noor Haddad'); } });

  // 4. Layouts: her two posts; one opened, the tray at the left.
  await next();
  await cardInView('Sample · 4 of 5 · Layouts');
  await expect(page.locator('.sheet-posts .posts-title')).toHaveText("Two posts from Noor's portraits", { timeout: 15000 });
  await page.waitForTimeout(500); // a sheet ignores taps for its first 450ms
  await page.locator('.sheet-posts .posts-edit').first().click();
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('.editor .tray-item')).toHaveCount(5);
  expect((await box(page, '.editor > .tray')).w).toBe(372);
  await compare('Layouts, a layout', '.editor');

  // 5. Rounds again: Your photos are up.
  await next();
  await cardInView('Sample · 5 of 5 · Rounds');
  await expect(page.locator('#view .person-name')).toHaveText('Noor Haddad');
  await expect(page.locator('#view')).toContainText('Your photos are up');
  // Beside Today, her card is the one card: the same parts as the phone's Today.
  await hash('#/today');
  await expect(page.locator('#view .card.top .card-name')).toHaveText('Noor Haddad');
  await hash('#/person/sample-noor');
  await expect(page.locator('html')).toHaveAttribute('data-beside', 'today');
  await expect(page.locator('#listPane .stack-item.is-open .card-name')).toHaveText('Noor Haddad');
  await compare('Rounds, Today beside her', '#listPane', { phoneRoot: '#view', toPhone: () => hash('#/today').then(() => expect(page.locator('#view .card.top')).toBeVisible()),
    back: () => hash('#/person/sample-noor').then(() => expect(page.locator('#view .person-name')).toHaveText('Noor Haddad')) });

  // What was listed, kept with the run (GitHub keeps reports/).
  mkdirSync('reports/wide', { recursive: true });
  writeFileSync('reports/wide/parts.json', JSON.stringify(lists, null, 2));
  expect(problems).toEqual([]);
  await ctx.close();
  if (own) await own.close();
});
