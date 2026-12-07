import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStore, loadData } from '../public/app/store.js';
import { normalize } from '../public/app/text.js';

const data = {
  meta: {},
  songs: [
    { id: 's1', title: 'A', authors: ['a1', 'ghost'], tags: ['t1'], text: '' },
    { id: 's2', title: 'B', authors: ['a1', 'a2'], tags: [], text: '' },
    { id: 's3', title: 'C', authors: [], tags: ['t1'], text: '' },
  ],
  authors: [{ id: 'a1', name: 'One' }, { id: 'a2', name: 'Two' }],
  playlists: [{ id: 'p1', name: 'P', songs: ['s3', 's1', 'missing'] }],
  tags: [{ id: 't1', name: 'T' }],
};

test('indexing', () => {
  const st = buildStore(data);
  assert.equal(st.songs.length, 3);
  assert.equal(st.song('s2').title, 'B');
  assert.equal(st.author('a2').name, 'Two');
  assert.equal(st.playlist('p1').name, 'P');
  assert.equal(st.tag('t1').name, 'T');
});

test('missing ids', () => {
  const st = buildStore(data);
  assert.equal(st.song('x'), undefined);
  assert.equal(st.author('x'), undefined);
  assert.equal(st.playlist('x'), undefined);
  assert.equal(st.tag('x'), undefined);
  assert.deepEqual(st.songsByAuthor('x'), []);
  assert.deepEqual(st.songsOfPlaylist('x'), []);
  assert.deepEqual(st.songsOfTag('x'), []);
  assert.deepEqual(st.playlistsOf('x'), []);
});

test('relations', () => {
  const st = buildStore(data);
  assert.deepEqual(st.songsByAuthor('a1').map(s => s.id), ['s1', 's2']);
  assert.deepEqual(st.songsOfTag('t1').map(s => s.id), ['s1', 's3']);
  assert.deepEqual(st.playlistsOf('s1').map(p => p.id), ['p1']);
  assert.deepEqual(st.playlistsOf('s2'), []);
});

test('playlist order, unknown songs skipped', () => {
  assert.deepEqual(buildStore(data).songsOfPlaylist('p1').map(s => s.id), ['s3', 's1']);
});

test('authorsOf skips unknown', () => {
  const st = buildStore(data);
  assert.deepEqual(st.authorsOf(st.song('s1')).map(a => a.id), ['a1']);
  assert.deepEqual(st.authorsOf({ authors: undefined }), []);
});

test('tolerates missing collections', () => {
  const st = buildStore({ songs: [] });
  assert.deepEqual(st.songs, []);
});

test('loadData errors are readable', async () => {
  const orig = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ ok: false, status: 404, statusText: 'Not Found' });
    await assert.rejects(loadData('x.json'), /404/);
    globalThis.fetch = async () => ({ ok: true, json: async () => { throw new SyntaxError('bad'); } });
    await assert.rejects(loadData('x.json'), /JSON/);
    globalThis.fetch = async () => { throw new TypeError('offline'); };
    await assert.rejects(loadData('x.json'), /načíst/);
    globalThis.fetch = async () => ({ ok: true, json: async () => data });
    assert.equal((await loadData('x.json')).songs.length, 3);
  } finally { globalThis.fetch = orig; }
});

test('normalize', () => {
  assert.equal(normalize('  Příliš   ŽLUŤOUČKÝ\tKůň '), 'prilis zlutoucky kun');
  assert.equal(normalize(null), '');
  assert.equal(normalize(undefined), '');
  assert.equal(normalize('Ch'), 'ch');
});
