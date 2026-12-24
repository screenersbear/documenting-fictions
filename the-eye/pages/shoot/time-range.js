// The time range (a new end time starts 2 hours after the start).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addShootTimeRange = function addShootTimeRange(ed) {
  // ---------- Time range (default end time to 2h after start) ----------
  // The step="1800" attribute keeps a native wheel/spinner picker to :00/:30
  // stops, but a typed-in value (desktop keyboard entry, or a pasted value)
  // can still land off-step — rounding here on commit guarantees the shoot
  // never actually saves an odd time like 2:43 regardless of how it was entered.
  function roundToNearestHalfHour(timeStr) {
    const [h, m] = timeStr.split(':').map(Number);
    const totalMinutes = ((Math.round((h * 60 + m) / 30) * 30) + 1440) % 1440;
    return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
  }

  // The end that goes with a new start: 2 hours after it when there's none
  // yet; otherwise the shoot keeps its length (24 Dec: 9 to 5 became 10 to 12).
  const minutes = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const clock = n => { const t = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  function endAfter(startWas, start, end) {
    if (!end) return clock(minutes(start) + 120);
    return startWas ? clock(minutes(end) + minutes(start) - minutes(startWas)) : end;
  }
  Object.assign(ed, { roundToNearestHalfHour, endAfter });

  // Rounded once the box is left, not while it's typed in: a computer says
  // "changed" after every digit, so half past could never be typed (24 Dec).
  // (shoot-save.js rounds what it keeps meanwhile.)
  const box = id => document.getElementById(id);
  const say = input => input.dispatchEvent(new Event('change', { bubbles: true })); // saved as any change is
  let startWas = '';
  box('shootStartTime').addEventListener('focus', () => { startWas = box('shootStartTime').value; });
  box('shootStartTime').addEventListener('blur', () => {
    const start = box('shootStartTime');
    const was = startWas && roundToNearestHalfHour(startWas);
    if (!start.value) return;
    const next = roundToNearestHalfHour(start.value);
    if (next === was && next === start.value) return;
    start.value = next;
    if (next !== was) box('shootEndTime').value = endAfter(was, next, box('shootEndTime').value);
    startWas = next;
    say(start);
  });

  // The end, and the video-only call times (crew/talent), snap to :00/:30 the same way.
  ['shootEndTime', 'shootCrewCallTime', 'shootTalentCallTime'].forEach(id => {
    box(id).addEventListener('blur', () => {
      const input = box(id);
      if (!input.value || roundToNearestHalfHour(input.value) === input.value) return;
      input.value = roundToNearestHalfHour(input.value);
      say(input);
    });
  });
};
