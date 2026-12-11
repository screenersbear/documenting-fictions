// tools/old-css.mjs: the steps that write a stylesheet the way Safari 12 (Starky's iPad mini 3, iOS 12) can use it.
import { describe, it, expect } from 'vitest';
import {
  endOfString, parse, print, splitTop, closeParen, expandIs, subjectOf, rewriteHas, oldSelectors, declarations,
  expandInset, plainViewport, plainContainer, isContainer, flexGap, aspectOf, touchOf,
} from '../../../tools/old-css.mjs';

describe('endOfString', () => {
  it('finds the end of a quoted string, just past its closing quote', () => {
    expect(endOfString('"abc" x', 0)).toBe(5);
    expect(endOfString("a 'b' c", 2)).toBe(5);
  });
  it('steps over an escaped quote and the other kind of quote', () => {
    expect(endOfString('"a\\"b" c', 0)).toBe(6);
    expect(endOfString('"it\'s" x', 0)).toBe(6);
  });
  it('stops at the end of the text when the string never closes', () => {
    expect(endOfString('"abc', 0)).toBe(4);
    expect(endOfString('"', 0)).toBe(1);
    expect(endOfString('"a\\', 0)).toBe(3);
  });
});

describe('parse and print', () => {
  it('reads rules, groups and statements, and writes them back', () => {
    const css = '@charset "utf-8";\n.a { color: red }\n@media (min-width: 1px) { .b { margin: 0 } .c { padding: 1px } }';
    const blocks = parse(css);
    expect(blocks).toEqual([
      { raw: '@charset "utf-8";' },
      { prelude: '.a', body: 'color: red' },
      { prelude: '@media (min-width: 1px)', children: [{ prelude: '.b', body: 'margin: 0' }, { prelude: '.c', body: 'padding: 1px' }] },
    ]);
    expect(print(blocks)).toBe('@charset "utf-8";\n.a{color: red}\n@media (min-width: 1px){.b{margin: 0}\n.c{padding: 1px}}');
  });
  it('drops comments, and keeps braces and comment marks inside strings', () => {
    expect(parse('/* note */ .a::before { content: "{ /* x */ }" } /* end')).toEqual([{ prelude: '.a::before', body: 'content: "{ /* x */ }"' }]);
    expect(parse(".b[title='}'] { color: blue }")).toEqual([{ prelude: ".b[title='}']", body: 'color: blue' }]);
  });
  it('holds groups inside groups, and @font-face and @page as rules', () => {
    const blocks = parse('@supports (gap: 1px) { @media print { .x { a: b } } } @font-face { font-family: F; src: url(a.woff2) }');
    expect(blocks[0].children[0]).toEqual({ prelude: '@media print', children: [{ prelude: '.x', body: 'a: b' }] });
    expect(blocks[1]).toEqual({ prelude: '@font-face', body: 'font-family: F; src: url(a.woff2)' });
    expect(parse('@-webkit-keyframes spin { from { a: 1 } to { a: 2 } }')[0].children).toHaveLength(2);
    expect(parse('@layer base { .y { b: c } }')[0].children[0].prelude).toBe('.y');
    expect(parse('@container side (width > 1px) { .y { b: c } }')[0].children[0].prelude).toBe('.y');
  });
  it('keeps a rule with braces in its body (a nested block) whole', () => {
    expect(parse('.a { b: c; .d { e: f } } .g { h: i }')).toEqual([{ prelude: '.a', body: 'b: c; .d { e: f }' }, { prelude: '.g', body: 'h: i' }]);
    expect(parse('.a { content: "}" } .b { c: d }')).toEqual([{ prelude: '.a', body: 'content: "}"' }, { prelude: '.b', body: 'c: d' }]);
  });
  it('copes with nothing, a stray }, a rule that never closes, and @import', () => {
    expect(parse('')).toEqual([]);
    expect(parse(null)).toEqual([]);
    expect(parse('} .a { b: c }')).toEqual([{ prelude: '.a', body: 'b: c' }]);
    expect(parse('.a { b: c')).toEqual([{ prelude: '.a', body: 'b: c' }]);
    expect(parse('@import url(x.css);\n.a{b:c}')).toEqual([{ raw: '@import url(x.css);' }, { prelude: '.a', body: 'b:c' }]);
    expect(parse('.a { b: c; } ; .d { e: f }')).toEqual([{ prelude: '.a', body: 'b: c;' }, { prelude: '; .d', body: 'e: f' }]);
  });
});

