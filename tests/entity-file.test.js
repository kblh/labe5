import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEntity, serializeEntity, loadAll, TYPES, DIRS } from '../scripts/lib/entity-file.js';

test('TYPES and DIRS', () => {
  assert.deepEqual(TYPES, ['song', 'author', 'playlist', 'tag']);
  assert.deepEqual(DIRS, { song: 'songs', author: 'authors', playlist: 'playlists', tag: 'tags' });
});

test('round-trip with fixed key order', () => {
  const e = {
    type: 'song', id: 'boty',
    fields: { text: 'x', tags: ['tramp'], title: 'Boty', authors: ['jarek-nohavica'], key: 'Am', capo: 2 },
    body: '[Am]Text\n',
  };
  const s = serializeEntity(e);
  assert.ok(s.indexOf('title:') < s.indexOf('authors:'));
  assert.ok(s.indexOf('authors:') < s.indexOf('key:'));
  assert.ok(s.indexOf('key:') < s.indexOf('tags:'));
  const back = parseEntity('song', 'boty', s);
  assert.deepEqual(back, { ...e, fields: { title: 'Boty', authors: ['jarek-nohavica'], key: 'Am', capo: 2, tags: ['tramp'], text: 'x' } });
});

test('--- inside a value does not truncate frontmatter; empty frontmatter parses', () => {
  const e = { type: 'song', id: 'ona', fields: { title: 'Ona --- on', key: 'Am' }, body: 'text\n---\nvic\n' };
  assert.deepEqual(parseEntity('song', 'ona', serializeEntity(e)), e);
  assert.deepEqual(parseEntity('song', 'ona', '---\ntitle: Ona --- on\n---\nb\n').fields, { title: 'Ona --- on' });
  assert.deepEqual(parseEntity('song', 'x', '---\n---\nb\n'), { type: 'song', id: 'x', fields: {}, body: 'b\n' });
});

test('parseEntity throws without frontmatter', () => {
  assert.throws(() => parseEntity('song', 'x', 'no fm'), /missing frontmatter/);
});

test('loadAll reads only DIRS, ignores songs-src and Clippings', () => {
  const d = mkdtempSync(join(tmpdir(), 'labe5-'));
  for (const sub of ['songs', 'authors', 'songs-src', 'Clippings']) mkdirSync(join(d, sub));
  writeFileSync(join(d, 'songs', 'a.md'), '---\ntitle: A\n---\nbody\n');
  writeFileSync(join(d, 'authors', 'b.md'), '---\nname: B\n---\n');
  writeFileSync(join(d, 'songs-src', 'c.md'), '---\ntitle: C\n---\n');
  writeFileSync(join(d, 'Clippings', 'd.md'), '---\ntitle: D\n---\n');
  const all = loadAll(d);
  assert.deepEqual(all.map((e) => `${e.type}/${e.id}`), ['song/a', 'author/b']);
  assert.equal(all[0].body, 'body\n');
});
