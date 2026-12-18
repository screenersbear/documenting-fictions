// Keeps a social handle field's @ in place (Starky, 18 Dec 2026): the field
// starts with an @, and nothing typed, cut or pasted takes it out, nor puts
// the cursor in front of it. The rules are in data/shared/handle-at.js.
// window.DFHandleAt.lock(input), once per field, before its own listeners.
(function () {
  'use strict';
  const H = window.DFHandleAt;
  const place = (input, at) => { try { input.setSelectionRange(at, at); } catch (e) { /* not focused yet */ } };
  function keep(input) {
    const next = H.withAt(input.value, input.selectionStart);
    if (next.value !== input.value) { input.value = next.value; place(input, next.caret); }
  }
  // The cursor never sits before the @ (a selection that starts there starts after it).
  function nudge(input) {
    if (document.activeElement !== input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    if (start === null || start >= 1) return;
    input.setSelectionRange(H.caretIn(input.value, start), Math.max(end, 1));
  }
  // Puts value in a handle field, with its @ (saved handles may have none).
  H.fill = function fill(input, value) { input.value = H.withAt(value).value; };
  H.lock = function lock(input) {
    if (!input || input.dataset.handleAt) return;
    input.dataset.handleAt = '1';
    input.value = H.withAt(input.value).value;
    input.addEventListener('input', () => keep(input));
    input.addEventListener('focus', () => setTimeout(() => nudge(input), 0));
    for (const kind of ['click', 'keyup', 'select']) input.addEventListener(kind, () => nudge(input));
    input.addEventListener('keydown', (e) => {
      // Backspace or Home right after the @ would go behind it.
      if (e.key === 'Backspace' && input.selectionStart <= 1 && input.selectionEnd <= 1) e.preventDefault();
      if (e.key === 'Home' || (e.key === 'ArrowLeft' && input.selectionStart <= 1 && input.selectionEnd <= 1 && !e.shiftKey)) { e.preventDefault(); place(input, 1); }
    });
  };
})();
