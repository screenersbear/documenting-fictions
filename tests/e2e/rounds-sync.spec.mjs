// Rounds, Options: Days off, and Sync (rounds/NOTES.md).
// Nothing comes up on a day off. Sync turns on with a repository and a key
// (a fake GitHub here, tests/e2e/_rounds-github.mjs): Rounds writes
// rounds.json, leaves Claude's old inbox.json alone (leads and drafted
// pitches left with the sales work on 18 Dec), and a thing changed on two
// devices at once keeps the most recent change.
import { test, expect } from '@playwright/test';
import { openRounds, goTo, opened, options, importCsv } from './_rounds.mjs';
import { fakeGitHub, REPO } from './_rounds-github.mjs';

// No service worker: in WebKit its requests would get past the fake GitHub.
const NO_SW = { serviceWorkers: 'block' };
const top = (page) => page.locator('#view .card.top');
const today = (page) => page.evaluate(() => new Date().toLocaleDateString('en-CA'));

// Ana Lima, new, with a hello due today.
async function addAna(page) {
  await importCsv(page, 'name,group,instagram\nAna Lima,new,@analima\n');
  const s = await opened(page, 'Import people');
  await s.locator('[data-add]').click();
  await expect(page.locator('#toast')).toContainText('1 person added.');
}

const offChips = (s) => s.locator('[data-chips="off"] .day-chip');

async function turnOnSync(page) {
  const s = await options(page);
  await expect(s.locator('[data-sync]')).toContainText('Off.');
  await s.locator('[data-sync]').click();
  const setup = await opened(page, 'Turn on sync');
  await expect(setup.locator('.sync-how')).toHaveAttribute('open', '');
  await setup.locator('input[name="repo"]').fill('not a repository');
  await setup.locator('[data-save]').click();
  await expect(setup.locator('[data-error="repo"]')).toBeVisible();
  await setup.locator('input[name="repo"]').fill(`https://github.com/${REPO}`);
  await setup.locator('[data-save]').click();
  await expect(setup.locator('[data-error="token"]')).toBeVisible();
  await setup.locator('input[name="token"]').fill('test-key');
  await setup.locator('[data-save]').click();
  await expect(setup).toHaveCount(0);
  await expect(page.locator('#toast')).toContainText('Sync is on.');
}

