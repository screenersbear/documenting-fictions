// the-eye/components/claude-inbox.js: notes from Claude (the-eye/inbox.json
// in the sync repository), read, matched to their shoots, and put on them.
import { describe, it, expect } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/claude-inbox.js');

const NAMES = ['CLAUDE_INBOX_FILE', 'parseClaudeInbox', 'claudeInboxText', 'claudeInboxEntryOk', 'claudeInboxShoot', 'planClaudeInbox', 'claudeInboxWords', 'applyClaudeInboxEntry'];
const ed = {};
window.EyeParts.addClaudeInbox(ed);

const sara = { id: 's1', title: 'Sara DeCresce', date: '2026-12-08', talents: [{ id: 't1', name: 'Sara DeCresce', socialHandles: [] }] };
const keltie = { id: 's2', title: 'Chanel carousel', date: '2026-12-08', talents: [{ id: 't2', name: 'Keltie Straith', socialHandles: [] }] };
const SHOOTS = [sara, keltie];
const entry = (over) => ({ id: 'e1', added: '2026-12-07', from: 'Moebius', shoot: { id: 's1' }, type: 'notes', text: 'Bring the red coat', ...over });
let n = 0;
const uid = () => `new${++n}`;

describe('addClaudeInbox', () => {
  it('adds the file name and the helpers, and nothing else', () => {
    expect(Object.keys(ed)).toEqual(NAMES);
    expect(ed.CLAUDE_INBOX_FILE).toBe('the-eye/inbox.json');
  });
  it('keeps the parts already on window.EyeParts', async () => {
    window.EyeParts.other = 1;
    await import('../../../the-eye/components/claude-inbox.js?again');
    expect(window.EyeParts.other).toBe(1);
    expect(typeof window.EyeParts.addClaudeInbox).toBe('function');
    delete window.EyeParts.other;
  });
});

describe('parseClaudeInbox', () => {
  it('reads a list of entries', () => {
    expect(ed.parseClaudeInbox('[{"id":"a","type":"notes"},{"id":2}]')).toEqual([{ id: 'a', type: 'notes' }, { id: 2 }]);
  });
  it('counts an empty or missing file as no entries', () => {
    expect(ed.parseClaudeInbox('')).toEqual([]);
    expect(ed.parseClaudeInbox('  \n')).toEqual([]);
    expect(ed.parseClaudeInbox(null)).toEqual([]);
    expect(ed.parseClaudeInbox(undefined)).toEqual([]);
  });
  it('leaves out entries with no id, and things that are not entries', () => {
    expect(ed.parseClaudeInbox('[{"type":"notes"},{"id":""},null,"x",3,{"id":0}]')).toEqual([{ id: 0 }]);
  });
  it('is null for a file that is not a list (left alone)', () => {
    expect(ed.parseClaudeInbox('{"id":"a"}')).toBeNull();
    expect(ed.parseClaudeInbox('not json')).toBeNull();
    expect(ed.parseClaudeInbox('"[]"')).toBeNull();
  });
});

describe('claudeInboxText', () => {
  it('writes the entries back without the handled ones, ids compared as text', () => {
    const text = ed.claudeInboxText([{ id: 'a' }, { id: 2 }, { id: 'c' }], ['a', '2']);
    expect(JSON.parse(text)).toEqual([{ id: 'c' }]);
    expect(text.endsWith('\n')).toBe(true);
  });
  it('keeps them all when none were handled, and writes an empty list when all were', () => {
    expect(JSON.parse(ed.claudeInboxText([{ id: 'a' }], []))).toEqual([{ id: 'a' }]);
    expect(JSON.parse(ed.claudeInboxText([{ id: 'a' }]))).toEqual([{ id: 'a' }]);
    expect(ed.claudeInboxText([{ id: 'a' }], ['a'])).toBe('[]\n');
    expect(ed.claudeInboxText([], ['a'])).toBe('[]\n');
  });
});

