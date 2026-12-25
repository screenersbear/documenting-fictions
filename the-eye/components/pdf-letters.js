// The PDF maker's own typeface only has the letters of Western Europe: a name
// with any other came out as nonsense (24 Dec). A letter it lacks is written as
// its plain one (Łukasz as Lukasz), an emoji is left out, and a letter with no
// plain one (Japanese, Greek) is a question mark, with a word on the screen.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addPdfLetters = function addPdfLetters(ed) {
  // What it has beyond the first 256 letters.
  const HAS = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');
  // Letters that aren't a plain one with a mark on it.
  const PLAIN = { ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ı: 'i', ħ: 'h', Ħ: 'H', ŧ: 't', Ŧ: 'T', ŋ: 'n', Ŋ: 'N', ə: 'e', Ə: 'E', '\u2010': '-', '\u2011': '-', '\u2012': '–', '\u2015': '—', '\u2212': '-', '\u2032': "'", '\u2033': '"', '→': '->', '←': '<-', '✓': 'x' };
  const has = (c) => c.codePointAt(0) < 0x7f || (c >= '\u00a0' && c <= '\u00ff') || HAS.has(c) || c === '\n' || c === '\t';
  const DROP = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\p{Cc}\p{Cf}\p{M}\u20e3]/u;

  // { text, lost }: the words as the PDF can print them; lost when a letter
  // had to become a question mark.
  function pdfLetters(text) {
    let out = '';
    let lost = false;
    for (const c of String(text == null ? '' : text).normalize('NFC')) {
      if (has(c)) { out += c; continue; }
      if (PLAIN[c]) { out += PLAIN[c]; continue; }
      if (/\s/.test(c)) { out += ' '; continue; }
      const plain = [...c.normalize('NFKD')].filter((x) => !/\p{M}/u.test(x)).map((x) => PLAIN[x] || x).join('');
      if (plain && [...plain].every(has)) { out += plain; continue; }
      if (DROP.test(c)) continue;
      out += '?';
      lost = true;
    }
    return { text: out, lost };
  }

  // A new PDF whose every word goes through that, however it's written.
  function plainLetters(doc) {
    let said = false;
    const one = (t) => {
      const r = pdfLetters(t);
      if (r.lost && !said) { said = true; ed.showToast("Some letters can't be printed in a PDF. They show as ?"); }
      return r.text;
    };
    const words = (t) => (Array.isArray(t) ? t.map(one) : one(t));
    for (const name of ['text', 'splitTextToSize', 'getTextWidth']) {
      const was = doc[name].bind(doc);
      doc[name] = (t, ...rest) => was(words(t), ...rest);
    }
    return doc;
  }

  Object.assign(ed, { pdfLetters, plainLetters });
};
