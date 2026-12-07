import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadSalt } from '../scripts/lib/keys.js';
import { addSong, normalizeSourceUrl, parseCapo } from '../scripts/lib/add-song.js';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const G = '0-1-2-5-8';
const LYR = 'Zlatozelenyplamen';
const RAW = `[C]       [G]\n${LYR} nad mestem\n[Am]      [F]\nzpiva ptak ano\n`;

const ALIASES = {
  authors: [{ id: 'jan-novak', name: 'Jan Novák', sort: 'Novák Jan', aliases: ['Novak J.'] }],
  ignore: ['Rock'],
  split: {},
};

function setup({ salt = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'addsong-'));
  if (salt) loadSalt(dir);
  const aliasesPath = join(mkdtempSync(join(tmpdir(), 'aliases-')), 'aliases.json');
  writeFileSync(aliasesPath, JSON.stringify(ALIASES));
  return { dir, aliasesPath };
}
const listing = (dir) => {
  const out = [];
  const walk = (d, p) => {
    for (const n of readdirSync(d, { withFileTypes: true })) {
      if (n.isDirectory()) walk(join(d, n.name), `${p}${n.name}/`);
      else out.push(`${p}${n.name}`);
    }
  };
  walk(dir, '');
  return out.sort();
};
const add = (ctx, meta, raw = RAW) => addSong({ dataDir: ctx.dir, meta, raw, gesture: G, aliasesPath: ctx.aliasesPath });

test('creates sealed song and readable source', async () => {
  const ctx = setup();
  const r = await add(ctx, { title: 'Písnička o psovi', authors: ['Jan Novák'], source: 'https://e.org/1', key: 'C', tags: ['t1'] });
  assert.equal(r.id, 'pisnicka-o-psovi');
  assert.ok(Array.isArray(r.issues));
  assert.deepEqual(r.newAuthors, []);
  const sealed = readFileSync(join(ctx.dir, 'songs', `${r.id}.md`), 'utf8');
  assert.ok(!sealed.includes(LYR));
  assert.match(sealed, /title: Písnička o psovi/);
  const src = readFileSync(join(ctx.dir, 'songs-src', `${r.id}.md`), 'utf8');
  assert.ok(src.includes('[C]Zlato'));
  assert.match(src, /authors:\n {2}- jan-novak/);
  assert.match(src, /source: https:\/\/e.org\/1/);
  assert.ok(existsSync(join(ctx.dir, 'authors', 'jan-novak.md')));
});

test('duplicate source throws and writes nothing', async () => {
  const ctx = setup();
  await add(ctx, { title: 'A', authors: ['Jan Novák'], source: 'https://e.org/1' });
  const before = listing(ctx.dir);
  await assert.rejects(add(ctx, { title: 'Jina', authors: ['Neznamy Autor'], source: 'https://e.org/1' }), /source/);
  assert.deepEqual(listing(ctx.dir), before);
});

test('same title and author throws', async () => {
  const ctx = setup();
  await add(ctx, { title: 'Pisen', authors: ['Jan Novák'] });
  const before = listing(ctx.dir);
  await assert.rejects(add(ctx, { title: 'Pisen', authors: ['Novak J.'] }), /exist/i);
  assert.deepEqual(listing(ctx.dir), before);
});

test('same title other author gets distinct slug with hint', async () => {
  const ctx = setup();
  await add(ctx, { title: 'Pisen', authors: ['Jan Novák'] });
  const r = await add(ctx, { title: 'Pisen', authors: ['Petr Svoboda'] });
  assert.equal(r.id, 'pisen-petr-svoboda');
  assert.ok(existsSync(join(ctx.dir, 'songs', 'pisen-petr-svoboda.md')));
});

test('unknown author is created and reported', async () => {
  const ctx = setup();
  const r = await add(ctx, { title: 'X', authors: ['Petr Svoboda'] });
  assert.deepEqual(r.newAuthors, ['Petr Svoboda']);
  const a = readFileSync(join(ctx.dir, 'authors', 'petr-svoboda.md'), 'utf8');
  assert.match(a, /name: Petr Svoboda/);
  assert.match(a, /sort: Petr Svoboda/);
});

test('ignored pseudo-author skipped', async () => {
  const ctx = setup();
  const r = await add(ctx, { title: 'X', authors: ['Rock', 'Jan Novák'] });
  assert.deepEqual(r.newAuthors, []);
  assert.ok(!existsSync(join(ctx.dir, 'authors', 'rock.md')));
  assert.match(readFileSync(join(ctx.dir, 'songs-src', 'x.md'), 'utf8'), /authors:\n {2}- jan-novak\n/);
});

test('known alias maps to canonical author slug', async () => {
  const ctx = setup();
  const r = await add(ctx, { title: 'X', authors: ['Novak J.'] });
  assert.deepEqual(r.newAuthors, []);
  assert.match(readFileSync(join(ctx.dir, 'songs-src', 'x.md'), 'utf8'), /- jan-novak/);
  assert.ok(!existsSync(join(ctx.dir, 'authors', 'novak-j.md')));
});

test('missing salt: error, nothing written', async () => {
  const ctx = setup({ salt: false });
  await assert.rejects(add(ctx, { title: 'X', authors: ['Petr Svoboda'] }), /salt/);
  assert.deepEqual(listing(ctx.dir), []);
});

