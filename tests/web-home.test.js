import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildStore } from '../public/app/store.js';
import { homeModel } from '../public/app/views/home-model.js';

const store = buildStore({
  songs: [
    { id: 's1', title: 'Anděl', authors: ['a1'], tags: [] },
    { id: 's2', title: 'Chodník', authors: ['a2'], tags: [] },
    { id: 's3', title: 'Chata', authors: ['a1'], tags: [] },
    { id: 's4', title: 'Cesta domů', authors: [], tags: [] },
    { id: 's5', title: 'Zimní cesta', authors: ['a2'], tags: [] },
    { id: 's6', title: 'Cestou necestou', authors: ['a1'], tags: [] },
  ],
  authors: [
    { id: 'a1', name: 'Karel Kryl', sort: 'Kryl Karel' },
    { id: 'a2', name: 'Jan Anděl', sort: 'Anděl Jan' },
  ],
  playlists: [{ id: 'p1', name: 'Ohně', songs: ['s5', 's1'] }],
  tags: [],
});
const ids = songs => songs.map(s => s.id);
const gids = m => m.groups.map(g => ids(g.songs));

test('default: title mode groups by letter, total = shown', () => {
  const m = homeModel({ store, query: {} });
  assert.equal(m.mode, 'title');
  assert.equal(m.letter, null);
  assert.equal(m.q, '');
  assert.deepEqual(m.groups.map(g => g.key), ['A', 'C', 'Ch', 'Z']);
  assert.equal(m.total, 6);
  assert.equal(m.shown, 6);
});

test('l=Ch shows only Ch titles and flags active letter', () => {
  const m = homeModel({ store, query: { l: 'Ch' } });
  assert.equal(m.letter, 'Ch');
  assert.deepEqual(gids(m), [['s3', 's2']]);
  assert.deepEqual(m.letters.filter(l => l.active).map(l => l.letter), ['Ch']);
  assert.equal(m.shown, 2);
});

test('q and l combine', () => {
  const m = homeModel({ store, query: { q: 'cesta', l: 'Z' } });
  assert.deepEqual(ids(m.groups[0].songs), ['s5']);
  assert.equal(m.shown, 1);
});

test('letters list is complete; empties marked available:false', () => {
  const m = homeModel({ store, query: { q: 'zimni' } });
  assert.deepEqual(m.letters.map(l => l.letter), ['A', 'C', 'Ch', 'Z']);
  assert.deepEqual(m.letters.filter(l => l.available).map(l => l.letter), ['Z']);
});

test('g=author groups by author, g=playlist by playlist', () => {
  const a = homeModel({ store, query: { g: 'author' } });
  assert.equal(a.mode, 'author');
  assert.deepEqual(a.groups.map(g => g.key), ['a2', 'a1', '_none']);
  const p = homeModel({ store, query: { g: 'playlist' } });
  assert.equal(p.mode, 'playlist');
  assert.deepEqual(p.groups.map(g => g.key), ['p1', '_none']);
  assert.deepEqual(ids(p.groups[0].songs), ['s5', 's1']);
});

test('invalid g and l are ignored', () => {
  const m = homeModel({ store, query: { g: 'bogus', l: 'Q' } });
  assert.equal(m.mode, 'title');
  assert.equal(m.letter, null);
  assert.equal(m.shown, 6);
  assert.ok(m.letters.every(l => !l.active));
});

test('searching in title mode: one Výsledky group in rank order', () => {
  const m = homeModel({ store, query: { q: 'cesta' } });
  assert.equal(m.groups.length, 1);
  assert.equal(m.groups[0].key, '_results');
  assert.equal(m.groups[0].label, 'Výsledky');
  // title-prefix matches first (Cesta domů), then word-prefix (Zimní cesta)
  assert.deepEqual(ids(m.groups[0].songs).slice(0, 2), ['s4', 's5']);
});

test('searching with g=author keeps groups', () => {
  const m = homeModel({ store, query: { q: 'cest', g: 'author' } });
  const kryl = m.groups.find(g => g.key === 'a1');
  assert.deepEqual(ids(kryl.songs), ['s6']);
});

test('rank order inside author group follows search rank', () => {
  const s = buildStore({
    songs: [
      { id: 'x1', title: 'Pozdní cesta', authors: ['a'] },
      { id: 'x2', title: 'Cesta první', authors: ['a'] },
    ],
    authors: [{ id: 'a', name: 'A' }], playlists: [], tags: [],
  });
  const m = homeModel({ store: s, query: { q: 'cesta', g: 'author' } });
  assert.deepEqual(ids(m.groups[0].songs), ['x2', 'x1']);
});

test('empty result: groups [], shown 0, total all', () => {
  const m = homeModel({ store, query: { q: 'zzzzqqq' } });
  assert.deepEqual(m.groups, []);
  assert.equal(m.shown, 0);
  assert.equal(m.total, 6);
  assert.equal(m.letters.length, 4);
  assert.ok(m.letters.every(l => !l.available));
});

test('lyric word found only with texts', () => {
  const texts = new Map([['s1', '[C]neobvyklyslovo tady']]);
  assert.equal(homeModel({ store, query: { q: 'neobvyklyslovo' } }).shown, 0);
  assert.equal(homeModel({ store, query: { q: 'neobvyklyslovo' }, texts: null }).shown, 0);
  const m = homeModel({ store, query: { q: 'neobvyklyslovo' }, texts });
  assert.deepEqual(ids(m.groups[0].songs), ['s1']);
});

test('XSS-ish query stays plain text in the model', () => {
  const q = '<img src=x onerror=alert(1)>';
  const m = homeModel({ store, query: { q } });
  assert.equal(m.q, q);
  assert.equal(m.shown, 0);
});

test('l valid for the full set but absent from results: pinned semantics', () => {
  const m = homeModel({ store, query: { q: 'zimni', l: 'A' } });
  assert.equal(m.letter, 'A');
  assert.deepEqual(m.letters.map(l => l.letter), ['A', 'C', 'Ch', 'Z']);
  assert.deepEqual(m.letters.find(l => l.active), { letter: 'A', active: true, available: false });
  assert.deepEqual(m.groups, []);
  assert.equal(m.shown, 0);
  assert.equal(m.total, 6);
});

test('views and ui never use HTML-string injection', () => {
  const root = new URL('../public/app/', import.meta.url);
  const files = [];
  for (const dir of ['views', 'ui']) {
    for (const f of readdirSync(new URL(`${dir}/`, root))) if (f.endsWith('.js')) files.push(new URL(`${dir}/${f}`, root));
  }
  assert.ok(files.length >= 3);
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    assert.doesNotMatch(src, /innerHTML|insertAdjacentHTML|outerHTML/, f.pathname);
  }
});
