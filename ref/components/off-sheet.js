// Postponed or canceled? The sheet a shoot that fell through is said so in
// (Starky, 24 Dec): from Incoming (pages/client-slip.js) and from a mood
// board with no shoot in The Eye yet (pages/board-off.js). now: how it's off
// already ('' when it isn't); postponed, canceled: the line under each.
// Resolves 'postponed', 'canceled' or null.
import { choiceSheet } from './dialogs.js';

export const offSheet = ({ title, now, postponed, canceled }) => choiceSheet({ title, options: [
  ...(now === 'postponed' ? [] : [{ key: 'postponed', label: 'Postponed', detail: postponed }]),
  { key: 'canceled', label: 'Canceled', detail: canceled },
] });