describe('claudeInboxEntryOk', () => {
  it('takes each kind with what it needs', () => {
    expect(ed.claudeInboxEntryOk(entry())).toBe(true);
    expect(ed.claudeInboxEntryOk(entry({ type: 'shots', shots: ['Wide'] }))).toBe(true);
    expect(ed.claudeInboxEntryOk(entry({ type: 'talent', name: 'Jo Ellen' }))).toBe(true);
    expect(ed.claudeInboxEntryOk(entry({ type: 'board', files: ['the-eye/inbox/b.pdf'] }))).toBe(true);
    expect(ed.claudeInboxEntryOk(entry({ type: 'board', link: 'https://example.com/board' }))).toBe(true);
    expect(ed.claudeInboxEntryOk(entry({ type: 'deadline', date: '2026-12-14' }))).toBe(true);
  });
  it('takes a shoot named by title and day instead of its id', () => {
    expect(ed.claudeInboxEntryOk(entry({ shoot: { title: 'Sara', date: '2026-12-08' } }))).toBe(true);
    expect(ed.claudeInboxEntryOk(entry({ shoot: { title: 'Sara', date: '8 Dec' } }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ shoot: { title: ' ', date: '2026-12-08' } }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ shoot: { id: ' ' } }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ shoot: 's1' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ shoot: null }))).toBe(false);
  });
  it('turns down an entry missing what its kind needs', () => {
    expect(ed.claudeInboxEntryOk(entry({ text: '  ' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'shots', shots: [] }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'shots', shots: ['', ' ', 4] }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'shots', shots: 'Wide' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'talent', name: '' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'board' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'board', files: 'x.pdf', link: 'ftp://x' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'board', link: 'https://has space' }))).toBe(false);
  });
  it('turns down a date that is not a real day', () => {
    expect(ed.claudeInboxEntryOk(entry({ type: 'deadline', date: '2026-02-30' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'deadline', date: '2026-13-01' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'deadline', date: 'tomorrow' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'deadline' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'deadline', date: '2028-02-29' }))).toBe(true);
    expect(ed.claudeInboxEntryOk(entry({ type: 'deadline', date: '2026-12-31' }))).toBe(true);
  });
  it('turns down an unknown kind, or no entry at all', () => {
    expect(ed.claudeInboxEntryOk(entry({ type: 'delete' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: undefined }))).toBe(false);
    expect(ed.claudeInboxEntryOk(null)).toBe(false);
    expect(ed.claudeInboxEntryOk(undefined)).toBe(false);
  });
});

describe('claudeInboxShoot', () => {
  it('finds the shoot by its id', () => {
    expect(ed.claudeInboxShoot(entry({ shoot: { id: 's2' } }), SHOOTS)).toBe(keltie);
    expect(ed.claudeInboxShoot(entry({ shoot: { id: ' s2 ' } }), SHOOTS)).toBe(keltie);
    expect(ed.claudeInboxShoot(entry({ shoot: { id: 'gone' } }), SHOOTS)).toBeNull();
  });
  it('else by its title or a talent name, any case, on its day', () => {
    expect(ed.claudeInboxShoot(entry({ shoot: { title: 'sara decresce ', date: '2026-12-08' } }), SHOOTS)).toBe(sara);
    expect(ed.claudeInboxShoot(entry({ shoot: { title: 'Keltie Straith', date: '2026-12-08' } }), SHOOTS)).toBe(keltie);
    expect(ed.claudeInboxShoot(entry({ shoot: { title: 'Sara DeCresce', date: '2026-12-09' } }), SHOOTS)).toBeNull();
  });
  it('is null when two shoots fit, so nothing goes on the wrong one', () => {
    const twin = { ...sara, id: 's3' };
    expect(ed.claudeInboxShoot(entry({ shoot: { title: 'Sara DeCresce', date: '2026-12-08' } }), [...SHOOTS, twin])).toBeNull();
  });
  it('is null with no shoots, a shoot with no talent list, or no entry', () => {
    expect(ed.claudeInboxShoot(entry({ shoot: { title: 'Sara', date: '2026-12-08' } }), [{ id: 'x', title: 'Other', date: '2026-12-08' }])).toBeNull();
    expect(ed.claudeInboxShoot(entry(), [])).toBeNull();
    expect(ed.claudeInboxShoot(entry(), null)).toBeNull();
    expect(ed.claudeInboxShoot(null, SHOOTS)).toBeNull();
  });
});

describe('planClaudeInbox', () => {
  it('keeps each good entry waiting, with its shoot or null', () => {
    const a = entry({ id: 'a' });
    const b = entry({ id: 'b', shoot: { id: 'later' } });
    expect(ed.planClaudeInbox([a, b], SHOOTS, [])).toEqual({ drop: [], waiting: [{ entry: a, shoot: sara }, { entry: b, shoot: null }] });
  });
  it('takes off handled entries and ones The Eye cannot do', () => {
    const plan = ed.planClaudeInbox([entry({ id: 1 }), entry({ id: 'bad', type: 'delete' }), entry({ id: 'ok' })], SHOOTS, ['1']);
    expect(plan.drop).toEqual(['1', 'bad']);
    expect(plan.waiting.map(w => w.entry.id)).toEqual(['ok']);
  });
  it('lets the first of two entries with one id stand for both', () => {
    const plan = ed.planClaudeInbox([entry({ id: 'a' }), entry({ id: 'a', type: 'delete' })], SHOOTS);
    expect(plan).toEqual({ drop: [], waiting: [{ entry: entry({ id: 'a' }), shoot: sara }] });
  });
  it('is empty for no entries', () => {
    expect(ed.planClaudeInbox([], SHOOTS, [])).toEqual({ drop: [], waiting: [] });
    expect(ed.planClaudeInbox(undefined, SHOOTS)).toEqual({ drop: [], waiting: [] });
  });
});