test('seal failure rolls back fresh files, keeps pre-existing ones', async () => {
  const ctx = setup();
  await add(ctx, { title: 'Stara', authors: ['Jan Novák', 'Old Author'], source: 'https://e.org/old' });
  const snap = (f) => readFileSync(join(ctx.dir, f));
  const keep = ['authors/jan-novak.md', 'authors/old-author.md', 'songs-src/stara.md', 'songs/stara.md'];
  const before = Object.fromEntries(keep.map((f) => [f, snap(f)]));
  const listBefore = listing(ctx.dir);
  const failing = async ({ dataDir, id }) => {
    writeFileSync(join(dataDir, 'songs', `${id}.md`), 'partial'); // seal dies after a partial write
    throw new Error('seal boom');
  };
  await assert.rejects(
    addSong({ dataDir: ctx.dir, meta: { title: 'Nova', authors: ['Old Author', 'Petr Svoboda'] }, raw: RAW, gesture: G, aliasesPath: ctx.aliasesPath, seal: failing }),
    /seal boom/,
  );
  assert.deepEqual(listing(ctx.dir), listBefore);
  for (const f of keep) assert.deepEqual(snap(f), before[f]);
  assert.ok(!existsSync(join(ctx.dir, 'authors', 'petr-svoboda.md')));
  assert.ok(!existsSync(join(ctx.dir, 'songs-src', 'nova.md')));
  assert.ok(!existsSync(join(ctx.dir, 'songs', 'nova.md')));
});

test('title duplicate check ignores case and diacritics', async () => {
  const ctx = setup();
  await add(ctx, { title: 'Píseň', authors: ['Jan Novák'] });
  const before = listing(ctx.dir);
  await assert.rejects(add(ctx, { title: 'pisen', authors: ['Jan Novák'] }), /exist/i);
  assert.deepEqual(listing(ctx.dir), before);
});

test('normalizeSourceUrl strips noise', () => {
  const n = normalizeSourceUrl;
  const base = n('https://example.org/a/b');
  for (const u of ['http://example.org/a/b', 'https://www.example.org/a/b/', 'https://EXAMPLE.org/a/b#frag', 'https://example.org/a/b?utm_source=x&fbclid=1&gclid=2', ' example.org/a/b ']) {
    assert.equal(n(u), base, u);
  }
  assert.notEqual(n('https://example.org/a/b?id=1'), base);
  assert.equal(n('https://example.org/a?b=2&a=1'), n('https://example.org/a?a=1&b=2'));
  assert.equal(n(''), '');
});

test('duplicate source detected through URL variants, stored source untouched', async () => {
  const ctx = setup();
  await add(ctx, { title: 'A', authors: ['Jan Novák'], source: 'https://www.e.org/p/?utm_source=z#top' });
  const before = listing(ctx.dir);
  await assert.rejects(add(ctx, { title: 'B', authors: ['Jan Novák'], source: 'http://e.org/p' }), /source/);
  assert.deepEqual(listing(ctx.dir), before);
  assert.match(readFileSync(join(ctx.dir, 'songs-src', 'a.md'), 'utf8'), /utm_source=z#top/);
});

test('ambiguous B reported for B without H', async () => {
  const ctx = setup();
  const r = await add(ctx, { title: 'X', authors: ['Jan Novák'] }, `[B7]      [Em]\n${LYR} text a dalsi\n`);
  assert.equal(r.ambiguousB, true);
  const r2 = await add(ctx, { title: 'Y', authors: ['Jan Novák'] }, `[B7]      [H]\n${LYR} text a dalsi\n`);
  assert.equal(r2.ambiguousB, false);
});

test('wrong gesture (key does not match existing sealed songs): error, nothing written', async () => {
  const ctx = setup();
  await add(ctx, { title: 'Prvni', authors: ['Jan Novák'] });
  const before = listing(ctx.dir);
  await assert.rejects(
    addSong({ dataDir: ctx.dir, meta: { title: 'Druha', authors: ['Petr Svoboda'] }, raw: RAW, gesture: '8-5-2-1-0', aliasesPath: ctx.aliasesPath }),
    /Špatné gesto \/ klíč neodpovídá existujícím písním/,
  );
  assert.deepEqual(listing(ctx.dir), before);
});

test('corrupt salt with existing songs: error, nothing written', async () => {
  const ctx = setup();
  await add(ctx, { title: 'Prvni', authors: ['Jan Novák'] });
  writeFileSync(join(ctx.dir, '_meta', 'salt'), '');
  const before = listing(ctx.dir);
  await assert.rejects(add(ctx, { title: 'Druha', authors: ['Jan Novák'] }), /corrupt/);
  assert.deepEqual(listing(ctx.dir), before);
});

test('key is normalized; an unparsable key is rejected before writing', async () => {
  const ctx = setup();
  const r = await add(ctx, { title: 'X', authors: ['Jan Novák'], key: 'ami' });
  assert.match(readFileSync(join(ctx.dir, 'songs-src', `${r.id}.md`), 'utf8'), /^key: Ami$/m);
  const before = listing(ctx.dir);
  await assert.rejects(add(ctx, { title: 'Y', authors: ['Jan Novák'], key: 'nejaky text' }), /key/);
  assert.deepEqual(listing(ctx.dir), before);
});

test('parseCapo: integers 0..12 only', () => {
  assert.equal(parseCapo(undefined), undefined);
  assert.equal(parseCapo('0'), 0);
  assert.equal(parseCapo('12'), 12);
  for (const bad of ['13', '-1', '2.5', 'x', '']) assert.throws(() => parseCapo(bad), /--capo/, bad);
});

test('add-song CLI rejects --capo out of range before reading input', () => {
  const cli = fileURLToPath(new URL('../scripts/add-song.js', import.meta.url));
  const r = spawnSync(process.execPath, [cli, '--title', 'X', '--author', 'Y', '--capo', '13'], { input: '', encoding: 'utf8', env: { PATH: process.env.PATH } });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--capo/);
});
