import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseXml, resolveAmbiguousB, normalizeYoutube, foldStep, planMigration, renderReport } from '../scripts/lib/migrate-xml.js';
import { resolveAuthor, splitAuthor, loadAliases } from '../scripts/lib/authors.js';
import { migrate } from '../scripts/migrate.js';
import { parseEntity } from '../scripts/lib/entity-file.js';
import { slugify, normalizeName } from '../scripts/lib/slug.js';
import { deriveKey, decryptWith } from '../public/app/crypto.js';
import { readSalt } from '../scripts/lib/keys.js';
import { build } from '../scripts/build.js';

const G = '0-1-2-5-8';
const FIXTURE = fileURLToPath(new URL('./fixtures/mini.xml', import.meta.url));
const REAL_ALIASES = fileURLToPath(new URL('../scripts/author-aliases.json', import.meta.url));
// words that occur only in the invented lyrics of mini.xml (never in titles)
const LYRICS = ['Kocourek', 'spinka', 'brumla', 'Hrnicek', 'Zelena zahradka', 'paraplicko', 'kalosky', 'Pomalu plyne', 'potucek lesem'];

const ALIASES = {
  ignore: ['Rock'],
  split: {},
  authors: [
    { id: 'jan-testovsky', name: 'Jan Testovský', sort: 'Testovský Jan', aliases: ['Testovský, Jan'], kind: 'person' },
  ],
};

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'migrate-'));
  const dataDir = join(root, 'data');
  mkdirSync(dataDir);
  const aliasesPath = join(root, 'aliases.json');
  writeFileSync(aliasesPath, JSON.stringify(ALIASES));
  return { root, dataDir, aliasesPath, reportPath: join(root, 'report.md') };
}

async function run(opts = {}) {
  const s = setup();
  const report = await migrate({ xmlPath: FIXTURE, dataDir: s.dataDir, aliasesPath: s.aliasesPath, gesture: G, reportPath: s.reportPath, ...opts });
  return { ...s, report, md: readFileSync(s.reportPath, 'utf8') };
}

const readEntity = (dir, type, id) => parseEntity(type, id, readFileSync(join(dir, `${id}.md`), 'utf8'));
const allFiles = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => readFileSync(join(d.parentPath ?? d.path, d.name), 'utf8'))
    .join('\n');

// ---------- parseXml ----------

test('parseXml reads songs, CDATA, entities, multiple authors; ignores playlists', () => {
  const songs = parseXml(readFileSync(FIXTURE, 'utf8'));
  assert.equal(songs.length, 3);
  const [a, b, c] = songs;
  assert.equal(a.id, 'jan-testovsky/ranni-konvice');
  assert.equal(a.title, 'Ranní konvice');
  assert.deepEqual(a.authors, ['Jan Testovský']);
  assert.equal(a.authorId, 'jan-testovsky');
  assert.equal(a.groupname, '[velky_zpevnik]');
  assert.equal(a.step, -5);
  assert.equal(a.youtube, null);
  assert.match(a.songtext, /^\[C\] +\[G\]\n1\.Kocourek/);
  assert.equal(b.step, 24);
  assert.match(b.songtext, /paraplicko & kalosky/); // CDATA is not entity-decoded
  assert.deepEqual(c.authors, ['Rock', 'Kapela Neznámá']);
  assert.equal(c.title, 'Potůček & les'); // plain text is entity-decoded
  assert.equal(c.step, null);
  assert.equal(c.youtube, 'http://www.youtube.com/embed/AbC_12-xYz9');
});

test('parseXml: "</song>" inside CDATA does not end the song', () => {
  const xml = '<x><song><songtext><![CDATA[a </song> <title>b</title>]]></songtext><title><![CDATA[T]]></title></song></x>';
  const [s] = parseXml(xml);
  assert.equal(s.songtext, 'a </song> <title>b</title>');
  assert.equal(s.title, 'T');
  assert.deepEqual(s.authors, []);
});

// ---------- authors ----------

test('resolveAuthor: case and diacritics insensitive, name or alias', () => {
  const want = { id: 'jan-testovsky', name: 'Jan Testovský', sort: 'Testovský Jan' };
  assert.deepEqual(resolveAuthor('Jan Testovský', ALIASES), want);
  assert.deepEqual(resolveAuthor('  jan   TESTOVSKY ', ALIASES), want);
  assert.deepEqual(resolveAuthor('TESTOVSKY, Jan', ALIASES), want);
});

