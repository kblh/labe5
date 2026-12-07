import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pointsFromPath, toggleDot } from '../public/app/ui/gesture.js';

// Adapted from abduh tests/web-gesture.test.js.
test('pointsFromPath removes duplicates and keeps order', () => {
  assert.deepEqual(pointsFromPath([0, 0, 1, 1, 0, 2, 5, 5, 8]), [0, 1, 2, 5, 8]);
});

test('pointsFromPath ignores out-of-range and non-integer hits', () => {
  assert.deepEqual(pointsFromPath([0, -1, 9, 1.5, NaN, 4]), [0, 4]);
});

test('pointsFromPath: empty and non-array-ish input', () => {
  assert.deepEqual(pointsFromPath([]), []);
  assert.deepEqual(pointsFromPath(['1', null, undefined, 3]), [3]);
});

test('pointsFromPath returns a new array (input untouched)', () => {
  const hits = [2, 2, 4];
  const out = pointsFromPath(hits);
  assert.notEqual(out, hits);
  assert.deepEqual(hits, [2, 2, 4]);
});

test('toggleDot appends unselected dots and removes selected ones, keeping order', () => {
  let seq = [];
  seq = toggleDot(seq, 0);
  seq = toggleDot(seq, 4);
  seq = toggleDot(seq, 8);
  assert.deepEqual(seq, [0, 4, 8]);
  assert.deepEqual(toggleDot(seq, 4), [0, 8]);
  assert.deepEqual(toggleDot(seq, 9), [0, 4, 8], 'invalid dot ignored');
  assert.deepEqual(seq, [0, 4, 8], 'pure');
});

test('gesture UI and unlock view never use HTML-string injection or log', () => {
  for (const f of ['../public/app/ui/gesture.js', '../public/app/views/unlock.js', '../public/app/unlock-dialog.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /innerHTML|insertAdjacentHTML|outerHTML/, f);
    assert.doesNotMatch(src, /console\./, f);
  }
});
