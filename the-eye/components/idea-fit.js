// Ideas that fit the shoot (Starky, 10 Dec: "sort the IDEAS sheet by the
// shoot's tags"): the shoot's tags are its kind, its framework tags (Visual
// Language: Fashion, Cinematic...), its place and its lighting setups. An
// idea fits a tag when one of its photos is filed under a Ref tag of that
// name, or its name or note says it. The ideas that fit come first, the
// ones that fit most first; the rest keep their order (newest change first).
// Plain words and lists; data/ref-ideas.js reads each idea's Ref tags.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addIdeaFit = function addIdeaFit(ed) {
  // "Other" and "Uncategorized" (a kind, or Visual Language's catch-all) say nothing about an idea.
  const TOO_WIDE = ['other', 'uncategorized'];
  const text = v => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');
  const list = v => (Array.isArray(v) ? v : []);
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();

  // The shoot's tags as words, each once (whatever its case).
  function shootTagNames(shoot) {
    const s = shoot || {};
    const kind = (ed.CATEGORY_LABELS || {})[s.category];
    const out = [];
    for (const n of [kind, ...list(s.frameworkTags).map(t => t && t.tag), s.location && s.location.name, ...list(s.lightingSetups).map(l => l && l.name)]) {
      const w = text(n);
      if (w && !TOO_WIDE.includes(w.toLowerCase()) && !out.some(o => same(o, w))) out.push(w);
    }
    return out;
  }

  // True when the words hold this tag as a word or words of its own.
  function says(words, tag) {
    const esc = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^\\p{L}\\p{N}])${esc}($|[^\\p{L}\\p{N}])`, 'iu').test(words);
  }

  // The shoot's tags this idea fits, in the shoot's order.
  function ideaFits(idea, tags) {
    const own = list(idea && idea.tags).map(text);
    const words = `${text(idea && idea.name)} ${text(idea && idea.note)}`;
    return list(tags).filter(t => own.some(o => same(o, t)) || says(words, t));
  }

  // The ideas, each with what it fits ({ ...idea, fits }), those that fit
  // most first; ties keep the order they came in (sort keeps it).
  function ideasByTags(ideas, tags) {
    return list(ideas)
      .map(idea => ({ ...idea, fits: ideaFits(idea, tags) }))
      .sort((a, b) => b.fits.length - a.fits.length);
  }

  // The card's line: "Fits Fashion and Rooftop", or '' for none.
  function fitsWords(fits) {
    const f = list(fits);
    if (!f.length) return '';
    return `Fits ${f.length === 1 ? f[0] : `${f.slice(0, -1).join(', ')} and ${f[f.length - 1]}`}`;
  }

  Object.assign(ed, { shootTagNames, ideaFits, ideasByTags, fitsWords });
};
