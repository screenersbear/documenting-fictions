// Who an idea is for (Starky, 23 Dec): on an idea in Ref, someone from the
// Dream list, someone already in the notebooks, or someone new typed right
// there, who then has a page in Rounds and, as a dream person, is on its
// Dream list too.
import { test, expect } from '@playwright/test';
import { onShelf } from './_people.mjs';

const settle = (p) => p.waitForTimeout(500); // a sheet ignores taps for its first 450ms
const chips = (p) => p.locator('.idea-dream-chip > span');
async function openWho(p) {
  await p.click('[data-dream-add]');
  await expect(p.locator('.who-sheet')).toBeVisible();
  await settle(p);
}

test('an idea takes a dream person, someone you know and someone new, who lands in Rounds', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await p.evaluate(async () => {
    await window.DFData.gatherPeople([{ name: 'June Park', instagram: 'junepark' }]);
    localStorage.setItem('df-dream', JSON.stringify([{ id: 'd1', name: 'Maya Lin', kind: 'person' }, { id: 'd2', name: 'Acme', kind: 'brand' }]));
  });
  await p.goto('/ref/#/ideas');
  await p.click('[data-new-idea]');
  await settle(p);
  await p.fill('.sheet input[name="v"]', 'Mirror on the floor');
  await p.click('.sheet button[type="submit"]');
  await expect(p).toHaveURL(/#\/idea\//);
  // From the Dream list.
  await openWho(p);
  await expect(p.locator('.who-sheet [data-dream]')).toHaveCount(2);
  await expect(p.locator('.who-sheet [data-nobody]')).toHaveCount(0);
  await p.click('.who-sheet [data-dream="d1"]');
  await expect(chips(p)).toHaveText(['Maya Lin']);
  // Someone in the notebooks; Maya isn't offered again.
  await openWho(p);
  await expect(p.locator('.who-sheet [data-dream]')).toHaveCount(1);
  await p.locator('.who-sheet [data-person]', { hasText: 'June Park' }).click();
  await expect(chips(p)).toHaveText(['Maya Lin', 'June Park']);
  // Someone new: a dream person unless switched off.
  await openWho(p);
  await p.click('.who-sheet [data-add]');
  await expect(p.locator('.who-sheet [name="dream"]')).toBeChecked();
  await p.fill('.who-sheet [name="name"]', 'Greta Lee');
  await p.fill('.who-sheet [name="instagram"]', '@greta');
  await p.click('.who-sheet [data-new] button[type="submit"]');
  await expect(p.locator('.toast')).toContainText('Greta Lee is on your Dream list in Rounds');
  await expect(chips(p)).toHaveText(['Maya Lin', 'Greta Lee', 'June Park']);
  await openWho(p);
  await p.click('.who-sheet [data-add]');
  await p.fill('.who-sheet [name="name"]', 'Omar Reyes');
  await p.locator('.who-sheet [name="dream"]').uncheck();
  await p.click('.who-sheet [data-new] button[type="submit"]');
  await expect(chips(p)).toHaveText(['Maya Lin', 'Greta Lee', 'June Park', 'Omar Reyes']);
  // One taken off; it's kept on a reload, and the Ideas list says who.
  await p.click('[data-person-off]:near(:text("June Park"))');
  await expect(chips(p)).toHaveText(['Maya Lin', 'Greta Lee', 'Omar Reyes']);
  await p.goto('/ref/#/ideas');
  await expect(p.locator('.card-for')).toHaveText('For Maya Lin, Greta Lee and Omar Reyes');
  // Rounds takes both in: pages for each, only Greta on the Dream list.
  await p.goto('/rounds/#/people');
  await expect(p.locator('#view')).toContainText('Greta Lee');
  await expect(p.locator('#view')).toContainText('Omar Reyes');
  await p.goto('/rounds/#/dream');
  await expect(p.locator('.dream-row')).toHaveCount(1);
  await expect(p.locator('.dream-row')).toContainText('Greta Lee');
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});

// Starky, 24 Dec: "adding a person to an idea in ref is not working". Sync
// drew the page again between the tap and the pick, so they were saved but
// never showed.
test('someone picked shows on the idea even when sync draws the page again meanwhile', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await p.evaluate(() => window.DFData.gatherPeople([{ name: 'June Park' }, { name: 'Leo Diaz' }]));
  await p.goto(`/ref/?idea=${encodeURIComponent('Mirror on the floor')}`);
  await expect(p.locator('[data-dream-add]')).toBeVisible();
  // The page drawn again as the sheet is on its way.
  await p.evaluate(() => {
    document.querySelector('[data-dream-box]').dataset.was = '1';
    document.querySelector('[data-dream-add]').click();
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  await expect(p.locator('.who-sheet')).toBeVisible();
  await expect(p.locator('[data-dream-box][data-was]')).toHaveCount(0);
  await settle(p);
  await p.locator('.who-sheet [data-person]', { hasText: 'June Park' }).click();
  await expect(chips(p)).toHaveText(['June Park']);
  // And the next one goes beside them.
  await openWho(p);
  await p.locator('.who-sheet [data-person]', { hasText: 'Leo Diaz' }).click();
  await expect(chips(p)).toHaveText(['June Park', 'Leo Diaz']);
  await r.ctx.close();
});
