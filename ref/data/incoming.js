// What's in Incoming (Starky, 7 Dec): the boards the other notebooks ask
// Ref to make. Today that's a yes from Rounds (a 'new-client' link): a
// board for them. Ones not looked at yet are slips at the top; ones tucked
// away with NOT NOW wait below them until their board is started. Once it
// is, it's a mood board like any other and leaves Incoming. Only lists and
// words (unit tested: tests/unit/ref/incoming.test.mjs).
const ASKS = ['new-client'];
const when = (l) => String(l.createdAt || '');

// A board still to be made: asked for here, not started yet.
const asking = (l) => !!l && l.toApp === 'ref' && ASKS.includes(l.type) && !l.toId;

// { waiting, tucked }: the asks with slips still up, and the ones tucked
// away, each newest first.
export function incomingOf(links) {
  const list = (Array.isArray(links) ? links : []).filter(asking).sort((a, b) => when(b).localeCompare(when(a)));
  return { waiting: list.filter((l) => !l.tuckedAt), tucked: list.filter((l) => !!l.tuckedAt) };
}

