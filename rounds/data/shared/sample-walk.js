// The sample shoot's walk (the guided layer, plan of 5 Dec): five stops, one
// made-up person (Noor) through all four notebooks, each opened at exactly
// her part by the links the hand-offs use. While it's walked, this tab says so
// in sessionStorage (df-sample, and the stop it's at), so the notebooks keep
// the sample's things apart from yours (../suite.js) and the card rides along
// (components/shared/sample-walk-card.js). The shelf makes the sample
// (data/sample-shoot.js) and ends the walk when it opens. The words are drafts
// for Starky to change. window.DFSampleWalk. This is the master copy:
// tools/sync.py shared copies it into each notebook's data/shared/.
(function () {
  'use strict';
  const IDS = {
    PERSON: 'sample-noor', SHOOT: 'sample-shoot-noor', YES: 'sample-link-yes', FINALS: 'sample-link-finals',
    NAME: 'Noor Haddad', TITLE: "Noor's portraits",
  };
  const NAMES = { rounds: 'Rounds', ref: 'Ref', 'the-eye': 'The Eye', 'contact-sheet': 'Layouts' };
  const stop = (app, params, title, line) => ({ app, params, title, line });
  const STOPS = [
    stop('rounds', { person: IDS.PERSON }, 'Noor said yes, which passed her to Ref.',
      'You met at a gallery opening, said hello, then asked her to make portraits together. Her page keeps every move.'),
    stop('ref', { client: IDS.YES }, 'Her yes became a board in Ref.',
      'Named for her and ready for references. From here a board goes to the shoot in The Eye.'),
    stop('the-eye', { shoot: IDS.SHOOT }, 'The shoot itself, in The Eye.',
      'Planned, shot and delivered, with what went right and one lesson for next time.'),
    stop('contact-sheet', { posts: IDS.FINALS }, 'Her finals became two posts in Layouts.',
      'A carousel and a single, waiting to be looked over. Nothing is ever posted for you.'),
    stop('rounds', { person: IDS.PERSON }, 'Back in Rounds, the loop closes.',
      'The thank-you went out after the shoot. Now that the posts are made, Your photos are up is her next move.'),
  ];
  const ON = 'df-sample';
  const AT = 'df-sample-at';

  // Stop n's address (1 to 5; '' for any other), from the shelf (base '')
  // or from a notebook (base '../').
  function stopUrl(n, base = '') {
    const s = STOPS[n - 1];
    return s ? `${base}${s.app}/?${new URLSearchParams(s.params)}` : '';
  }

  // The walk in this tab (a sessionStorage): whether it's on, which stop.
  const walking = (ss) => ss.getItem(ON) === 'on';
  function stopNow(ss) {
    const n = Number(ss.getItem(AT));
    return Number.isInteger(n) && STOPS[n - 1] ? n : 1;
  }
  function begin(ss) { ss.setItem(ON, 'on'); ss.removeItem(AT); }
  function goTo(ss, n) { ss.setItem(AT, String(n)); }
  function end(ss) { ss.removeItem(ON); ss.removeItem(AT); }

  // What the card says at stop n, in notebook here: its label, words and
  // button. Away from the stop's notebook, the way back to it.
  function card(n, here) {
    const s = STOPS[n - 1];
    const last = n === STOPS.length;
    const label = `Sample · ${n} of ${STOPS.length} · ${NAMES[s.app]}`;
    if (here !== s.app) return { label, title: `The walk is in ${NAMES[s.app]}.`, line: '', main: 'Back to the walk', to: n };
    return { label, title: s.title, line: s.line, main: last ? 'Finish' : 'Next', to: last ? 0 : n + 1 };
  }

  window.DFSampleWalk = { IDS, STOPS, NAMES, stopUrl, walking, stopNow, begin, goTo, end, card };
})();
