// The story boxes each kind of shoot gets, and what they're called (Starky,
// 1 Dec): the two saved fields, character and worldNotes, keep their names,
// but a headshot asks only how the person should come across, brand work
// asks for a personality and a setting, couples and families for their
// story, and events, lighting tests and video get none. No page, so it's
// unit tested (tests/unit/the-eye/story-boxes.test.mjs);
// pages/shoot/concept-fields.js shows and names the boxes.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addStoryBoxes = function addStoryBoxes(ed) {
  // The saved fields, in the order they sit on the page.
  const STORY_BOX_KEYS = ['character', 'worldNotes'];

  // The full set: narrative shoots, and a shoot with no kind picked yet.
  const STORY = {
    character: { label: 'Character/Personality', hint: 'Who the talent is being, even loosely' },
    worldNotes: { label: 'World-building notes', hint: "Setting, implied time or backstory, what's just happened or about to" },
  };
  const BRAND = {
    character: { label: 'Brand personality', hint: "If the brand were a person, who they'd be" },
    worldNotes: { label: 'The lifestyle and setting', hint: 'Where the brand lives, and the everyday moments around it' },
  };
  const PEOPLE = {
    worldNotes: { label: 'Their story', hint: 'Who they are together, and what this moment means to them' },
  };
  const NONE = {};

  const BY_CATEGORY = {
    publicity: {
      character: { label: 'The role or persona', hint: 'Who they are in these photos: the role, or the public side of them' },
      worldNotes: { label: "The project's world", hint: "The film, show or project it's for, and its tone" },
    },
    headshot: {
      character: { label: 'How they should come across', hint: 'The casting type for actors, or the impression for work headshots' },
    },
    branding: BRAND,
    commercial: BRAND,
    content_shoot: BRAND,
    wedding: PEOPLE,
    engagement: PEOPLE,
    family: PEOPLE,
    maternity: PEOPLE,
    event: NONE,
    lighting_test: NONE,
    video: NONE,
  };
  Object.assign(ed, { storyBoxes, storyBoxApplies, storyBoxLabel, storyLine, STORY_BOX_KEYS });

  // { character?: {label, hint}, worldNotes?: {label, hint} }: only the
  // boxes this kind of shoot has. Anything not listed (editorial, test
  // shoot, portfolio, other, none yet, or a kind this list doesn't know)
  // gets the full story set.
  function storyBoxes(category) {
    const key = typeof category === 'string' ? category : '';
    return Object.prototype.hasOwnProperty.call(BY_CATEGORY, key) ? BY_CATEGORY[key] : STORY;
  }

  function storyBoxApplies(category, key) {
    return Boolean(storyBoxes(category)[key]);
  }

  // The box's name for this kind of shoot; the story name when this kind
  // hides it, so a list of every field still reads.
  function storyBoxLabel(category, key) {
    const box = storyBoxes(category)[key] || STORY[key];
    return box ? box.label : '';
  }

  // Every shoot starts with a story (Starky, 11 Dec): the shoot's one line
  // (who is this person, and what just happened?), on one line and in
  // quotes, for its row and Shoot mode. '' when there's none: an empty
  // story is allowed and shows nothing.
  function storyLine(shoot) {
    const words = shoot && typeof shoot.story === 'string' ? shoot.story.replace(/\s+/g, ' ').trim() : '';
    return words ? `\u201C${words}\u201D` : '';
  }
};
