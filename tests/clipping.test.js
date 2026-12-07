import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseClipping } from '../scripts/lib/clipping.js';

test('frontmatter title, source, author and body', () => {
  const md = `---\ntitle: "Pisnicka: o psovi"\nsource: "https://example.org/a"\nauthor: Jan Novak\npublished: 2020-01-01\ntags:\n  - clippings\n---\n\n\nRadek 1\nRadek 2\n`;
  const c = parseClipping(md);
  assert.equal(c.title, 'Pisnicka: o psovi');
  assert.equal(c.source, 'https://example.org/a');
  assert.equal(c.author, 'Jan Novak');
  assert.equal(c.body, 'Radek 1\nRadek 2\n');
});

test('author as list with wikilink and quotes: first item', () => {
  const md = `---\ntitle: T\nauthor:\n  - "[[Karel Plihal]]"\n  - "[[Druhy]]"\n---\nbody`;
  assert.equal(parseClipping(md).author, 'Karel Plihal');
});

test('wikilink alias form', () => {
  assert.equal(parseClipping(`---\ntitle: T\nauthor: "[[Karel Plihal|Plihal]]"\n---\nx`).author, 'Karel Plihal');
});

test('missing frontmatter: whole text is body', () => {
  const c = parseClipping('jen text\nvic\n');
  assert.deepEqual(c, { title: null, source: null, author: null, body: 'jen text\nvic\n' });
});

test('CRLF frontmatter', () => {
  const c = parseClipping('---\r\ntitle: T\r\nsource: https://x.org\r\n---\r\n\r\nA\r\nB\r\n');
  assert.equal(c.title, 'T');
  assert.equal(c.source, 'https://x.org');
  assert.equal(c.author, null);
  assert.equal(c.body.replace(/\r/g, ''), 'A\nB\n');
});

test('empty author list gives null', () => {
  assert.equal(parseClipping('---\ntitle: T\nauthor: []\n---\nx').author, null);
});
