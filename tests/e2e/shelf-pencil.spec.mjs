// The pencil (Starky, 18 Dec): where the Options disc was, a button in the
// front notebook's colour that opens one sheet: Where I want to be, a box to
// jot something or find it, the jumps, loose notes with a guess at where each
// goes, then the notebook's own options. Met someone new puts a person in
// Rounds and, if you like, a shoot in The Eye. Once a day (not the first),
// a bubble over the pencil has one creative nudge, with Later.
import { test, expect } from '@playwright/test';
import { onShelf } from './_people.mjs';

const sheet = (p) => p.locator('.pencil-sheet');
async function openPencil(p) {
  await p.click('#optionsBtn');
  await expect(sheet(p)).toBeVisible();
  await p.waitForTimeout(500); // a sheet ignores taps for its first 450ms
}
const notes = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('df-notes') || '[]').map((n) => n.text));

test('the pencil: in the front notebook’s colour; jot a loose note, let it go and bring it back, then the options below', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await expect(p.locator('#optionsBtn')).toHaveAttribute('aria-label', 'Write, find or change');
  await expect(p.locator('#optionsBtn svg')).toHaveCount(1);
  await openPencil(p);
  await expect(sheet(p).locator('[data-where]')).toHaveText('Where do you want to be? Say it in Ref');
  await expect(sheet(p).locator('[data-jump] .pencil-title')).toHaveText(['Met someone new', 'Add dream collaborator', 'New idea', 'New layout']);
  // Jotted and kept with Enter.
  const box = sheet(p).locator('.jot-input');
  await box.fill('Try red gels on the stairwell');
  await expect(sheet(p).locator('[data-keep]')).toBeVisible();
  await box.press('Enter');
  await expect(p.locator('.toast')).toContainText('Kept as a loose note');
  expect(await notes(p)).toEqual(['Try red gels on the stairwell']);
  await expect(sheet(p).locator('.pencil-note p')).toHaveText(['Try red gels on the stairwell']);
  // Let go, then Undo brings it back.
  await sheet(p).locator('[data-note-drop]').click();
  expect(await notes(p)).toEqual([]);
  await p.locator('.toast button').click();
  expect(await notes(p)).toEqual(['Try red gels on the stairwell']);
  // The notebook's own options are one scroll down.
  await expect(sheet(p).locator('.shelf-head h2')).toHaveText(/on the shelf$/);
  await expect(sheet(p).locator('[data-connect]')).toBeVisible();
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});

test('Met someone new: a person for Rounds and a shoot waiting in The Eye, with them on it', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await openPencil(p);
  await sheet(p).locator('[data-jump="met"]').click();
  const q = p.locator('.quick-add');
  await expect(q.locator('h2')).toHaveText('Met someone new');
  await expect(q.locator('[data-save]')).toBeDisabled();
  await q.locator('[data-field="name"]').fill('Noor Ali');
  await q.locator('[data-field="handle"]').fill('@noor.ali');
  await q.locator('[data-role]').first().click();
  await expect(q.locator('[data-role]').first()).toHaveAttribute('aria-pressed', 'true');
  await q.locator('[data-shoot]').click();
  await expect(q.locator('.quick-shoot')).toBeVisible();
  await q.locator('[data-whose="collab"]').click();
  await expect(q.locator('[data-whose="collab"]')).toHaveAttribute('aria-checked', 'true');
  await expect(q.locator('[data-save]')).toHaveText('Save both');
  await q.locator('[data-save]').click();
  await expect(q).toHaveCount(0);
  // Rounds has the ask waiting; The Eye has the shoot, with Noor on it.
  const [ask] = await p.evaluate(() => window.DFData.linksWhere({ type: 'rounds-ask', toApp: 'rounds' }));
  expect(ask.ask).toEqual(expect.objectContaining({ do: 'add', name: 'Noor Ali', handle: 'noor.ali' }));
  const shoot = await p.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots[0]);
  expect(JSON.stringify(shoot)).toContain('Noor Ali');
  // Rounds takes it in as it opens.
  await p.goto('/rounds/');
  await expect(p.locator('#view')).toContainText('Noor Ali');
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});

test('Add dream collaborator: Rounds opens on the Dream list, ready for a name', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await openPencil(p);
  await sheet(p).locator('[data-jump="dream"]').click();
  await expect(p).toHaveURL(/\/rounds\/#\/dream$/);
  const s = p.locator('.dream-sheet');
  await expect(s).toBeVisible();
  await p.waitForTimeout(500);
  await s.locator('[name="name"]').fill('Greta Lee');
  await s.locator('[data-save]').click();
  await expect(p.locator('.dream-row')).toContainText('Greta Lee');
  // Only once: a reload is just the list.
  await p.reload();
  await expect(p.locator('.dream-row')).toHaveCount(1);
  await p.waitForTimeout(700);
  await expect(s).toHaveCount(0);
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});

test('the bubble: not on the first day; from then on one nudge a day, Later puts it off', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await p.waitForTimeout(2200);
  await expect(p.locator('.pencil-bubble')).toHaveCount(0);
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('df-nudge')).since)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  // Opened before today, with someone on the Dream list and no idea for them yet.
  await p.evaluate(() => {
    localStorage.setItem('df-nudge', JSON.stringify({ since: '2026-01-01' }));
    localStorage.setItem('df-dream', JSON.stringify([{ id: 'd1', name: 'Maya Lin', kind: 'person' }]));
  });
  await p.reload();
  const bubble = p.locator('.pencil-bubble');
  await expect(bubble.locator('[data-go]')).toHaveText('Got an idea for Maya yet?', { timeout: 5000 });
  await bubble.locator('[data-later]').click();
  await expect(p.locator('.toast')).toContainText('Later it is');
  await expect(bubble).toHaveCount(0);
  expect(await p.evaluate(() => JSON.parse(localStorage.getItem('df-nudge')).later.map((l) => l.id))).toEqual(['dream:d1']);
  // Once a day: not again today.
  await p.reload();
  await p.waitForTimeout(2200);
  await expect(p.locator('.pencil-bubble')).toHaveCount(0);
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});

test('Where I want to be: said in Ref, shown on top of the pencil sheet', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await p.goto('/ref/#/where');
  const lines = p.locator('#view [data-where]');
  await expect(lines).toHaveCount(3);
  await lines.first().fill('Shoot a book cover');
  await lines.first().blur();
  await expect.poll(() => p.evaluate(() => JSON.parse(localStorage.getItem('df-where') || '[]'))).toEqual(['Shoot a book cover']);
  await p.goto('/?from=ref&still'); // straight to the shelf, not back into Ref (data/reopen.js), with no book shutting
  await expect.poll(() => p.evaluate(() => Number(getComputedStyle(document.getElementById('shelfBar')).opacity))).toBe(1);
  await openPencil(p);
  await expect(sheet(p).locator('.pencil-where-line')).toHaveText(['Shoot a book cover']);
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});

test('words sent to Ref from the pencil become a new idea, named from them', async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  await p.goto(`/ref/?idea=${encodeURIComponent('Neon portraits in the rain')}`);
  await expect(p).toHaveURL(/#\/idea\//);
  await expect(p.locator('.toast')).toContainText('Your note is a new idea');
  await expect(p.locator('#view .band-line b')).toContainText('Neon portraits');
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});
