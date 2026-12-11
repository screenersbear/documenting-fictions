// the-eye/components/starter-lists.js (with starter-drafts.js): a shot list
// to start from, by kind of shoot (the guided layer, plan of 5 Dec).
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';

let ed;
let parts;
beforeAll(async () => {
  // Each file in turn on a page with no parts yet (as each starts them).
  delete window.EyeParts;
  await import('../../../the-eye/components/starter-drafts.js');
  const { addStarterDrafts } = window.EyeParts;
  delete window.EyeParts;
  await import('../../../the-eye/components/starter-lists.js');
  parts = { addStarterDrafts, addStarterLists: window.EyeParts.addStarterLists };
});
beforeEach(() => {
  ed = {};
  parts.addStarterDrafts(ed);
  parts.addStarterLists(ed);
});

describe('the drafts', () => {
  it('seven kinds, each with shots (two or three must-haves) and things to do before the day', () => {
    expect(Object.keys(ed.STARTER_DRAFTS)).toEqual(['headshot', 'branding', 'portfolio_building', 'editorial', 'commercial', 'family', 'event']);
    for (const kind of Object.keys(ed.STARTER_DRAFTS)) {
      const l = ed.starterList(kind, {});
      expect(l.shots.length).toBeGreaterThanOrEqual(6);
      const stars = l.shots.filter(s => s.starred).length;
      expect(stars).toBeGreaterThanOrEqual(2);
      expect(stars).toBeLessThanOrEqual(3);
      expect(l.before.length).toBeGreaterThanOrEqual(3);
      // Plain words: no dashes for pauses, and "shot", never "frame".
      for (const w of [...l.shots.map(s => s.text), ...l.before]) {
        expect(w).not.toMatch(/[–—]/);
        expect(w).not.toMatch(/frame/i);
      }
    }
  });
  it('kinds close to one of them start from it', () => {
    expect(ed.STARTER_ALIASES).toEqual({ publicity: 'headshot', content_shoot: 'branding', test_shoot: 'portfolio_building', maternity: 'family' });
  });
});

describe('starterKindFor', () => {
  it("a kind with a list is its own", () => {
    expect(ed.starterKindFor('headshot', {})).toBe('headshot');
    expect(ed.starterKindFor('event')).toBe('event');
  });
  it('a kind close to one starts from that one', () => {
    expect(ed.starterKindFor('publicity', {})).toBe('headshot');
    expect(ed.starterKindFor('test_shoot', {})).toBe('portfolio_building');
  });
  it('a kind with a list of its own saved uses it, even over the one it is close to', () => {
    expect(ed.starterKindFor('wedding', { wedding: { shots: [{ text: 'Rings' }] } })).toBe('wedding');
    expect(ed.starterKindFor('publicity', { publicity: { shots: [{ text: 'x' }] } })).toBe('publicity');
  });
  it("none for a kind it has nothing for, none given, or an object's own name", () => {
    expect(ed.starterKindFor('wedding', {})).toBe('');
    expect(ed.starterKindFor('', {})).toBe('');
    expect(ed.starterKindFor(undefined, {})).toBe('');
    expect(ed.starterKindFor('toString', {})).toBe('');
    expect(ed.starterKindFor('  headshot  ', null)).toBe('headshot');
  });
  it('without the drafts loaded: only what was saved', () => {
    delete ed.STARTER_DRAFTS;
    delete ed.STARTER_ALIASES;
    expect(ed.starterKindFor('headshot', {})).toBe('');
    expect(ed.starterKindFor('publicity', {})).toBe('');
    expect(ed.starterList('headshot', {})).toBeNull();
    expect(ed.starterLists({ x: { shots: [{ text: 'a' }] } }).map(r => r.kind)).toEqual(['x']);
  });
});

