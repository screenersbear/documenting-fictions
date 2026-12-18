// How the notebooks connect, in Rounds (round 2, connect/05 and NOTES.md):
// SHOOTING TOGETHER SOON? (the pitch left on 18 Dec) A yes makes a collaborator and passes them
// to Ref ("Passed to Ref", OPEN), with Plan the mood board next (11 Dec; was Say thanks for the yes); the
// same Yes from the menu. A post shared from
// Layouts gives the people tagged in it Your photos are up, with a slip on
// Today. The Eye's shoot people are noted for the shoot's record.
import { test, expect } from '@playwright/test';
import { openRounds, eyeShoot, goTo, opened, importCsv, useMessage, doneNoSheet } from './_rounds.mjs';

async function addPeople(page, csv) {
  await importCsv(page, csv);
  const s = await opened(page, 'Import people');
  await s.locator('[data-add]').click();
  await expect(s).toHaveCount(0);
}

async function personPage(page, name) {
  if (/#\/person\//.test(page.url())) await page.evaluate(() => { location.hash = '#/people'; });
  else await goTo(page, 'people');
  await page.locator('#view .person-card', { hasText: name }).click();
  await expect(page.locator('#view .person-name')).toHaveText(name);
}

async function menu(page, name, label) {
  await page.click('#view [data-band-more]');
  const m = await opened(page, name);
  await m.locator('.choice', { hasText: label }).click();
}
// The menu's Shooting together soon? (7 Dec), then Yes.
async function clientYes(page, name) {
  await menu(page, name, 'Shooting together soon?');
  await (await opened(page, 'Shooting together soon?')).locator('[data-key="yes"]').click();
}

const links = (page, match) => page.evaluate((m) => window.DFData.linksWhere(m), match);

test.describe('Rounds: how the notebooks connect', () => {
  test('SHOOTING TOGETHER SOON? Yes makes a collaborator and passes them to Ref; Not now takes it back', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await openRounds(browser, testInfo);
    await addPeople(page, 'name,group,instagram\nDana Ortiz,new,@danaortiz.studio\n');
    await personPage(page, 'Dana Ortiz');
    await expect(page.locator('#view .passed-ref')).toHaveCount(0);
    await page.click('#view .person-acts [data-yes]');
    await (await opened(page, 'Shooting together soon?')).locator('[data-key="yes"]').click();
    await expect(page.locator('#view .person-line')).toHaveText('Shooting together soon. The mood board is next.');
    await expect(page.locator('#view .passed-ref-title')).toHaveText('Passed to Ref');
    await expect(page.locator('#view .passed-ref-line')).toHaveText("Dana's mood board is waiting there.");
    const [made] = await links(page, { type: 'new-client' });
    expect(made).toMatchObject({ fromApp: 'rounds', toApp: 'ref', toId: '', name: 'Dana Ortiz', handle: 'danaortiz.studio' });
    expect(made.pitched).toBeUndefined();
    await expect(page.locator('#view .passed-ref-open')).toHaveAttribute('href', `../ref/?client=${made.id}`);
    await expect(page.locator('#view .person-next-what')).toHaveText('Plan the mood board');
    await expect(page.locator('#view .person-next-when')).toHaveText('Today');
    // Changed to Not now: back to New, and Ref's offer taken back.
    await menu(page, 'Dana Ortiz', 'Shooting together soon?');
    await (await opened(page, 'Shooting together soon?')).locator('[data-key="no"]').click();
    await expect(page.locator('#view .person-line')).toHaveText('New.');
    await expect(page.locator('#view .passed-ref')).toHaveCount(0);
    expect(await links(page, { type: 'new-client' })).toHaveLength(0);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('someone who asks to shoot gets the same Yes from the menu', async ({ browser }, testInfo) => {
    const { ctx, page } = await openRounds(browser, testInfo);
    await addPeople(page, 'name,group\nAna Lima,new\n');
    await personPage(page, 'Ana Lima');
    await clientYes(page, 'Ana Lima');
    await expect(page.locator('#view .person-line')).toHaveText('Shooting together soon. The mood board is next.');
    await expect(page.locator('#view .passed-ref-line')).toHaveText("Ana's mood board is waiting there.");
    await expect(page.locator('#view .person-next-what')).toHaveText('Plan the mood board');
    expect(await links(page, { type: 'new-client' })).toHaveLength(1);
    // The menu still shows it (20 Nov), marked as said.
    await page.click('#view [data-band-more]');
    const m = await opened(page, 'Ana Lima');
    await expect(m.locator('.choice', { hasText: 'Shooting together soon?' })).toHaveClass(/current/);
    await expect(m.locator('.choice', { hasText: 'Shooting together soon?' })).toContainText('They said yes.');
    await ctx.close();
  });

  test('with A yes to shoot switched off, a yes passes nothing to Ref', async ({ browser }, testInfo) => {
    const { ctx, page } = await openRounds(browser, testInfo);
    await page.evaluate(() => localStorage.setItem('df-connect', JSON.stringify({ clients: false })));
    await addPeople(page, 'name,group\nAna Lima,new\n');
    await personPage(page, 'Ana Lima');
    await clientYes(page, 'Ana Lima');
    await expect(page.locator('#view .person-line')).toHaveText('Shooting together soon. The mood board is next.');
    await expect(page.locator('#view .passed-ref')).toHaveCount(0);
    expect(await links(page, { type: 'new-client' })).toHaveLength(0);
    await ctx.close();
  });

  test('a post from Layouts gives the people tagged Your photos are up, with a slip on Today', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await openRounds(browser, testInfo);
    await addPeople(page, 'name,group,instagram\nJune Park,new,junepark.jpg\nSam Lee,regular,samlee\n');
    const id = await page.evaluate(() => window.DFData.saveLink({
      fromApp: 'contact-sheet', fromId: 'post1', toApp: 'rounds', toId: '', type: 'post-people',
      title: 'Rooftop portraits', handles: ['junepark.jpg', 'iryna.hmua'], sharedAt: new Date().toISOString(),
    }).then((l) => l.id));
    await page.reload();
    const slip = page.locator('#view .df-slip');
    await expect(slip).toBeVisible();
    await expect(slip.locator('.df-slip-tag')).toHaveText('From Layouts');
    await expect(slip.locator('.df-slip-when')).toHaveText('Today');
    await expect(slip.locator('.df-slip-title')).toHaveText('Rooftop portraits');
    await expect(slip.locator('.df-slip-line')).toHaveText('June Park is tagged in the post. A note is ready.');
    await expect(slip.locator('.rd-slip-name')).toHaveText(['June']);
    await expect(slip.locator('[data-slip-open]')).toHaveText('Write to June');
    const taken = await page.evaluate((x) => window.DFData.getLink(x), id);
    expect(taken.takenAt).toBeTruthy();
    expect(taken.people).toHaveLength(1);
    // The shelf has Rounds' slip until this one's opened.
    expect((await page.evaluate(() => window.DFConnect.waitingByApp())).rounds).toEqual([{ from: 'contact-sheet', what: 'a new post from Layouts' }]);
    // WRITE TO JUNE: her move, with its own starter message.
    await slip.locator('[data-slip-open]').click();
    const move = await opened(page, 'June Park');
    await useMessage(move, 'photos are up', 'The Rooftop portraits set is up. Thank you again, feel free to share it.');
    await move.locator('[data-done]').click();
    await doneNoSheet(page);
    await expect(page.locator('#view .df-slip')).toHaveCount(0);
    expect((await page.evaluate((x) => window.DFData.getLink(x), id)).openedAt).toBeTruthy();
    // Her hello, which it stood in for, is back; Sam wasn't tagged.
    await personPage(page, 'June Park');
    await expect(page.locator('#view .person-next-what')).toHaveText('Say hello');
    await personPage(page, 'Sam Lee');
    await expect(page.locator('#view .person-next-what')).toHaveText('Check in');
    await goTo(page, 'today');
    await expect(page.locator('#view .df-slip')).toHaveCount(0);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('NOT NOW tucks the slip away (the move stays); a post that tags no one here leaves no slip', async ({ browser }, testInfo) => {
    const { ctx, page } = await openRounds(browser, testInfo);
    await addPeople(page, 'name,group,instagram\nJune Park,new,junepark.jpg\n');
    const [mine, nobody] = await page.evaluate(async () => {
      const post = (fromId, handles) => window.DFData.saveLink({ fromApp: 'contact-sheet', fromId, toApp: 'rounds', toId: '', type: 'post-people', title: 'Rooftop portraits', handles });
      return [(await post('p1', ['junepark.jpg'])).id, (await post('p2', ['nobody.here'])).id];
    });
    await page.reload();
    await expect(page.locator('#view .df-slip')).toHaveCount(1);
    await page.locator('#view .df-slip [data-slip-later]').click();
    await expect(page.locator('#view .df-slip')).toHaveCount(0);
    const [a, b] = await page.evaluate((ids) => Promise.all(ids.map((x) => window.DFData.getLink(x))), [mine, nobody]);
    expect(a.tuckedAt).toBeTruthy();
    expect(b).toMatchObject({ people: [] });
    expect(b.tuckedAt).toBeTruthy();
    await page.reload();
    await expect(page.locator('#view .band')).toBeVisible();
    await expect(page.locator('#view .df-slip')).toHaveCount(0);
    await personPage(page, 'June Park');
    await expect(page.locator('#view .person-next-what')).toHaveText('Your photos are up');
    await ctx.close();
  });

  test("The Eye's shoot people are noted for its record; switched off, they don't come in", async ({ browser }, testInfo) => {
    const on = await openRounds(browser, testInfo, '/rounds/', eyeShoot);
    await goTo(on.page, 'people');
    await expect(on.page.locator('#view .person-card-name')).toHaveText(['Jules M.', 'Maya R.']);
    const [noted] = await links(on.page, { type: 'people' });
    expect(noted).toMatchObject({ fromApp: 'the-eye', fromId: 's1', toApp: 'rounds', title: 'Rooftop portraits', names: ['Maya R.', 'Jules M.'] });
    await on.ctx.close();
    // The shoot's people switched off: the same shoot is passed by.
    const off = await openRounds(browser, testInfo);
    await off.page.evaluate(() => localStorage.setItem('df-connect', JSON.stringify({ people: false })));
    await off.page.evaluate(eyeShoot);
    await off.page.reload();
    await expect(off.page.locator('#view .band')).toBeVisible();
    await expect(off.page.locator('#view .today-calm h2')).toHaveText('No one here yet.');
    expect(await links(off.page, { type: 'people' })).toHaveLength(0);
    // Switched back on, that shoot stays passed by.
    await off.page.evaluate(() => localStorage.removeItem('df-connect'));
    await off.page.reload();
    await expect(off.page.locator('#view .band')).toBeVisible();
    await expect(off.page.locator('#view .today-calm h2')).toHaveText('No one here yet.');
    await off.ctx.close();
  });
});
