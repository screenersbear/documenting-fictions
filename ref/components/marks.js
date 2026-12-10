// Each section's mark, for the section bar and Incoming's empty screen: a board in quarters, a round dropping into a tray (as Layouts'
// INCOMING), a half circle over a dot, and for Ideas a thought: a big round
// with a small one under it (styles/section-bar.css colours them).
const q = (d, cls) => `<path class="${cls}" d="M12 12 ${d} Z"/>`;
export const MARKS = {
  boards: `<svg viewBox="0 0 24 24" aria-hidden="true">${q('L0 12 A12 12 0 0 1 12 0', 'mk-1')}${q('L12 0 A12 12 0 0 1 24 12', 'mk-2')}${q('L24 12 A12 12 0 0 1 12 24', 'mk-1')}${q('L12 24 A12 12 0 0 1 0 12', 'mk-2')}</svg>`,
  incoming: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="mk-2" cx="12" cy="7" r="5.5"/><path class="mk-1" d="M1 13h5l2 4h8l2-4h5v9H1z"/></svg>',
  tags: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="mk-1" d="M0 12 A12 12 0 0 1 24 12 Z"/><circle class="mk-2" cx="12" cy="18" r="4"/></svg>',
  ideas: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="mk-1" cx="10" cy="10" r="9"/><circle class="mk-2" cx="20" cy="20.5" r="3.5"/></svg>',
};
