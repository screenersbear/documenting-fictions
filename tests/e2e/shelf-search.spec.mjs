// Search from the shelf (round 2, connect/14; since 18 Dec in the pencil
// sheet's box): one box over all four notebooks, people first, then each
// notebook's part under its mark in loop order, each row opening it there.
import { test, expect } from '@playwright/test';
import { onShelf, seed } from './_people.mjs';

const page = (p) => p.locator('.pencil-sheet');
const found = (p) => page(p).locator('.pencil-found');
const heads = (p) => found(p).locator('.person-part-head h2');
async function search(p, q) {
  await page(p).locator('.jot-input').fill(q);
  await expect(found(p)).not.toBeEmpty();
}
async function openPencil(p) {
  await p.click('#optionsBtn');
  await expect(page(p)).toBeVisible();
}

test('search finds people first, then each notebook in loop order, each opening it there', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await seed(p);
  await openPencil(p);
  await expect(found(p)).toHaveCount(0);
  await search(p, 'june');
  // Both June Parks: the one Rounds knows, and the other on Instagram.
  await expect(found(p).locator('[data-person] .person-title')).toHaveText(['June Park', 'June Park']);
  expect((await found(p).locator('[data-person] .person-line').allInnerTexts()).sort()).toEqual(['@june.other', 'Regular since August · @junepark.jpg']);
  await expect(heads(p)).toHaveText(['Rounds 1', 'Ref 1', 'The Eye 3', 'Layouts 1']);
  await expect(found(p).locator('[data-app="rounds"] .person-title')).toHaveText(['Plan the next one']);
  await expect(found(p).locator('[data-app="the-eye"] .person-title')).toHaveText(['Rooftop portraits', 'Garden test', 'Beach']);
  // Someone with little: the parts without them say so.
  await search(p, '@LEO');
  await expect(found(p).locator('[data-person] .person-title')).toHaveText(['Leo Grant']);
  await expect(found(p).locator('[data-person] .person-line')).toHaveCount(0);
  await expect(heads(p)).toHaveText(['Rounds', 'Ref', 'The Eye 1', 'Layouts']);
  await expect(found(p).locator('.person-none')).toHaveText(['Nothing with Leo yet.', 'Nothing with Leo yet.', 'Nothing with Leo yet.']);
  // Not a person: what has those words.
  await search(p, 'garden');
  await expect(found(p).locator('[data-person]')).toHaveCount(0);
  await expect(found(p).locator('.person-none').first()).toHaveText('Nothing for “garden”.');
  // Nothing found: only where the words might go.
  await page(p).locator('.jot-input').fill('zzz');
  await expect(page(p).locator('[data-keep]')).toBeVisible();
  await expect(found(p)).toBeEmpty();
  // Cleared, the jumps are back.
  await page(p).locator('[data-jot-clear]').click();
  await expect(page(p).locator('.jot-input')).toHaveValue('');
  await expect(page(p).locator('[data-jump="met"]')).toBeVisible();
  await expect(page(p).locator('[data-jot-clear]')).toBeHidden();
  // A person opens their page.
  await search(p, 'leo');
  await found(p).locator('[data-person]').click();
  await expect(p.locator('.person-page h1')).toHaveText('Leo Grant');
  await p.locator('.person-page [data-back]').click();
  await expect(p.locator('.person-page')).toHaveCount(0);
  // A shoot opens in The Eye, at that shoot (The Eye takes ?shoot out of its address as it opens).
  await openPencil(p);
  await search(p, 'garden');
  const opening = p.waitForRequest(/\/the-eye\/\?shoot=s2$/);
  await found(p).locator('[data-app="the-eye"] .person-row').click();
  await opening;
  await expect(p).toHaveURL(/\/the-eye\//);
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});

test('the pencil sheet shuts with its close, and the old magnifier is gone', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await expect(p.locator('#searchBtn')).toHaveCount(0);
  await openPencil(p);
  await page(p).locator('[data-close]').first().click();
  await expect(page(p)).toHaveCount(0);
  await expect(p.locator('#optionsBtn')).toBeVisible();
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});