describe('claudeInboxWords', () => {
  it('says what each kind does', () => {
    expect(ed.claudeInboxWords(entry({ type: 'shots', shots: ['Wide', '* Close on the ring'] }))).toBe('Add 2 shots: Wide, Close on the ring');
    expect(ed.claudeInboxWords(entry({ type: 'shots', shots: ['Wide'] }))).toBe('Add 1 shot: Wide');
    expect(ed.claudeInboxWords(entry({ text: 'Bring\n\nthe coat' }))).toBe('Add to the shooting notes: Bring the coat');
    expect(ed.claudeInboxWords(entry({ type: 'talent', name: 'Jo Ellen', instagram: '@joellen' }))).toBe('Add Jo Ellen to the talent (@joellen)');
    expect(ed.claudeInboxWords(entry({ type: 'talent', name: 'Jo Ellen' }))).toBe('Add Jo Ellen to the talent');
    expect(ed.claudeInboxWords(entry({ type: 'deadline', date: '2026-12-14' }))).toBe('Set the deadline to 2026-12-14');
  });
  it('says a board\'s files and its link', () => {
    expect(ed.claudeInboxWords(entry({ type: 'board', files: ['a.pdf'] }))).toBe('Add 1 file to the mood board');
    expect(ed.claudeInboxWords(entry({ type: 'board', files: ['a.pdf', 'b.jpg'], link: 'https://x.co/b' }))).toBe('Add 2 files to the mood board and a link to References');
    expect(ed.claudeInboxWords(entry({ type: 'board', link: 'https://x.co/b' }))).toBe('Add a link to References');
  });
  it('cuts a very long line short', () => {
    const long = ed.claudeInboxWords(entry({ text: 'word '.repeat(100) }));
    expect(long.length).toBeLessThanOrEqual('Add to the shooting notes: '.length + 120);
    expect(long.endsWith('…')).toBe(true);
  });
  it('reads an Instagram link as its handle', () => {
    expect(ed.claudeInboxWords(entry({ type: 'talent', name: 'Jo', instagram: 'https://www.instagram.com/jo.ellen/?hl=en' }))).toBe('Add Jo to the talent (@jo.ellen)');
  });
});

describe('applyClaudeInboxEntry', () => {
  const fresh = () => JSON.parse(JSON.stringify({ ...sara, shotList: [{ text: 'Old', checked: true }], shootingNotes: '', references: [] }));
  it('adds shots to the end of the shot list, a * making a must-have', () => {
    const s = fresh();
    expect(ed.applyClaudeInboxEntry(s, entry({ type: 'shots', shots: ['Wide', '*  Ring close', ' '] }), uid)).toEqual([]);
    expect(s.shotList).toEqual([{ text: 'Old', checked: true }, { text: 'Wide', checked: false }, { text: 'Ring close', checked: false, starred: true }]);
  });
  it('starts a shot list, talent list or references where the shoot had none', () => {
    const s = { id: 'x' };
    ed.applyClaudeInboxEntry(s, entry({ type: 'shots', shots: ['One'] }), uid);
    ed.applyClaudeInboxEntry(s, entry({ type: 'talent', name: 'Jo' }), uid);
    ed.applyClaudeInboxEntry(s, entry({ type: 'board', link: 'https://x.co' }), uid);
    expect(s.shotList).toEqual([{ text: 'One', checked: false }]);
    expect(s.talents.map(t => t.name)).toEqual(['Jo']);
    expect(s.references).toEqual(['https://x.co']);
  });
  it('adds to the shooting notes under what is there', () => {
    const s = fresh();
    ed.applyClaudeInboxEntry(s, entry({ text: ' First ' }), uid);
    ed.applyClaudeInboxEntry(s, entry({ text: 'Second' }), uid);
    expect(s.shootingNotes).toBe('First\n\nSecond');
  });
  it('adds a talent with their Instagram, or the Instagram to someone already there', () => {
    const s = fresh();
    ed.applyClaudeInboxEntry(s, entry({ type: 'talent', name: 'Jo Ellen', instagram: '@joellen' }), () => 'tj');
    expect(s.talents[1]).toEqual({ id: 'tj', name: 'Jo Ellen', socialHandles: [{ platform: 'instagram', handle: 'joellen' }], photo: '' });
    ed.applyClaudeInboxEntry(s, entry({ type: 'talent', name: 'sara decresce', instagram: 'saradc' }), uid);
    ed.applyClaudeInboxEntry(s, entry({ type: 'talent', name: 'Sara DeCresce', instagram: 'SARADC' }), uid);
    expect(s.talents).toHaveLength(2);
    expect(s.talents[0].socialHandles).toEqual([{ platform: 'instagram', handle: 'saradc' }]);
  });
  it('adds no Instagram when none is given, even to someone with no handle list', () => {
    const s = { talents: [{ id: 't', name: 'Jo' }] };
    ed.applyClaudeInboxEntry(s, entry({ type: 'talent', name: 'Jo' }), uid);
    ed.applyClaudeInboxEntry(s, entry({ type: 'talent', name: 'New' }), () => 'n');
    expect(s.talents).toEqual([{ id: 't', name: 'Jo', socialHandles: [] }, { id: 'n', name: 'New', socialHandles: [], photo: '' }]);
  });
  it('gives back a board\'s files, and puts its link in References once', () => {
    const s = fresh();
    expect(ed.applyClaudeInboxEntry(s, entry({ type: 'board', files: [' the-eye/inbox/a.pdf ', ''], link: 'https://x.co/b' }), uid)).toEqual(['the-eye/inbox/a.pdf']);
    ed.applyClaudeInboxEntry(s, entry({ type: 'board', link: 'https://x.co/b' }), uid);
    expect(s.references).toEqual(['https://x.co/b']);
  });
  it('sets the deadline', () => {
    const s = fresh();
    expect(ed.applyClaudeInboxEntry(s, entry({ type: 'deadline', date: ' 2026-12-14 ' }), uid)).toEqual([]);
    expect(s.deadline).toBe('2026-12-14');
  });
});

