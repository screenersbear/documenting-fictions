// shared/data/guide.js: the GUIDE ME switch, next-step cards and why notes
// (window.DFGuide), with why-notes.js (window.DFWhyNotes).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadDFData } from './_env.mjs';

let G;
let C;
beforeEach(async () => {
  await loadDFData();
  await import('../../../shared/data/why-notes.js');
  await import('../../../shared/data/guide.js');
  G = window.DFGuide;
  C = window.DFConnect;
  document.body.innerHTML = '';
});
afterEach(() => { vi.restoreAllMocks(); });

const click = (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
const card = (more = {}) => G.nextHtml({ id: 'n1', from: 'ref', to: 'the-eye', title: 'Plan the shoot', line: 'The board is on its page.', main: 'Open The Eye', href: '../the-eye/?shoot=s1', ...more });

describe('the GUIDE ME switch', () => {
  it('is on unless turned off, and keeps what it was set to', () => {
    expect(G.guideOn()).toBe(true);
    G.setGuide(false);
    expect(localStorage.getItem('df-guide')).toBe('off');
    expect(G.guideOn()).toBe(false);
    G.setGuide(true);
    expect(localStorage.getItem('df-guide')).toBe('on');
    expect(G.guideOn()).toBe(true);
  });
  it('anything but "off" counts as on (an old or odd value)', () => {
    localStorage.setItem('df-guide', 'maybe');
    expect(G.guideOn()).toBe(true);
    localStorage.setItem('df-guide', '');
    expect(G.guideOn()).toBe(true);
  });
  it('storage blocked: on, and setting it changes nothing', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(G.guideOn()).toBe(true);
    expect(() => G.setGuide(false)).not.toThrow();
    expect(G.guideOn()).toBe(true);
  });
});

describe('when a next-step card shows', () => {
  it('shows with GUIDE ME on and nothing pressed', () => {
    expect(G.showNext({ id: 'n1' })).toBe(true);
    expect(G.showNext({ id: 'n1', key: 'finals', link: { id: 'l1' } })).toBe(true);
  });
  it('never without an id, or with nothing given at all', () => {
    expect(G.showNext({})).toBe(false);
    expect(G.showNext()).toBe(false);
    expect(G.showNext({ id: '' })).toBe(false);
  });
  it('not with GUIDE ME off, or its hand-off switched off', () => {
    G.setGuide(false);
    expect(G.showNext({ id: 'n1' })).toBe(false);
    G.setGuide(true);
    C.setConnect('finals', false);
    expect(G.showNext({ id: 'n1', key: 'finals' })).toBe(false);
    expect(G.showNext({ id: 'n1', key: 'people' })).toBe(true);
  });
  it('settles once its slip is opened or tucked away in the other notebook', () => {
    expect(G.showNext({ id: 'n1', link: { openedAt: '2026-12-11T10:00:00Z' } })).toBe(false);
    expect(G.showNext({ id: 'n1', link: { tuckedAt: '2026-12-11T10:00:00Z' } })).toBe(false);
    expect(G.showNext({ id: 'n1', link: { openedAt: '', tuckedAt: '' } })).toBe(true);
  });
  it('settles once pressed, and only that card', () => {
    G.settleNext('n1');
    expect(G.nextSettled('n1')).toBe(true);
    expect(G.showNext({ id: 'n1' })).toBe(false);
    expect(G.showNext({ id: 'n2' })).toBe(true);
    expect(JSON.parse(localStorage.getItem('df-next-done'))).toEqual(['n1']);
  });
  it('the same card pressed twice is kept once, last', () => {
    G.settleNext('a');
    G.settleNext('b');
    G.settleNext('a');
    expect(JSON.parse(localStorage.getItem('df-next-done'))).toEqual(['b', 'a']);
  });
  it('keeps the newest 200 pressed', () => {
    for (let i = 0; i < 205; i += 1) G.settleNext(`c${i}`);
    const kept = JSON.parse(localStorage.getItem('df-next-done'));
    expect(kept).toHaveLength(200);
    expect(kept[0]).toBe('c5');
    expect(kept[199]).toBe('c204');
    expect(G.nextSettled('c4')).toBe(false);
    expect(G.nextSettled('c5')).toBe(true);
  });
  it('a broken or odd list counts as none pressed', () => {
    localStorage.setItem('df-next-done', '{oops');
    expect(G.nextSettled('n1')).toBe(false);
    localStorage.setItem('df-next-done', '{"a":1}');
    expect(G.nextSettled('a')).toBe(false);
    localStorage.setItem('df-next-done', '["a", 3, null]');
    expect(G.nextSettled('a')).toBe(true);
    G.settleNext('b');
    expect(JSON.parse(localStorage.getItem('df-next-done'))).toEqual(['a', 'b']);
  });
  it('storage blocked: pressing it changes nothing and throws nothing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => G.settleNext('n1')).not.toThrow();
    expect(G.nextSettled('n1')).toBe(false);
  });
});