describe('starterList', () => {
  it('a draft: its shots, must-haves starred, its lines, unchanged', () => {
    const l = ed.starterList('headshot', {});
    expect(l.kind).toBe('headshot');
    expect(l.changed).toBe(false);
    expect(l.shots[0]).toEqual({ text: 'Straight on, chest up, a soft smile', starred: true });
    expect(l.shots[3]).toEqual({ text: 'Laughing, between takes' });
    expect(l.before[0]).toBe('Ask what the headshots are for: acting, work or social.');
  });
  it('saved over the draft: the saved one', () => {
    const l = ed.starterList('headshot', { headshot: { shots: [{ text: 'Mine', starred: true }], before: ['Call'] } });
    expect(l).toEqual({ kind: 'headshot', shots: [{ text: 'Mine', starred: true }], before: ['Call'], changed: true });
  });
  it('deleted, or a kind with none: null', () => {
    expect(ed.starterList('headshot', { headshot: { deleted: true } })).toBeNull();
    expect(ed.starterList('wedding', {})).toBeNull();
    expect(ed.starterList('wedding')).toBeNull();
  });
  it('a saved list with odd parts is read as far as it makes sense', () => {
    const l = ed.starterList('x', { x: { shots: ['* A', 'B', '', null, { text: '  C  ', starred: 'yes' }, { text: '' }], before: 'no' } });
    expect(l.shots).toEqual([{ text: 'A', starred: true }, { text: 'B' }, { text: 'C' }]);
    expect(l.before).toEqual([]);
    expect(ed.starterList('y', { y: { shots: 'no' } }).shots).toEqual([]);
  });
});

describe('starterLists, for Options', () => {
  it('every draft in its order, then any other saved, each saying whether it was deleted', () => {
    const rows = ed.starterLists({ event: { deleted: true }, wedding: { shots: [{ text: 'Rings' }] }, gone: { deleted: true } });
    expect(rows.map(r => r.kind)).toEqual(['headshot', 'branding', 'portfolio_building', 'editorial', 'commercial', 'family', 'event', 'wedding']);
    expect(rows.find(r => r.kind === 'event')).toEqual({ kind: 'event', list: null, deleted: true });
    expect(rows.find(r => r.kind === 'wedding').list.shots).toEqual([{ text: 'Rings' }]);
  });
  it('nothing saved, or something odd saved: just the drafts', () => {
    expect(ed.starterLists()).toHaveLength(7);
    expect(ed.starterLists('x')).toHaveLength(7);
    expect(ed.starterLists(null).every(r => !r.deleted)).toBe(true);
  });
});

describe('normalizeStarterLists', () => {
  it('keeps lists with a shot, and deleted ones', () => {
    expect(ed.normalizeStarterLists({
      headshot: { shots: [{ text: 'A', starred: true }, { text: 'B', starred: false }], before: [' x ', '', 3] },
      event: { deleted: true, shots: [{ text: 'kept?' }] },
      family: { shots: [] },
    })).toEqual({ headshot: { shots: [{ text: 'A', starred: true }, { text: 'B' }], before: ['x'] }, event: { deleted: true } });
  });
  it('drops what is not a list by a kind name', () => {
    expect(ed.normalizeStarterLists({ 'Bad Name': { shots: [{ text: 'A' }] }, ok: null, num: 3, fine: { shots: [{ text: 'A' }] } })).toEqual({ fine: { shots: [{ text: 'A' }], before: [] } });
  });
  it('nothing, or not an object: empty', () => {
    expect(ed.normalizeStarterLists()).toEqual({});
    expect(ed.normalizeStarterLists('x')).toEqual({});
    expect(ed.normalizeStarterLists([{ shots: [{ text: 'a' }] }])).toEqual({});
    expect(ed.normalizeStarterLists(null)).toEqual({});
  });
  it('keeps no more than 60 shots and 30 lines', () => {
    const many = Array.from({ length: 70 }, (_, i) => ({ text: `s${i}` }));
    const lines = Array.from({ length: 40 }, (_, i) => `l${i}`);
    const out = ed.normalizeStarterLists({ k: { shots: many, before: lines } });
    expect(out.k.shots).toHaveLength(60);
    expect(out.k.shots[59]).toEqual({ text: 's59' });
    expect(out.k.before).toHaveLength(30);
    expect(out.k.before[29]).toBe('l29');
  });
});

describe('canStartFromList', () => {
  it('yes for an empty list, or one with only empty lines', () => {
    expect(ed.canStartFromList([])).toBe(true);
    expect(ed.canStartFromList([{ text: '' }, { text: '   ' }, null])).toBe(true);
    expect(ed.canStartFromList(undefined)).toBe(true);
  });
  it('no once anything is written', () => {
    expect(ed.canStartFromList([{ text: '' }, { text: 'Hero shot' }])).toBe(false);
    expect(ed.canStartFromList([{ text: 'x', checked: true }])).toBe(false);
  });
});

