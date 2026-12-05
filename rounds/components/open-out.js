// Opens someone's Instagram (or TikTok, email, website) from Rounds: COPY
// AND OPEN and the handle under their name. On an iPhone, Instagram opens in
// its own app (data/contact.js appUrlFor), so coming back to Rounds finds
// Rounds and not a blank browser page (Starky, 5 Dec). If the app didn't
// open (not on the phone), a toast offers the web page instead.
import { contactFor, appUrlFor } from '../data/contact.js';
import { toast } from './toast.js';

export function openOut(person, text = '') {
  const to = contactFor(person, text);
  if (!to) return null;
  const app = appUrlFor(person, navigator.userAgent, navigator.maxTouchPoints || 0);
  if (!app) { window.open(to.url, '_blank', 'noopener'); return to; }
  let gone = false;
  const left = () => { gone = true; };
  document.addEventListener('visibilitychange', left, { once: true });
  window.addEventListener('pagehide', left, { once: true });
  // Followed as a link tapped (a link's tap is what hands it to the app).
  const a = document.createElement('a');
  a.href = app;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => {
    document.removeEventListener('visibilitychange', left);
    window.removeEventListener('pagehide', left);
    if (!gone && document.visibilityState === 'visible') toast(`${to.how} didn't open.`, { action: { label: 'Open the web page', run: () => window.open(to.url, '_blank', 'noopener') } });
  }, 2500);
  return to;
}
