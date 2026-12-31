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
