import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { alignToChordPro, normalizeSong, importSong, safeBracket } from '../scripts/lib/chordpro-align.js';
import { parseSong } from '../public/app/chord/chordpro.js';

const here = dirname(fileURLToPath(import.meta.url));
const FIX = join(here, 'fixtures', 'align');
const read = (name) => readFileSync(join(FIX, name), 'utf8').replace(/\n$/, '');
const kinds = (issues) => issues.map((i) => `${i.line}:${i.kind}`);

const fixtures = readdirSync(FIX).filter((f) => f.endsWith('.in.txt')).sort();

test('at least 10 golden fixtures', () => {
  assert.ok(fixtures.length >= 10, `only ${fixtures.length} fixtures`);
});

for (const f of fixtures) {
  const base = f.replace(/\.in\.txt$/, '');
  test(`golden: ${base}`, () => {
    const out = importSong(read(f));
    assert.equal(out.text, read(`${base}.out.txt`));
    assert.doesNotThrow(() => parseSong(out.text));
  });
}

test('inline: chord column = index of "[" measured before the prefix is removed', () => {
  const { text } = alignToChordPro('[C]   [F]\n1. Kapsy mám');
  // column 6 of "1. Kapsy mám" is "s"; column 0 lies in the prefix and moves to the text start
  assert.equal(text, '{sov}\n[C]Kap[F]sy mám\n{eov}');
});

test('chord-only line above a line that already has inline chords is not merged into it', () => {
  const out = importSong('[G][Emi]\nPo [G]cestě jde [Emi]pes a kočka\n[C] [D]\nDruhý [C]řádek bez [D]chyby');
  assert.equal(out.text, '[G] [Emi]\nPo [G]cestě jde [Emi]pes a kočka\n[C] [D]\nDruhý [C]řádek bez [D]chyby');
  assert.deepEqual(out.issues, []);
});

test('issues: overhang', () => {
  const { issues } = importSong(read('05-overhang.in.txt'));
  assert.deepEqual(kinds(issues), ['1:overhang', '1:overhang']);
  assert.match(issues[0].detail, /E/);
});

test('issues: tabs and tablature, reported on source lines', () => {
  const { issues } = importSong(read('06-tablature-tabs.in.txt'));
  assert.deepEqual(kinds(issues).sort(), ['1:tab-char', '1:tablature', '2:tab-char', '2:tablature', '3:tablature', '5:tab-char'].sort());
});

test('issues: empty brackets are unparsable', () => {
  const { issues } = importSong(read('08-empty-brackets.in.txt'));
  assert.deepEqual(kinds(issues), ['2:unparsable', '4:unparsable']);
});

test('issues: mid-word insertion is informational, chords are not snapped', () => {
  const { text, issues } = importSong(read('11-real-repeat-midword.in.txt'));
  assert.deepEqual(kinds(issues), ['1:mid-word', '1:mid-word', '1:overhang', '1:overhang', '1:overhang']);
  assert.match(text, /j\[G\]edno/);
});

test('tabs expand to tab stops of 8 columns', () => {
  // [C] ends at column 3, the tab jumps to column 8 (not 3 + 8 = 11)
  const { text, issues } = alignToChordPro('[C]\t[G]\nabcdefg hij');
  assert.equal(text, '[C]abcdefg [G]hij');
  assert.deepEqual(kinds(issues), ['1:tab-char']);
});

test('alignToChordPro does not normalize chord names', () => {
  const { text } = alignToChordPro('[ami][Eb]\nRáno je');
  assert.equal(text, '[ami]Ráno [Eb]je');
});

test('section markers: N: verse, Ref:/R1 chorus, marker on its own line opens the section', () => {
  const { text } = alignToChordPro('1: Raz\n\nRef: Dva\n\nR2 Tři\n\n2.\nČtyři');
  assert.equal(text, '{sov}\nRaz\n{eov}\n\n{soc}\nDva\n{eoc}\n\n{soc}\nTři\n{eoc}\n\n{sov}\nČtyři\n{eov}');
});

test('new marker closes the open section without a blank line', () => {
  const { text } = alignToChordPro('1. Raz\nR. Dva');
  assert.equal(text, '{sov}\nRaz\n{eov}\n\n{soc}\nDva\n{eoc}');
});

test('words starting with R are not chorus markers', () => {
  assert.equal(alignToChordPro('Ráno\nRok je dlouhý').text, 'Ráno\nRok je dlouhý');
});

test('trailing whitespace stripped, diacritics preserved, CRLF accepted', () => {
  assert.equal(alignToChordPro('Žluťoučký kůň   \r\núpěl  \r\n').text, 'Žluťoučký kůň\núpěl');
});

test('normalizeSong: notation variants become canonical Czech chords', () => {
  const { text, issues } = normalizeSong('[ami]x [Eb]y [Bb]z [As]w [G7maj]v [B]u [Bmi7]t');
  assert.equal(text, '[Ami]x [Es]y [B]z [As]w [Gmaj7]v [B]u [Bmi7]t');
  assert.deepEqual(issues, []);
});

