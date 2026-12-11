// THE STYLES FOR AN OLDER IPAD (Starky, 2026-12-10: his iPad mini 3 stops at iOS 12, Safari 12). Each notebook's
// built/app.css is written for today's Safari; tools/old-copy.mjs also writes old/app.css, a copy Safari 12 can use.
// lightningcss does the prefixes and colours first; these are the steps it doesn't: what Safari 12 would throw away
// (a rule with :is(), :where(), :has() or :focus-visible in it, a gap between flex items, inset, dvh) is written the
// old way, and what can't be written in CSS at all (aspect-ratio, touch-action: none, :has()) is listed for the old
// copy's fixes (tools/old-fixes.js), which do it in code. Today's browsers never load the copy.

// Where a string starting at i ends (just past its closing quote).
export function endOfString(css, i) {
  const q = css[i];
  let j = i + 1;
  while (j < css.length && css[j] !== q) j += css[j] === '\\' ? 2 : 1;
  return Math.min(j + 1, css.length);
}

// At-rules whose block holds rules rather than declarations.
const GROUP = /^@(?:-webkit-)?(?:media|supports|container|layer|keyframes|document|scope)\b/i;

// The stylesheet as a list of blocks: { prelude, children } for a group (@media and the like), { prelude, body } for a
// rule (and @font-face), { raw } for a statement (@import ...;). Comments are dropped.
export function parse(css) {
  const text = String(css ?? '');
  const root = [];
  const stack = [root];
  let buf = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"' || ch === "'") {
      const j = endOfString(text, i);
      buf += text.slice(i, j);
      i = j;
    } else if (ch === '/' && text[i + 1] === '*') {
      const j = text.indexOf('*/', i + 2);
      i = j < 0 ? text.length : j + 2;
    } else if (ch === '{') {
      const prelude = buf.trim();
      buf = '';
      if (GROUP.test(prelude)) {
        const node = { prelude, children: [] };
        stack[stack.length - 1].push(node);
        stack.push(node.children);
        i += 1;
      } else {
        const j = closeOf(text, i + 1);
        stack[stack.length - 1].push({ prelude, body: text.slice(i + 1, j).trim() });
        i = j + 1;
      }
    } else if (ch === '}') {
      if (stack.length > 1) stack.pop();
      buf = '';
      i += 1;
    } else if (ch === ';' && buf.trim().startsWith('@')) {
      stack[stack.length - 1].push({ raw: `${buf.trim()};` });
      buf = '';
      i += 1;
    } else {
      buf += ch;
      i += 1;
    }
  }
  return root;
}

// The index of the } that closes a declaration block starting at i.
function closeOf(text, i) {
  let depth = 0;
  let j = i;
  while (j < text.length) {
    const ch = text[j];
    if (ch === '"' || ch === "'") { j = endOfString(text, j); continue; }
    if (ch === '{') depth += 1;
    if (ch === '}') { if (depth === 0) return j; depth -= 1; }
    j += 1;
  }
  return text.length;
}

export function print(blocks) {
  return blocks.map((b) => {
    if (b.raw) return b.raw;
    if (b.children) return `${b.prelude}{${print(b.children)}}`;
    return `${b.prelude}{${b.body}}`;
  }).join('\n');
}

// Splits on a character at the top level: not inside brackets or strings.
export function splitTop(text, sep) {
  const s = String(text ?? '');
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === '"' || ch === "'") { i = endOfString(s, i) - 1; continue; }
    if (ch === '(' || ch === '[') depth += 1;
    else if (ch === ')' || ch === ']') depth -= 1;
    else if (ch === sep && depth === 0) { parts.push(s.slice(start, i)); start = i + 1; }
  }
  parts.push(s.slice(start));
  return parts;
}

// Where the bracket opened at i closes.
export function closeParen(s, i) {
  let depth = 0;
  for (let j = i; j < s.length; j += 1) {
    if (s[j] === '(') depth += 1;
    else if (s[j] === ')') { depth -= 1; if (depth === 0) return j; }
  }
  return s.length - 1;
}

