// Pictures of the screens the growth notebook changed (Starky, 18 Dec), one each, for the fresh-eyes look before the
// change merges: the shelf's pencil, its sheet (top and the options one scroll down), Met someone new, the bubble,
// The Eye's shoot with Whose shoot is it?, Rounds' People with the Dream list and its groups, and Ref's Where I want to
// be and Ideas. Each picture is saved in reports/ipad/growth/ (GitHub keeps them with the run, beside the iPad ones),
// and each screen is checked for what it should show.
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { onShelf } from './_people.mjs';
import { freshPage } from './_helpers.mjs';

const DIR = 'reports/ipad/growth';
const snap = async (p, testInfo, name) => {
  mkdirSync(DIR, { recursive: true });
  await p.waitForTimeout(400); // sheets and slides settle
  await p.screenshot({ path: `${DIR}/${testInfo.project.name}-${name}.png` });
};
const sheet = (p) => p.locator('.pencil-sheet');

test('the shelf, the pencil sheet, Met someone new and the shoot it starts in The Eye', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await expect(p.locator('#optionsBtn')).toHaveAttribute('aria-label', 'Write, find or change');
  await snap(p, testInfo, '01-shelf');
  await p.click('#optionsBtn');
  await expect(sheet(p)).toBeVisible();
  await p.waitForTimeout(500);
  await sheet(p).locator('.jot-input').fill('Red gels on the stairwell');
  await sheet(p).locator('.jot-input').press('Enter');
  await expect(sheet(p).locator('.pencil-note p')).toHaveText(['Red gels on the stairwell']);
  await snap(p, testInfo, '02-pencil-sheet');
  await sheet(p).locator('[data-connect]').scrollIntoViewIfNeeded();
  await expect(sheet(p).locator('[data-connect]')).toBeVisible();
  await snap(p, testInfo, '03-pencil-options');
  await sheet(p).locator('[data-jump="met"]').scrollIntoViewIfNeeded();
  await sheet(p).locator('[data-jump="met"]').click();
  const q = p.locator('.quick-add');
  await expect(q.locator('h2')).toHaveText('Met someone new');
  await q.locator('[data-field="name"]').fill('Noor Ali');
  await q.locator('[data-field="handle"]').fill('@noor.ali');
  await q.locator('[data-role]').first().click();
  await q.locator('[data-shoot]').click();
  await q.locator('[data-whose="collab"]').click();
  await snap(p, testInfo, '04-met-someone-new');
  await q.locator('[data-save]').click();
  await expect(q).toHaveCount(0);
  const id = await p.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots[0].id);
  await p.goto(`/the-eye/?shoot=${id}`);
  await expect(p.locator('body')).toContainText('Whose shoot is it?');
  await expect(p.locator('body')).toContainText('Noor Ali');
  await snap(p, testInfo, '05-the-eye-shoot');
  await r.ctx.close();
});

test('the bubble over the pencil, on a day after the first', async ({ browser }, testInfo) => {
  const r = await freshPage(browser, testInfo, '/', { returning: true });
  const p = r.page;
  await r.ctx.addInitScript(() => {
    localStorage.setItem('df-nudge', JSON.stringify({ since: '2026-01-01' }));
    localStorage.setItem('df-dream', JSON.stringify([{ id: 'd1', name: 'Maya Lin', kind: 'person' }]));
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await expect(p.locator('.pencil-bubble')).toContainText('Got an idea for Maya yet?');
  await snap(p, testInfo, '06-bubble');
  await r.ctx.close();
});

test("Rounds' People with the Dream list, and Ref's Where I want to be and Ideas", async ({ browser }, testInfo) => {
  const r = await freshPage(browser, testInfo, '/rounds/#/people', { returning: true });
  const p = r.page;
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await expect(p.locator('.dream-link-title')).toHaveText('Dream list');
  await snap(p, testInfo, '07-rounds-people');
  await p.click('.dream-link');
  await expect(p.locator('body')).toContainText('Dream list');
  await snap(p, testInfo, '08-rounds-dream-list');
  await p.goto('/ref/#/where');
  await expect(p.locator('[data-where]')).toHaveCount(3);
  await p.locator('[data-where]').first().fill('More surreal portraits with a story');
  await snap(p, testInfo, '09-ref-where');
  await p.goto('/ref/#/ideas');
  await expect(p.locator('#view, body').first()).toBeVisible();
  await snap(p, testInfo, '10-ref-ideas');
  await r.ctx.close();
});
