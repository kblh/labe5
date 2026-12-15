import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { songViewModel, stepTranspose, safeHttpUrl, youtubeId, PARSE_ERROR } from '../public/app/views/song-model.js';

const song = (o = {}) => ({ id: 's', title: 'Píseň', authors: [], tags: [], ...o });
const chordsOf = (m) => m.sections.flatMap((s) => (s.lines ?? []).flat().map((g) => g.chord).filter(Boolean));

// --- key ---
test('key: H +1 -> C, C -1 -> H', () => {
  assert.equal(songViewModel({ song: song({ key: 'H' }), text: '', transpose: 1 }).key, 'C');
  assert.equal(songViewModel({ song: song({ key: 'C' }), text: '', transpose: -1 }).key, 'H');
});

test('key: Ami7 +3 -> Cmi7, untransposed key stays', () => {
  assert.equal(songViewModel({ song: song({ key: 'Ami7' }), text: '', transpose: 3 }).key, 'Cmi7');
  assert.equal(songViewModel({ song: song({ key: 'Ami' }), text: '', transpose: 0 }).key, 'Ami');
});

test('key: wraps around at ±11', () => {
  assert.equal(songViewModel({ song: song({ key: 'C' }), text: '', transpose: 11 }).key, 'H');
  assert.equal(songViewModel({ song: song({ key: 'H' }), text: '', transpose: -11 }).key, 'C');
});

test('key: missing -> null; unparsable kept raw; never throws', () => {
  assert.equal(songViewModel({ song: song(), text: '', transpose: 2 }).key, null);
  assert.equal(songViewModel({ song: song({ key: 'Xyz' }), text: '', transpose: 2 }).key, 'Xyz');
  assert.equal(songViewModel({ song: song({ key: 42 }), text: '', transpose: 2 }).key, null);
});

// --- meta ---
test('title, authors pass-through, capo exposed', () => {
  const m = songViewModel({ song: song({ capo: 3 }), text: '', transpose: 0, authors: [{ id: 'a', name: 'A' }] });
  assert.equal(m.title, 'Píseň');
  assert.deepEqual(m.authors, [{ id: 'a', name: 'A' }]);
  assert.equal(m.capo, 3);
  assert.equal(songViewModel({ song: song(), text: '' }).capo, null);
  assert.equal(songViewModel({ song: song({ capo: 0 }), text: '' }).capo, null);
});

// --- sections ---
test('empty or missing text -> sections [] and no error', () => {
  for (const text of ['', '   \n\n', null, undefined]) {
    const m = songViewModel({ song: song(), text, transpose: 0 });
    assert.deepEqual(m.sections, []);
    assert.equal(m.error, undefined);
  }
});

test('chords are transposed in sections', () => {
  const m = songViewModel({ song: song(), text: '{soc}\n[Ami]Slo[C/G]va\n{eoc}', transpose: 2 });
  assert.equal(m.error, undefined);
  assert.equal(m.sections[0].type, 'chorus');
  assert.deepEqual(m.sections[0].lines[0], [{ chord: 'Hmi', text: 'Slo' }, { chord: 'D/A', text: 'va' }]);
});

test('chords-only text works', () => {
  const m = songViewModel({ song: song(), text: '[G][C][D]', transpose: 1 });
  assert.equal(m.error, undefined);
  assert.deepEqual(chordsOf(m), ['As', 'C#', 'Es']);
});

test('text without chords works', () => {
  const m = songViewModel({ song: song(), text: 'Jen text\na další řádek', transpose: 5 });
  assert.equal(m.error, undefined);
  assert.equal(m.sections.length, 1);
  assert.deepEqual(m.sections[0].lines, [[{ chord: null, text: 'Jen text' }], [{ chord: null, text: 'a další řádek' }]]);
});

test('comment sections are kept', () => {
  const m = songViewModel({ song: song(), text: '{c: Předehra}\n[G]la', transpose: 0 });
  assert.deepEqual(m.sections[0], { type: 'comment', text: 'Předehra' });
  assert.equal(m.sections[1].type, 'plain');
});

test('invalid ChordPro -> error set, no throw, no lyric content in error', () => {
  for (const text of ['{sov}\nTajný verš\n', '[Xyz]Tajný verš', '{bogus}\nTajný verš', '{eov}']) {
    let m;
    assert.doesNotThrow(() => { m = songViewModel({ song: song(), text, transpose: 0 }); });
    assert.deepEqual(m.sections, []);
    assert.equal(m.error, PARSE_ERROR);
    assert.equal(m.error, 'Text písně se nepodařilo zpracovat');
    assert.ok(!m.error.includes('Tajný'));
  }
});

