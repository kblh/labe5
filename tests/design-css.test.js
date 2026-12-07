import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../public/css/app.css', import.meta.url), 'utf8');

function blocks(re) {
  // Returns the bodies of every @media block whose prelude matches re (brace-balanced).
  const out = [];
  for (const m of css.matchAll(/@media([^{]*)\{/g)) {
    if (!re.test(m[1])) continue;
    let depth = 1, i = m.index + m[0].length;
    const start = i;
    while (depth && i < css.length) { depth += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0; i++; }
    out.push(css.slice(start, i - 1));
  }
  return out;
}

test('app.css has no colour literals (only tokens)', () => {
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(noComments, /#[0-9a-fA-F]{3,8}\b/);
});

test('grain overlay does not intercept pointer events', () => {
  const m = css.match(/body::before\s*\{([^}]*)\}/);
  assert.ok(m, 'body::before grain rule exists');
  assert.match(m[1], /pointer-events:\s*none/);
});

for (const [name, re] of [
  ['prefers-reduced-motion: reduce', /prefers-reduced-motion:\s*reduce/],
  ['prefers-contrast: more', /prefers-contrast:\s*more/],
  ['forced-colors: active', /forced-colors:\s*active/],
]) {
  test(`grain is hidden under ${name}`, () => {
    const hit = blocks(re).some(b => /body::before\s*\{[^}]*display:\s*none/.test(b));
    assert.ok(hit);
  });
}

test('every font-family uses a font token', () => {
  for (const m of css.matchAll(/font-family:\s*([^;]+);/g)) assert.match(m[1], /^var\(--font-/);
});

function rule(sel) {
  const esc = sel.replace(/[.\[\]="]/g, '\\$&');
  const m = css.match(new RegExp(`(?:^|\\n)${esc}\\s*\\{([^}]*)\\}`));
  return m?.[1] ?? '';
}

test('song key is not uppercased (Am must not read as AM)', () => {
  assert.match(rule('.song-key'), /text-transform:\s*none/);
});

test('symbol buttons (− + A− A+) keep a readable size and case', () => {
  const r = rule('.tool-symbol');
  assert.match(r, /font-size:\s*var\(--font-size-m\)/);
  assert.match(r, /text-transform:\s*none/);
});

test('song view marks symbol buttons with tool-symbol', () => {
  const src = readFileSync(new URL('../public/app/views/song.js', import.meta.url), 'utf8');
  assert.match(src, /spec\.symbol[^\n]*tool-symbol|tool-symbol[^\n]*spec\.symbol/);
});
