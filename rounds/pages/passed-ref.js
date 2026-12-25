// A yes passed to Ref, on a person's page: a card saying so, with OPEN
// (their board in Ref). With GUIDE ME on (shared/data/guide.js) it's first
// a next step: NEXT STEP over it and NOT NOW beside OPEN, until either is
// pressed or Ref opens the slip. (Was under How did the pitch go?, which
// left on 18 Dec.)
import { esc } from '../components/util.js';
import { refLinkFor } from '../data/to-ref.js';
import { saidYes } from '../data/shoot-yes.js';
import { firstName } from '../data/fill.js';

const C = () => window.DFConnect;

// '' when nothing passed (A yes to shoot switched off, or before a yes).
// OPEN only inside the suite, where Ref is.
export async function passedHtml(person) {
  if (!saidYes(person) || !C()) return '';
  const link = await refLinkFor(person).catch(() => null);
  if (!link) return '';
  const href = window.DFData.notebookUrl('ref', { client: link.id });
  const G = window.DFGuide;
  const id = `rounds-ref-${link.id}`;
  const next = !!href && !!G && G.showNext({ id, key: 'clients', link });
  return `<div class="passed-ref"${next ? ` data-next="${esc(id)}" data-next-stays` : ''}>${C().pairHtml('rounds', 'ref')}
    <span class="passed-ref-words">${next ? '<span class="df-next-label" data-next-only>Next step</span>' : ''}<span class="passed-ref-title">Passed to Ref</span><span class="passed-ref-line">${esc(link.off === 'postponed' && !link.toId ? 'The shoot is postponed.' : link.toId ? `${firstName(person.name)}'s mood board is started there.` : `${firstName(person.name)}'s mood board is waiting there.`)}</span></span>
    ${href ? `<a class="passed-ref-open" href="${esc(href)}"${next ? ' data-next-open' : ''}>Open</a>` : ''}${next ? '<button type="button" class="df-slip-later passed-ref-later" data-next-later data-next-only>Not now</button>' : ''}</div>`;
}