describe('startFromList', () => {
  const list = { shots: [{ text: 'A', starred: true }, { text: 'B' }], before: ['Call them', 'Pack'] };
  it('the shots, nothing checked, and the lines under the notes', () => {
    expect(ed.startFromList('', list)).toEqual({
      shotList: [{ text: 'A', starred: true, checked: false }, { text: 'B', checked: false }],
      notes: 'Before the day\n- Call them\n- Pack',
    });
  });
  it('keeps notes already written, above', () => {
    expect(ed.startFromList('  Bring the 85  ', list).notes).toBe('Bring the 85\n\nBefore the day\n- Call them\n- Pack');
  });
  it('a list with no lines leaves the notes as they were', () => {
    expect(ed.startFromList('Mine', { shots: [{ text: 'A' }], before: [] })).toEqual({ shotList: [{ text: 'A', checked: false }], notes: 'Mine' });
    expect(ed.startFromList(undefined, { shots: [], before: [] })).toEqual({ shotList: [], notes: '' });
  });
  it("doesn't change the list it started from", () => {
    ed.startFromList('', list);
    expect(list.shots[0]).toEqual({ text: 'A', starred: true });
  });
});

describe('editing a list as words', () => {
  it('a shot a line, a * for a must-have, and back again', () => {
    const l = ed.starterList('headshot', {});
    const w = ed.starterWords(l);
    expect(w.shots.split('\n')[0]).toBe('* Straight on, chest up, a soft smile');
    expect(w.shots.split('\n')[3]).toBe('Laughing, between takes');
    expect(w.before.split('\n')).toEqual(l.before);
    expect(ed.starterFromWords(w.shots, w.before)).toEqual({ shots: l.shots, before: l.before });
  });
  it('empty lines and extra stars go; a line of only stars is no shot', () => {
    expect(ed.starterFromWords('**  Big one\n\n   \n*\nsmall ', '\n a \n')).toEqual({ shots: [{ text: 'Big one', starred: true }, { text: 'small' }], before: ['a'] });
  });
  it('nothing given: nothing', () => {
    expect(ed.starterFromWords()).toEqual({ shots: [], before: [] });
    expect(ed.starterFromWords(null, null)).toEqual({ shots: [], before: [] });
  });
});

describe('keeping, deleting and resetting', () => {
  it('keeps a changed list, over what was saved, in a new copy', () => {
    const saved = { event: { deleted: true } };
    const out = ed.keepStarterList(saved, 'headshot', { shots: [{ text: 'A' }], before: ['b'] });
    expect(out).toEqual({ event: { deleted: true }, headshot: { shots: [{ text: 'A' }], before: ['b'] } });
    expect(saved).toEqual({ event: { deleted: true } });
  });
  it('a list kept with no shots is deleted', () => {
    expect(ed.keepStarterList({}, 'headshot', { shots: [], before: ['b'] })).toEqual({ headshot: { deleted: true } });
    expect(ed.keepStarterList(undefined, 'headshot', null)).toEqual({ headshot: { deleted: true } });
  });
  it('deleted stays deleted', () => {
    const out = ed.deleteStarterList({ headshot: { shots: [{ text: 'A' }] } }, 'headshot');
    expect(out).toEqual({ headshot: { deleted: true } });
    expect(ed.starterList('headshot', out)).toBeNull();
    expect(ed.starterKindFor('headshot', out)).toBe('headshot');
  });
  it('reset: back to the draft, or gone for a kind with none', () => {
    const saved = { headshot: { deleted: true }, wedding: { shots: [{ text: 'Rings' }] } };
    const a = ed.resetStarterList(saved, 'headshot');
    expect(a).toEqual({ wedding: { shots: [{ text: 'Rings' }], before: [] } });
    expect(ed.starterList('headshot', a).changed).toBe(false);
    expect(ed.resetStarterList(a, 'wedding')).toEqual({});
    expect(saved.headshot).toEqual({ deleted: true });
  });
});

describe('edges the lists are careful about', () => {
  it('a * only counts at the start of a shot', () => {
    const l = ed.starterList('x', { x: { shots: ['A * in the middle', '** Two stars', 'Plain*'] } });
    expect(l.shots).toEqual([{ text: 'A * in the middle' }, { text: 'Two stars', starred: true }, { text: 'Plain*' }]);
  });
  it('kinds are names in small letters only, 40 at most', () => {
    const a = { shots: [{ text: 'A' }] };
    const out = ed.normalizeStarterLists({ 'bad-kind': a, [`${'a'.repeat(41)}`]: a, [`${'b'.repeat(40)}`]: a, 'nice_one': a, gone: undefined });
    expect(Object.keys(out)).toEqual(['b'.repeat(40), 'nice_one']);
  });
  it('words saved where lists should be give no list', () => {
    expect(ed.starterList('length', 'abc')).toBeNull();
    expect(ed.starterKindFor('length', 'abc')).toBe('');
    expect(ed.starterLists('ab').map(r => r.kind)).toEqual(Object.keys(ed.STARTER_DRAFTS));
  });
  it('a kind with spaces around it is the same kind', () => {
    expect(ed.starterKindFor('  family ', {})).toBe('family');
    expect(ed.starterKindFor(undefined, {})).toBe('');
    expect(ed.starterKindFor(7, {})).toBe('');
  });
});

