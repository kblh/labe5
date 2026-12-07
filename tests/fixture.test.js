import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseSong } from '../public/app/chord/chordpro.js';
import { songViewModel } from '../public/app/views/song-model.js';

const path = fileURLToPath(new URL('../public/dev/fixture.json', import.meta.url));
const load = () => JSON.parse(readFileSync(path, 'utf8'));

test('fixture.json is what make-fixture.mjs generates', () => {
  const before = readFileSync(path, 'utf8');
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/make-fixture.mjs', import.meta.url))]);
  assert.equal(readFileSync(path, 'utf8'), before);
});

test('every fixture song parses and its view model has no error', () => {
  const { songs } = load();
  assert.equal(songs.length, 10);
  for (const song of songs) {
    assert.doesNotThrow(() => parseSong(song.text), song.id);
    for (const transpose of [0, -1, 1, song.transpose ?? 0]) {
      assert.equal(songViewModel({ song, text: song.text, transpose }).error, undefined, `${song.id} ${transpose}`);
    }
  }
});

test('fixture has variety: sections, H chord, song-level transpose, Ch and Č titles', () => {
  const { songs } = load();
  const sections = songs.flatMap((s) => parseSong(s.text).sections.map((x) => x.type));
  assert.ok(sections.includes('verse') && sections.includes('chorus'));
  assert.ok(songs.some((s) => /\[H[^\]]*\]/.test(s.text)));
  assert.ok(songs.some((s) => Number.isInteger(s.transpose) && s.transpose !== 0));
  assert.ok(songs.some((s) => /^Ch/.test(s.title)) && songs.some((s) => /^Č/.test(s.title)));
});
