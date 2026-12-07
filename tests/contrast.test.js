import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(fg, bg) {
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

const css = readFileSync(new URL('../public/css/tokens.css', import.meta.url), 'utf8');
function tokens(theme) {
  const m = css.match(new RegExp(`:root\\[data-theme="${theme}"\\]\\s*\\{([^}]*)\\}`));
  assert.ok(m, `theme ${theme} block present`);
  return Object.fromEntries([...m[1].matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)].map(x => [x[1], x[2]]));
}

const PAIRS = [
  ['--text', '--surface'], ['--text-muted', '--surface'], ['--chord', '--surface'],
  ['--accent', '--surface'], ['--text', '--surface-raised'],
  ['--text-muted', '--surface-raised'], ['--accent', '--surface-raised'],
  ['--surface', '--accent'], ['--surface', '--text'], // inverted active / primary states
];

test('contrast helper sanity', () => {
  assert.ok(Math.abs(contrast('#000000', '#ffffff') - 21) < 0.01);
});

for (const theme of ['dark', 'light']) {
  for (const [fg, bg] of PAIRS) {
    test(`${theme}: ${fg} on ${bg} >= 4.5`, () => {
      const t = tokens(theme);
      assert.ok(t[fg] && t[bg], 'tokens defined');
      const r = contrast(t[fg], t[bg]);
      console.log(`${theme} ${fg}/${bg} ${t[fg]} ${t[bg]} = ${r.toFixed(2)}`);
      assert.ok(r >= 4.5, `${r.toFixed(2)} < 4.5`);
    });
  }
}
