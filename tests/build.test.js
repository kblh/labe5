import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { deriveKey, encryptWith, toB64 } from '../public/app/crypto.js';
import { validate } from '../scripts/lib/validate.js';
import { buildData } from '../scripts/lib/build-data.js';
import { build } from '../scripts/build.js';
import { readSalt } from '../scripts/lib/keys.js';

const SALT = new Uint8Array(16).fill(3);
const SECRET = 'Zlatozelenyplamen';
let blob;
before(async () => {
  blob = await encryptWith(await deriveKey('0-1-2-5-8', SALT), 'text');
});

const song = (id, fields = {}) => ({ type: 'song', id, fields: { title: 'T', text: blob, ...fields }, body: '' });
const author = (id, fields = {}) => ({ type: 'author', id, fields: { name: id, ...fields }, body: '' });
const playlist = (id, fields = {}) => ({ type: 'playlist', id, fields: { name: id, songs: [], ...fields }, body: '' });
const tag = (id, fields = {}) => ({ type: 'tag', id, fields: { name: id, ...fields }, body: '' });

function fixture(files, { salt = toB64(SALT) + '\n' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'build-'));
  if (salt !== null) files = { '_meta/salt': salt, ...files };
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(join(dir, rel, '..'), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  return dir;
}
const songMd = (title, extra = '') => `---\ntitle: ${title}\n${extra}text: ${blob}\n---\n`;

test('valid set has no errors', () => {
  const e = [song('a', { authors: ['x'], tags: ['t'] }), author('x'), tag('t'), playlist('p', { songs: ['a'] })];
  assert.deepEqual(validate(e), []);
});

test('missing author names the song', () => {
  const errs = validate([song('anděl', { authors: ['nikdo'] })]);
  assert.equal(errs.length, 1);
  assert.match(errs[0], /^songs\/anděl\.md: /);
  assert.match(errs[0], /nikdo/);
});

test('unknown tag, missing playlist song, missing names', () => {
  assert.match(validate([song('a', { tags: ['zzz'] })])[0], /songs\/a\.md.*zzz/);
  assert.match(validate([playlist('p', { songs: ['nope'] })])[0], /playlists\/p\.md.*nope/);
  assert.match(validate([song('a', { title: undefined })])[0], /songs\/a\.md.*title/);
  assert.match(validate([author('x', { name: undefined })])[0], /authors\/x\.md.*name/);
  assert.match(validate([playlist('p', { name: undefined })])[0], /playlists\/p\.md.*name/);
  assert.match(validate([tag('t', { name: undefined })])[0], /tags\/t\.md.*name/);
});

test('key: parsable chord ok, unparsable key is an error naming the song', () => {
  assert.deepEqual(validate([song('a', { key: 'Ami' }), song('b', { key: 'C#mi' })]), []);
  const errs = validate([song('c', { key: 'nejaky text' })]);
  assert.equal(errs.length, 1);
  assert.match(errs[0], /^songs\/c\.md: .*key/);
});

test('non-blob or missing text is an error', () => {
  assert.match(validate([song('a', { text: 'plain lyrics' })])[0], /songs\/a\.md.*text/);
  assert.match(validate([song('a', { text: undefined })])[0], /songs\/a\.md.*text/);
});

test('duplicate id within a type, and playlist duplicate songs', () => {
  assert.match(validate([song('a'), song('a')])[0], /songs\/a\.md.*duplicate/i);
  const errs = validate([song('a'), playlist('p', { songs: ['a', 'a'] })]);
  assert.match(errs[0], /playlists\/p\.md.*duplicate/i);
});

test('duplicate alias across authors (diacritics-insensitive) and alias equal to name', () => {
  const e1 = [author('a', { aliases: ['Čapek'] }), author('b', { aliases: ['capek'] })];
  assert.match(validate(e1)[0], /authors\/b\.md.*alias/i);
  const e2 = [author('a', { name: 'Karel' }), author('b', { aliases: ['KAREL'] })];
  assert.match(validate(e2)[0], /authors\/b\.md.*alias/i);
});

test('transpose and capo ranges', () => {
  assert.deepEqual(validate([song('a', { transpose: -11, capo: 12 })]), []);
  assert.match(validate([song('a', { transpose: 12 })])[0], /transpose/);
  assert.match(validate([song('a', { transpose: 1.5 })])[0], /transpose/);
  assert.match(validate([song('a', { capo: 13 })])[0], /capo/);
  assert.match(validate([song('a', { capo: -1 })])[0], /capo/);
});