test.describe('Rounds: Work days and Sync', () => {
  test('Days off: nothing comes up on a day off, and it stays after a reload', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await openRounds(browser, testInfo);
    await addAna(page);
    const day = await page.evaluate(() => new Date().getDay());
    // Sunday off, to start; no work days row any more (pitches left on 18 Dec).
    let s = await options(page);
    await expect(s.locator('[data-chips="work"]')).toHaveCount(0);
    await expect(offChips(s)).toHaveText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    await expect(s.locator('[data-chips="off"] .day-chip[aria-pressed="true"]')).toHaveText(['Sun']);
    await expect(s.locator('.work-days-note')).toHaveText(['Nothing comes up on these days.']);
    await s.locator('[data-close]').click();
    await expect(top(page)).toHaveCount(day === 0 ? 0 : 1);
    // Today's chip puts Ana's hello off, or brings it up.
    s = await options(page);
    await s.locator(`[data-chips="off"] [data-off="${day}"]`).click();
    await expect(s.locator(`[data-chips="off"] [data-off="${day}"]`)).toHaveAttribute('aria-pressed', String(day !== 0));
    await s.locator('[data-close]').click();
    await expect(top(page)).toHaveCount(day === 0 ? 1 : 0);
    if (day === 0) await expect(top(page)).toContainText('Ana Lima');
    // Kept: the same after a reload.
    await page.reload();
    await expect(top(page)).toHaveCount(day === 0 ? 1 : 0);
    s = await options(page);
    await expect(s.locator(`[data-chips="off"] [data-off="${day}"]`)).toHaveAttribute('aria-pressed', String(day !== 0));
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test("Sync: on with a repository and key, Claude's inbox left alone; then off", async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await openRounds(browser, testInfo, '/rounds/', null, NO_SW);
    const inbox = JSON.stringify([{ id: '1', type: 'lead', added: '2026-11-14', found_by: 'Agency list', name: 'Rita Gomez', group: 'prospect' }]);
    const gh = await fakeGitHub(ctx, { 'inbox.json': inbox });
    await addAna(page);
    await turnOnSync(page);
    // rounds.json: Ana, with her next move in plain words for Claude.
    const file = gh.json('rounds.json');
    expect(file.app).toBe('rounds');
    expect(file.data.people.map((p) => p.name)).toEqual(['Ana Lima']);
    expect(file.data.people[0].nextMove).toEqual({ kind: 'Say hello', due: await today(page) });
    // Claude's old inbox stays as it was, and no leads line on Today.
    expect(JSON.stringify(gh.json('inbox.json'))).toBe(inbox);
    await expect(page.locator('#view .today-leads')).toHaveCount(0);
    // Options, Sync: where it syncs and when; then off, with everything kept here.
    let s = await options(page);
    await expect(s.locator('[data-sync]')).toContainText(`On, through ${REPO}`);
    await s.locator('[data-sync]').click();
    const status = await opened(page, 'Sync');
    await expect(status.locator('.sync-status')).toContainText('Last synced: just now');
    await status.locator('[data-off]').click();
    await expect(page.locator('#toast')).toContainText('Sync is off.');
    s = await options(page);
    await expect(s.locator('[data-sync]')).toContainText('Off.');
    await s.locator('[data-close]').click();
    await goTo(page, 'people');
    await expect(page.locator('#view .person-card')).toHaveCount(1);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('Changed on two devices: the most recent change wins, with nothing to answer', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await openRounds(browser, testInfo, '/rounds/', null, NO_SW);
    const gh = await fakeGitHub(ctx);
    await addAna(page);
    await turnOnSync(page);
    // Turning on syncs twice (once to try the key, then the first of the
    // automatic ones): once both are done, the Mac changes Ana's note, then this phone does before they sync.
    await expect.poll(() => gh.reads['rounds.json'], { timeout: 10000 }).toBeGreaterThanOrEqual(2);
    await page.waitForTimeout(500);
    gh.change('rounds.json', (f) => {
      const ana = f.data.people[0];
      Object.assign(ana, { note: 'Met at the Mac', updatedAt: new Date(Date.now() - 1000).toISOString() });
      return { ...f, syncedFrom: 'Mac' };
    });
    await goTo(page, 'people');
    await page.locator('#view .person-card', { hasText: 'Ana Lima' }).click();
    await page.click('#view [data-band-more]');
    const m = await opened(page, 'Ana Lima');
    await m.locator('.choice', { hasText: 'Edit' }).click();
    const edit = await opened(page, 'Edit');
    await edit.locator('textarea[name="note"]').fill('Met here');
    await edit.locator('button[type="submit"]').click();
    await expect(edit).toHaveCount(0);
    // This one was changed last: it goes out, and nothing is asked.
    await expect.poll(() => gh.json('rounds.json').data.people[0].note, { timeout: 10000 }).toBe('Met here');
    await expect(page.locator('.sheet')).toHaveCount(0);
    // Changed on the Mac after that: the Mac's comes in here.
    await expect(page.locator('#view .person-line')).toContainText('Met here');
    gh.change('rounds.json', (f) => {
      Object.assign(f.data.people[0], { note: 'Met later at the Mac', updatedAt: new Date().toISOString() });
      return { ...f, syncedFrom: 'Mac' };
    });
    await expect(page.locator('#view .person-line')).toContainText('Met later at the Mac', { timeout: 20000 });
    expect(problems).toEqual([]);
    await ctx.close();
  });
});
