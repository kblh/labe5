import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, unlinkSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deriveKey } from '../public/app/crypto.js';
import { readSource, sealSong, sealAll, unsealAll } from '../scripts/lib/song-src.js';

const G = '0-1-2-5-8';
const SECRET = 'Zlatozelenyplamen';
const BODY = `{sov}\n[C]${SECRET} nad [G]mestem zpiva\n{eov}\n`;
const src = (fields, body) => `---\n${fields}---\n\n${body}`;
const FM = 'title: Test\nkey: C\n';

function setup(songs = { x: [FM, BODY] }) {
  const dir = mkdtempSync(join(tmpdir(), 'seal-'));
  mkdirSync(join(dir, 'songs-src'));
  for (const [id, [fm, body]] of Object.entries(songs)) writeFileSync(join(dir, 'songs-src', `${id}.md`), src(fm, body));
  return dir;
}
const sealed = (dir, id = 'x') => readFileSync(join(dir, 'songs', `${id}.md`), 'utf8');
let key;
before(async () => {
  key = await deriveKey(G, new Uint8Array(16).fill(3));
});

test('readSource returns id, fields, body', () => {
  const dir = setup();
  const s = readSource(join(dir, 'songs-src', 'x.md'));
  assert.equal(s.id, 'x');
  assert.equal(s.fields.title, 'Test');
  assert.equal(s.body, BODY);
});

test('seal writes blob without plaintext; second seal unchanged and byte-identical', async () => {
  const dir = setup();
  assert.equal(await sealSong({ dataDir: dir, id: 'x', key }), 'written');
  const a = sealed(dir);
  assert.match(a, /text: v2\./);
  assert.ok(!a.includes(SECRET) && !/mestem|zpiva|Zlato/i.test(a));
  assert.equal(await sealSong({ dataDir: dir, id: 'x', key }), 'unchanged');
  assert.equal(sealed(dir), a);
});

test('changed body or changed frontmatter -> written', async () => {
  const dir = setup();
  await sealSong({ dataDir: dir, id: 'x', key });
  const a = sealed(dir);
  writeFileSync(join(dir, 'songs-src', 'x.md'), src(FM, BODY + '[D]dalsi\n'));
  assert.equal(await sealSong({ dataDir: dir, id: 'x', key }), 'written');
  assert.notEqual(a, sealed(dir));
  // frontmatter only
  assert.equal(await sealSong({ dataDir: dir, id: 'x', key }), 'unchanged');
  writeFileSync(join(dir, 'songs-src', 'x.md'), src('title: Test\nkey: D\n', BODY + '[D]dalsi\n'));
  assert.equal(await sealSong({ dataDir: dir, id: 'x', key }), 'written');
  assert.match(sealed(dir), /key: D/);
});

test('trailing newline change counts as a change', async () => {
  const dir = setup();
  await sealSong({ dataDir: dir, id: 'x', key });
  writeFileSync(join(dir, 'songs-src', 'x.md'), src(FM, BODY + '\n'));
  assert.equal(await sealSong({ dataDir: dir, id: 'x', key }), 'written');
});

test('sealAll then unseal restores source after deleting songs-src', async () => {
  const dir = setup({ x: [FM, BODY], y: ['title: Y\n', '[Ami]jina\n'] });
  const r = await sealAll(dir, G);
  assert.deepEqual([r.written, r.unchanged, r.orphans], [2, 0, []]);
  const r2 = await sealAll(dir, G);
  assert.deepEqual([r2.written, r2.unchanged], [0, 2]);
  const orig = { x: readSource(join(dir, 'songs-src', 'x.md')), y: readSource(join(dir, 'songs-src', 'y.md')) };
  rmSync(join(dir, 'songs-src'), { recursive: true });
  assert.equal(await unsealAll(dir, G), 2);
  assert.deepEqual(readSource(join(dir, 'songs-src', 'x.md')), orig.x);
  assert.deepEqual(readSource(join(dir, 'songs-src', 'y.md')), orig.y);
});

test('invalid chord: error names file and line, nothing written for any song', async () => {
  const dir = setup({ a: [FM, BODY], b: ['title: B\n', 'ok [C]line\nbad [Hx]chord\n'] });
  await assert.rejects(sealAll(dir, G), (e) => e.message.includes('songs-src/b.md') && /line 2/.test(e.message));
  assert.ok(!existsSync(join(dir, 'songs')) || readdirSync(join(dir, 'songs')).length === 0);
  await assert.rejects(sealSong({ dataDir: dir, id: 'b', key }), /songs-src\/b\.md.*line 2/);
});