test('resolveAuthor: ignored and unknown names are null', () => {
  assert.equal(resolveAuthor('rock', ALIASES), null);
  assert.equal(resolveAuthor('Nikdo Neznámý', ALIASES), null);
  assert.equal(resolveAuthor('', ALIASES), null);
});

test('splitAuthor returns the parts of a joint credit', () => {
  const al = { ...ALIASES, split: { 'Novák, Svoboda': ['Jan Novák', 'Petr Svoboda'] } };
  assert.deepEqual(splitAuthor('novak, svoboda', al), ['Jan Novák', 'Petr Svoboda']);
  assert.equal(splitAuthor('Jan Testovský', al), null);
});

test('author-aliases.json is consistent', () => {
  const al = loadAliases(REAL_ALIASES);
  const seen = new Map();
  const ids = new Set();
  for (const a of al.authors) {
    assert.ok(a.id && a.name && a.sort, JSON.stringify(a));
    assert.equal(a.id, slugify(a.name), `id of ${a.name}`);
    assert.ok(!ids.has(a.id), `duplicate id ${a.id}`);
    ids.add(a.id);
    assert.ok(['person', 'band'].includes(a.kind), `kind of ${a.name}`);
    for (const n of [a.name, ...(a.aliases ?? [])]) {
      const k = normalizeName(n);
      assert.ok(!seen.has(k) || seen.get(k) === a.id, `"${n}" used twice`);
      seen.set(k, a.id);
    }
  }
  for (const n of al.ignore) assert.ok(!seen.has(normalizeName(n)), `ignored "${n}" is also an author`);
  for (const [raw, parts] of Object.entries(al.split)) {
    assert.ok(!seen.has(normalizeName(raw)), `split "${raw}" is also an author`);
    for (const p of parts) assert.ok(resolveAuthor(p, al), `split part "${p}" unknown`);
  }
});

// ---------- helpers ----------

test('resolveAmbiguousB: H anywhere makes B Czech, otherwise ambiguous', () => {
  assert.equal(resolveAmbiguousB(['C', 'H7', 'B']), 'czech-B');
  assert.equal(resolveAmbiguousB(['Hmi', 'B7']), 'czech-B');
  assert.equal(resolveAmbiguousB(['D', 'G/H', 'B']), 'czech-B');
  assert.equal(resolveAmbiguousB(['D', 'B7', 'G']), 'ambiguous');
  assert.equal(resolveAmbiguousB(['B']), 'ambiguous');
});

test('foldStep keeps -11..11 and folds the rest modulo 12', () => {
  assert.deepEqual(foldStep(-5), { transpose: -5, folded: false });
  assert.deepEqual(foldStep(11), { transpose: 11, folded: false });
  assert.deepEqual(foldStep(24), { transpose: 0, folded: true });
  assert.deepEqual(foldStep(12), { transpose: 0, folded: true });
  assert.deepEqual(foldStep(-12), { transpose: 0, folded: true });
  assert.deepEqual(foldStep(14), { transpose: 2, folded: true });
  assert.deepEqual(foldStep(-15), { transpose: -3, folded: true });
  assert.deepEqual(foldStep(null), { transpose: 0, folded: false });
});

test('normalizeYoutube turns embed links into watch links', () => {
  assert.equal(normalizeYoutube('http://www.youtube.com/embed/Gt97yzYD5yA'), 'https://www.youtube.com/watch?v=Gt97yzYD5yA');
  assert.equal(normalizeYoutube('https://youtube.com/embed/AbC_12-xYz9?rel=0'), 'https://www.youtube.com/watch?v=AbC_12-xYz9');
  assert.equal(normalizeYoutube('https://www.youtube.com/watch?v=g9QLFJKqaMw'), 'https://www.youtube.com/watch?v=g9QLFJKqaMw');
  assert.equal(normalizeYoutube(null), null);
  assert.equal(normalizeYoutube('  '), null);
});

// ---------- migrate ----------

test('migrate merges two spellings into one author', async () => {
  const { dataDir, report } = await run();
  const a = readEntity(join(dataDir, 'songs-src'), 'song', 'ranni-konvice');
  const b = readEntity(join(dataDir, 'songs-src'), 'song', 'zahradka');
  assert.deepEqual(a.fields.authors, ['jan-testovsky']);
  assert.deepEqual(b.fields.authors, ['jan-testovsky']);
  const au = readEntity(join(dataDir, 'authors'), 'author', 'jan-testovsky');
  assert.equal(au.fields.name, 'Jan Testovský');
  assert.equal(au.fields.sort, 'Testovský Jan');
  assert.deepEqual(au.fields.aliases, ['Testovský, Jan']);
  const m = report.mergedAuthors.find((x) => x.id === 'jan-testovsky');
  assert.deepEqual(m.variants, ['Jan Testovský', 'TESTOVSKY, Jan']);
});

