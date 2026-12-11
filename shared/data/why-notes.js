// The why notes (the guided layer, plan of 5 Dec): one quiet paragraph behind
// a WHY button, saying why a step matters. Starky writes every one; until he
// does, a note's text is empty and the WHY button shows where it goes instead,
// so nothing reads as his words that aren't. To write one, put its words in
// `text`. `where` says where it shows. window.DFWhyNotes.
(function () {
  'use strict';
  const note = (where) => ({ where, text: '' });
  window.DFWhyNotes = {
    // The Eye, the new shoot guide: one for each chapter, under its question.
    'eye.guide.basics': note('The Eye, new shoot guide: Basics'),
    'eye.guide.logistics': note('The Eye, new shoot guide: Logistics'),
    'eye.guide.team': note('The Eye, new shoot guide: Team'),
    'eye.guide.direction': note('The Eye, new shoot guide: Direction'),
    'eye.guide.visuals': note('The Eye, new shoot guide: Visuals'),
    'eye.guide.deadline': note('The Eye, new shoot guide: Deadline'),
    // The Eye, a shoot's status card: one for each status.
    'eye.status.prospect': note('The Eye, shoot status: Prospect'),
    'eye.status.planning': note('The Eye, shoot status: Active planning'),
    'eye.status.waiting_to_shoot': note('The Eye, shoot status: Shoot ready'),
    'eye.status.captured': note('The Eye, shoot status: Captured'),
    'eye.status.waiting_for_selects': note('The Eye, shoot status: Waiting for selects'),
    'eye.status.editing': note('The Eye, shoot status: Editing'),
    'eye.status.rough_cut': note('The Eye, shoot status: Rough cut'),
    'eye.status.client_review': note('The Eye, shoot status: Client review'),
    'eye.status.revisions': note('The Eye, shoot status: Revisions'),
    'eye.status.delivered': note('The Eye, shoot status: Delivered'),
    // The Eye, after the shoot.
    'eye.after.reflection': note('The Eye, after the shoot: How did it go'),
    'eye.after.proofs': note('The Eye, after the shoot: Proofs and selects'),
    // Rounds, a move on the one sheet: one for each kind.
    'rounds.thanks': note('Rounds, a move: Say thanks'),
    'rounds.yes': note('Rounds, a move: Say thanks for the yes'),
    'rounds.delivered': note('Rounds, a move: Follow up on the photos'),
    'rounds.photos': note('Rounds, a move: Your photos are up'),
    'rounds.hello': note('Rounds, a move: Say hello'),
    'rounds.checkin': note('Rounds, a move: Check in'),
    'rounds.together': note('Rounds, a move: Working together'),
    'rounds.intros': note('Rounds, a move: Ask for intros'),
    'rounds.refresh': note('Rounds, a move: Refresh offer'),
    'rounds.followup': note('Rounds, a move: Follow up'),
    'rounds.pitch': note('Rounds, a move: Pitch'),
    // Ref.
    'ref.tagging': note('Ref: tagging pictures'),
    'ref.who': note("Ref: Who it's for"),
    // Layouts.
    'layouts.two-posts': note('Layouts: the two posts made from the finals'),
  };
})();