// One selector with :is() and :where() written out as every selector they stand for (Safari 14 brought both).
// ".a :is(.b, .c) p" becomes ".a .b p" and ".a .c p".
export function expandIs(selector) {
  const m = /:(?:is|where)\(/.exec(selector);
  if (!m) return [selector];
  const open = m.index + m[0].length - 1;
  const close = closeParen(selector, open);
  const before = selector.slice(0, m.index);
  const after = selector.slice(close + 1);
  return splitTop(selector.slice(open + 1, close), ',').flatMap((arg) => expandIs(`${before}${arg.trim()}${after}`));
}

// The selector :has() stands on: the compound just before it, outside any :not( it sits in.
export function subjectOf(selector, at) {
  let depth = 0;
  let i = at - 1;
  for (; i >= 0; i -= 1) {
    const ch = selector[i];
    if (ch === ')' || ch === ']') depth += 1;
    else if (ch === '(' || ch === '[') { if (depth === 0) continue; depth -= 1; } else if (depth === 0 && /[\s>+~]/.test(ch)) break;
  }
  return selector.slice(i + 1, at).replace(/(?::not\()+$/, '').trim() || '*';
}

// :has() (Safari 15.4) becomes a class the old copy's fixes put on each element it's true for. has: the list so far,
// [class, the element it stands on, what it asks for], shared across a stylesheet so the same :has() gets one class.
export function rewriteHas(selector, has) {
  let s = selector;
  for (let m = /:has\(/.exec(s); m; m = /:has\(/.exec(s)) {
    const open = m.index + 4;
    const close = closeParen(s, open);
    const arg = s.slice(open + 1, close).trim();
    const subject = subjectOf(s, m.index);
    let found = has.find((h) => h[1] === subject && h[2] === arg);
    if (!found) { found = [`df-has-${has.length + 1}`, subject, arg]; has.push(found); }
    s = `${s.slice(0, m.index)}.${found[0]}${s.slice(close + 1)}`;
  }
  return s;
}

// A rule's selectors, written so Safari 12 keeps them.
export function oldSelectors(prelude, has) {
  const out = [];
  for (const one of splitTop(prelude, ',')) {
    for (const s of expandIs(one.trim())) {
      const written = rewriteHas(s.replace(/:focus-visible/g, ':focus'), has);
      if (!out.includes(written)) out.push(written);
    }
  }
  return out.join(',');
}

// A rule's declarations as [name, value] pairs.
export function declarations(body) {
  return splitTop(body, ';').map((d) => {
    const at = d.indexOf(':');
    return at < 0 ? null : [d.slice(0, at).trim().toLowerCase(), d.slice(at + 1).trim()];
  }).filter((d) => d && d[0]);
}

// inset (Safari 14.1) written out as top, right, bottom and left.
export function expandInset(value) {
  const important = /!important\s*$/i.test(value);
  const v = splitTop(value.replace(/!important\s*$/i, '').trim(), ' ').filter(Boolean);
  if (v.length < 1 || v.length > 4) return null;
  const [top, right = top, bottom = top, left = right] = v;
  const end = important ? ' !important' : '';
  return [['top', top + end], ['right', right + end], ['bottom', bottom + end], ['left', left + end]];
}

// dvh, svh and lvh (Safari 15.4) as vh; dvw and the rest as vw.
export const plainViewport = (value) => value.replace(/(\d)(?:d|s|l)v(h|w|min|max)\b/g, '$1v$2');

// cqw (Safari 16), a hundredth of the container's width, as the width the old copy's fixes keep in --df-cqw.
export const plainContainer = (value) => value.replace(/(\d*\.?\d+)cqw\b/g, 'calc($1 * var(--df-cqw, 1vw))');

// Whether the rule makes its elements containers whose width cqw reads.
export const isContainer = (decls) => decls.some(([n, v]) => (n === 'container-type' || n === 'container') && /\b(?:inline-)?size\b/.test(v));

// The gap a flex box puts between its items, read from its declarations, as the margin that stands in for it (Safari
// 14.1 brought flex gaps): left in a row, top in a column; null when it isn't a flex box with a gap.
export function flexGap(decls) {
  const get = (name) => { const d = decls.filter(([n]) => n === name).pop(); return d ? d[1] : null; };
  if (!/^(?:inline-)?flex\b/.test(get('display') || '')) return null;
  const gap = get('gap');
  const [row, column = row] = gap ? splitTop(gap.trim(), ' ').filter(Boolean) : [];
  const column2 = get('column-gap') || column;
  const row2 = get('row-gap') || row;
  const isColumn = /^column/.test(get('flex-direction') || '');
  const size = isColumn ? row2 : column2;
  if (!size || /^0(?:px)?$/.test(size) || size === 'normal') return null;
  return { side: isColumn ? 'top' : 'left', size };
}

// aspect-ratio (Safari 15) as a number, or null: "3 / 2" is 1.5; a rule that also sets a height keeps its height.
export function aspectOf(decls) {
  const d = decls.filter(([n]) => n === 'aspect-ratio').pop();
  if (!d || decls.some(([n]) => n === 'height' || n === 'block-size')) return null;
  const [w, h = '1'] = d[1].replace(/auto/g, '').split('/').map((x) => x.trim());
  const ratio = Number(w) / Number(h);
  return Number.isFinite(ratio) && ratio > 0 ? Math.round(ratio * 10000) / 10000 : null;
}

// touch-action (Safari 13 for anything past auto and manipulation): what a finger may do on this element.
export function touchOf(decls) {
  const d = decls.filter(([n]) => n === 'touch-action').pop();
  if (!d) return null;
  const v = d[1].replace(/!important/i, '').trim();
  if (v === 'none') return 'none';
  if (/pan-y/.test(v) && !/pan-x/.test(v)) return 'pan-y';
  if (/pan-x/.test(v) && !/pan-y/.test(v)) return 'pan-x';
  return 'auto';
}