test('chordsVisible:false strips chords and drops chord-only lines and empty sections', () => {
  const text = '[G][C]\n[Ami]Slo[C]va jsou\n\n[D][E]';
  const m = songViewModel({ song: song(), text, transpose: 0, chordsVisible: false });
  assert.deepEqual(chordsOf(m), []);
  assert.equal(m.sections.length, 1);
  assert.deepEqual(m.sections[0].lines, [[{ chord: null, text: 'Slova jsou' }]]);
  assert.equal(m.chordsVisible, false);
});

test('chordsVisible defaults to true', () => {
  const m = songViewModel({ song: song(), text: '[G]la', transpose: 0 });
  assert.equal(m.chordsVisible, true);
  assert.deepEqual(chordsOf(m), ['G']);
});

test('invalid transpose input is treated as 0', () => {
  const m = songViewModel({ song: song({ key: 'C' }), text: '[C]x', transpose: 'abc' });
  assert.equal(m.key, 'C');
  assert.equal(m.transpose, 0);
});

// --- helpers ---
test('stepTranspose wraps ±12 to 0', () => {
  assert.equal(stepTranspose(0, 1), 1);
  assert.equal(stepTranspose(10, 1), 11);
  assert.equal(stepTranspose(11, 1), 0);
  assert.equal(stepTranspose(-11, -1), 0);
  assert.equal(stepTranspose(0, -1), -1);
});

test('safeHttpUrl accepts only http(s)', () => {
  assert.equal(safeHttpUrl('https://www.youtube.com/watch?v=abc'), 'https://www.youtube.com/watch?v=abc');
  assert.equal(safeHttpUrl('http://youtu.be/abc'), 'http://youtu.be/abc');
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'youtube.com/x', '', null, undefined, 42, '//x.cz']) {
    assert.equal(safeHttpUrl(bad), null, `value ${String(bad)}`);
  }
});

test('youtubeId extracts the 11-char ID from YouTube URLs only', () => {
  const id = '70QfHtKdh_0';
  assert.equal(youtubeId(`https://www.youtube.com/watch?v=${id}`), id);
  assert.equal(youtubeId(`https://youtube.com/watch?v=${id}&t=5s`), id);
  assert.equal(youtubeId(`https://youtu.be/${id}?si=x`), id);
  assert.equal(youtubeId(`https://www.youtube.com/embed/${id}`), id);
  for (const bad of ['https://example.com/watch?v=70QfHtKdh_0', 'https://www.youtube.com/watch?v=short', 'https://www.youtube.com/watch', 'javascript:alert(1)', '', null, undefined]) {
    assert.equal(youtubeId(bad), null, `value ${String(bad)}`);
  }
});

// --- source hygiene ---
test('DOM files never build HTML from strings', () => {
  for (const f of ['../public/app/views/song.js', '../public/app/ui/chord-line.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /innerHTML|insertAdjacentHTML|outerHTML/, f);
  }
});

// --- WCAG 2.5.3 Label in Name ---
test('toolbar controls: visible text is contained in the accessible name', async () => {
  const { CONTROLS } = await import('../public/app/views/song-model.js');
  const entries = Object.entries(CONTROLS ?? {});
  assert.ok(entries.length >= 10);
  for (const [k, c] of entries) {
    assert.ok(typeof c.text === 'string' && c.text, `${k} has visible text`);
    if (c.label === undefined || c.symbol) continue; // no aria-label, or a pure symbol (− + A− A+)
    // WCAG compares case-insensitively
    assert.ok(c.label.toLocaleLowerCase('cs').includes(c.text.toLocaleLowerCase('cs')), `${k}: "${c.label}" contains "${c.text}"`);
  }
});

test('song.js takes every button text and aria-label from CONTROLS', () => {
  const src = readFileSync(new URL('../public/app/views/song.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /button\(['`]/, 'no inline button texts in song.js');
  assert.doesNotMatch(src, /label: ['`]/, 'no inline aria-label strings in song.js');
});

test('main.js registers the song view and destroys the previous view', () => {
  const src = readFileSync(new URL('../public/app/main.js', import.meta.url), 'utf8');
  assert.match(src, /registerView\('song'/);
  assert.match(src, /\.destroy\?\.\(\)/);
});
