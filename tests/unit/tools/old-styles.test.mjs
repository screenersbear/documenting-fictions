// tools/old-styles.mjs: a notebook's stylesheet written the way Safari 12 (Starky's iPad mini 3, iOS 12) can use it,
// and the list of what its old copy's fixes do in code.
import { describe, it, expect } from 'vitest';
import { oldStyles, oldBody, NO_FLEX_GAP } from '../../../tools/old-styles.mjs';

describe('oldBody', () => {
  it('writes inset out as its four sides and dvh as vh', () => {
    expect(oldBody('inset:1px 2px;top:3dvh;color:red')).toBe('top:1px;right:2px;bottom:1px;left:2px;top:3vh;color:red');
  });
  it('keeps an inset it cannot read as it is', () => {
    expect(oldBody('inset: 1px 2px 3px 4px 5px')).toBe('inset:1px 2px 3px 4px 5px');
  });
  it('gives nothing for nothing, and leaves plain declarations alone', () => {
    expect(oldBody('')).toBe('');
    expect(oldBody('margin: 0 auto; ')).toBe('margin:0 auto');
  });
});

describe('oldStyles', () => {
  it('puts margins standing in for flex gaps first, only where real flex gaps are missing', () => {
    const { css } = oldStyles('.row{display:flex;gap:8px}.row>.end{margin-left:auto}');
    expect(css).toBe(`${NO_FLEX_GAP}{.row > * + *{margin-left:8px}}\n.row{display:flex;gap:8px}\n.row>.end{margin-left:auto}\n`);
  });
  it('keeps the @media and @supports a gap sits in around its margins, and @charset at the very top', () => {
    const { css } = oldStyles('@charset "utf-8";\n@media (min-width:700px){@supports (x:y){.a,.b{display:flex;flex-direction:column;gap:4px 2px}}}');
    expect(css).toBe('@charset "utf-8";\n'
      + `${NO_FLEX_GAP}{@media (min-width:700px){@supports (x:y){.a > * + *,.b > * + *{margin-top:4px}}}}\n`
      + '@media (min-width:700px){@supports (x:y){.a,.b{display:flex;flex-direction:column;gap:4px 2px}}}\n');
  });
  it('lists aspect-ratio with the @media it sits in, touch-action, and each :has()', () => {
    const { css, fixes } = oldStyles(':is(.a,.b):has(> img){aspect-ratio:3/2;touch-action:none}\n@media (min-width:1px){@media print{.c{aspect-ratio:2}}}\n@supports (x:y){.d{touch-action:pan-y;aspect-ratio:1}}');
    expect(css).toContain('.a.df-has-1,.b.df-has-2{aspect-ratio:3/2;touch-action:none}');
    expect(fixes).toEqual({
      aspect: [['.a.df-has-1,.b.df-has-2', 1.5, null], ['.c', 2, '(min-width:1px) and print'], ['.d', 1, null]],
      touch: [['.a.df-has-1,.b.df-has-2', 'none'], ['.d', 'pan-y']],
      has: [['df-has-1', '.a', '> img'], ['df-has-2', '.b', '> img']],
      containers: [],
    });
  });
  it('leaves @keyframes, @font-face and statements as they are', () => {
    const { css, fixes } = oldStyles('@import url(a.css);\n@keyframes k{from{inset:0}to{inset:1px}}\n@font-face{font-family:F;src:url(a.woff2)}\n.x{inset:0}');
    expect(css).toBe('@import url(a.css);\n@keyframes k{from{inset:0}\nto{inset:1px}}\n@font-face{font-family:F;src:url(a.woff2)}\n.x{top:0;right:0;bottom:0;left:0}\n');
    expect(fixes).toEqual({ aspect: [], touch: [], has: [], containers: [] });
  });
  it('lists the containers and writes cqw as the width the fixes keep for them', () => {
    const { css, fixes } = oldStyles('.page{container-type:inline-size}.page .t{font-size:calc(2.7cqw * var(--s,1))}.side{container:side / size}');
    expect(css).toContain('.page .t{font-size:calc(calc(2.7 * var(--df-cqw, 1vw)) * var(--s,1))}');
    expect(fixes.containers).toEqual(['.page', '.side']);
  });
  it('gives an empty stylesheet for nothing', () => {
    expect(oldStyles('')).toEqual({ css: '\n', fixes: { aspect: [], touch: [], has: [], containers: [] } });
  });
});