test('normalizeSong: comma and space separated sequences are split', () => {
  assert.equal(normalizeSong('a[G,D,Emi]b [Emi, D] [D  G]').text, 'a[G] [D] [Emi]b [Emi] [D] [D] [G]');
});

test('normalizeSong: unknown brackets leave the chord position and are reported', () => {
  const { text, issues } = normalizeSong('x[(D7)]y [H+] [Ami7D7] [...]');
  assert.equal(text, 'x(D7)y H+ Ami7D7 ...');
  assert.deepEqual(kinds(issues), ['1:unparsable', '1:unparsable', '1:unparsable', '1:unparsable']);
});

test('normalizeSong: tablature is not a chord', () => {
  const { text, issues } = normalizeSong('[x02210] [D5+(xx4332)] [320033]');
  assert.equal(text, 'x02210 D5+(xx4332) 320033');
  assert.deepEqual(kinds(issues), ['1:tablature', '1:tablature', '1:tablature']);
});

test('normalizeSong: directive lines untouched, line emptied by removal is dropped', () => {
  const { text } = normalizeSong('{sov}\n[]\n[C]a\n{eov}');
  assert.equal(text, '{sov}\n[C]a\n{eov}');
});

test('importSong: output always passes parseSong, even with brace noise', () => {
  const { text, issues } = importSong('{R}\n[C]a\n{x}: b');
  assert.doesNotThrow(() => parseSong(text));
  assert.ok(!/^\s*\{R\}\s*$/m.test(text));
  assert.ok(issues.some((i) => i.kind === 'unparsable' && i.line === 1));
});

test('importSong: brackets nested so that removal creates a new pair are neutralised (reproducer)', () => {
  const { text, issues } = importSong('{ x1C}x.. [\t[[][C]\t:R1}.C]]x');
  assert.doesNotThrow(() => parseSong(text));
  assert.ok(issues.some((i) => i.kind === 'unparsable'));
});

const JUNK = [
  '{ x1C}x.. [\t[[][C]\t:R1}.C]]x',
  '[[C]]',
  '[[[C]]]\n[[G]',
  '[C\n]C[',
  ']][[',
  '[C]]] [[[G]',
  '{sov}',
  '{eov}\n{soc}',
  '{x}\n{y}\n{sov}\n{eoc}',
  '{',
  '}{',
  '{comment: [C]}',
  'R:',
  'R:\nR:\n1.',
  '1.\n\n2.\nR.',
  '[:\n:]',
  '[: [C] :]\n[ : ]',
  '[C]   [G]\nR: [[x]]',
  '\t[\t]\t\n[\t[C\t]]',
  '[]\n[]\n{}\n[{}]',
  '[{sov}]\n[{eov}]',
  '  [Ami]\n  {soc}\n[x02210]] [[D5+(xx4332)]',
];
test('importSong: junk input never yields text that parseSong rejects', () => {
  for (const raw of JUNK) {
    const { text } = importSong(raw);
    assert.doesNotThrow(() => parseSong(text), JSON.stringify(raw));
  }
});

// instructions/export-playlist.xml holds full lyrics, so it is gitignored and only
// present locally; the test skips when the file is missing.
const XML = join(here, '..', 'instructions', 'export-playlist.xml');
test('importSong: every song of the real export parses', { skip: !existsSync(XML) }, () => {
  const xml = readFileSync(XML, 'utf8');
  const songs = [...xml.matchAll(/<songtext>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/songtext>/g)].map((m) => m[1]);
  assert.ok(songs.length >= 90);
  for (const raw of songs) {
    const { text } = importSong(raw);
    assert.doesNotThrow(() => parseSong(text), raw.slice(0, 60));
  }
});

test('issue details never quote lyric text inside brackets', () => {
  assert.equal(safeBracket('Xyz'), '[Xyz]');
  assert.equal(safeBracket('neco tajneho textu'), '(text, 18 znaků)');
  assert.equal(safeBracket('abcdefghijklm'), '(text, 13 znaků)');
  const { issues } = importSong('Prvni radek [neco tajneho textu] dal\n[Amaj7sus] jine {tajna smycka} text');
  const all = issues.map((i) => i.detail).join('\n');
  assert.ok(issues.length > 0);
  for (const w of ['neco', 'tajneho', 'textu', 'smycka']) assert.ok(!all.includes(w), `"${w}" in ${all}`);
  assert.match(all, /\(text, 18 znaků\)/);
});

test('mid-word issue does not quote the word', () => {
  const { issues } = importSong('[C]   [G]\nTajemstvi slovo');
  const mid = issues.filter((i) => i.kind === 'mid-word');
  assert.ok(mid.length > 0);
  for (const i of mid) assert.ok(!/Tajemstvi|slovo/.test(i.detail), i.detail);
});
