import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { buildPrecache } from '../scripts/lib/precache.js';

const pub = new URL('../public/', import.meta.url);
const css = existsSync(new URL('css/fonts.css', pub)) ? readFileSync(new URL('css/fonts.css', pub), 'utf8') : '';
const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
const FILES = [
  'fraunces-latin', 'fraunces-latin-ext', 'fraunces-italic-latin', 'fraunces-italic-latin-ext',
  'space-grotesk-latin', 'space-grotesk-latin-ext',
].map(n => `fonts/${n}.woff2`);

test('fonts.css declares six faces with swap', () => {
  assert.equal(faces.length, 6);
  for (const f of faces) assert.match(f, /font-display:\s*swap/);
});

test('every face points to an existing font file', () => {
  const urls = faces.map(f => f.match(/url\(([^)]+)\)/)?.[1]);
  assert.deepEqual(urls.map(u => u?.replace('../', '')).sort(), [...FILES].sort());
  for (const u of urls) assert.ok(existsSync(new URL(`css/${u}`, pub)), u);
});

test('latin-ext faces cover Czech letters (ě ř ů)', () => {
  const ext = faces.filter(f => /latin-ext/.test(f));
  assert.equal(ext.length, 3);
  for (const f of ext) assert.match(f, /unicode-range:[^;]*U\+0100-02BA/);
});

test('index.html links fonts.css before tokens.css', () => {
  const html = readFileSync(new URL('index.html', pub), 'utf8');
  const a = html.indexOf('css/fonts.css');
  assert.ok(a > -1 && a < html.indexOf('css/tokens.css'));
});

test('precache has fonts and css, nothing from dev/', () => {
  const { files } = buildPrecache(new URL('./', pub).pathname);
  for (const f of [...FILES, 'css/fonts.css']) assert.ok(files.includes(f), f);
  assert.ok(!files.some(f => f.startsWith('dev/')));
});
