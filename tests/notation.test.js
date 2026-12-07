import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOTS, parseChord, formatChord, transposeChord, normalizeChord } from '../public/app/chord/notation.js';

const CANON = [
  'C', 'Cmi', 'C7', 'Cmaj7', 'Cmi7', 'C6', 'Cmi6', 'C9', 'Csus', 'Csus4', 'Cadd9', 'Cdim', 'Caug', 'Cdim7', 'Cmi9', 'C5',
  'Fmaj7', 'G6', 'F#6', 'Ami7', 'Hmi7', 'Dmi7', 'D7sus', 'D7/F#', 'Ami7/G', 'Fmi/E',
  'Es', 'As7', 'B', 'H', 'Esus4', 'Asus', 'C#mi', 'Gmi',
];

test('ROOTS', () => {
  assert.deepEqual(ROOTS, ['C', 'C#', 'D', 'Es', 'E', 'F', 'F#', 'G', 'As', 'A', 'B', 'H']);
});

test('parseChord parses parts', () => {
  assert.deepEqual(parseChord('D7/F#'), { root: 'D', quality: '7', bass: 'F#' });
  assert.deepEqual(parseChord('Ami7'), { root: 'A', quality: 'mi7', bass: null });
  assert.deepEqual(parseChord('Es'), { root: 'Es', quality: '', bass: null });
  assert.deepEqual(parseChord('Esus4'), { root: 'E', quality: 'sus4', bass: null });
  assert.deepEqual(parseChord('Asus'), { root: 'A', quality: 'sus', bass: null });
  assert.deepEqual(parseChord('Fmi/E'), { root: 'F', quality: 'mi', bass: 'E' });
});

test('parseChord is strict', () => {
  for (const bad of ['Am', 'Bb', 'H+', 'x02210', '', 'c', 'Hb', 'C/', 'C/X', 'Cfoo', ' C']) {
    assert.equal(parseChord(bad), null, bad);
  }
  assert.equal(parseChord(undefined), null);
});

test('round trip format(parse(x))', () => {
  for (const x of CANON) assert.equal(formatChord(parseChord(x)), x);
});

test('transposeChord exact values', () => {
  assert.equal(transposeChord('H', 1), 'C');
  assert.equal(transposeChord('C', -1), 'H');
  assert.equal(transposeChord('B', 1), 'H');
  // G# is spelled As in the canonical scale
  assert.equal(transposeChord('D7/F#', 2), 'E7/As');
  assert.equal(transposeChord('Ami7', 3), 'Cmi7');
  assert.equal(transposeChord('F#mi', 1), 'Gmi');
  assert.equal(transposeChord('Cadd9', -12), 'Cadd9');
  assert.equal(transposeChord('C', 14), 'D');
  assert.equal(transposeChord('C', -13), 'H');
  assert.equal(transposeChord('Ami7/G', 2), 'Hmi7/A');
});

test('transposeChord throws on unparsable', () => {
  assert.throws(() => transposeChord('Am', 1), Error);
  assert.throws(() => transposeChord('', 1), Error);
});

test('transpose +12 identity and n then -n', () => {
  for (const x of CANON) {
    assert.equal(transposeChord(x, 12), x);
    for (const n of [1, 5, 7, -3, 11, 25, -30]) {
      assert.equal(transposeChord(transposeChord(x, n), -n), x, `${x} ${n}`);
    }
  }
});

test('normalizeChord', () => {
  const cases = {
    'Am7/G': 'Ami7/G', Am: 'Ami', ami: 'Ami', dmi: 'Dmi', Eb: 'Es', Ab: 'As', Bb: 'B', 'A#': 'B', Db: 'C#', Gb: 'F#',
    'D#': 'Es', 'G#': 'As', 'G#mi': 'Asmi', 'C#': 'C#', 'F#': 'F#', B: 'B', Bmi: 'Bmi', B7: 'B7', Cmaj7: 'Cmaj7',
    Em: 'Emi', Ebmaj7: 'Esmaj7', 'D7/F#': 'D7/F#', 'Am/Eb': 'Ami/Es', Es: 'Es', Esus4: 'Esus4', H: 'H', Ami7: 'Ami7',
  };
  for (const [k, v] of Object.entries(cases)) assert.equal(normalizeChord(k), v, k);
  for (const bad of ['x02210', '', 'Hb', 'd', 'a', 'H+', 'Cfoo', 'C/x', null, undefined, 5]) {
    assert.equal(normalizeChord(bad), null, String(bad));
  }
});

test('normalizeChord output is parseable', () => {
  for (const x of ['Am7/G', 'Eb', 'G#mi', 'Bb', 'A#', 'Db', 'Gb', 'D#', 'Em']) {
    assert.notEqual(parseChord(normalizeChord(x)), null, x);
  }
});
