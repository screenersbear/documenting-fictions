// A shoot that falls through (Starky, 24 Dec). In Ref's Incoming, a yes from
// Rounds can be postponed or canceled, and brought back; Rounds takes a
// canceled one's yes back. A mood board, and an idea, whose shoot is
// postponed or canceled in The Eye says so.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const tapReady = (page) => page.waitForTimeout(500); // sheets ignore taps for their first 450ms
const linkOf = (page, id) => page.evaluate((x) => window.DFData.getLink(x), id);
const asks = (page) => page.evaluate(async () => (await window.DFData.roundsAsks()).map((l) => l.ask));

test.describe('Ref: a shoot that falls through', () => {
  test('in Incoming it can be postponed, canceled and brought back', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/incoming', { returning: true });
    const id = await page.evaluate(async () => (await window.DFData.saveLink({ fromApp: 'rounds', fromId: 'p1', toApp: 'ref', toId: '', type: 'new-client', name: 'Dana Ortiz', handle: 'danaortiz.studio', said: '2026-12-07' })).id);
    await page.reload();
    const slip = page.locator('.df-slip');
    const sheet = page.locator('.sheet-overlay .sheet');
    const choice = (name) => sheet.locator('.choice', { hasText: name });

    await slip.locator('[data-slip-off]').click();
    await expect(sheet.locator('.choice-label')).toHaveText(['Postponed', 'Canceled']);
    await tapReady(page);
    await choice('Postponed').click();
    await expect(slip).toHaveCount(0);
    await expect(page.locator('.list-head h2')).toHaveText(['Postponed 1']);
    const row = page.locator('.in-ask');
    await expect(row.locator('.in-ask-name')).toHaveText('Dana Ortiz');
    await expect(row.locator('.in-ask-meta')).toHaveText(/^Postponed \d{1,2} \w{3} · @danaortiz\.studio$/);
    expect(await asks(page)).toEqual([]); // still a yes in Rounds

    await row.locator('[data-ask-on]').click();
    await expect(slip.locator('.df-slip-title')).toHaveText('Shooting with Dana Ortiz');
    await expect(row).toHaveCount(0);

    // Tucked away with Not now, it can still be canceled.
    await slip.locator('[data-slip-later]:not([data-slip-off])').click();
    await row.locator('[data-ask-more]').click();
    await tapReady(page);
    await choice('Canceled').click();
    const head = page.locator('[data-canceled]');
    await expect(head).toHaveText('Canceled 1');
    await expect(head).toHaveAttribute('aria-expanded', 'false');
    await expect(row).toBeHidden();
    expect((await linkOf(page, id)).off).toBe('canceled');
    expect(await asks(page)).toEqual([{ do: 'shoot-off', personId: 'p1' }]);
    await head.click();
    await page.reload(); // stays open once opened
    await row.locator('[data-ask-on]').click();
    await expect(slip).toHaveCount(1);
    await expect(page.locator('[data-canceled]')).toHaveCount(0);
    expect(await asks(page)).toEqual([{ do: 'shoot-off', personId: 'p1' }, { do: 'shoot-on', personId: 'p1', day: '2026-12-07' }]);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('a board and an idea whose shoot is canceled or postponed in The Eye say so', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/boards', { returning: true });
    await page.evaluate(async () => {
      const shoot = (o) => ({ category: 'portfolio_building', references: [], frameworkTags: [], talents: [], teamMembers: [], shotList: [], lightingSetups: [], archived: false, ...o });
      localStorage.setItem('dailies_state_v1', JSON.stringify({ projects: [], journalEntries: [], shoots: [
        shoot({ id: 's1', title: 'Rooftop portraits', status: 'canceled', date: '2027-01-07' }),
        shoot({ id: 's2', title: 'Winter portraits', status: 'rescheduled' }),
        shoot({ id: 's3', title: 'Studio day', status: 'planning' }),
        shoot({ id: 's4', title: 'Red room', status: 'canceled', refIdeaId: 'i1' }),
      ] }));
      const at = '2026-12-01T10:00:00.000Z';
      const board = (n, name) => ({ id: `b${n}`, name, shape: 'letter-portrait', style: 'four', createdAt: at, updatedAt: `2026-12-0${n}T10:00:00.000Z`, pages: [{ id: `p${n}`, template: 'lp-text', title: name, text: '', images: [] }] });
      await new Promise((ok) => {
        const req = indexedDB.open('ref-notebook');
        req.onsuccess = () => {
          const t = req.result.transaction(['boards', 'ideas'], 'readwrite');
          [board(3, 'Rooftop'), board(2, 'Winter'), board(1, 'Studio')].forEach((b) => t.objectStore('boards').put(b));
          t.objectStore('ideas').put({ id: 'i1', name: 'Red room', kind: 'prop', note: '', photoIds: [], boardIds: [], putAway: false, createdAt: at, updatedAt: at });
          t.oncomplete = () => { req.result.close(); ok(); };
        };
      });
      for (const [fromId, toId] of [['b3', 's1'], ['b2', 's2'], ['b1', 's3']]) {
        await window.DFData.saveLink({ fromApp: 'ref', fromId, toApp: 'the-eye', toId, type: 'moodboard', name: fromId, pageCount: 1, photoCount: 0, drawnAt: '2026-12-05T10:00:00.000Z', frozenAt: null, importedAt: null, pending: false });
      }
    });
    await page.reload();
    await expect(page.locator('.board-card .flag')).toHaveText(['Canceled: Rooftop portraits', 'Postponed: Winter portraits', 'For Studio day']);
    await expect(page.locator('.board-card .flag-off')).toHaveCount(2);
    await page.goto('/ref/#/ideas');
    await expect(page.locator('.idea-card .flag')).toHaveText(['Prop', 'Shoot canceled']);
    await page.locator('.idea-card .card-words').click();
    await expect(page.locator('.idea-shoot .flag')).toHaveText('Canceled');
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('a board on no shoot yet can be postponed or canceled, from its menu or open, and brought back', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/boards', { returning: true });
    await page.evaluate(async () => {
      const yes = await window.DFData.saveLink({ fromApp: 'rounds', fromId: 'p1', toApp: 'ref', toId: 'b1', type: 'new-client', name: 'Dana Ortiz', handle: 'dana', said: '2026-12-07', openedAt: 'x' });
      const at = '2026-12-01T10:00:00.000Z';
      const b = { id: 'b1', name: 'Dana Ortiz', shape: 'letter-portrait', style: 'four', createdAt: at, updatedAt: at, client: { name: 'Dana Ortiz', handle: 'dana', from: yes.id, waiting: true }, pages: [{ id: 'p1', template: 'lp-text', title: 'Dana', text: '', images: [] }] };
      await new Promise((ok) => { const r = indexedDB.open('ref-notebook'); r.onsuccess = () => { const t = r.result.transaction('boards', 'readwrite'); t.objectStore('boards').put(b); t.oncomplete = () => { r.result.close(); ok(); }; }; });
    });
    await page.reload();
    const card = page.locator('.board-card');
    const choice = (name) => page.locator('.sheet-overlay .sheet .choice', { hasText: name });
    const pick = async (name) => { await expect(choice(name)).toBeVisible(); await tapReady(page); await choice(name).click(); };
    await expect(card.locator('[data-start]')).toBeVisible();
    await card.locator('[data-more]').click();
    await pick('Postpone or cancel');
    await pick('Postponed');
    await expect(card.locator('.flag')).toHaveText(['Shoot postponed', '@dana']);
    await expect(card.locator('[data-start]')).toHaveCount(0);
    expect(await asks(page)).toEqual([]);
    await card.locator('[data-on]').click();
    await expect(card.locator('.flag')).toHaveText(['@dana']);
    await expect(card.locator('[data-start]')).toBeVisible();

    // A shoot asked for from it is called back; from the open board this time.
    await card.locator('[data-start]').click();
    await expect(card.locator('.flag')).toHaveText('Shoot waiting in The Eye');
    await card.locator('.card-words').click();
    await page.locator('.tools [data-t="more"]').click();
    await pick('Postpone or cancel');
    await pick('Canceled');
    await expect(page.locator('.toast')).toHaveText('Shoot canceled');
    await expect(page.locator('.board-off .flag')).toHaveText('Shoot canceled');
    expect(await asks(page)).toEqual([{ do: 'shoot-off', personId: 'p1' }]);
    expect(await page.evaluate(async () => (await window.DFData.linksWhere({ fromApp: 'ref', toApp: 'the-eye' })).length)).toBe(0);
    await page.goto('/ref/#/boards');
    await expect(card.locator('.flag')).toHaveText(['Shoot canceled', '@dana']);
    await page.reload();
    await card.locator('[data-more]').click();
    await expect(page.locator('.sheet .choice-label').filter({ hasText: 'Rename' })).toBeVisible();
    await expect(choice('Postpone or cancel')).toHaveCount(0);
    await tapReady(page);
    await page.keyboard.press('Escape');
    await page.reload();
    await card.locator('[data-on]').click();
    await expect(card.locator('.flag')).toHaveText(['@dana']);
    expect((await asks(page)).at(-1)).toEqual({ do: 'shoot-on', personId: 'p1', day: '2026-12-07' });
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('a canceled board can be brought back while open; sent to a shoot it is on again, and Rounds hears', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/boards', { returning: true });
    await page.evaluate(async () => {
      localStorage.setItem('dailies_state_v1', JSON.stringify({ projects: [], journalEntries: [], shoots: [{ id: 's1', title: 'Winter portraits', status: 'planning', category: 'portfolio_building', references: [], frameworkTags: [], talents: [], teamMembers: [], shotList: [], lightingSetups: [], archived: false }] }));
      const yes = await window.DFData.saveLink({ fromApp: 'rounds', fromId: 'p1', toApp: 'ref', toId: 'b1', type: 'new-client', name: 'Dana Ortiz', handle: 'dana', said: '2026-12-07', openedAt: 'x' });
      const at = '2026-12-01T10:00:00.000Z';
      const b = { id: 'b1', name: 'Dana Ortiz', off: 'canceled', offAt: at, shape: 'letter-portrait', style: 'four', createdAt: at, updatedAt: at, client: { name: 'Dana Ortiz', handle: 'dana', from: yes.id, waiting: true }, pages: [{ id: 'p1', template: 'lp-text', title: 'Dana', text: '', images: [] }] };
      await new Promise((ok) => { const r = indexedDB.open('ref-notebook'); r.onsuccess = () => { const t = r.result.transaction('boards', 'readwrite'); t.objectStore('boards').put(b); t.oncomplete = () => { r.result.close(); ok(); }; }; });
    });
    await page.goto('/ref/#/board/b1');
    const choice = (name) => page.locator('.sheet-overlay .sheet .choice', { hasText: name });
    const pick = async (name) => { await expect(choice(name)).toBeVisible(); await tapReady(page); await choice(name).click(); };
    const flag = page.locator('.board-off .flag');
    const on = { do: 'shoot-on', personId: 'p1', day: '2026-12-07' };
    await expect(flag).toHaveText('Shoot canceled');
    await page.locator('.tools [data-t="more"]').click();
    await pick('Bring back');
    await expect(flag).toHaveCount(0);
    expect(await asks(page)).toEqual([on]);
    await page.locator('.tools [data-t="more"]').click();
    await pick('Postpone or cancel');
    await pick('Canceled');
    await expect(flag).toHaveText('Shoot canceled');

    await page.goto('/ref/#/boards');
    await page.locator('.board-card [data-more]').click();
    await pick('Send to shoot');
    const sheet = page.locator('.sheet-overlay .sheet');
    await tapReady(page);
    await sheet.getByRole('radio', { name: /Winter portraits/ }).click();
    await sheet.getByRole('button', { name: /^Send/ }).click();
    await expect(sheet.locator('.sheet-message')).toContainText('Winter portraits');
    await tapReady(page);
    await sheet.locator('[data-done]').click();
    await expect(page.locator('.board-card .flag')).toHaveText('For Winter portraits');
    expect(await asks(page)).toEqual([on, { do: 'shoot-off', personId: 'p1' }, on]);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('Rounds takes back the yes of a canceled shoot, and gives it back when it is on again', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await freshPage(browser, testInfo, '/rounds/', { returning: true });
    const yes = { id: 'p1', name: 'Dana Ortiz', group: 'regular', groups: ['regular'], groupPicked: true, added: '2026-12-01', letGo: false, shoots: [], lastMove: '', instagram: '', note: '', next: { kind: 'yes', due: '2026-12-07', step: 0 },
      pitch: { answer: 'yes', on: '2026-12-07', before: { group: 'new', groups: ['new'], groupPicked: false, next: null } } };
    const pitch = () => page.evaluate(async () => {
      const name = (await indexedDB.databases()).map((d) => d.name).find((n) => n.startsWith('rounds'));
      return new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => { const q = r.result.transaction('people').objectStore('people').get('p1'); q.onsuccess = () => { r.result.close(); ok(q.result?.pitch); }; }; });
    });
    await page.evaluate(async (p) => {
      const name = (await indexedDB.databases()).map((d) => d.name).find((n) => n.startsWith('rounds'));
      await new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => { const t = r.result.transaction('people', 'readwrite'); t.objectStore('people').put(p); t.oncomplete = () => { r.result.close(); ok(); }; }; });
      await window.DFData.askRounds('ref', { do: 'shoot-off', personId: 'p1' });
    }, yes);
    await page.reload();
    await expect.poll(async () => (await pitch()).answer).toBe('no');
    await page.evaluate(() => window.DFData.askRounds('ref', { do: 'shoot-on', personId: 'p1', day: '2026-12-07' }));
    await page.reload();
    await expect.poll(async () => { const p = await pitch(); return [p.answer, p.on]; }).toEqual(['yes', '2026-12-07']);
    expect(problems).toEqual([]);
    await ctx.close();
  });
});