describe('splitTop', () => {
  it('splits on the character at the top level only', () => {
    expect(splitTop('.a, .b:not(.c, .d), [x="1,2"]', ',')).toEqual(['.a', ' .b:not(.c, .d)', ' [x="1,2"]']);
    expect(splitTop('a[b=","] ,c', ',')).toEqual(['a[b=","] ', 'c']);
    expect(splitTop("1px calc(2px + 3px) 'a b'", ' ')).toEqual(['1px', 'calc(2px + 3px)', "'a b'"]);
  });
  it('gives the whole text when the character is not there, and one empty part for nothing', () => {
    expect(splitTop('.a', ',')).toEqual(['.a']);
    expect(splitTop('', ',')).toEqual(['']);
    expect(splitTop(null, ',')).toEqual(['']);
    expect(splitTop(',', ',')).toEqual(['', '']);
  });
});

describe('closeParen', () => {
  it('finds the bracket that closes the one opened at i', () => {
    expect(closeParen('a(b(c)d)e', 1)).toBe(7);
    expect(closeParen('(x)', 0)).toBe(2);
  });
  it('gives the last place when the bracket never closes', () => {
    expect(closeParen('a(b(c', 1)).toBe(4);
  });
});

describe('expandIs', () => {
  it('writes :is() and :where() out as every selector they stand for', () => {
    expect(expandIs('.a :is(.b, .c) p')).toEqual(['.a .b p', '.a .c p']);
    expect(expandIs(':where(.x,.y)>.z')).toEqual(['.x>.z', '.y>.z']);
  });
  it('writes out two of them, and one inside another', () => {
    expect(expandIs(':is(.a, .b) :is(.c, .d)')).toEqual(['.a .c', '.a .d', '.b .c', '.b .d']);
    expect(expandIs(':is(.a, :is(.b, .c))')).toEqual(['.a', '.b', '.c']);
  });
  it('leaves a selector with neither as it is, :not() too', () => {
    expect(expandIs('.a:not(.b, .c)')).toEqual(['.a:not(.b, .c)']);
    expect(expandIs('')).toEqual(['']);
  });
});

describe('subjectOf', () => {
  it('is the compound just before :has()', () => {
    const s = 'body .card:has(> img)';
    expect(subjectOf(s, s.indexOf(':has('))).toBe('.card');
    const t = 'body>.frame.on:has(.x)';
    expect(subjectOf(t, t.indexOf(':has('))).toBe('.frame.on');
  });
  it('keeps brackets that belong to the compound, and steps out of a :not( around :has()', () => {
    const s = '.a [data-x="1 2"]:not(.b):has(.c)';
    expect(subjectOf(s, s.indexOf(':has('))).toBe('[data-x="1 2"]:not(.b)');
    const t = '.a .b:not(:has(.c))';
    expect(subjectOf(t, t.indexOf(':has('))).toBe('.b');
    const u = '.a+.b~.c:has(.d)';
    expect(subjectOf(u, u.indexOf(':has('))).toBe('.c');
  });
  it('is * when :has() stands alone', () => {
    expect(subjectOf(':has(.x)', 0)).toBe('*');
    expect(subjectOf('.a :has(.x)', 3)).toBe('*');
  });
});

describe('rewriteHas', () => {
  it('turns :has() into a class, listed with what it stands on and asks for', () => {
    const has = [];
    expect(rewriteHas('body:has(> .nav-bar[hidden]) .frame', has)).toBe('body.df-has-1 .frame');
    expect(has).toEqual([['df-has-1', 'body', '> .nav-bar[hidden]']]);
  });
  it('gives the same :has() the same class, and a different one the next', () => {
    const has = [];
    expect(rewriteHas('.a:has(.b) .x', has)).toBe('.a.df-has-1 .x');
    expect(rewriteHas('.a:has( .b ) .y', has)).toBe('.a.df-has-1 .y');
    expect(rewriteHas('.c:has(.b)', has)).toBe('.c.df-has-2');
    expect(rewriteHas('.a:has(.d)', has)).toBe('.a.df-has-3');
    expect(has.map((h) => h[0])).toEqual(['df-has-1', 'df-has-2', 'df-has-3']);
  });
  it('rewrites two in one selector, and leaves one with none as it is', () => {
    const has = [];
    expect(rewriteHas('.a:has(.b) .c:has(.d)', has)).toBe('.a.df-has-1 .c.df-has-2');
    expect(rewriteHas('.plain', has)).toBe('.plain');
    expect(has).toHaveLength(2);
  });
});

