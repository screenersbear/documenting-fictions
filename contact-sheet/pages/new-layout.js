// New layout (round 2, 02 and 03): a guide over the whole screen with the
// short band (back, NEW LAYOUT, close), the step marks Size, Template,
// Title and Photos, and Back / Next at the foot. Title can be skipped (Starky,
// 24 Dec): the layout is then named for the day (data/layout-name.js). The
// last step asks for the photos it's for: choosing them, or Add photos later,
// saves the layout and opens it. The steps themselves are drawn in
// new-layout-steps.js.
import { saveProject, listTemplates } from '../data/db.js';
import { blankLayout, layoutFromTemplate } from '../data/templates.js';
import { templateChoices } from '../data/story-templates.js';
import { keepGap, lastGap } from '../data/gaps.js';
import { DEFAULT_RATIO } from '../data/formats.js';
import { layoutName } from '../data/layout-name.js';
import { newLayoutLine, tell } from '../data/brain-lines.js';
import { openSheet } from '../components/sheet.js';
import { shortBandHtml, CLOSE } from '../components/band.js';
import { marksHtml } from '../components/guide-marks.js';
import { isPhone } from '../components/util.js';
import { pickPhotos } from '../components/pick-photos.js';
import { hideToast } from '../components/toast.js';
import { bringTo } from '../data/open-layout.js';
import { seedStarters } from '../data/starters.js';
import { templateMenu } from './template-menu.js';
import { MARKS, sizeStep, templateStep, titleStep, photosStep } from './new-layout-steps.js';

const [TEMPLATE, TITLE, PHOTOS] = ['Template', 'Title', 'Photos'].map((m) => MARKS.indexOf(m));

// Resolves true once a layout is made, false if the guide was left.
export async function newLayout() {
  await seedStarters();
  return new Promise((resolve) => {
    let made = false;
    const W = { step: 0, ratio: DEFAULT_RATIO, template: '', title: '', gap: lastGap() };
    let list = [];
    const s = openSheet({ title: 'New layout', className: 'sheet-page sheet-guide', onClose: () => { if (!made) hideToast(); resolve(made); } });
    s.body.innerHTML = `
      ${shortBandHtml({ name: 'New layout', backAttr: 'data-back', end: { label: 'Close', attr: 'data-close', svg: CLOSE } })}
      <div class="page-scroll" data-scroll></div>
      <div class="page-foot guide-foot">
        <button type="button" class="btn secondary" data-back>Back</button>
        <button type="button" class="btn primary" data-next></button>
      </div>`;
    const scroll = s.body.querySelector('[data-scroll]');
    const next = s.body.querySelector('[data-next]');

    async function draw(keepPlace = false) {
      // Any template fits any size (boxes keep their place relative to the
      // slide); Stories get their own set. A pick not on the list goes back to Blank.
      if (W.step === TEMPLATE) {
        list = templateChoices(await listTemplates(), W.ratio, W.gap);
        if (W.template && !list.some((t) => t.id === W.template)) W.template = '';
      }
      if (!s.overlay.isConnected) return;
      const blank = { ...blankLayout(W.ratio), name: 'Blank' };
      const picked = list.find((t) => t.id === W.template);
      const steps = [() => sizeStep(W), () => templateStep(W, list, blank), () => titleStep(W), () => photosStep(picked || blank, !!picked)];
      const top = scroll.scrollTop;
      scroll.innerHTML = marksHtml(MARKS, W.step) + steps[W.step]();
      scroll.scrollTop = keepPlace ? top : 0;
      next.textContent = W.step < PHOTOS ? `Next: ${MARKS[W.step + 1]}` : 'Choose photos';
      // Ready to type on a computer; on a phone the keyboard waits for a tap.
      if (W.step === TITLE && !isPhone()) scroll.querySelector('[data-title]').focus();
    }

    // The layout is made once they're chosen, and brings them in as it opens.
    // Closing the picker without any leaves the guide where it was.
    async function choose() {
      const files = await pickPhotos();
      if (files.length && !made && s.overlay.isConnected) make(files);
    }

    async function make(files = []) {
      if (made) return;
      const t = list.find((x) => x.id === W.template);
      const layout = t ? layoutFromTemplate(t) : blankLayout(W.ratio);
      made = true;
      const p = await saveProject({ name: layoutName(W.title), photoIds: [], thumb: null, ...layout });
      bringTo(p.id, files);
      s.close();
      location.hash = `#/edit/${p.id}`;
      tell(newLayoutLine({ ratio: p.ratio, template: !!t }));
    }

    function go(dir) {
      if (dir < 0 && W.step === 0) return s.close();
      if (dir > 0 && W.step === PHOTOS) return choose();
      W.step += dir;
      draw();
    }

    s.body.addEventListener('input', (e) => {
      if (e.target.matches('[data-title]')) W.title = e.target.value;
    });
    // Enter goes on, unless it's only finishing a word (Japanese and the like).
    s.body.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing || !e.target.matches('[data-title]')) return;
      e.preventDefault();
      go(1);
    });
    s.body.addEventListener('click', (e) => {
      if (e.target.closest('[data-back]')) return go(-1);
      if (e.target.closest('[data-next]')) return go(1);
      if (e.target.closest('[data-later]')) return make();
      if (e.target.closest('[data-skip-title]')) {
        W.title = '';
        return go(1);
      }
      const size = e.target.closest('[data-ratio]');
      if (size) {
        W.ratio = size.dataset.ratio;
        return draw(true);
      }
      const gap = e.target.closest('[data-gap]');
      if (gap) {
        W.gap = gap.dataset.gap;
        keepGap(W.gap);
        return draw(true);
      }
      const more = e.target.closest('[data-tmore]');
      if (more) {
        // Renamed, copied, moved or deleted: drawn again, and a deleted pick
        // goes back to Blank.
        return templateMenu(more.dataset.tmore, () => draw(true));
      }
      const use = e.target.closest('[data-use]');
      if (use) {
        W.template = use.dataset.use;
        draw(true);
      }
    });
    draw();
  });
}