test('buildData shape, defaults, omitted optionals', () => {
  const d = buildData([song('a'), author('x', { name: 'Xy' }), tag('t'), playlist('p', { songs: ['a'] })], { salt: 'SALT' });
  assert.equal(d.meta.salt, 'SALT');
  assert.match(d.meta.hash, /^[0-9a-f]{16}$/);
  assert.deepEqual(d.songs[0], { id: 'a', title: 'T', authors: [], tags: [], text: blob });
  assert.deepEqual(d.authors[0], { id: 'x', name: 'Xy', sort: 'Xy', aliases: [] });
  assert.deepEqual(d.playlists[0], { id: 'p', name: 'p', songs: ['a'] });
  assert.deepEqual(d.tags[0], { id: 't', name: 't' });
  assert.ok(!JSON.stringify(d).includes('null'));
});

test('buildData keeps optional fields when set; sorts by id, keeps playlist order', () => {
  const d = buildData(
    [song('b', { key: 'C', capo: 2, transpose: -1, source: 's', youtube: 'y' }), song('a'), playlist('p', { songs: ['b', 'a'] }), author('x', { sort: 'S' })],
    { salt: 'S' },
  );
  assert.deepEqual(d.songs.map((s) => s.id), ['a', 'b']);
  assert.deepEqual(d.songs[1], { id: 'b', title: 'T', authors: [], tags: [], key: 'C', capo: 2, transpose: -1, source: 's', youtube: 'y', text: blob });
  assert.deepEqual(d.playlists[0].songs, ['b', 'a']);
  assert.equal(d.authors[0].sort, 'S');
});

test('meta.hash stable for same input, differs on change', () => {
  const h = (title) => buildData([song('a', { title })], { salt: 'S' }).meta.hash;
  assert.equal(h('One'), h('One'));
  assert.notEqual(h('One'), h('Two'));
});

test('build writes data.json, never reads songs-src', () => {
  const dir = fixture({ 'songs/a.md': songMd('A'), 'songs-src/a.md': `---\ntitle: A\n---\n\n${SECRET}\n`, 'Clippings/c.md': SECRET });
  const out = join(dir, 'out', 'data.json');
  const res = build({ dataDir: dir, out });
  assert.equal(res.ok, true);
  const txt = readFileSync(out, 'utf8');
  assert.ok(!txt.includes(SECRET));
  assert.ok(txt.endsWith('}\n'));
  assert.equal(JSON.parse(txt).songs.length, 1);
});

test('CLI exits 1 on error, prints to stderr, writes no output', () => {
  const dir = fixture({ 'songs/a.md': songMd('A', 'authors: [ghost]\n') });
  const out = join(dir, 'data.json');
  const r = spawnSync(process.execPath, ['scripts/build.js', dir, out], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /songs\/a\.md.*ghost/);
  assert.ok(!existsSync(out));
});

test('CLI success prints summary', () => {
  const dir = fixture({ 'songs/a.md': songMd('A') });
  const out = join(dir, 'data.json');
  const r = spawnSync(process.execPath, ['scripts/build.js', dir, out], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /built .*data\.json: 1 songs, 0 authors, 0 playlists/);
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).meta.salt, toB64(SALT));
});

test('missing salt: CLI exits 1, no output, no salt created', () => {
  const dir = fixture({ 'songs/a.md': songMd('A') }, { salt: null });
  const out = join(dir, 'data.json');
  const r = spawnSync(process.execPath, ['scripts/build.js', dir, out], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /salt missing/);
  assert.ok(!existsSync(out));
  assert.ok(!existsSync(join(dir, '_meta', 'salt')));
  assert.ok(!existsSync(join(dir, '_meta')));
});

test('corrupt or short salt: build fails without output', () => {
  for (const bad of ['AAAA\n', '***\n', '']) {
    const dir = fixture({ 'songs/a.md': songMd('A') }, { salt: bad });
    const out = join(dir, 'data.json');
    const res = build({ dataDir: dir, out });
    assert.equal(res.ok, false);
    assert.match(res.errors[0], /corrupt/);
    assert.ok(!existsSync(out));
  }
});

test('readSalt reads 16 bytes and never creates', () => {
  assert.deepEqual(readSalt(fixture({})), SALT);
  const empty = mkdtempSync(join(tmpdir(), 'build-'));
  assert.throws(() => readSalt(empty), /missing/);
  assert.ok(!existsSync(join(empty, '_meta')));
});
