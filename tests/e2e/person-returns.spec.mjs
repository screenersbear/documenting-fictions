// A person all the way round and back again (Starky, 24 Dec: "yes fix all
// seven"): a yes gets a board that joins the shoot planned with them, the
// shoot brings a thank-you, a second yes gets a board of its own; and in The
// Eye, someone else with the same name isn't taken for them.
import { test, expect } from '@playwright/test';
import { openRounds, goTo, opened, importCsv, weekdayNow } from './_rounds.mjs';
import { freshPage } from './_helpers.mjs';

const day = (n) => { const d = weekdayNow(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const talent = (id, name, handle) => ({ id, name, socialHandles: [{ platform: 'instagram', handle }] });
const shoot = (o) => ({ title: '', category: 'portfolio_building', startTime: '14:00', endTime: '16:30', location: { name: 'Studio', address: '' },
  references: [], frameworkTags: [], teamRequired: 'no', talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, ...o });
// Set from a page that isn't The Eye's, which would save its own over it.
const setEye = (page, shoots) => page.evaluate((s) => localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: s, projects: [], journalEntries: [] })), shoots);
// An app icon still loading as the page is left isn't a problem.
const real = (problems) => problems.filter((p) => !/icon-\d+\.png \(net::ERR_ABORTED\)/.test(p));
const yesLinks = (page) => page.evaluate(() => window.DFData.linksWhere({ fromApp: 'rounds', type: 'new-client' }));

async function junePage(page) {
  await page.goto('/rounds/#/people');
  await page.reload();
  await page.locator('#view .person-card', { hasText: 'June Park' }).first().click();
  await expect(page.locator('#view .person-name')).toHaveText('June Park');
}
async function sayYes(page) {
  await page.locator('#view [data-yes]').click();
  await (await opened(page, 'Shooting together soon?')).locator('.choice[data-key="yes"]').click();
  await expect(page.locator('#view .passed-ref-line')).toHaveText("June's mood board is waiting there.");
}

test('a yes, its board on the shoot planned, a thank-you after it, and a second yes with a board of its own', async ({ browser }, testInfo) => {
  test.setTimeout(90000);
  const { ctx, page, problems } = await openRounds(browser, testInfo);
  await importCsv(page, 'name,group,instagram\nJune Park,new,@junepark.jpg\n');
  const s = await opened(page, 'Import people');
  await s.locator('[data-add]').click();
  await expect(s).toHaveCount(0);
  await goTo(page, 'people');
  await setEye(page, [shoot({ id: 'w1', title: 'Winter portraits', status: 'planning', date: day(3), talents: [talent('t1', 'June Park', 'junepark.jpg')] })]);
  await junePage(page);
  await sayYes(page);
  await expect.poll(() => page.evaluate(async () => (await window.DFData.peopleAll()).length), { timeout: 8000 }).toBe(1);

  // The board started in Ref goes on the shoot planned with her.
  const [first] = await yesLinks(page);
  await page.goto(`/ref/?client=${first.id}`);
  await expect(page).toHaveURL(/#\/board\/.+$/);
  await expect.poll(() => page.evaluate(async () => (await window.DFData.linksWhere({ fromApp: 'ref', type: 'moodboard' })).map((l) => l.toId)), { timeout: 15000 }).toEqual(['w1']);
  await page.goto('/ref/#/boards');
  await expect(page.locator('.board-card .flag')).toHaveText('For June Park'); // the shoot, as The Eye names it
  await expect(page.getByText('Start a shoot for them')).toHaveCount(0);

  // Shot: her first, so a thank-you is next, though she's a Collaborator.
  await setEye(page, [shoot({ id: 'w1', title: 'Winter portraits', status: 'captured', date: day(0), talents: [talent('t1', 'June Park', 'junepark.jpg')] })]);
  await junePage(page);
  await expect(page.locator('#view [data-move]')).toContainText('Say thanks');
  await expect(page.locator('#view .passed-ref')).toHaveCount(0);
  await expect(page.locator('#view')).toContainText('June said yes');
  // Shooting again: a day later, a second yes passes to Ref anew.
  await sayYes(page);
  await expect(page.locator('#view [data-move]')).toContainText('Plan the mood board');
  const links = await yesLinks(page);
  expect(links).toHaveLength(2);
  expect(links.filter((l) => !l.toId)).toHaveLength(1);
  await page.goto('/ref/#/incoming');
  await expect(page.locator('.df-slip-title')).toHaveText('Shooting with June Park');
  expect(real(problems)).toEqual([]);
  await ctx.close();
});

test('someone added to a shoot after it came in comes into Rounds too', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await openRounds(browser, testInfo);
  const s1 = (talents) => shoot({ id: 's1', title: 'Studio day', status: 'captured', date: day(-1), talents });
  await setEye(page, [s1([talent('a', 'Kim Vale', 'kim.vale')])]);
  await page.goto('/rounds/#/people');
  await page.reload();
  await expect(page.locator('#view .person-card')).toHaveCount(1);
  await setEye(page, [s1([talent('a', 'Kim Vale', 'kim.vale'), talent('b', 'Lee Marsh', 'lee.marsh')])]);
  await page.reload();
  await expect(page.locator('#view .person-card')).toHaveCount(2);
  await expect(page.locator('#view')).toContainText('Lee Marsh');
  expect(real(problems)).toEqual([]);
  await ctx.close();
});

test('The Eye: someone else with the same name has none of their lessons, and stays as they are when the other is changed', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/rounds/', { returning: true });
  await setEye(page, [
    shoot({ id: 'old', title: 'First Alex', status: 'delivered', date: '2026-08-12', lessonsLearned: 'Start easy.', talents: [talent('a', 'Alex Kim', 'alex.one')] }),
    shoot({ id: 'new', title: 'Other Alex', status: 'planning', date: day(9), talents: [talent('b', 'Alex Kim', 'alex.two')] }),
  ]);
  await page.goto('/the-eye/?shoot=new');
  await expect(page.locator('#shootFront')).toBeVisible();
  await expect(page.locator('#shootFront')).toContainText(/@alex\.two/i);
  await expect(page.locator('#shootFront .front-last-head')).toHaveCount(0);
  await page.locator('#shootFrontCards [data-page="basicInfoHeading"]').first().click();
  await expect(page.locator('#pastLessons')).toBeHidden();
  await page.locator('#talentsList .talent-summary-card').click();
  // The picker tells the two apart by their handles.
  await expect.poll(() => page.locator('#pastTalentsSelect option').allTextContents()).toEqual(expect.arrayContaining(['Alex Kim · @alex.two, talent, 1 shoot', 'Alex Kim · @alex.one, talent, 1 shoot']));
  await page.locator('#talentModalNameInput').fill('Alexandra Kim');
  await page.locator('#saveTalentModalBtn').click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots.map((x) => [x.id, x.talents[0].name]).sort())).toEqual([['new', 'Alexandra Kim'], ['old', 'Alex Kim']]);
  expect(real(problems)).toEqual([]);
  await ctx.close();
});
