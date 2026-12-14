// the-eye/components/story-boxes.js: which story boxes each kind of shoot
// gets, and what they're called (1 Dec).
import { describe, it, expect } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/story-boxes.js');

const ed = {};
window.EyeParts.addStoryBoxes(ed);
const keys = (category) => Object.keys(ed.storyBoxes(category));

describe('addStoryBoxes', () => {
  it('adds the three lookups, the story line and the field list, and nothing else', () => {
    expect(Object.keys(ed).sort()).toEqual(['STORY_BOX_KEYS', 'storyBoxApplies', 'storyBoxLabel', 'storyBoxes', 'storyLine']);
    expect(ed.STORY_BOX_KEYS).toEqual(['character', 'worldNotes']);
  });
  it('keeps the parts already on window.EyeParts', async () => {
    window.EyeParts.other = 1;
    await import('../../../the-eye/components/story-boxes.js?again');
    expect(window.EyeParts.other).toBe(1);
    expect(typeof window.EyeParts.addStoryBoxes).toBe('function');
    delete window.EyeParts.other;
  });
});

describe('storyBoxes', () => {
  it('gives narrative shoots both boxes under their story names', () => {
    ['editorial', 'test_shoot', 'portfolio_building', 'other'].forEach((c) => {
      expect(ed.storyBoxes(c).character.label).toBe('Character/Personality');
      expect(ed.storyBoxes(c).worldNotes.label).toBe('World-building notes');
    });
  });
  it('gives a headshot one box, how they come across, and no world-building', () => {
    expect(keys('headshot')).toEqual(['character']);
    expect(ed.storyBoxes('headshot').character.label).toBe('How they should come across');
  });
  it('gives brand work a personality and a setting', () => {
    ['branding', 'commercial', 'content_shoot'].forEach((c) => {
      expect(ed.storyBoxes(c).character.label).toBe('Brand personality');
      expect(ed.storyBoxes(c).worldNotes.label).toBe('The lifestyle and setting');
    });
  });
  it('gives publicity the role and the project', () => {
    expect(ed.storyBoxes('publicity').character.label).toBe('The role or persona');
    expect(ed.storyBoxes('publicity').worldNotes.label).toBe("The project's world");
  });
  it('gives couples and families one box, their story', () => {
    ['wedding', 'engagement', 'family', 'maternity'].forEach((c) => {
      expect(keys(c)).toEqual(['worldNotes']);
      expect(ed.storyBoxes(c).worldNotes.label).toBe('Their story');
    });
  });
  it('gives events, lighting tests and video none', () => {
    ['event', 'lighting_test', 'video'].forEach((c) => expect(keys(c)).toEqual([]));
  });
  it('gives the full set before a kind is picked, or for a kind it does not know', () => {
    [undefined, null, '', 'astronaut', 42, {}].forEach((c) => expect(keys(c)).toEqual(['character', 'worldNotes']));
  });
  it('is not fooled by names every object has', () => {
    ['toString', 'constructor', '__proto__', 'hasOwnProperty'].forEach((c) => expect(keys(c)).toEqual(['character', 'worldNotes']));
  });
  it('has a hint for every box it shows', () => {
    ['', 'publicity', 'headshot', 'branding', 'wedding'].forEach((c) => Object.values(ed.storyBoxes(c)).forEach((box) => {
      expect(box.hint.length).toBeGreaterThan(0);
    }));
  });
});

describe('storyBoxApplies', () => {
  it('says yes for a box this kind has', () => {
    expect(ed.storyBoxApplies('editorial', 'worldNotes')).toBe(true);
    expect(ed.storyBoxApplies('headshot', 'character')).toBe(true);
  });
  it('says no for a box this kind leaves out', () => {
    expect(ed.storyBoxApplies('headshot', 'worldNotes')).toBe(false);
    expect(ed.storyBoxApplies('wedding', 'character')).toBe(false);
    expect(ed.storyBoxApplies('event', 'character')).toBe(false);
  });
  it('says no for a field that is not a story box', () => {
    expect(ed.storyBoxApplies('editorial', 'premise')).toBe(false);
    expect(ed.storyBoxApplies('editorial', '')).toBe(false);
    expect(ed.storyBoxApplies('editorial', undefined)).toBe(false);
  });
});

describe('storyBoxLabel', () => {
  it("uses this kind's name for the box", () => {
    expect(ed.storyBoxLabel('headshot', 'character')).toBe('How they should come across');
    expect(ed.storyBoxLabel('family', 'worldNotes')).toBe('Their story');
  });
  it('falls back to the story name when this kind hides the box', () => {
    expect(ed.storyBoxLabel('headshot', 'worldNotes')).toBe('World-building notes');
    expect(ed.storyBoxLabel('video', 'character')).toBe('Character/Personality');
  });
  it('is blank for a field that is not a story box', () => {
    expect(ed.storyBoxLabel('editorial', 'premise')).toBe('');
    expect(ed.storyBoxLabel('', undefined)).toBe('');
  });
});

describe('storyLine (every shoot starts with a story, 11 Dec)', () => {
  it('puts the story in quotes', () => {
    expect(ed.storyLine({ story: 'A bride who just lost the ring' })).toBe('\u201CA bride who just lost the ring\u201D');
  });
  it('keeps it to one line: line breaks and runs of spaces become one space, ends trimmed', () => {
    expect(ed.storyLine({ story: '  She just quit.\n\nShe is   free.  ' })).toBe('\u201CShe just quit. She is free.\u201D');
  });
  it('is empty for an empty, blank or missing story', () => {
    expect(ed.storyLine({ story: '' })).toBe('');
    expect(ed.storyLine({ story: ' \n\t ' })).toBe('');
    expect(ed.storyLine({})).toBe('');
  });
  it('is empty for bad input: no shoot, or a story that is not words', () => {
    expect(ed.storyLine(null)).toBe('');
    expect(ed.storyLine(undefined)).toBe('');
    expect(ed.storyLine({ story: 42 })).toBe('');
    expect(ed.storyLine({ story: ['a'] })).toBe('');
  });
  it('keeps a single character and a very long story whole (the row cuts it on screen)', () => {
    expect(ed.storyLine({ story: 'x' })).toBe('\u201Cx\u201D');
    const long = 'word '.repeat(400).trim();
    expect(ed.storyLine({ story: long })).toBe(`\u201C${long}\u201D`);
  });
});
