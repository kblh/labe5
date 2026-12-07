import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSong, ChordProError, chordsIn, transposeSong } from '../public/app/chord/chordpro.js';

const throwsAt = (text, line) =>
  assert.throws(() => parseSong(text), (e) => e instanceof ChordProError && e.line === line);

test('verse with chord mid-word', () => {
  assert.deepEqual(parseSong('{sov}\nTen[C]krát\n{eov}'), {
    sections: [{ type: 'verse', lines: [[{ chord: null, text: 'Ten' }, { chord: 'C', text: 'krát' }]] }],
  });
});

test('long directive forms, chorus and bridge', () => {
  const s = parseSong('{start_of_chorus}\na\n{end_of_chorus}\n{sob}\nb\n{eob}');
  assert.deepEqual(s.sections.map((x) => x.type), ['chorus', 'bridge']);
});

test('comment directive, short and long form', () => {
  assert.deepEqual(parseSong('{comment: Capo 2}').sections, [{ type: 'comment', text: 'Capo 2' }]);
  assert.deepEqual(parseSong('{c: X}').sections, [{ type: 'comment', text: 'X' }]);
});

test('comment inside block splits the block in natural order', () => {
  const s = parseSong('{sov}\na\n{comment: x}\nb\n{eov}');
  assert.deepEqual(s.sections.map((x) => x.type), ['verse', 'comment', 'verse']);
});

test('plain sections separated by blank lines; blank lines inside blocks are dropped', () => {
  const s = parseSong('a\nb\n\nc\n{sov}\nx\n\ny\n{eov}');
  assert.deepEqual(s.sections.map((x) => [x.type, x.lines.length]), [['plain', 2], ['plain', 1], ['verse', 2]]);
});

test('empty and whitespace input', () => {
  assert.deepEqual(parseSong(''), { sections: [] });
  assert.deepEqual(parseSong('  \n\n \t\n'), { sections: [] });
});

test('text without chords and chords without text', () => {
  assert.deepEqual(parseSong('hello').sections[0].lines, [[{ chord: null, text: 'hello' }]]);
  assert.deepEqual(parseSong('[C] [F] [G]').sections[0].lines, [[
    { chord: 'C', text: ' ' }, { chord: 'F', text: ' ' }, { chord: 'G', text: '' },
  ]]);
});

test('chord at line start, repeat marks are text, CRLF', () => {
  assert.deepEqual(parseSong('[C]ahoj').sections[0].lines[0], [{ chord: 'C', text: 'ahoj' }]);
  assert.deepEqual(parseSong('|: a :|').sections[0].lines[0], [{ chord: null, text: '|: a :|' }]);
  assert.equal(parseSong('a\r\nb').sections[0].lines.length, 2);
});

test('errors carry 1-based line', () => {
  throwsAt('a\n{xyz}', 2);
  throwsAt('a\n{sov}\nb', 2);
  throwsAt('a\nb\n{eov}', 3);
  throwsAt('{sov}\n{soc}\n{eoc}\n{eov}', 2);
  throwsAt('{sov}\nx\n{eoc}', 3);
  throwsAt('a\n[Am]x', 2);
  throwsAt('[]x', 1);
});

test('chordsIn', () => {
  assert.deepEqual(chordsIn('{sov}\n[C]a [G]b\n{eov}\n[C]c\n{comment: [X]}'), ['C', 'G', 'C']);
  assert.deepEqual(chordsIn('none'), []);
});

test('transposeSong', () => {
  assert.equal(transposeSong('[H]a [C]b', 1), '[C]a [C#]b');
  assert.equal(transposeSong('{comment: [H] x}\n[D7/F#]y', 2), '{comment: [H] x}\n[E7/As]y');
  assert.throws(() => transposeSong('[Am]x', 1));
});
