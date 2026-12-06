// Met anyone new? (Starky, 6 Dec): after an event shot in The Eye, Today
// asks if you met anyone there. ADD A PERSON (where you met filled in),
// then ADD ANOTHER, or DONE, which puts the card away for good.
// (Which events are asked about is unit tested: tests/unit/rounds/event-asks.)
import { test, expect } from '@playwright/test';
import { openRounds, opened } from './_rounds.mjs';

// An event shot yesterday, its status never moved on from Shoot ready.
function eventYesterday() {
  if (sessionStorage.getItem('rounds-event-seeded')) return;
  sessionStorage.setItem('rounds-event-seeded', '1');
  const pad = (n) => String(n).padStart(2, '0');
  const d = new Date(); d.setDate(d.getDate() - 1);
  const shoots = [{ id: 'ev1', title: 'Gallery opening', category: 'event', status: 'waiting_to_shoot', date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, talents: [], teamMembers: [] }];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
}

test('after an event: Met anyone new?, add one, then another, then Done', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await openRounds(browser, testInfo, '/rounds/', eventYesterday);
  const card = page.locator('[data-event-ask="ev1"]');
  await expect(card.locator('.df-slip-title')).toHaveText('Met anyone new at Gallery opening?');
  await expect(card.locator('.df-slip-line')).toHaveText('Add the people you met there, one at a time.');
  await expect(card.locator('.df-slip-tag')).toContainText('The Eye');

  await card.locator('[data-event-add]').click();
  let form = (await opened(page, 'Add someone')).locator('form[data-form]');
  await expect(form.locator('[name="where"]')).toHaveValue('Met at Gallery opening');
  await form.locator('[name="name"]').fill('Rae Kim');
  await form.locator('button[type="submit"]').click();
  await expect(card.locator('.df-slip-line')).toHaveText('1 person added so far. Anyone else?');
  await expect(card.locator('[data-event-add]')).toHaveText('Add another');

  await card.locator('[data-event-add]').click();
  form = (await opened(page, 'Add someone')).locator('form[data-form]');
  await form.locator('[name="name"]').fill('Theo Park');
  await form.locator('button[type="submit"]').click();
  await expect(card.locator('.df-slip-line')).toHaveText('2 people added so far. Anyone else?');
  // Both are in Rounds, with where you met.
  const met = await page.evaluate(() => new Promise((ok) => {
    const req = indexedDB.open('rounds');
    req.onsuccess = () => { const g = req.result.transaction('people').objectStore('people').getAll(); g.onsuccess = () => { ok(g.result.map((p) => `${p.name}: ${p.where}`).sort()); req.result.close(); }; };
  }));
  expect(met).toEqual(['Rae Kim: Met at Gallery opening', 'Theo Park: Met at Gallery opening']);

  await card.locator('[data-event-done]').click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#view .band')).toBeVisible();
  await expect(page.locator('[data-event-ask]')).toHaveCount(0);
  expect(problems).toEqual([]);
  await ctx.close();
});