describe('oldSelectors', () => {
  it('writes out :is(), turns :focus-visible into :focus and :has() into a class', () => {
    const has = [];
    expect(oldSelectors(':is(.a, .b):focus-visible, .c:has(.d)', has)).toBe('.a:focus,.b:focus,.c.df-has-1');
    expect(has).toEqual([['df-has-1', '.c', '.d']]);
  });
  it('lists a selector once, however many ways it comes', () => {
    expect(oldSelectors(':is(.a, .a), .a', [])).toBe('.a');
    expect(oldSelectors('.x:focus-visible, .x:focus', [])).toBe('.x:focus');
  });
  it('leaves plain selectors as they are, trimmed', () => {
    expect(oldSelectors('  .a > .b ,.c ', [])).toBe('.a > .b,.c');
  });
});

describe('declarations', () => {
  it('reads each declaration as a lower-case name and its value', () => {
    expect(declarations('Color: Red; background: url("a;b.png") ; --x:1')).toEqual([['color', 'Red'], ['background', 'url("a;b.png")'], ['--x', '1']]);
  });
  it('skips what is not a declaration, and gives nothing for nothing', () => {
    expect(declarations('; nothing ; :1; a:b;')).toEqual([['a', 'b']]);
    expect(declarations('')).toEqual([]);
  });
  it('keeps a colon inside the value', () => {
    expect(declarations('background:url(http://x/y.png)')).toEqual([['background', 'url(http://x/y.png)']]);
  });
});

describe('expandInset', () => {
  it('writes one to four values out as top, right, bottom and left', () => {
    expect(expandInset('0')).toEqual([['top', '0'], ['right', '0'], ['bottom', '0'], ['left', '0']]);
    expect(expandInset('1px 2px')).toEqual([['top', '1px'], ['right', '2px'], ['bottom', '1px'], ['left', '2px']]);
    expect(expandInset('1px 2px 3px')).toEqual([['top', '1px'], ['right', '2px'], ['bottom', '3px'], ['left', '2px']]);
    expect(expandInset('1px auto calc(2px + 1%) 4px')).toEqual([['top', '1px'], ['right', 'auto'], ['bottom', 'calc(2px + 1%)'], ['left', '4px']]);
  });
  it('keeps !important on each', () => {
    expect(expandInset('0 !important')).toEqual([['top', '0 !important'], ['right', '0 !important'], ['bottom', '0 !important'], ['left', '0 !important']]);
    expect(expandInset('1px 2px!IMPORTANT')[3]).toEqual(['left', '2px !important']);
  });
  it('gives null for nothing or too many values', () => {
    expect(expandInset('')).toBeNull();
    expect(expandInset('!important')).toBeNull();
    expect(expandInset('1px 2px 3px 4px 5px')).toBeNull();
  });
});

describe('plainViewport', () => {
  it('writes dvh, svh and lvh as vh, and their widths as vw', () => {
    expect(plainViewport('calc(100dvh - 10px)')).toBe('calc(100vh - 10px)');
    expect(plainViewport('50svh 20lvw 3dvmin 4svmax')).toBe('50vh 20vw 3vmin 4vmax');
  });
  it('leaves vh and words that only look like it alone', () => {
    expect(plainViewport('100vh')).toBe('100vh');
    expect(plainViewport('var(--advh)')).toBe('var(--advh)');
    expect(plainViewport('')).toBe('');
  });
});

describe('plainContainer', () => {
  it('writes cqw as a hundredth of the width the fixes keep, 1vw until they have', () => {
    expect(plainContainer('calc(2.7cqw * 2)')).toBe('calc(calc(2.7 * var(--df-cqw, 1vw)) * 2)');
    expect(plainContainer('3cqw .5cqw')).toBe('calc(3 * var(--df-cqw, 1vw)) calc(.5 * var(--df-cqw, 1vw))');
  });
  it('leaves other units and words alone', () => {
    expect(plainContainer('3cqwx 2cqh 4vw')).toBe('3cqwx 2cqh 4vw');
    expect(plainContainer('')).toBe('');
  });
});

describe('isContainer', () => {
  it('is true for a rule that makes its elements size containers', () => {
    expect(isContainer([['container-type', 'inline-size']])).toBe(true);
    expect(isContainer([['container-type', 'size']])).toBe(true);
    expect(isContainer([['container', 'jt / inline-size']])).toBe(true);
  });
  it('is false for a named container that is not sized, or none', () => {
    expect(isContainer([['container-type', 'normal']])).toBe(false);
    expect(isContainer([['container-name', 'size']])).toBe(false);
    expect(isContainer([])).toBe(false);
  });
});

