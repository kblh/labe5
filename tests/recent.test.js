import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recentSongIds } from '../scripts/lib/recent.js';
import { buildStore } from '../public/app/store.js';

const log = 'labe5-data/songs/c.md\nlabe5-data/songs/b.md\n\nlabe5-data/songs/gone.md\nlabe5-data/authors/x.md\nlabe5-data/songs/a.md\n';

test('newest first, only known songs, limited', () => {
  const git = () => log;
  assert.deepEqual(recentSongIds('labe5-data', new Set(['a', 'b', 'c']), { git }), ['c', 'b', 'a']);
  assert.deepEqual(recentSongIds('labe5-data', new Set(['a', 'b', 'c']), { git, limit: 2 }), ['c', 'b']);
});

test('no git history -> empty', () => {
  assert.deepEqual(recentSongIds('d', new Set(['a']), { git: () => { throw new Error('no git'); } }), []);
});

test('store.recentSongs skips unknown ids and tolerates missing field', () => {
  const songs = [{ id: 'a' }, { id: 'b' }];
  assert.deepEqual(buildStore({ songs, recent: ['b', 'zzz'] }).recentSongs(), [{ id: 'b' }]);
  assert.deepEqual(buildStore({ songs }).recentSongs(), []);
});