describe('a next-step card', () => {
  it('says NEXT STEP with both notebooks, its title, line, a link in the colours of where it goes, and NOT NOW', () => {
    document.body.innerHTML = card();
    const s = document.querySelector('[data-next="n1"]');
    expect(s.getAttribute('aria-label')).toBe('Next step');
    expect(s.querySelector('.df-next-label').textContent).toBe('Next step');
    expect(s.querySelectorAll('.df-pair .df-mini')).toHaveLength(2);
    expect(s.querySelector('.df-slip-title').textContent).toBe('Plan the shoot');
    expect(s.querySelector('.df-slip-line').textContent).toBe('The board is on its page.');
    const a = s.querySelector('a[data-next-open]');
    expect(a.getAttribute('href')).toBe('../the-eye/?shoot=s1');
    expect(a.textContent).toBe('Open The Eye');
    expect(a.getAttribute('style')).toBe('background:#FFD100;color:#313D45');
    expect(s.querySelector('[data-next-later]').textContent).toBe('Not now');
  });
  it('has no line when given none, and plain colours for a notebook it does not know', () => {
    document.body.innerHTML = card({ line: '', to: 'nowhere' });
    expect(document.querySelector('.df-slip-line')).toBeNull();
    expect(document.querySelector('a[data-next-open]').getAttribute('style')).toBe('background:#313D45;color:#FFFFFF');
    document.body.innerHTML = G.nextHtml({ id: 'n3', from: 'ref', to: 'rounds', title: 't', main: 'm', href: 'h' });
    expect(document.querySelector('.df-slip-line')).toBeNull();
    document.body.innerHTML = G.nextHtml({ id: 'n4', from: 'ref', to: 'rounds', title: 't', main: 'm' });
    expect(document.querySelector('a[data-next-open]').getAttribute('href')).toBe('');
  });
  it('keeps what it is given as words, never markup', () => {
    document.body.innerHTML = card({ id: 'a"b', title: '<b>x</b> & "y"', line: "it's", main: '<i>go</i>', href: '?a=1&b="2"' });
    const s = document.querySelector('.df-next');
    expect(s.dataset.next).toBe('a"b');
    expect(s.querySelector('b')).toBeNull();
    expect(s.querySelector('.df-slip-title').textContent).toBe('<b>x</b> & "y"');
    expect(s.querySelector('.df-slip-line').textContent).toBe("it's");
    expect(s.querySelector('a').textContent).toBe('<i>go</i>');
    expect(s.querySelector('a').getAttribute('href')).toBe('?a=1&b="2"');
  });
  it('NOT NOW takes it away and keeps it away', () => {
    document.body.innerHTML = `<div id="list">${card()}</div>`;
    G.onTap({ target: document.querySelector('[data-next-later]') });
    expect(document.querySelector('[data-next]')).toBeNull();
    expect(G.showNext({ id: 'n1' })).toBe(false);
  });
  it('NOT NOW on a card that stays takes off only its next-step parts', () => {
    document.body.innerHTML = '<div class="passed" data-next="r1" data-next-stays><span data-next-only>Next step</span><b>Passed to Ref</b><a data-next-open href="#">Open</a><button data-next-later data-next-only>Not now</button></div>';
    G.onTap({ target: document.querySelector('[data-next-later]') });
    const kept = document.querySelector('.passed');
    expect(kept).not.toBeNull();
    expect(kept.hasAttribute('data-next')).toBe(false);
    expect(kept.querySelectorAll('[data-next-only]')).toHaveLength(0);
    expect(kept.textContent).toBe('Passed to RefOpen');
    expect(G.nextSettled('r1')).toBe(true);
    // Tapped again (a tap that came through as it went): nothing more happens.
    G.onTap({ target: kept.querySelector('b') });
    expect(document.querySelector('.passed')).not.toBeNull();
  });
  it('its button settles it and leaves it for the page to follow', () => {
    document.body.innerHTML = card();
    G.onTap({ target: document.querySelector('[data-next-open]') });
    expect(document.querySelector('[data-next]')).not.toBeNull();
    expect(G.nextSettled('n1')).toBe(true);
  });
  it('a tap anywhere else on it settles nothing', () => {
    document.body.innerHTML = card();
    G.onTap({ target: document.querySelector('.df-slip-title') });
    expect(G.nextSettled('n1')).toBe(false);
    expect(document.querySelector('[data-next]')).not.toBeNull();
  });
});

