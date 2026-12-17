// Documenting Fictions: loaded first by each notebook (as ../suite.js) when it
// lives inside the suite. A notebook copied out on its own has no ../suite.js,
// so this never runs there and the notebook is a standalone app: its own shut
// book, its own Options. Inside the suite the shelf is the shut book, and each
// notebook's Options are in its own menu, at the top of its first page.
(function () {
  // The sample shoot (shelf, Show me a sample shoot; shared/data/sample-walk.js):
  // while it's walked, this tab says so (sessionStorage df-sample), and every
  // notebook here keeps what it reads and writes under the sample's own names,
  // df-sample: in localStorage and df-sample- for its databases. So the
  // sample never mixes with your things: not in your notebooks, your
  // backups, your sync or the shelf, which ends the walk when it opens.
  var sample = false;
  try { sample = sessionStorage.getItem('df-sample') === 'on'; } catch (e) { /* no sessionStorage: no sample */ }
  if (sample) sandbox('df-sample:', 'df-sample-');
  function sandbox(P, DB) {
    var ls = window.localStorage;
    var S = Storage.prototype, get = S.getItem, set = S.setItem, del = S.removeItem, key = S.key, wipe = S.clear;
    var count = Object.getOwnPropertyDescriptor(S, 'length').get;
    var own = function (s) { var out = []; for (var i = 0, n = count.call(s); i < n; i++) { var k = key.call(s, i); if (k.indexOf(P) === 0) out.push(k); } return out; };
    S.getItem = function (k) { return get.call(this, this === ls ? P + k : k); };
    S.setItem = function (k, v) { return set.call(this, this === ls ? P + k : k, v); };
    S.removeItem = function (k) { return del.call(this, this === ls ? P + k : k); };
    S.key = function (i) { if (this !== ls) return key.call(this, i); var k = own(this)[i]; return k === undefined ? null : k.slice(P.length); };
    S.clear = function () { var s = this; if (s !== ls) return wipe.call(s); own(s).forEach(function (k) { del.call(s, k); }); };
    Object.defineProperty(S, 'length', { configurable: true, get: function () { return this === ls ? own(this).length : count.call(this); } });
    var F = IDBFactory.prototype, open = F.open, drop = F.deleteDatabase, list = F.databases;
    F.open = function (name, version) { return version === undefined ? open.call(this, DB + name) : open.call(this, DB + name, version); };
    F.deleteDatabase = function (name) { return drop.call(this, DB + name); };
    if (list) {
      F.databases = function () {
        return list.call(this).then(function (all) {
          return all.filter(function (d) { return d.name.indexOf(DB) === 0; }).map(function (d) { return { name: d.name.slice(DB.length), version: d.version }; });
        });
      };
    }
  }
  var parts = location.pathname.split('/');
  var id = parts[parts.length - 2];
  var here = parts.slice(0, -1).join('/') + '/';
  var q = new URLSearchParams(location.search);
  var at = q.get('at'); // a tab on the shelf's book: open at that section
  var read = function (k) { try { return localStorage.getItem(k); } catch (e) { return '1'; } };
  var store = function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private mode */ } };
  store('df-suite-in', id); // launched again later, the app comes back in here
  // The notebook's own shut book never shows in here, not even for the moment
  // before its script runs (it used to flash up as the notebook opened).
  document.documentElement.classList.add('df-suite');
  // On an iPhone's home screen the top starts below iOS 26's blurred strip (each notebook's styles).
  if (/iPhone|iPod/.test(navigator.userAgent) && (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches)) document.documentElement.classList.add('ios-app');
  var hide = document.createElement('style');
  hide.textContent = 'html.df-suite body > #book { display: none !important; }';
  document.head.appendChild(hide);
  var WELCOMED = 'df-suite-welcomed-' + id;
  // Opened by another notebook at one thing (?client=, ?shoot=, ?board=...),
  // not from the shelf: the first visit's cards wait for the next time it's
  // opened from the shelf, so they don't cover what was handed over
  // (refining round, 21 Nov).
  var handedOff = false;
  q.forEach(function (v, k) { if (k !== 'at') handedOff = true; });
  window.DF_SUITE = {
    id: id,
    options: false, // (the shelf no longer opens a notebook's Options over its shut book)
    at: at,
    // Anything else on the link, for one notebook opening another at a
    // particular thing: ?shoot=<id> in The Eye.
    get: function (k) { return q.get(k); },
    // Shut: back to the shelf, which shrinks the page back into this book.
    home: function (quiet) {
      store('df-suite-in', null);
      location.replace('../?from=' + encodeURIComponent(id) + (quiet ? '&still' : ''));
    },
    // The first time each notebook is opened in here (user, 11-12): how to get
    // back to the shelf, then an offer of the notebook's own tour; turned
    // down, where the tour is kept. Each notebook draws these cards in its own
    // sheets, with these words, then calls welcomed().
    firstVisit: read(WELCOMED) !== '1' && !handedOff,
    handedOff: handedOff,
    // The sample shoot is being walked (above): components/shared/sample-walk-card.js shows where.
    sample: sample,
    welcomed: function () { store(WELCOMED, '1'); this.firstVisit = false; },
    // The notebooks with the notebooks mark at the left of their section bar
    // (round 2, list/: it was the button in the band) say to tap it; the
    // others, to swipe the notebook shut.
    words: function (name) {
      var button = ['the-eye', 'ref', 'contact-sheet', 'rounds'].indexOf(id) >= 0;
      return {
        back: ['Back to your notebooks', button
          ? 'Tap the notebooks mark at the bottom left of the screen. That takes you back to all four.'
          : 'Swipe right along the bar at the bottom of the screen until this notebook shuts. That takes you back to all four.'],
        ask: ['Take the tour?', 'A few quick cards on how ' + name + ' works.', 'Show me', 'Not now'],
        later: ['Any time', 'Each notebook has its own menu at the top of its first page. The tour is in there too, under How it works.', 'Got it'],
      };
    },
  };
  // Back after 45 minutes or more, the shelf instead of this notebook, with
  // this one in front (data/reopen.js; it notes when the app is put away).
  var reopen = document.createElement('script');
  reopen.src = '../data/reopen.js';
  document.head.appendChild(reopen);
  // A reload shouldn't do it all again.
  if (location.search) history.replaceState(history.state, '', here + location.hash);
})();
