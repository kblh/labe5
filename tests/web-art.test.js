import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artModel, ART_W, ART_H } from '../public/app/ui/art-model.js';

test('artModel is deterministic per seed', () => {
  assert.deepEqual(artModel('song-1'), artModel('song-1'));
});

test('different seeds give different pictures', () => {
  assert.notDeepEqual(artModel('a'), artModel('b'));
  assert.notDeepEqual(artModel('abych-tu-zil').moon, artModel('andel').moon);
});

test('model has the expected parts with sane sizes', () => {
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
    const m = artModel(seed);
    assert.ok(m.stems.length >= 2 && m.stems.length <= 3);
    assert.ok(m.branches.length > 0 && m.leaves.length > 10);
    assert.ok(m.dots.length >= 70 && m.dots.length <= 120);
    assert.ok(m.mist.length >= 3 && m.mist.length <= 5);
    assert.ok(m.moon.r > 100 && m.moon.cx > 0 && m.moon.cx < ART_W && m.moon.cy > 0 && m.moon.cy < ART_H);
    assert.ok(m.seal.x > 0 && m.seal.x < ART_W && m.seal.y > 0 && m.seal.y < ART_H);
    const nums = [...m.leaves.flatMap((l) => [l.x, l.y, l.a, l.len, l.w, l.o]), ...m.branches.flatMap((b) => [b.x, b.y, b.x2, b.y2, b.w])];
    assert.ok(nums.every(Number.isFinite));
    assert.ok(m.leaves.every((l) => l.w > 0 && l.len > 0 && l.o > 0 && l.o <= 1));
  }
});

test('art has no colour literals (colours come from CSS tokens)', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const f of ['art.js', 'art-model.js']) {
    const src = await readFile(new URL(`../public/app/ui/${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/);
  }
});