describe('why notes', () => {
  it('there are 32, each saying where it shows, none written for him', () => {
    const keys = Object.keys(window.DFWhyNotes);
    expect(keys).toHaveLength(32);
    for (const k of keys) {
      expect(window.DFWhyNotes[k].where).toMatch(/^(The Eye|Rounds|Ref|Layouts)/);
      expect(window.DFWhyNotes[k].text).toBe('');
    }
    expect(keys.filter((k) => k.startsWith('rounds.'))).toHaveLength(11);
    expect(keys.filter((k) => k.startsWith('eye.status.'))).toHaveLength(10);
    expect(keys.filter((k) => k.startsWith('eye.guide.'))).toHaveLength(6);
  });
  it('one not written yet says where it goes, dim, folded under WHY', () => {
    document.body.innerHTML = G.whyHtml('ref.who');
    const btn = document.querySelector('[data-why]');
    expect(btn.textContent).toBe('Why');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    const p = document.querySelector('.df-why-text');
    expect(p.hidden).toBe(true);
    expect(p.classList.contains('df-why-empty')).toBe(true);
    expect(p.textContent).toBe("Why note to write: Ref: Who it's for.");
    expect(document.querySelector('.df-why').dataset.whyKey).toBe('ref.who');
  });
  it('one he has written shows his words, as words', () => {
    window.DFWhyNotes['ref.who'].text = '  Boards <b>start</b> with a person.  ';
    document.body.innerHTML = G.whyHtml('ref.who');
    const p = document.querySelector('.df-why-text');
    expect(p.textContent).toBe('Boards <b>start</b> with a person.');
    expect(p.classList.contains('df-why-empty')).toBe(false);
    expect(G.whyNote('ref.who').where).toBe("Ref: Who it's for");
  });
  it('nothing for a key there is no note for, without the notes, or with GUIDE ME off', () => {
    expect(G.whyHtml('nope')).toBe('');
    expect(G.whyNote('nope')).toBeNull();
    window.DFWhyNotes['x'] = { where: 'X' };
    expect(G.whyHtml('x')).toContain('Why note to write: X.');
    G.setGuide(false);
    expect(G.whyHtml('ref.who')).toBe('');
    G.setGuide(true);
    delete window.DFWhyNotes;
    expect(G.whyNote('ref.who')).toBeNull();
    expect(G.whyHtml('ref.who')).toBe('');
  });
  it('WHY unfolds its paragraph, and folds it again', () => {
    document.body.innerHTML = `<div>${G.whyHtml('eye.guide.basics')}</div>`;
    const btn = document.querySelector('[data-why]');
    const p = document.querySelector('.df-why-text');
    G.onTap({ target: btn });
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(p.hidden).toBe(false);
    G.onTap({ target: btn });
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(p.hidden).toBe(true);
  });
});

describe('the taps', () => {
  it('one listener on the page, on capture, wired once', () => {
    const doc = { addEventListener: vi.fn() };
    expect(G.wire(doc)).toBe(true);
    expect(doc.addEventListener).toHaveBeenCalledWith('click', G.onTap, true);
    expect(G.wire(doc)).toBe(false);
    expect(doc.addEventListener).toHaveBeenCalledTimes(1);
    expect(document.dfGuideWired).toBe(true);
  });
  it('a real tap on the page reaches it, even when a sheet stops it going up', () => {
    document.body.innerHTML = `<div id="sheet">${G.whyHtml('rounds.pitch')}</div>`;
    document.getElementById('sheet').addEventListener('click', (e) => e.stopPropagation());
    const btn = document.querySelector('[data-why]');
    click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
  });
  it('ignores what it does not know: other taps, and targets that are not elements', () => {
    document.body.innerHTML = '<button id="b">x</button>';
    expect(() => G.onTap({ target: document.getElementById('b') })).not.toThrow();
    expect(() => G.onTap({ target: null })).not.toThrow();
    expect(() => G.onTap({ target: document.createTextNode('t') })).not.toThrow();
    expect(document.getElementById('b')).not.toBeNull();
  });
});
