// A date typed with the keys saves (Rose, 4 Dec, Starky's OK). On a Mac, an
// empty date field shows today's date in grey, and the arrow keys or digits
// change one part of it at a time: the field shows a whole date while its
// value stays empty (the year was never set), so the shoot saved as "Date not
// set". Now the first arrow or digit on an empty field starts it from the
// date it shows (today), so every part is real and what's on screen is what
// saves; and a field left half filled in is cleared as you leave it, so it
// never shows a date that isn't saved. dateKeyStart decides (unit tested:
// tests/unit/the-eye/date-keys.test.mjs); watchDateKeys wires every date field.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addDateKeys = function addDateKeys(ed) {
  const STEP_KEYS = ['ArrowUp', 'ArrowDown'];
  const pad = n => String(n).padStart(2, '0');
  const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  // The value to start an empty date field from before this key changes it
  // (today, as the field shows it), or '' to leave the field as it is.
  function dateKeyStart(value, key, badInput, today) {
    if (value || badInput) return '';
    const k = String(key || '');
    if (!STEP_KEYS.includes(k) && !/^[0-9]$/.test(k)) return '';
    return /^\d{4}-\d{2}-\d{2}$/.test(String(today || '')) ? today : '';
  }

  // Left half filled in: cleared, so it reads as empty, as it saves.
  const clearsOnLeave = (value, badInput) => !value && !!badInput;

  function watchDateKeys(root) {
    const isDate = el => !!el && el.tagName === 'INPUT' && el.type === 'date';
    root.addEventListener('keydown', (e) => {
      const el = e.target;
      if (!isDate(el)) return;
      const start = dateKeyStart(el.value, e.key, el.validity && el.validity.badInput, isoDay(new Date()));
      if (!start) return;
      el.value = start;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, true);
    root.addEventListener('focusout', (e) => {
      const el = e.target;
      if (!isDate(el) || !clearsOnLeave(el.value, el.validity && el.validity.badInput)) return;
      el.value = '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, true);
  }

  Object.assign(ed, { dateKeyStart, clearsOnLeave, watchDateKeys });
};