describe('the small print', () => {
  it('reads only a link that is all link, http or https', () => {
    expect(ed.claudeInboxEntryOk(entry({ type: 'board', link: 'see https://x.co' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'board', link: 'http://x.co/b' }))).toBe(true);
    expect(ed.claudeInboxEntryOk(entry({ type: 'deadline', date: 'x2026-12-14' }))).toBe(false);
    expect(ed.claudeInboxEntryOk(entry({ type: 'deadline', date: '2026-12-14x' }))).toBe(false);
  });
  it('reads a handle with any number of @ in front, and a plain http profile link', () => {
    expect(ed.claudeInboxWords(entry({ type: 'talent', name: 'Jo', instagram: '@@jo' }))).toBe('Add Jo to the talent (@jo)');
    expect(ed.claudeInboxWords(entry({ type: 'talent', name: 'Jo', instagram: 'jo@studio' }))).toBe('Add Jo to the talent (@jo@studio)');
    expect(ed.claudeInboxWords(entry({ type: 'talent', name: 'Jo', instagram: 'http://instagram.com/jo/' }))).toBe('Add Jo to the talent (@jo)');
  });
  it('leaves a line of exactly the longest length whole, and cuts a longer one without a space before the \u2026', () => {
    const exact = 'a'.repeat(120);
    expect(ed.claudeInboxWords(entry({ text: exact }))).toBe(`Add to the shooting notes: ${exact}`);
    const cut = ed.claudeInboxWords(entry({ text: `${'a'.repeat(118)} bbbb` }));
    expect(cut).toBe(`Add to the shooting notes: ${'a'.repeat(118)}\u2026`);
  });
  it('makes a must-have only of a shot that starts with *, with or without a space', () => {
    const s = { shotList: [] };
    ed.applyClaudeInboxEntry(s, entry({ type: 'shots', shots: ['*Tight', 'Two *stars', '  *  Wide'] }), uid);
    expect(s.shotList).toEqual([{ text: 'Tight', checked: false, starred: true }, { text: 'Two *stars', checked: false }, { text: 'Wide', checked: false, starred: true }]);
    expect(ed.claudeInboxWords(entry({ type: 'shots', shots: ['*Tight', 'Two *stars'] }))).toBe('Add 2 shots: Tight, Two *stars');
  });
  it('adds an Instagram beside a TikTok of the same name, and beside a different Instagram', () => {
    const s = { talents: [{ id: 't', name: 'Jo', socialHandles: [{ platform: 'tiktok', handle: 'jo' }, { platform: 'instagram', handle: 'old' }] }] };
    ed.applyClaudeInboxEntry(s, entry({ type: 'talent', name: 'Jo', instagram: 'jo' }), uid);
    expect(s.talents[0].socialHandles).toEqual([{ platform: 'tiktok', handle: 'jo' }, { platform: 'instagram', handle: 'old' }, { platform: 'instagram', handle: 'jo' }]);
  });
});

