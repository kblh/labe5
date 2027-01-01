import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importSong } from '../scripts/lib/chordpro-align.js';

test('plain chord line above text is converted, English Am normalized', () => {
  const { text, issues } = importSong('Am      F\nLala nad horou\n');
  assert.equal(text, '[Ami]Lala nad[F] horou');
  assert.deepEqual(issues, []);
});

test('plain chord lines: H7, F#m, Fmi, Bb', () => {
  const t = (c, w) => importSong(`${c}\n${w}\n`).text;
  assert.equal(t('H7', 'Lala nad horou'), '[H7]Lala nad horou');
  assert.equal(t('F#m', 'Lala nad horou'), '[F#mi]Lala nad horou');
  assert.equal(t('Fmi', 'Lala nad horou'), '[Fmi]Lala nad horou');
  assert.equal(t('Bb      C', 'Lala nad horou'), '[B]Lala nad[C] horou');
});

test('plain instrumental chord line followed by blank', () => {
  assert.equal(importSong('D  G\n\nLala nad horou').text, '[D] [G]\n\nLala nad horou');
});

test('lyric lines are not misread as chords', () => {
  assert.equal(importSong('A potom sel dal\nLala nad horou').text, 'A potom sel dal\nLala nad horou');
  assert.equal(importSong('Ve snu\nA\nbylo jaro').text, 'Ve snu\nA\nbylo jaro');
});

test('single bare root only at start of block before text', () => {
  assert.equal(importSong('G\nLala nad horou').text, '[G]Lala nad horou');
});

test('lone bare root between lyric lines is a chord when the song has other chords', () => {
  assert.equal(importSong('Am      F\nLala nad horou\nD\nPlout po nebi\n').text, '[Ami]Lala nad[F] horou\n[D]Plout po nebi');
});

test('a chord line left as text is reported as stray-chord, never silently', () => {
  const { text, issues } = importSong('Ve snu\nA\nbylo jaro\n');
  assert.equal(text, 'Ve snu\nA\nbylo jaro');
  assert.deepEqual(issues.map((i) => [i.kind, i.line]), [['stray-chord', 2]]);
});

test('clean import has no stray-chord or untransposable issues', () => {
  const { issues } = importSong('Am      F\nLala nad horou\nD\nPlout po nebi\n');
  assert.deepEqual(issues.filter((i) => i.kind === 'stray-chord' || i.kind === 'untransposable'), []);
});

test('verse number on the chord line moves to the text line, chords are converted', () => {
  const { text, issues } = importSong('3. Am      G\n   Lala nad horou\n');
  assert.match(text, /\[Ami\]Lala nad\[G\] horou/);
  assert.equal(text.startsWith('{sov}'), true);
  assert.deepEqual(issues.filter((i) => i.kind === 'stray-chord'), []);
});
