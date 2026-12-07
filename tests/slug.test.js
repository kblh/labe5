import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify, normalizeName, uniqueSlug } from '../scripts/lib/slug.js';

test('slugify strips diacritics', () => {
  assert.equal(slugify('Boty z kůže toulavejch psů'), 'boty-z-kuze-toulavejch-psu');
});

test('normalizeName lowercases without diacritics', () => {
  assert.equal(normalizeName('  Anděl  Páně '), 'andel pane');
});

test('uniqueSlug resolves collisions with hint, then numbers', () => {
  const taken = new Set(['andel']);
  const a = uniqueSlug('anděl', taken, 'buty');
  assert.equal(a, 'andel-buty');
  taken.add(a);
  const b = uniqueSlug('anděl', taken, 'buty');
  assert.equal(b, 'andel-2');
  taken.add(b);
  assert.equal(uniqueSlug('anděl', taken, 'buty'), 'andel-3');
  assert.equal(uniqueSlug('nove', taken), 'nove');
});