describe('the drafts as shipped', () => {
  // Word for word, so a change to a draft is one made on purpose (Starky's own
  // changes are made in Options and kept as his, not here).
  it('each kind, its shots and its lines', () => {
    expect(ed.STARTER_DRAFTS).toEqual({
      "headshot": {
        "shots": [
          "* Straight on, chest up, a soft smile",
          "* Straight on, no smile",
          "* Three quarter turn, looking to camera",
          "Laughing, between takes",
          "Looking off camera",
          "Waist up, arms relaxed",
          "The second top, same setups"
        ],
        "before": [
          "Ask what the headshots are for: acting, work or social.",
          "Send what to wear: two or three tops in solid colours.",
          "Confirm hair and makeup.",
          "Pick the background colour."
        ]
      },
      "branding": {
        "shots": [
          "* A portrait where they work",
          "* Their hands at work, close",
          "* Wide of the space, with them in it",
          "Details: the product, the tools, the sign",
          "Arriving or walking in",
          "Talking with a client or teammate",
          "Room left for words, for the website",
          "Vertical versions for social"
        ],
        "before": [
          "Ask where the photos will be used: website, social or print.",
          "Get the brand colours.",
          "Plan the outfits and props.",
          "Check the space and its light at that time of day."
        ]
      },
      "portfolio_building": {
        "shots": [
          "* The main shot from the mood board",
          "* A tight portrait",
          "* Full length, showing the look",
          "Movement: walking, turning, hair or fabric",
          "A quiet moment in between",
          "One idea that is new for you",
          "The second look"
        ],
        "before": [
          "Share the mood board with the team.",
          "Confirm the looks with styling.",
          "Agree on how everyone gets the photos.",
          "Plan the light for each look."
        ]
      },
      "editorial": {
        "shots": [
          "* The opening shot of the story",
          "* A cover option: vertical, room for the title",
          "* Full length of each look",
          "A detail of each look",
          "The location doing the talking",
          "Two or three moments between people",
          "The closing shot"
        ],
        "before": [
          "Get the brief and how many pages.",
          "Confirm the credits for everyone.",
          "Check the deadline and the file sizes.",
          "Get the list of looks from styling."
        ]
      },
      "commercial": {
        "shots": [
          "* The main shot from the brief",
          "* Each product or service in use",
          "* Talent close, in the moment",
          "Wide, showing the place",
          "Versions with room for copy",
          "Horizontal and vertical of each",
          "Details"
        ],
        "before": [
          "Go through the shot list with the client.",
          "Check where the photos will run, and for how long.",
          "Confirm talent releases.",
          "Agree on the delivery date and the sizes."
        ]
      },
      "family": {
        "shots": [
          "* Everyone together, looking at you",
          "* Everyone together, not posed",
          "* Each child on their own",
          "The parents together",
          "Each parent with each child",
          "Playing, walking, or a game",
          "Details: hands, feet, a favourite toy"
        ],
        "before": [
          "Ask about naps and the best time of day.",
          "Send what to wear: a few colours that go together, no big logos.",
          "Ask if anyone is shy of the camera.",
          "Bring snacks or a small toy."
        ]
      },
      "event": {
        "shots": [
          "* The space before people arrive",
          "* The host or speaker",
          "* The full room at its busiest",
          "Arrivals and hellos",
          "Conversations, not posed",
          "Food, drinks and decor",
          "The team together",
          "The last moment of the night"
        ],
        "before": [
          "Get the schedule for the day.",
          "Ask for the people they must have photos of.",
          "Check the light, and whether flash is fine.",
          "Confirm when they need the photos."
        ]
      }
    });
    expect(ed.STARTER_ALIASES).toEqual({"publicity":"headshot","content_shoot":"branding","test_shoot":"portfolio_building","maternity":"family"});
  });
});
