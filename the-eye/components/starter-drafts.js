// The starter lists The Eye ships with (the guided layer, plan of 5 Dec): for
// each kind of shoot, the shots to start a shot list from (a * in front of a
// must-have) and a few things to do before the day. Drafts to start from, not
// anyone's rules: each is changed or deleted in Options, Starter lists
// (pages/app-menu/starter-lists.js), and a shoot's list is its own once it's
// started. The kinds are The Eye's (components/categories.js); a kind that's
// close to another starts from that one's list (ALIASES).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addStarterDrafts = function addStarterDrafts(ed) {
  ed.STARTER_DRAFTS = {
    headshot: {
      shots: ['* Straight on, chest up, a soft smile', '* Straight on, no smile', '* Three quarter turn, looking to camera', 'Laughing, between takes', 'Looking off camera', 'Waist up, arms relaxed', 'The second top, same setups'],
      before: ['Ask what the headshots are for: acting, work or social.', 'Send what to wear: two or three tops in solid colours.', 'Confirm hair and makeup.', 'Pick the background colour.'],
    },
    branding: {
      shots: ['* A portrait where they work', '* Their hands at work, close', '* Wide of the space, with them in it', 'Details: the product, the tools, the sign', 'Arriving or walking in', 'Talking with a client or teammate', 'Room left for words, for the website', 'Vertical versions for social'],
      before: ['Ask where the photos will be used: website, social or print.', 'Get the brand colours.', 'Plan the outfits and props.', 'Check the space and its light at that time of day.'],
    },
    portfolio_building: {
      shots: ['* The main shot from the mood board', '* A tight portrait', '* Full length, showing the look', 'Movement: walking, turning, hair or fabric', 'A quiet moment in between', 'One idea that is new for you', 'The second look'],
      before: ['Share the mood board with the team.', 'Confirm the looks with styling.', 'Agree on how everyone gets the photos.', 'Plan the light for each look.'],
    },
    editorial: {
      shots: ['* The opening shot of the story', '* A cover option: vertical, room for the title', '* Full length of each look', 'A detail of each look', 'The location doing the talking', 'Two or three moments between people', 'The closing shot'],
      before: ['Get the brief and how many pages.', 'Confirm the credits for everyone.', 'Check the deadline and the file sizes.', 'Get the list of looks from styling.'],
    },
    commercial: {
      shots: ['* The main shot from the brief', '* Each product or service in use', '* Talent close, in the moment', 'Wide, showing the place', 'Versions with room for copy', 'Horizontal and vertical of each', 'Details'],
      before: ['Go through the shot list with the client.', 'Check where the photos will run, and for how long.', 'Confirm talent releases.', 'Agree on the delivery date and the sizes.'],
    },
    family: {
      shots: ['* Everyone together, looking at you', '* Everyone together, not posed', '* Each child on their own', 'The parents together', 'Each parent with each child', 'Playing, walking, or a game', 'Details: hands, feet, a favourite toy'],
      before: ['Ask about naps and the best time of day.', 'Send what to wear: a few colours that go together, no big logos.', 'Ask if anyone is shy of the camera.', 'Bring snacks or a small toy.'],
    },
    event: {
      shots: ['* The space before people arrive', '* The host or speaker', '* The full room at its busiest', 'Arrivals and hellos', 'Conversations, not posed', 'Food, drinks and decor', 'The team together', 'The last moment of the night'],
      before: ['Get the schedule for the day.', 'Ask for the people they must have photos of.', 'Check the light, and whether flash is fine.', 'Confirm when they need the photos.'],
    },
  };
  ed.STARTER_ALIASES = { publicity: 'headshot', content_shoot: 'branding', test_shoot: 'portfolio_building', maternity: 'family' };
};
