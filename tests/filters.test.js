import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStore } from '../public/app/store.js';
import { collator, firstLetter, availableLetters, byLetter, sortSongs, groupSongs, surnameFirst } from '../public/app/filters.js';

const S = (id, title, authors = []) => ({ id, title, authors, tags: [] });

test('collator: runtime has cs locale data', () => {
  assert.equal(Intl.Collator.supportedLocalesOf(['cs']).length, 1, 'cs locale missing in ICU');
  assert.equal(collator.resolvedOptions().locale, 'cs');
  const sorted = ['Ch', 'I', 'H', 'Z', 'Ž', 'Č', 'C', 'D', 'Š', 'S', 'Ř', 'R'].sort(collator.compare);
  assert.deepEqual(sorted, ['C', 'Č', 'D', 'H', 'Ch', 'I', 'R', 'Ř', 'S', 'Š', 'Z', 'Ž']);
});

test('firstLetter', () => {
  assert.equal(firstLetter('Chvíle'), 'Ch');
  assert.equal(firstLetter('chodník'), 'Ch');
  assert.equal(firstLetter('Čechomor'), 'Č');
  assert.equal(firstLetter('Šárka'), 'Š');
  assert.equal(firstLetter('Řeka'), 'Ř');
  assert.equal(firstLetter('Žába'), 'Ž');
  assert.equal(firstLetter('Ďábel'), 'Ď');
  assert.equal(firstLetter('1000 mil'), '#');
  assert.equal(firstLetter('ábel'), 'A');
  assert.equal(firstLetter('Éra'), 'E');
  assert.equal(firstLetter('Ěž'), 'E');
  assert.equal(firstLetter('Údolí'), 'U');
  assert.equal(firstLetter('Ůh'), 'U');
  assert.equal(firstLetter('Ýn'), 'Y');
  assert.equal(firstLetter('„Anděl“'), 'A');
  assert.equal(firstLetter('(Ahoj)'), 'A');
  assert.equal(firstLetter('¿Qué'), 'Q');
  assert.equal(firstLetter('  "1 2"'), '#');
  assert.equal(firstLetter(''), '#');
  assert.equal(firstLetter(null), '#');
  assert.equal(firstLetter('???'), '#');
});

test('availableLetters in Czech order, # last', () => {
  const titles = ['Žába', '1', 'Zima', 'Šíp', 'Sníh', 'Ráj', 'Řeka', 'Ivan', 'Chata', 'Hola', 'Dům', 'Čech', 'Cizinec', 'Beta', 'Alfa'];
  const songs = titles.map((t, i) => S('s' + i, t));
  assert.deepEqual(availableLetters(songs), ['A', 'B', 'C', 'Č', 'D', 'H', 'Ch', 'I', 'R', 'Ř', 'S', 'Š', 'Z', 'Ž', '#']);
  assert.deepEqual(availableLetters([]), []);
});

test('byLetter keeps order, null = all', () => {
  const songs = [S('1', 'Beta'), S('2', 'Alfa'), S('3', 'Bob')];
  assert.deepEqual(byLetter(songs, 'B').map(s => s.id), ['1', '3']);
  assert.deepEqual(byLetter(songs, null).map(s => s.id), ['1', '2', '3']);
  assert.notEqual(byLetter(songs, null), songs);
});

test('sortSongs: Czech order, new array, stable', () => {
  const songs = [S('1', 'Chata'), S('2', 'Čechomor'), S('3', 'Cizinec'), S('4', 'Dům'), S('5', 'Cizinec')];
  const copy = [...songs];
  const sorted = sortSongs(songs);
  assert.deepEqual(sorted.map(s => s.id), ['3', '5', '2', '4', '1']);
  assert.deepEqual(songs, copy);
  assert.notEqual(sorted, songs);
});

const store = buildStore({
  songs: [S('s1', 'Beta', ['a1']), S('s2', 'Alfa', ['a1', 'a2']), S('s3', 'Gama', []), S('s4', 'Delta', ['a2'])],
  authors: [
    { id: 'a1', name: 'Zdeněk', sort: 'Zdeněk' },
    { id: 'a2', name: 'Ctirad', sort: 'Ctirad' },
  ],
  playlists: [
    { id: 'p1', name: 'P1', songs: ['s4', 's2'] },
    { id: 'p2', name: 'P2', songs: ['s2', 's9'] },
    { id: 'p3', name: 'P3', songs: ['s3'] },
  ],
  tags: [],
});

test('groupSongs title', () => {
  const g = groupSongs(store, store.songs, 'title');
  assert.deepEqual(g.map(x => x.label), ['A', 'B', 'D', 'G']);
  assert.deepEqual(g.map(x => x.key), ['A', 'B', 'D', 'G']);
  assert.deepEqual(groupSongs(store, [], 'title'), []);
});

test('groupSongs author', () => {
  const input = [...store.songs];
  const g = groupSongs(store, store.songs, 'author');
  assert.deepEqual(g.map(x => x.key), ['a2', 'a1', '_none']);
  assert.deepEqual(g.map(x => x.label), ['Ctirad', 'Zdeněk', 'Bez autora']);
  assert.deepEqual(g[0].songs.map(s => s.id), ['s2', 's4']);
  assert.deepEqual(g[1].songs.map(s => s.id), ['s2', 's1']);
  assert.deepEqual(g[2].songs.map(s => s.id), ['s3']);
  assert.equal(g.flatMap(x => x.songs).filter(s => s.id === 's2').length, 2);
  assert.deepEqual(store.songs, input);
  assert.deepEqual(groupSongs(store, [], 'author'), []);
});

test('groupSongs playlist', () => {
  const g = groupSongs(store, store.songs, 'playlist');
  assert.deepEqual(g.map(x => x.key), ['p1', 'p2', 'p3', '_none']);
  assert.deepEqual(g[0].songs.map(s => s.id), ['s4', 's2']);
  assert.deepEqual(g[1].songs.map(s => s.id), ['s2']);
  assert.deepEqual(g[3].songs.map(s => s.id), ['s1']);
  assert.equal(g[3].label, 'Bez playlistu');
  const g2 = groupSongs(store, [store.song('s1'), store.song('s2')], 'playlist');
  assert.deepEqual(g2.map(x => x.key), ['p1', 'p2', '_none']);
  assert.deepEqual(g2[0].songs.map(s => s.id), ['s2']);
  assert.deepEqual(groupSongs(store, [], 'playlist'), []);
});

test('surnameFirst', () => {
  assert.equal(surnameFirst('Pavel Bobek', 'Bobek Pavel'), 'Bobek, Pavel');
  assert.equal(surnameFirst('Jan Werich Starší', 'Werich Starší Jan'), 'Werich Starší, Jan');
  assert.equal(surnameFirst('Karel Kryl', 'Karel Kryl'), 'Karel Kryl');
  assert.equal(surnameFirst('Wanastowi Vjecy', 'Wanastowi Vjecy'), 'Wanastowi Vjecy');
  assert.equal(surnameFirst('Zdeněk', 'Zdeněk'), 'Zdeněk');
  assert.equal(surnameFirst('Karel Kryl', undefined), 'Karel Kryl');
});