describe('flexGap', () => {
  it('is a left margin in a row and a top margin in a column', () => {
    expect(flexGap([['display', 'flex'], ['gap', '8px']])).toEqual({ side: 'left', size: '8px' });
    expect(flexGap([['display', 'inline-flex'], ['flex-direction', 'column'], ['gap', '8px']])).toEqual({ side: 'top', size: '8px' });
    expect(flexGap([['display', 'flex'], ['flex-direction', 'column-reverse'], ['gap', '4px 9px']])).toEqual({ side: 'top', size: '4px' });
  });
  it('reads gap as a row gap then a column gap, and column-gap or row-gap on their own', () => {
    expect(flexGap([['display', 'flex'], ['gap', '4px 9px']])).toEqual({ side: 'left', size: '9px' });
    expect(flexGap([['display', 'flex'], ['column-gap', '6px']])).toEqual({ side: 'left', size: '6px' });
    expect(flexGap([['display', 'flex'], ['flex-direction', 'column'], ['row-gap', '5px'], ['gap', '1px']])).toEqual({ side: 'top', size: '5px' });
    expect(flexGap([['display', 'flex'], ['gap', '1px'], ['gap', '2px']])).toEqual({ side: 'left', size: '2px' });
  });
  it('is null for a box that is not flex, has no gap, or a gap of nothing', () => {
    expect(flexGap([['display', 'grid'], ['gap', '8px']])).toBeNull();
    expect(flexGap([['gap', '8px']])).toBeNull();
    expect(flexGap([['display', 'flex']])).toBeNull();
    expect(flexGap([['display', 'flex'], ['gap', '0']])).toBeNull();
    expect(flexGap([['display', 'flex'], ['gap', '0px']])).toBeNull();
    expect(flexGap([['display', 'flex'], ['gap', 'normal']])).toBeNull();
    expect(flexGap([['display', 'flex'], ['flex-direction', 'column'], ['column-gap', '3px']])).toBeNull();
    expect(flexGap([['display', 'flexible'], ['gap', '3px']])).toBeNull();
  });
});

describe('aspectOf', () => {
  it('reads the ratio as a number', () => {
    expect(aspectOf([['aspect-ratio', '3 / 2']])).toBe(1.5);
    expect(aspectOf([['aspect-ratio', '1']])).toBe(1);
    expect(aspectOf([['aspect-ratio', 'auto 4/3']])).toBe(1.3333);
    expect(aspectOf([['aspect-ratio', '2'], ['aspect-ratio', '16 / 9']])).toBe(1.7778);
  });
  it('is null when the rule sets a height too', () => {
    expect(aspectOf([['aspect-ratio', '1'], ['height', '20px']])).toBeNull();
    expect(aspectOf([['block-size', '20px'], ['aspect-ratio', '1']])).toBeNull();
  });
  it('is null with no ratio, or one that is not a number above 0', () => {
    expect(aspectOf([])).toBeNull();
    expect(aspectOf([['aspect-ratio', 'auto']])).toBeNull();
    expect(aspectOf([['aspect-ratio', '0']])).toBeNull();
    expect(aspectOf([['aspect-ratio', '1 / 0']])).toBeNull();
    expect(aspectOf([['aspect-ratio', 'var(--r)']])).toBeNull();
  });
});

describe('touchOf', () => {
  it('reads what a finger may do on the element', () => {
    expect(touchOf([['touch-action', 'none']])).toBe('none');
    expect(touchOf([['touch-action', 'none !important']])).toBe('none');
    expect(touchOf([['touch-action', 'pan-y']])).toBe('pan-y');
    expect(touchOf([['touch-action', 'pan-y pinch-zoom']])).toBe('pan-y');
    expect(touchOf([['touch-action', 'pan-x']])).toBe('pan-x');
  });
  it('is auto for anything that lets the page scroll both ways', () => {
    expect(touchOf([['touch-action', 'manipulation']])).toBe('auto');
    expect(touchOf([['touch-action', 'pan-x pan-y']])).toBe('auto');
    expect(touchOf([['touch-action', 'none'], ['touch-action', 'auto']])).toBe('auto');
  });
  it('is null when the rule says nothing of it', () => {
    expect(touchOf([])).toBeNull();
    expect(touchOf([['color', 'red']])).toBeNull();
  });
});
