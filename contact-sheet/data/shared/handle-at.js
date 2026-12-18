// The @ at the start of a social handle field (Starky, 18 Dec 2026): in every
// notebook, a handle field starts with an @ that can't be taken out, so only
// the handle is typed. This works out what the field should hold after any
// change, and where the cursor goes; components/shared/handle-at.js keeps a
// field to it as it's typed in. window.DFHandleAt.
(function () {
  'use strict';
  // Handles never hold an @ or a space past the first one, so both go.
  const extra = (ch) => ch === '@' || /\s/.test(ch);

  // A profile link pasted in (instagram.com/june.park/?igsh=...): its handle.
  const LINK = /(?:instagram\.com|tiktok\.com)\/@?([^/?#\s]+)/i;

  // What a handle field holds once kept to its @: "june" or "@@june" or ""
  // becomes "@june" (or "@"), and the cursor (a place in the text as it was)
  // moves with the letters around it, never before the @. A pasted profile
  // link becomes its handle, the cursor at the end.
  function withAt(value, caret) {
    const typed = typeof value === 'string' ? value : '';
    const link = typed.match(LINK);
    const text = link ? link[1] : typed;
    if (link) caret = text.length;
    const at = Number.isInteger(caret) ? Math.min(Math.max(caret, 0), text.length) : text.length;
    let kept = '';
    let before = 0;
    for (let i = 0; i < text.length; i++) {
      if (extra(text[i])) continue;
      kept += text[i];
      if (i < at) before++;
    }
    return { value: `@${kept}`, caret: 1 + before };
  }

  // Where the cursor may be in a field holding value: from just after the @ to the end.
  const caretIn = (value, caret) => Math.min(Math.max(Number.isInteger(caret) ? caret : 1, 1), Math.max((value || '').length, 1));

  window.DFHandleAt = { withAt, caretIn };
})();
