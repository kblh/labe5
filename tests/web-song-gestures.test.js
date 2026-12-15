import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  pinchFontSize, speedFactorFromDrag, classifyTwoFinger,
  SPEED_FACTOR_MIN, SPEED_FACTOR_MAX, SPEED_DRAG_PX_PER_DOUBLING, GESTURE_THRESHOLD_PX,
} from '../public/app/views/song-gestures.js';

test('pinchFontSize scales by the change of finger distance, rounded and clamped', () => {
  assert.equal(pinchFontSize(20, 100, 100, 14, 40), 20);
  assert.equal(pinchFontSize(20, 100, 150, 14, 40), 30);
  assert.equal(pinchFontSize(20, 100, 50, 14, 40), 14); // 10 -> clamped to min
  assert.equal(pinchFontSize(20, 100, 400, 14, 40), 40); // 80 -> clamped to max
  assert.equal(pinchFontSize(20, 100, 111, 14, 40), 22); // 22.2 -> integer
});

test('pinchFontSize survives garbage input', () => {
  assert.equal(pinchFontSize(20, 0, 100, 14, 40), 20);
  assert.equal(pinchFontSize(20, 100, 0, 14, 40), 20);
  assert.equal(pinchFontSize(20, NaN, 100, 14, 40), 20);
  assert.equal(pinchFontSize(NaN, 100, 100, 14, 40), 14);
  assert.equal(pinchFontSize(99, 0, 1, 14, 40), 40);
});

test('speedFactorFromDrag: down = faster, up = slower, one step = doubling/halving', () => {
  assert.equal(speedFactorFromDrag(1, 0), 1);
  assert.equal(speedFactorFromDrag(1, SPEED_DRAG_PX_PER_DOUBLING), 2);
  assert.equal(speedFactorFromDrag(1, -SPEED_DRAG_PX_PER_DOUBLING), 0.5);
  assert.equal(speedFactorFromDrag(2, -SPEED_DRAG_PX_PER_DOUBLING), 1);
  assert.ok(speedFactorFromDrag(1, 40) > 1);
  assert.ok(speedFactorFromDrag(1, -40) < 1);
});

test('speedFactorFromDrag clamps and tolerates garbage', () => {
  assert.equal(speedFactorFromDrag(1, 10000), SPEED_FACTOR_MAX);
  assert.equal(speedFactorFromDrag(1, -10000), SPEED_FACTOR_MIN);
  assert.equal(speedFactorFromDrag(undefined, 0), 1);
  assert.equal(speedFactorFromDrag(-3, 0), 1);
  assert.equal(speedFactorFromDrag(1, NaN), 1);
});

test('classifyTwoFinger waits for a threshold, then picks the dominant movement', () => {
  assert.equal(classifyTwoFinger(0, 0), null);
  assert.equal(classifyTwoFinger(GESTURE_THRESHOLD_PX - 1, 3), null);
  assert.equal(classifyTwoFinger(30, 5), 'pinch');
  assert.equal(classifyTwoFinger(-30, 5), 'pinch');
  assert.equal(classifyTwoFinger(5, 30), 'drag');
  assert.equal(classifyTwoFinger(5, -30), 'drag');
  assert.equal(classifyTwoFinger(NaN, 30), null);
});

test('gesture module never builds HTML from strings', () => {
  const src = readFileSync(new URL('../public/app/views/song-gestures.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /innerHTML|insertAdjacentHTML|outerHTML/);
});
