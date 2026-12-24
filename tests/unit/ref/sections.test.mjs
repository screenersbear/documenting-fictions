// ref/data/sections.js: Ref's sections in order (INCOMING since 7 Dec), and where each opens.
import { describe, it, expect } from 'vitest';
import { SECTIONS, sectionOf, hrefFor } from '../../../ref/data/sections.js';

describe('SECTIONS', () => {
  it('are Incoming (first since 7 Dec), Mood boards, Tags, then Ideas (10 Dec)', () => {
    expect(SECTIONS.map((s) => [s.key, s.name, s.href])).toEqual([
      ['incoming', 'Incoming', '#/incoming'],
      ['boards', 'Mood boards', '#/boards'],
      ['tags', 'Tags', '#/folders'],
      ['ideas', 'Ideas', '#/ideas'],
    ]);
  });
});

describe('sectionOf', () => {
  it('finds each section by its route', () => {
    expect(sectionOf('/incoming')).toBe(0);
    expect(sectionOf('/boards')).toBe(1);
    expect(sectionOf('/folders')).toBe(2);
    expect(sectionOf('/ideas')).toBe(3);
  });
  it('puts an idea\'s own page in Ideas', () => {
    expect(sectionOf('/idea/i1')).toBe(3);
    expect(sectionOf('/idea/')).toBe(3);
    expect(sectionOf('/idea')).toBe(-1);
    expect(sectionOf('/ideasx')).toBe(-1);
  });
  it('puts Where I want to be in Ideas', () => {
    expect(sectionOf('/where')).toBe(3);
    expect(sectionOf('/wherex')).toBe(-1);
    expect(sectionOf('/where/')).toBe(-1);
  });
  it('puts a tag\'s own page in Tags, the photo folder named Incoming too', () => {
    expect(sectionOf('/folder/abc')).toBe(2);
    expect(sectionOf('/folder/incoming')).toBe(2);
  });
  it('is -1 for a page in no section, nothing, or something odd', () => {
    expect(sectionOf('/board/b1')).toBe(-1);
    expect(sectionOf('/new')).toBe(-1);
    expect(sectionOf('/')).toBe(-1);
    expect(sectionOf('')).toBe(-1);
    expect(sectionOf(undefined)).toBe(-1);
    expect(sectionOf(null)).toBe(-1);
    expect(sectionOf('/incomingx')).toBe(-1);
    expect(sectionOf('/folder')).toBe(-1);
  });
});

describe('hrefFor', () => {
  it('opens a section by its key', () => {
    expect(hrefFor('incoming')).toBe('#/incoming');
    expect(hrefFor('tags')).toBe('#/folders');
    expect(hrefFor('ideas')).toBe('#/ideas');
    expect(hrefFor('boards')).toBe('#/boards');
  });
  it('opens Where I want to be for the shelf\'s where', () => {
    expect(hrefFor('where')).toBe('#/where');
    expect(hrefFor('Where')).toBe('#/incoming');
  });
  it('opens Incoming for no key or one it doesn\'t know (Starky, 23 Dec)', () => {
    expect(hrefFor()).toBe('#/incoming');
    expect(hrefFor('')).toBe('#/incoming');
    expect(hrefFor(null)).toBe('#/incoming');
    expect(hrefFor('overview')).toBe('#/incoming');
  });
});

