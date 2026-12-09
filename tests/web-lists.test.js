import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStore } from '../public/app/store.js';
import { displayName, groupByInitial, authorsModel, authorModel, playlistsModel, playlistModel, tagsModel, tagModel } from '../public/app/views/lists-model.js';

const store = buildStore({
  songs: [
    { id: 's1', title: 'Anděl', authors: ['a1'], tags: ['t1'] },
    { id: 's2', title: 'Chodník', authors: ['a2', 'a3'], tags: ['t1'] },
    { id: 's3', title: 'Bára', authors: ['a1'], tags: [] },
  ],
  authors: [
    { id: 'a1', name: 'Karel Kryl', sort: 'Kryl Karel' },
    { id: 'a2', name: 'Jan Anděl', sort: 'Anděl Jan' },
    { id: 'a3', name: 'Čeněk Čech', sort: 'Čech Čeněk' },
    { id: 'a4', name: 'Hana Hrach', sort: 'Hrach Hana' },
  ],
  playlists: [
    { id: 'p1', name: 'Ohně', songs: ['s2', 's1', 'ghost', 's3'] },
    { id: 'p0', name: 'Prázdný', songs: [] },
  ],
  tags: [{ id: 't2', name: 'Zimní' }, { id: 't1', name: 'Čajové' }, { id: 't3', name: 'Ahoj' }],
});

test('authorsModel sorts by sort key in Czech collation (Č after C, before H)', () => {
  const m = authorsModel(store);
  assert.deepEqual(m.map(x => x.id), ['a2', 'a3', 'a4', 'a1']);
  assert.deepEqual(m.map(x => x.count), [1, 1, 0, 2]);
});

test('authorModel: songs of author; unknown -> null', () => {
  const m = authorModel(store, 'a1');
  assert.equal(m.author.id, 'a1');
  assert.deepEqual(m.songs.map(s => s.id), ['s1', 's3']);
  assert.equal(authorModel(store, 'nope'), null);
});

test('playlistModel keeps playlist order and skips missing songs', () => {
  const m = playlistModel(store, 'p1');
  assert.deepEqual(m.songs.map(s => s.id), ['s2', 's1', 's3']);
  assert.equal(playlistModel(store, 'nope'), null);
  assert.deepEqual(playlistModel(store, 'p0').songs, []);
});

test('playlistsModel / tagsModel sorted by name with counts', () => {
  assert.deepEqual(playlistsModel(store).map(x => [x.id, x.count]), [['p1', 3], ['p0', 0]]);
  assert.deepEqual(tagsModel(store).map(x => [x.id, x.count]), [['t3', 0], ['t1', 2], ['t2', 0]]);
});

test('tagModel: songs sorted by title; unknown -> null', () => {
  const m = tagModel(store, 't1');
  assert.deepEqual(m.songs.map(s => s.id), ['s1', 's2']);
  assert.equal(tagModel(store, 'x'), null);
});

test('displayName: person -> "Příjmení, Jméno"; band and missing sort unchanged', () => {
  assert.equal(displayName('Pavel Bobek', 'Bobek Pavel'), 'Bobek, Pavel');
  assert.equal(displayName('Pink Floyd', 'Pink Floyd'), 'Pink Floyd');
  assert.equal(displayName('Animals', undefined), 'Animals');
});

test('groupByInitial groups sorted items by first letter, keeping order', () => {
  const g = groupByInitial([{ sort: 'Adams Bryan' }, { sort: 'Animals' }, { sort: 'Černoch Karel' }, { sort: 'Chladil Milan' }]);
  assert.deepEqual(g.map(x => x.label), ['A', 'Č', 'Ch']);
  assert.equal(g[0].items.length, 2);
});
