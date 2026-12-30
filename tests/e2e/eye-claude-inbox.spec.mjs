// Notes from Claude (Moebius's ask, 7 Dec): Claude writes the-eye/inbox.json
// in the sync repository; with the switch in Options on, The Eye reads it at
// a sync and the Today card asks to review them. Ticked lines go on their
// shoots, unticked ones are skipped, and both come off the file. Off, nothing
// is read.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';
import { fakeGitHub, REPO } from './_rounds-github.mjs';

const INBOX = 'the-eye/inbox.json';
// A 1x1 PNG, for a board file Claude put in the repository.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

// Both shoots are always still to come: one gone by asks "did it happen?" on
// the Today card, ahead of Claude's notes.
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
const DAYS = { sara: inDays(20), meg: inDays(21) };

function seed(days) {
  if (sessionStorage.getItem('eye-inbox-seeded')) return;
  sessionStorage.setItem('eye-inbox-seeded', '1');
  localStorage.setItem('ref-notebook-tags', 'off');
  const shoot = (id, title, date) => ({ id, title, category: 'editorial', status: 'planning', date, startTime: '', endTime: '',
    location: { name: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no', teamMembers: [],
    shotList: [{ text: 'Opening frame', checked: false }], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, talents: [] });
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [shoot('sara', 'Sara DeCresce', days.sara), shoot('meg', 'Meg studio', days.meg)], projects: [], journalEntries: [] }));
}

const ENTRIES = [
  { id: 'm1', added: '2026-12-07', from: 'Moebius', shoot: { id: 'sara' }, type: 'shots', shots: ["Jo Ellen's list: hands on the rail", '* The coat, full length'] },
  { id: 'm2', added: '2026-12-07', from: 'Moebius', shoot: { title: 'Sara DeCresce', date: DAYS.sara }, type: 'talent', name: 'Jo Ellen', instagram: '@joellen' },
  { id: 'm3', added: '2026-12-07', from: 'Moebius', shoot: { id: 'meg' }, type: 'deadline', date: '2027-01-04' },
  { id: 'm4', added: '2026-12-07', from: 'Moebius', shoot: { id: 'sara' }, type: 'board', files: ['the-eye/inbox/board.png'], link: 'https://example.com/board' },
];
const local = (page, id) => page.evaluate((i) => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots.find((s) => s.id === i), id);

test('turned on, the notes come in, ticked ones go on their shoots, the rest are skipped, and all leave the file', async ({ browser }, testInfo) => {
  test.setTimeout(90000);
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true, serviceWorkers: 'block' });
  const gh = await fakeGitHub(ctx, { [INBOX]: JSON.stringify(ENTRIES) });
  gh.files['the-eye/inbox/board.png'] = { raw: PNG, text: '', sha: 'png-0' };
  await ctx.addInitScript(seed, DAYS);
  await page.goto('/the-eye/');
  await page.evaluate((repo) => window.DFSync.setSyncKey(repo, 'test-key'), REPO);
  await page.goto('/the-eye/');
  // Off by default: a sync goes by and the file isn't read.
  await expect.poll(() => gh.files['the-eye/the-eye.json'] ? 1 : 0, { timeout: 30000 }).toBe(1);
  expect(gh.reads[INBOX] || 0).toBe(0);
  await expect(page.locator('#todayCardItems')).not.toContainText('Claude');

  // On, in Options.
  await page.locator('#appMenuBtn').click();
  await page.locator('#claudeInboxOnBtn').click();
  await expect(page.locator('#claudeInboxOnBtn')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#appMenuCancelBtn').click();
  await expect(page.locator('#todayCardItems')).toContainText('Claude left 4 notes for your shoots.', { timeout: 30000 });

  await page.locator('#todayCardItems [data-act="claude-inbox"]').click();
  const sheet = page.locator('#claudeInboxOverlay');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.claude-inbox-line')).toHaveCount(4);
  await expect(sheet.locator('.claude-inbox-line').nth(0)).toContainText("Add 2 shots: Jo Ellen's list: hands on the rail, The coat, full length");
  await expect(sheet.locator('.claude-inbox-line').nth(0)).toContainText('from Moebius');
  // Skip the deadline.
  await sheet.locator('.claude-inbox-line', { hasText: 'Set the deadline' }).locator('input').uncheck();
  await sheet.locator('#claudeInboxAddBtn').click();
  await expect(sheet).toBeHidden();

  const sara = await local(page, 'sara');
  expect(sara.shotList.map((s) => s.text)).toEqual(['Opening frame', "Jo Ellen's list: hands on the rail", 'The coat, full length']);
  expect(sara.shotList[2].starred).toBe(true);
  expect(sara.talents.map((t) => [t.name, t.socialHandles[0].handle])).toEqual([['Jo Ellen', 'joellen']]);
  expect(sara.references).toEqual(['https://example.com/board']);
  expect((await local(page, 'meg')).deadline || '').toBe('');
  await expect(page.locator('#todayCardItems')).not.toContainText('Claude');
  // All four come off Claude's file at the next sync.
  await expect.poll(() => gh.json(INBOX).length, { timeout: 30000 }).toBe(0);
  // The board's picture is on Sara's mood board.
  await page.goto('/the-eye/?shoot=sara');
  await expect(page.locator('#moodboardGrid .moodboard-thumb')).toHaveCount(1, { timeout: 15000 });
  expect(problems).toEqual([]);
  await ctx.close();
});
