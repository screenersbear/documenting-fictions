// rounds/data/tidy-store.js: Rounds opening makes anyone saved before 18 Dec
// fit the three groups and the moves left, saving only who changed.
import { describe, it, expect, beforeEach } from 'vitest';
import { loadDFData } from '../shared/_env.mjs';

let S; // rounds/data/tidy-store.js
let db; // rounds/data/db.js
beforeEach(async () => {
  await loadDFData();
  db = await import('../../../rounds/data/db.js');
  S = await import('../../../rounds/data/tidy-store.js');
});

const T = '2026-12-18';
const person = (o) => ({ id: 'a', name: 'Ana', group: 'regular', groups: ['regular'], shoots: [], letGo: false, next: { kind: 'checkin', due: T, step: 0 }, ...o });

describe('tidyPeople', () => {
  it('saves a Client as a Collaborator and a Prospect as New, with their old moves swapped', async () => {
    await db.savePeople([person({ id: 'c', group: 'client', groups: ['client'], next: { kind: 'intros', due: '2026-12-20', step: 0 } }), person({ id: 'p', group: 'prospect', groups: ['prospect'], next: { kind: 'pitch', due: T, step: 0 } }), person()]);
    expect(await S.tidyPeople(T)).toBe(2);
    const byId = Object.fromEntries((await db.listPeople()).map((p) => [p.id, p]));
    expect(byId.c).toMatchObject({ group: 'regular', groups: ['regular'], next: { kind: 'checkin', due: '2026-12-20', step: 0 } });
    expect(byId.p).toMatchObject({ group: 'new', groups: ['new'], next: { kind: 'hello', due: T, step: 0 } });
  });
  it('saves nothing when nobody needs it, and runs on today without a day', async () => {
    await db.savePeople([person()]);
    expect(await S.tidyPeople(T)).toBe(0);
    expect(await S.tidyPeople()).toBe(0);
  });
});
