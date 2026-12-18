// The sample shoot (the guided layer, plan of 5 Dec): one made-up person,
// Noor Haddad, through all four notebooks. Met at a gallery opening, said
// hello, pitched and said yes in Rounds; a board in Ref from her yes; her
// portraits in The Eye, delivered, with a reflection and one lesson; two
// posts in Layouts from the finals; and back in Rounds, the thank-you done
// and "Your photos are up" next. This file only makes the records, every date
// counted from the day the sample is opened, so it always reads as current.
// components/sample-pictures.js draws its stand-in photos and
// data/sample-store.js puts it all away under the sample's own names.
// window.DFSample. (Loaded after shared/data/sample-walk.js.)
(function () {
  'use strict';
  // Who and what, as the walk (shared/data/sample-walk.js) opens them.
  const { PERSON, SHOOT, YES, FINALS, NAME, TITLE } = window.DFSampleWalk.IDS;
  const TALENT = 'sample-talent-noor';
  const WHERE = 'a gallery opening';

  const pad = (n) => String(n).padStart(2, '0');
  // A day n days from today (a Date), as the notebooks keep days: 2026-12-11.
  function dayFrom(today, n) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + n);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  // That day at an hour (local time), as a time: for when things happened.
  function timeFrom(today, n, hour) {
    return new Date(today.getFullYear(), today.getMonth(), today.getDate() + n, hour).getTime();
  }
  const isoFrom = (today, n, hour) => new Date(timeFrom(today, n, hour)).toISOString();

  // Rounds: Noor, a client since her yes, with "Your photos are up" next.
  function roundsPart(today) {
    const day = (n) => dayFrom(today, n);
    const person = {
      id: PERSON, name: NAME, group: 'client', groups: ['new', 'client'], groupPicked: true,
      instagram: '', tiktok: '', website: '', email: '', where: WHERE,
      note: 'Made up for the sample shoot. Clear the sample in the shelf\'s Options.',
      lists: { email: false, mail: false }, address: '',
      shoots: [SHOOT], lastShot: day(-12), lastMove: day(-10), photoKey: '', source: 'added', letGo: false,
      added: day(-30), pitched: day(-26),
      pitch: { answer: 'yes', on: day(-24), before: { group: 'new', groups: ['new'], groupPicked: false, next: null } },
      next: { kind: 'photos', due: day(0), step: 0, shoot: TITLE },
    };
    const line = (id, kind, n, said) => ({ id: `sample-move-${id}`, at: timeFrom(today, n, 18), personId: PERSON, kind, day: day(n), due: day(n), step: 0, said });
    const moves = [
      line('hello', 'hello', -29, 'Great meeting you at the opening! I loved your pieces.'),
      line('pitch', 'pitch', -26, "I'd love to make some portraits with you for your show. Could I send a few ideas?"),
      line('yes', 'yes', -23, "Thank you for the yes! I can't wait. I'll send a few ideas for the shoot soon."),
      { ...line('thanks', 'thanks', -10, 'Thank you for Saturday, Noor! It was so good working with you.'), shoot: TITLE },
    ];
    // The shoot is The Eye's own already: Rounds has brought her in from it.
    const settings = ['eyeSeen', 'deliveredSeen', 'yearSeen'].map((key) => ({ key, value: [SHOOT] }));
    return { people: [person], moves, settings };
  }

  // The Eye: her shoot, delivered, with its shot list, reflection and lesson.
  function eyeShoot(today) {
    return {
      id: SHOOT, title: TITLE, category: 'headshot', whose: 'commissioned', status: 'delivered',
      date: dayFrom(today, -12), startTime: '10:00', endTime: '12:00', crewCallTime: '', talentCallTime: '09:30', deadline: '',
      location: { name: 'The studio', address: '' },
      talents: [{ id: TALENT, name: NAME, socialHandles: [], photo: '', bookedMe: true }],
      teamMembers: [], teamRequired: 'no', teamFinalized: false, references: [], frameworkTags: [],
      premise: 'Portraits for her first solo show: the artist in her own colours.',
      character: '', shootGoals: 'A portrait for the show poster, and a few for her website.', elevatorPitch: '',
      deliverables: '', aspectRatios: [], deliverableDestinations: '', worldNotes: '',
      moodboardComplete: true,
      shotList: [
        { text: 'Straight on, chest up, a soft smile', starred: true, checked: true },
        { text: 'Straight on, no smile', starred: true, checked: true },
        { text: 'Three quarter turn, looking to camera', starred: true, checked: true },
        { text: 'Laughing, between takes', checked: true },
        { text: 'With one of her paintings behind her', checked: true },
        { text: 'Hands, with paint on them', checked: false },
      ],
      lightingSetups: [],
      shootingNotes: 'Before the day\n- Asked what the portraits are for: the show poster and her website.\n- Sent what to wear: two tops in solid colours.\n- Picked a warm grey background.',
      talentDirections: '', teamDirections: '', locationDirections: '',
      whatWentRight: 'She relaxed once we talked about her paintings. The laughing frames between takes are the best of the day.',
      couldBeBetter: 'I ran out of time for the hands shot.',
      lessonsLearned: 'Start with a few minutes of talk about their work before the first frame.',
      capturedAt: isoFrom(today, -12, 13), proofsSentAt: isoFrom(today, -9, 10), deliveredAt: isoFrom(today, -3, 10),
      archived: false,
    };
  }

  // The hand-offs between the notebooks, as each notebook makes them
  // (shared/data/links.js): her yes to Ref, waiting for its board (Ref makes
  // it, with its own code, when the walk opens it), and the finals to
  // Layouts, waiting for their posts (Layouts makes them the same way).
  function linksPart(today, finalsCount) {
    const credits = { talent: [{ name: NAME, handle: '' }], team: [] };
    return [
      { id: YES, fromApp: 'rounds', fromId: PERSON, toApp: 'ref', toId: '', type: 'new-client', name: NAME, handle: '', pitched: dayFrom(today, -26), createdAt: isoFrom(today, -24, 18), updatedAt: isoFrom(today, -24, 18) },
      { id: FINALS, fromApp: 'the-eye', fromId: SHOOT, toApp: 'contact-sheet', toId: '', type: 'finals', title: TITLE, count: finalsCount, credits, caption: `${TITLE} with ${NAME}.`, deliveredAt: isoFrom(today, -3, 10), createdAt: isoFrom(today, -3, 10), updatedAt: isoFrom(today, -3, 10) },
    ];
  }

  // Everything, for today (a Date), with its stand-in photos
  // ({ board: [src], finals: [src] }, data addresses):
  // { local (localStorage, without the sample's prefix), eye (its photos, by
  // The Eye's keys), rounds (each store's rows), links }.
  function build(today, pictures = {}) {
    const board = (pictures.board || []).map((src) => ({ src, caption: '' }));
    const finals = (pictures.finals || []).map((src) => ({ src, caption: '' }));
    const eye = {};
    if (board.length) eye[SHOOT] = board;
    if (finals.length) eye[`${SHOOT}__final`] = finals;
    return {
      local: { dailies_state_v1: JSON.stringify({ shoots: [eyeShoot(today)], projects: [], journalEntries: [] }) },
      eye,
      rounds: roundsPart(today),
      links: linksPart(today, finals.length),
    };
  }

  window.DFSample = { build, dayFrom };
})();
