// Choosing photos from the phone (or the computer), with a word on screen
// until they arrive. After the check is tapped, an iPhone closes its picker
// and gets the photos ready before it hands them over; that can take many
// seconds, and the page used to show nothing at all (Starky, 24 Dec).
import { pickFiles } from '../data/photos.js';
import { bringingWords } from '../data/photo-words.js';
import { toast, hideToast } from './toast.js';

const LONG = 10 * 60000; // until something else is said

// While they're brought in: "Bringing in 3 of 8", in place.
export const sayBringing = (i, n) => toast(bringingWords(i, n), { ms: LONG, steady: i > 0 });

export async function pickPhotos(options) {
  toast('Waiting for your photos. They can take a moment after you choose them.', { ms: LONG, action: { label: 'OK', run() {} } });
  const files = await pickFiles(options);
  if (files.length) sayBringing(0, files.length);
  else hideToast();
  return files;
}
