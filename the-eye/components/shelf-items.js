// What The Eye tells the list is pending in it (round 2, list/), so the list
// knows before The Eye is opened: the Today card's items
// (components/today-items.js), then each ready-to-shoot shoot of the next two
// weeks, on its day. A shoot day and Monday's look back are for their day;
// the rest stay until they're dealt with (The Eye tells the list again on
// every save, and whenever the Today card is drawn). Each opens where it
// lives: the shoot's page, the project's, or Overview for the look back. A
// deadline gone by carries its day and a shoot gone by the day it was set
// for, so the list words them on the day it's read. Written with
// shared/data/waiting.js, only on this phone.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addShelfItems = function addShelfItems(ed) {
  Object.assign(ed, { shelfItems, tellShelf });
  const byDate = (a, b) => ed.dateTimeSortKey(a).localeCompare(ed.dateTimeSortKey(b));
  const LINES = { 'shoot-day': 'Shooting today', happened: 'Did it happen?', late: 'Past its deadline' };
  const shootOf = id => ed.state.shoots.find(s => s.id === id);
  // A project's deadline is its days' earliest, as on the Today card.
  function deadlineOf(x) {
    if (x.act !== 'project') return (shootOf(x.id) || {}).deadline;
    return ed.state.shoots.filter(s => s.projectId === x.id && s.deadline).map(s => s.deadline).sort()[0];
  }
  function itemFor(x, day, until) {
    if (x.kind === 'brief') return { title: 'Last week', line: 'Your shoots and what you took from them', from: day, until, params: { at: 'overview' } };
    if (x.kind === 'season') return { title: `${x.name} check-in`, line: 'Four short questions about the season', from: day, params: { at: 'overview' } };
    if (x.kind === 'dig') return { title: x.name, line: 'A lesson came back', from: day, params: { shoot: x.id } };
    const line = x.kind === 'selects' ? `Waiting on ${x.who ? `${x.who}'s` : 'the'} selects` : LINES[x.kind];
    const item = { title: x.name, line, from: day, params: x.act === 'project' ? { project: x.id } : { shoot: x.id } };
    if (x.kind === 'shoot-day') item.until = until;
    if (x.kind === 'happened') item.set = (shootOf(x.id) || {}).date;
    if (x.kind === 'late') item.late = deadlineOf(x);
    return item;
  }
  const pad = n => String(n).padStart(2, '0');
  function plusDays(day, n) {
    const [y, m, d] = day.split('-').map(Number);
    const t = new Date(y, m - 1, d + n, 12);
    return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
  }
  // The Eye's day starts at 5am (effectiveReportDateStr), the shelf's at
  // midnight: an item for The Eye's day lasts on the shelf until that day is
  // over for both, so a late shoot still shows at 1am.
  function shelfItems(list = ed.todayItems()) {
    const day = ed.effectiveReportDateStr();
    const until = [day, ed.todayStr()].sort()[1];
    const items = list.map(x => itemFor(x, day, until));
    const last = plusDays(day, 14);
    ed.state.shoots.filter(s => !s.archived && s.status === 'waiting_to_shoot' && s.date > day && s.date <= last).sort(byDate)
      .forEach(s => items.push({ title: ed.shootDisplayName(s), line: LINES['shoot-day'], from: s.date, until: s.date, params: { shoot: s.id } }));
    return items;
  }
  // The shared files give DFWaiting; without them there's no list to tell.
  function tellShelf(list) {
    if (window.DFWaiting) window.DFWaiting.publishWaiting('the-eye', shelfItems(list));
  }
};
