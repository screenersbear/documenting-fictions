// Ref's Past shoots, at the bottom of Mood boards (Starky, 23 Dec): a board
// moves there once every shoot it's on has been captured, opens as any board
// does, and can be used again: as a fresh copy, or sent to a new shoot,
// which brings it back up.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const shoot = (o) => ({ title: '', category: 'portfolio_building', references: [], frameworkTags: [], talents: [], teamMembers: [], shotList: [], lightingSetups: [], archived: false, ...o });
const SHOOTS = [
  shoot({ id: 's1', title: 'Rooftop portraits', status: 'captured', date: '2026-11-07' }),
  shoot({ id: 's2', title: 'Winter portraits', status: 'planning', date: '2027-01-09' }),
];
const board = (id, name) => ({ id, name, shape: 'letter-portrait', style: 'four', createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z', pages: [{ id: `${id}-1`, template: 'lp-text', title: name, text: '', images: [] }] });

async function open(browser, testInfo) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/boards', { returning: true });
  await page.evaluate(async ({ shoots, boards }) => {
    localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
    await new Promise((ok) => {
      const req = indexedDB.open('ref-notebook');
      req.onsuccess = () => { const t = req.result.transaction('boards', 'readwrite'); boards.forEach((b) => t.objectStore('boards').put(b)); t.oncomplete = () => { req.result.close(); ok(); }; };
    });
    for (const [fromId, toId] of [['b1', 's1'], ['b2', 's2']]) {
      await window.DFData.saveLink({ fromApp: 'ref', fromId, toApp: 'the-eye', toId, type: 'moodboard', name: fromId, pageCount: 1, photoCount: 0, drawnAt: '2026-11-02T10:00:00.000Z', frozenAt: toId === 's1' ? '2026-11-07T10:00:00.000Z' : null, importedAt: null, pending: false });
    }
  }, { shoots: SHOOTS, boards: [board('b1', 'Rooftop'), board('b2', 'Winter'), board('b3', 'Loose')] });
  await page.reload();
  await expect(page.locator('[data-past]')).toBeVisible();
  return { ctx, page, problems };
}
const up = (page) => page.locator('.board-cards').first().locator('.card-name');
const past = (page) => page.locator('[data-past-body] .card-name');

test.describe("Ref: Past shoots", () => {
  test('a captured shoot\'s board waits there, folded shut; it stays open once opened, and the board opens', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo);
    await expect(up(page)).toHaveCount(2);
    await expect(page.locator('.list-head h2').first()).toHaveText('Boards 2');
    await expect(page.locator('[data-past]')).toHaveText('Past shoots 1');
    await expect(page.locator('[data-past]')).toHaveAttribute('aria-expanded', 'false');
    await expect(past(page)).toBeHidden();
    await page.locator('[data-past]').click();
    await expect(past(page)).toHaveText(['Rooftop']);
    await expect(past(page)).toBeVisible();
    await page.reload();
    await expect(past(page)).toBeVisible();
    await past(page).click();
    await expect(page).toHaveURL(/#\/board\/b1$/);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('Use it again opens a fresh copy, and the original stays in Past shoots', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo);
    await page.locator('[data-past]').click();
    await page.locator('[data-again]').click();
    await expect(page.locator('.toast')).toHaveText('This is a copy. The original stays in Past shoots.');
    await expect(page).toHaveURL(/#\/board\/(?!b1$).+$/);
    await page.goto('/ref/#/boards');
    await expect(up(page).first()).toHaveText('Rooftop copy');
    await expect(past(page)).toHaveText(['Rooftop']);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('sending it to a new shoot brings it back up', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo);
    await page.locator('[data-past]').click();
    await page.locator('[data-more="b1"]').click();
    await page.waitForTimeout(500); // sheets ignore taps for their first 450ms
    await page.getByRole('button', { name: 'Send to shoot' }).click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: 'Send to Winter portraits' }).click();
    await page.locator('.sheet-overlay [data-done]').click({ delay: 50 });
    await expect(page.locator('[data-past]')).toHaveCount(0);
    await expect(up(page)).toHaveCount(3);
    expect(problems).toEqual([]);
    await ctx.close();
  });
});