test('migrate: step -> transpose, 24 folded and reported; groupname -> source; youtube', async () => {
  const { dataDir, report, md } = await run();
  const src = (id) => readEntity(join(dataDir, 'songs-src'), 'song', id).fields;
  assert.equal(src('ranni-konvice').transpose, -5);
  assert.equal(src('zahradka').transpose, undefined); // 24 -> 0 -> omitted
  assert.equal(src('potucek-les').transpose, undefined);
  assert.deepEqual(report.foldedTransposes, [{ slug: 'zahradka', title: 'Zahrádka', step: 24, transpose: 0 }]);
  assert.match(md, /Zahrádka.*24.*0/);
  assert.equal(src('ranni-konvice').source, 'velky_zpevnik');
  assert.equal(src('zahradka').source, 'akordy_texty');
  assert.equal(src('potucek-les').source, 'supermusic');
  assert.equal(src('potucek-les').youtube, 'https://www.youtube.com/watch?v=AbC_12-xYz9');
  assert.equal(src('zahradka').title, 'Zahrádka');
});

test('migrate: B7 without H is ambiguous and unchanged; B with H is not', async () => {
  const { dataDir, report, md } = await run();
  assert.deepEqual(report.ambiguousB.map((x) => x.slug), ['zahradka']);
  assert.match(md, /## Nejednoznačné B[\s\S]*Zahrádka/);
  assert.match(readEntity(join(dataDir, 'songs-src'), 'song', 'zahradka').body, /\[B7\]/);
});

test('migrate: ignored pseudo-author and unmapped author are reported, not lost', async () => {
  const { dataDir, report, md } = await run();
  const f = readEntity(join(dataDir, 'songs-src'), 'song', 'potucek-les').fields;
  assert.deepEqual(f.authors, ['kapela-neznama']);
  assert.equal(readEntity(join(dataDir, 'authors'), 'author', 'kapela-neznama').fields.name, 'Kapela Neznámá');
  assert.deepEqual(report.unmappedAuthors, [{ raw: 'Kapela Neznámá', id: 'kapela-neznama', songs: ['Potůček & les'] }]);
  assert.deepEqual(report.ignoredAuthors, [{ raw: 'Rock', songs: ['Potůček & les'] }]);
  assert.match(md, /Kapela Neznámá/);
  assert.match(md, /Rock/);
});

test('migrate: null chords counted; no playlists; sealed songs without plaintext; build passes', async () => {
  const { dataDir, report } = await run();
  assert.deepEqual(report.nullChords, [{ token: 'Xyz', count: 1 }]);
  assert.equal(report.counts.songs, 3);
  assert.ok(!existsSync(join(dataDir, 'playlists')));
  assert.deepEqual(readdirSync(join(dataDir, 'songs')).sort(), ['potucek-les.md', 'ranni-konvice.md', 'zahradka.md']);
  const sealed = allFiles(join(dataDir, 'songs'));
  for (const w of LYRICS) assert.ok(!sealed.includes(w), `plaintext "${w}" in songs/`);
  const key = await deriveKey(G, readSalt(dataDir));
  const s = readEntity(join(dataDir, 'songs'), 'song', 'ranni-konvice');
  assert.match(await decryptWith(key, s.fields.text), /Kocourek/);
  const r = build({ dataDir, out: join(dataDir, 'out', 'data.json') });
  assert.deepEqual(r.errors, []);
  assert.ok(r.ok);
});

test('migrate: report contains no lyrics', async () => {
  const { md, report } = await run();
  const json = JSON.stringify(report);
  for (const w of LYRICS) {
    assert.ok(!md.includes(w), `lyrics "${w}" in report`);
    assert.ok(!json.includes(w), `lyrics "${w}" in report object`);
  }
});

test('migrate: duplicate titles get unique slugs and are reported', async () => {
  const s = setup();
  const xml = readFileSync(FIXTURE, 'utf8').replace('<![CDATA[Zahrádka ]]>', '<![CDATA[Ranní konvice]]>');
  const xmlPath = join(s.root, 'dup.xml');
  writeFileSync(xmlPath, xml);
  const report = await migrate({ xmlPath, dataDir: s.dataDir, aliasesPath: s.aliasesPath, gesture: G, reportPath: s.reportPath });
  assert.deepEqual(report.duplicateSlugs, [{ title: 'Ranní konvice', slug: 'ranni-konvice-jan-testovsky' }]);
  assert.ok(existsSync(join(s.dataDir, 'songs-src', 'ranni-konvice-jan-testovsky.md')));
});

test('migrate: fixture loses no chords', async () => {
  const { report, md } = await run();
  assert.deepEqual(report.lostChords, []);
  assert.equal(report.counts.songsWithLostChords, 0);
  assert.match(md, /## Ztracené akordy\n\n[^\n]*\n\n_žádné_/);
});

test('migrate: a song whose valid chords do not survive the import is listed under Ztracené akordy', async () => {
  const s = setup();
  // "[[C]" is not a chord and swallows the line: the safety net turns its brackets
  // (and with them the valid [G] and [Ami]) into parentheses
  const xml = readFileSync(FIXTURE, 'utf8').replace('Pomalu plyne potucek lesem.', 'Pomalu [[C] plyne [G]potucek [Ami]lesem.');
  const xmlPath = join(s.root, 'lost.xml');
  writeFileSync(xmlPath, xml);
  const report = await migrate({ xmlPath, dataDir: s.dataDir, aliasesPath: s.aliasesPath, reportPath: s.reportPath, dryRun: true });
  assert.deepEqual(report.lostChords, [{ slug: 'potucek-les', title: 'Potůček & les', source: 4, imported: 2 }]);
  const md = readFileSync(s.reportPath, 'utf8');
  assert.match(md, /## Ztracené akordy[\s\S]*`potucek-les` Potůček & les: 4 → 2 \(chybí 2\)/);
  for (const w of LYRICS) assert.ok(!md.includes(w), `lyrics "${w}" in report`);
});

test('migrate refuses to overwrite existing data', async () => {
  const s = setup();
  mkdirSync(join(s.dataDir, 'songs-src'));
  writeFileSync(join(s.dataDir, 'songs-src', 'x.md'), '---\ntitle: X\n---\n');
  await assert.rejects(
    migrate({ xmlPath: FIXTURE, dataDir: s.dataDir, aliasesPath: s.aliasesPath, gesture: G, reportPath: s.reportPath }),
    /already contains/,
  );
});

test('migrate dryRun writes nothing into dataDir and needs no gesture', async () => {
  const s = setup();
  const report = await migrate({ xmlPath: FIXTURE, dataDir: s.dataDir, aliasesPath: s.aliasesPath, reportPath: s.reportPath, dryRun: true });
  assert.equal(report.counts.songs, 3);
  assert.deepEqual(readdirSync(s.dataDir), []);
  assert.ok(existsSync(s.reportPath));
});

test('migrate without gesture (and not dry-run) fails before writing', async () => {
  const s = setup();
  await assert.rejects(migrate({ xmlPath: FIXTURE, dataDir: s.dataDir, aliasesPath: s.aliasesPath, reportPath: s.reportPath }), /gesture/);
  assert.deepEqual(readdirSync(s.dataDir), []);
});

test('migrate is deterministic', async () => {
  const a = await run();
  const b = await run();
  for (const dir of ['songs-src', 'authors']) {
    for (const f of readdirSync(join(a.dataDir, dir))) {
      assert.equal(readFileSync(join(a.dataDir, dir, f), 'utf8'), readFileSync(join(b.dataDir, dir, f), 'utf8'));
    }
  }
  assert.equal(a.md, b.md);
});

test('migration report never quotes lyric text from brackets', () => {
  const raw = [{ id: '1', title: 'Pisen', authors: ['Jan Testovský'], authorId: '', songtext: '[C]Prvni radek [neco tajneho textu] dal\n[Hx7zz] konec {tajna smycka} text\n[G]   [C]\nSkrytaslova', groupname: '', step: null, youtube: null }];
  const { report } = planMigration(raw, ALIASES);
  const md = renderReport(report);
  const json = JSON.stringify(report);
  for (const w of ['neco', 'tajneho', 'textu', 'smycka', 'Skrytaslova']) {
    assert.ok(!md.includes(w), `"${w}" in report.md`);
    assert.ok(!json.includes(w), `"${w}" in report object`);
  }
  assert.match(md, /\(text, 18 znaků\)/);
  assert.match(md, /Hx7zz/);
});
