import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStore } from '../public/app/store.js';
import { buildIndex, search } from '../public/app/search.js';

const store = buildStore({
  songs: [
    { id: 's1', title: 'Anděl', authors: ['a1'], tags: [] },
    { id: 's2', title: 'Zimní cesta', authors: ['a2'], tags: [] },
    { id: 's3', title: 'Pod lampou', authors: ['a1'], tags: [] },
    { id: 's4', title: 'Cesta domů', authors: [], tags: [] },
  ],
  authors: [
    { id: 'a1', name: 'Karel Kryl', sort: 'Kryl Karel', aliases: ['Kája'] },
    { id: 'a2', name: 'Jan Anděl', sort: 'Anděl Jan' },
  ],
  playlists: [],
  tags: [],
});
const texts = new Map([
  ['s1', '{title: Anděl}\n{sov}\n[Ami]Zpívej pro [G]slunce\n{eov}\n{comment: Refrén}\nvelká louka'],
  ['s2', '[C]Sníh padá\n[F]chodník'],
  ['s3', '[Ami]nic [Dmi]tu není'],
  ['s4', 'Zimní vítr (ahoj) [x]'],
]);
const ids = r => r.map(s => s.id);

test('diacritics-insensitive both ways', () => {
  const idx = buildIndex(store);
  assert.ok(ids(search(idx, 'andel')).includes('s1'));
  assert.ok(ids(search(idx, 'ANDĚL')).includes('s1'));
  assert.deepEqual(ids(search(idx, 'zimni')), ['s2']);
  assert.deepEqual(ids(search(idx, 'ZIMNÍ')), ['s2']);
});

test('single char allowed', () => {
  assert.ok(search(buildIndex(store), 'k').length > 0);
});

test('empty query returns all in input order', () => {
  const idx = buildIndex(store);
  assert.deepEqual(ids(search(idx, '')), ['s1', 's2', 's3', 's4']);
  assert.deepEqual(ids(search(idx, '   ')), ['s1', 's2', 's3', 's4']);
});

test('author name and alias match', () => {
  const idx = buildIndex(store);
  assert.deepEqual(ids(search(idx, 'kryl')), ['s1', 's3']);
  assert.deepEqual(ids(search(idx, 'kaja')), ['s1', 's3']);
});

test('AND of words across title/author', () => {
  const idx = buildIndex(store);
  assert.deepEqual(ids(search(idx, 'kryl lampou')), ['s3']);
  assert.deepEqual(ids(search(idx, 'lampou kryl')), ['s3']);
  assert.deepEqual(ids(search(idx, 'kryl neexistuje')), []);
});

test('without texts, lyrics are not matched; with texts they are', () => {
  assert.deepEqual(ids(search(buildIndex(store), 'louka')), []);
  assert.deepEqual(ids(search(buildIndex(store, new Map()), 'louka')), []);
  assert.deepEqual(ids(search(buildIndex(store, texts), 'louka')), ['s1']);
  assert.deepEqual(ids(search(buildIndex(store, texts), 'snih pada')), ['s2']);
});

test('comment text is searchable, directives and chords are not', () => {
  const idx = buildIndex(store, texts);
  assert.deepEqual(ids(search(idx, 'refren')), ['s1']);
  assert.deepEqual(ids(search(idx, 'sov')), []);
  assert.deepEqual(ids(search(idx, 'eov')), []);
  assert.deepEqual(ids(search(idx, 'ami')), []);
  assert.deepEqual(ids(search(idx, 'dmi')), []);
  assert.deepEqual(ids(search(idx, 'slunce')), ['s1']);
});

test('regex metacharacters are literal', () => {
  const idx = buildIndex(store, texts);
  for (const q of ['(', '[', '.*', '\\', '*', '+', '?', '$', '^', '(ahoj', '[x']) {
    assert.doesNotThrow(() => search(idx, q), q);
  }
  assert.deepEqual(ids(search(idx, '.*')), []);
  assert.deepEqual(ids(search(idx, '[')), []);
  assert.deepEqual(ids(search(idx, '(ahoj)')), ['s4']);
});

test('ranking: title before author before text-only', () => {
  const idx = buildIndex(store, texts);
  assert.deepEqual(ids(search(idx, 'cesta')), ['s4', 's2']);
  assert.deepEqual(ids(search(idx, 'andel')), ['s1', 's2']);
  assert.deepEqual(ids(search(idx, 'zimni')), ['s2', 's4']);
});

test('title-match ranks before text-only match regardless of input order', () => {
  const st = buildStore({
    songs: [
      { id: 'x1', title: 'Něco jiného', authors: [], tags: [] },
      { id: 'x2', title: 'Louka', authors: [], tags: [] },
    ],
    authors: [], playlists: [], tags: [],
  });
  const idx = buildIndex(st, new Map([['x1', 'zpívá o louka']]));
  assert.deepEqual(ids(search(idx, 'louka')), ['x2', 'x1']);
});

test('ties sorted by Czech title order', () => {
  const st = buildStore({
    songs: [
      { id: 'a', title: 'Chata x', authors: [], tags: [] },
      { id: 'b', title: 'Dům x', authors: [], tags: [] },
      { id: 'c', title: 'Čech x', authors: [], tags: [] },
    ],
    authors: [], playlists: [], tags: [],
  });
  assert.deepEqual(ids(search(buildIndex(st), 'x')), ['c', 'b', 'a']);
});