test('orphans are reported, not deleted', async () => {
  const dir = setup();
  await sealAll(dir, G);
  rmSync(join(dir, 'songs-src', 'x.md'));
  writeFileSync(join(dir, 'songs-src', 'z.md'), src('title: Z\n', '[C]z\n'));
  const r = await sealAll(dir, G);
  assert.deepEqual(r.orphans, ['x']);
  assert.ok(existsSync(join(dir, 'songs', 'x.md')));
});

test('wrong gesture on unseal throws and writes nothing', async () => {
  const dir = setup();
  await sealAll(dir, G);
  rmSync(join(dir, 'songs-src'), { recursive: true });
  await assert.rejects(unsealAll(dir, '8-5-2-1-0'), /Špatné gesto \/ klíč neodpovídá existujícím písním/);
  assert.ok(!existsSync(join(dir, 'songs-src')) || readdirSync(join(dir, 'songs-src')).length === 0);
});

test('unseal refuses to overwrite a differing source unless forced', async () => {
  const dir = setup();
  await sealAll(dir, G);
  const f = join(dir, 'songs-src', 'x.md');
  writeFileSync(f, src(FM, '[C]edited\n'));
  await assert.rejects(unsealAll(dir, G), /songs-src\/x\.md/);
  assert.match(readFileSync(f, 'utf8'), /edited/);
  assert.equal(await unsealAll(dir, G, { overwrite: true }), 1);
  assert.equal(readSource(f).body, BODY);
  // identical source is fine without force
  assert.equal(await unsealAll(dir, G), 1);
});

test('sealAll with wrong gesture fails before writing anything (no mixed-key directory)', async () => {
  const dir = setup({ m: [FM, BODY], n: ['title: N\n', '[C]n\n'] });
  await sealAll(dir, G);
  const snap = () => Object.fromEntries(readdirSync(join(dir, 'songs')).map((f) => [f, sealed(dir, f.slice(0, -3))]));
  const prev = snap();
  writeFileSync(join(dir, 'songs-src', 'a.md'), src('title: A\n', '[C]a\n'));
  await assert.rejects(sealAll(dir, '8-5-2-1-0'), /Špatné gesto \/ klíč neodpovídá existujícím písním/);
  assert.deepEqual(snap(), prev);
  assert.ok(!existsSync(join(dir, 'songs', 'a.md')));
});

test('first-ever sealAll creates the salt (explicit first creation)', async () => {
  const dir = setup();
  assert.ok(!existsSync(join(dir, '_meta', 'salt')));
  await sealAll(dir, G);
  assert.ok(existsSync(join(dir, '_meta', 'salt')));
});

test('sealSong with a key that does not match existing songs refuses before writing a new song', async () => {
  const dir = setup({ x: [FM, BODY], n: ['title: N\n', '[C]n\n'] });
  await sealSong({ dataDir: dir, id: 'x', key });
  const wrong = await deriveKey('8-5-2-1-0', new Uint8Array(16).fill(3));
  await assert.rejects(sealSong({ dataDir: dir, id: 'n', key: wrong }), /Špatné gesto \/ klíč neodpovídá existujícím písním/);
  assert.ok(!existsSync(join(dir, 'songs', 'n.md')));
});

test('sealAll with sealed songs but missing salt fails and does not create a new salt', async () => {
  const dir = setup();
  await sealAll(dir, G);
  const before = sealed(dir);
  unlinkSync(join(dir, '_meta', 'salt'));
  await assert.rejects(sealAll(dir, G), /salt.*missing/);
  assert.ok(!existsSync(join(dir, '_meta', 'salt')));
  assert.equal(sealed(dir), before);
});

test('sealAll / unsealAll reject an empty or corrupt salt when sealed songs exist', async () => {
  const dir = setup();
  await sealAll(dir, G);
  for (const bad of ['', 'abc\n']) {
    writeFileSync(join(dir, '_meta', 'salt'), bad);
    await assert.rejects(sealAll(dir, G), /corrupt/);
    await assert.rejects(unsealAll(dir, G), /corrupt/);
  }
});

test('unsealAll with no sealed songs returns 0 and creates no salt', async () => {
  const dir = setup();
  assert.equal(await unsealAll(dir, G), 0);
  assert.ok(!existsSync(join(dir, '_meta', 'salt')));
});
