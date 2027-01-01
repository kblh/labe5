// "Chords above the text line" -> ChordPro. Node only (import/migration tooling).
//
// Column rule: a chord whose "[" sits at column c of the chord line is inserted
// before character c of the following text line (column measured on the full
// line, before the "1." / "R:" prefix and the indentation are removed). Chords
// that fall inside the removed prefix go to the start of the remaining text.
//
// Verified against the 98 songs of instructions/export-playlist.xml (742 chord/text
// line pairs): counting how often a shifted column lands on a word start, offset 0
// (the "[" column) scores 592 hits, +1 (the chord letter) 348, -1 274, +-2/3 less.
// The source is not cleanly aligned (it was typed for a proportional font), so no
// fixed shift fixes it; the "[" column is the best single rule and is kept as is.
// Nothing is snapped: a chord inserted between two letters is reported as an
// informational 'mid-word' issue only.
//
// Plain chord lines (no brackets, "Am   F   C" above a text line) are first converted to
// bracket form, keeping every token's start column (the "[" lands on the token's column).
// Guard, so lyrics are never converted: the line must be non-blank, every whitespace token
// must start with an uppercase letter and normalize to a valid chord, AND one of
//   - >= 2 tokens,
//   - 1 token with a clear suffix (any quality or a /bass: Ami, Am, 7, maj7, sus, dim, F/C ...),
//   - 1 bare-root token (C, G, H ...) whose next line is a text line and whose previous line
//     is blank, the start, or a verse/chorus marker.
// "A potom sel dal" stays text (not every token is a chord); a lone "A" in running prose does too.
//
// Tabs expand to tab stops every 8 columns (a "[C]\t[G]" puts [G] at column 8).
// On the two songs of the export that contain tabs this fits clearly better than
// a fixed run of 8 spaces (80 vs 52 word-start hits of 110 chords).

import { normalizeChord, parseChord } from '../../public/app/chord/notation.js';
import { parseSong, transposeSong, ChordProError } from '../../public/app/chord/chordpro.js';

/** @typedef {{line: number, kind: 'tablature'|'unparsable'|'overhang'|'tab-char'|'mid-word', detail: string}} Issue */

const TOKEN_RE = /\[([^\]]*)\]/g;

/**
 * Issue details and reports must never quote lyrics: bracket content is shown only when it is one short
 * token (no whitespace, at most 12 characters), otherwise just its length.
 */
export function safeBracket(content, [open, close] = ['[', ']']) {
  const s = String(content ?? '');
  return /^[^\s]{1,12}$/.test(s) ? `${open}${s}${close}` : `(text, ${[...s].length} znaků)`;
}

/** Applies safeBracket to every [..] and {..} in a message (e.g. a ChordProError text). */
export function redactBrackets(msg) {
  return String(msg)
    .replace(/\[([^\]]*)\]/g, (_, c) => safeBracket(c))
    .replace(/\{([^}]*)\}/g, (_, c) => safeBracket(c, ['{', '}']));
}
const DIRECTIVE_RE = /^\s*\{([^}]*)\}\s*$/;
const VERSE_RE = /^\s*\d{1,2}\s*[.:]\s*/;
// R. R: R, Ref. Ref: Ref : REF: ref: RF: R1, R2 Ref<space> ; never "Rok", "Ráno", ...
const CHORUS_RE = /^\s*(?:ref|rf|r)(?:\s*\d+)?(?:\s*[.:,]|(?=\s|$))\s*/i;
const TAB_RE = /(?:^|\()[0-9xX]{6}(?:\)|$)/;
const LETTER_RE = /\p{L}/u;

function expandTabs(line) {
  let out = '';
  for (const ch of line) out += ch === '\t' ? ' '.repeat(8 - (out.length % 8)) : ch;
  return out;
}

const isBlank = (l) => l.trim() === '';
const isChordLine = (l) => l.includes('[') && l.replace(TOKEN_RE, '').trim() === '';

function marker(line) {
  const v = VERSE_RE.exec(line);
  if (v) return { type: 'verse', len: v[0].length };
  const r = CHORUS_RE.exec(line);
  if (r) return { type: 'chorus', len: r[0].length };
  return null;
}

const isMarkerOnly = (l) => {
  const m = marker(l);
  return m !== null && m.len >= l.length;
};
const isTextLine = (l) => l !== undefined && !isBlank(l) && !isChordLine(l) && !isMarkerOnly(l);

const chordTokens = (line) => [...line.matchAll(TOKEN_RE)].map((m) => ({ col: m.index, tok: m[0] }));

// Insert the chords of chordLine into textLine; prefixLen chars of textLine are dropped.
function merge(chordLine, textLine, prefixLen, lineNo, issues) {
  const body = textLine.slice(prefixLen);
  const at = new Map(); // body position -> tokens
  const over = [];
  for (const { col, tok } of chordTokens(chordLine)) {
    const c = Math.max(0, col - prefixLen);
    if (c >= body.length) {
      over.push(tok);
      issues.push({ line: lineNo, kind: 'overhang', detail: `${redactBrackets(tok)} at column ${col} is past the end of the text` });
      continue;
    }
    if (c > 0 && LETTER_RE.test(body[c - 1]) && LETTER_RE.test(body[c])) {
      const w0 = body.slice(0, c).search(/\S*$/);
      const w1 = c + body.slice(c).search(/\s|$/);
      issues.push({ line: lineNo, kind: 'mid-word', detail: `${redactBrackets(tok)} inside a word (${[...body.slice(w0, w1)].length} chars)` });
    }
    if (!at.has(c)) at.set(c, []);
    at.get(c).push(tok);
  }
  let out = '';
  for (let i = 0; i < body.length; i++) out += (at.get(i) ?? []).join('') + body[i];
  return out + over.join(' ');
}

const plainChord = (t) => /^[A-H]/.test(t) && !t.includes('[') && normalizeChord(norm(t)) !== null && parseChord(norm(t)) !== null;
const plainTokens = (l) => {
  if (isBlank(l) || l.includes('[') || l.includes('{')) return null;
  const toks = [...l.matchAll(/\S+/g)].map((m) => ({ col: m.index, tok: m[0] }));
  return toks.every((t) => plainChord(t.tok)) ? toks : null;
};

// A plain chord line that proves the text is a chord sheet: >= 2 tokens, or one token with a suffix/bass.
function isClearChordLine(l) {
  const toks = plainTokens(l);
  if (!toks) return false;
  if (toks.length > 1) return true;
  const p = parseChord(norm(toks[0].tok));
  return p.quality !== '' || p.bass !== null;
}

// "3. Ami    G" above "   text": the verse number sits on the chord line. Move the number to the text line
// and keep the chords at their columns, so the usual chord-line/text-line merge (and verse detection) applies.
function moveMarkerToText(src) {
  return src.map((l, i) => {
    if (l.includes('[') || l.includes('{')) return l;
    const m = marker(l);
    if (!m || m.len >= l.length) return l;
    const rest = l.slice(m.len);
    const next = src[i + 1];
    if (!plainTokens(rest) || !isClearChordLine(rest)) return l;
    if (next === undefined || isBlank(next) || next.includes('[') || next.includes('{') || marker(next)) return l;
    if (next.length - next.trimStart().length < m.len || plainTokens(next)) return l;
    src[i + 1] = l.slice(0, m.len) + next.slice(m.len);
    return ' '.repeat(m.len) + rest;
  });
}

function bracketizePlain(src) {
  // Chord evidence elsewhere in the text (a clear plain chord line or any [chord]) lets a lone bare root
  // in the middle of a verse count as a chord; without it "A" between lyrics stays text.
  const hasEvidence = src.some((l) => isClearChordLine(l) || /\[[^\]]+\]/.test(l));
  return src.map((l, i) => {
    const toks = plainTokens(l);
    if (!toks) return l;
    if (toks.length === 1) {
      const p = parseChord(norm(toks[0].tok));
      const clear = p.quality !== '' || p.bass !== null;
      if (!clear) {
        const next = src[i + 1];
        const prev = src[i - 1];
        const nextText = next !== undefined && !isBlank(next) && !isChordLine(next) && !isMarkerOnly(next) && !plainTokens(next);
        const prevOk = prev === undefined || isBlank(prev) || isMarkerOnly(prev);
        if (!(nextText && (prevOk || hasEvidence))) return l;
      }
    }
    let out = '';
    for (const { col, tok } of toks) {
      out += ' '.repeat(Math.max(out.length === 0 ? col : 1, col - out.length)) + `[${tok}]`;
    }
    return out;
  });
}

function alignInternal(raw) {
  const issues = [];
  const src0 = String(raw)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l, i) => {
      if (l.includes('\t')) {
        issues.push({ line: i + 1, kind: 'tab-char', detail: 'tab expanded to 8-column tab stops' });
        l = expandTabs(l);
      }
      return l.replaceAll('[:', '|:').replaceAll(':]', ':|').trimEnd();
    });

  const src = bracketizePlain(moveMarkerToText(src0));
  const out = []; // {text, line}
  let open = null; // 'verse' | 'chorus'
  const emit = (text, line) => out.push({ text, line });
  const close = (line) => {
    if (!open) return;
    emit(open === 'verse' ? '{eov}' : '{eoc}', line);
    emit('', line);
    open = null;
  };
  const start = (type, line) => {
    close(line);
    open = type;
    emit(type === 'verse' ? '{sov}' : '{soc}', line);
  };

  for (let i = 0; i < src.length; i++) {
    const l = src[i];
    const lineNo = i + 1;
    if (isBlank(l)) {
      close(lineNo);
      emit('', lineNo);
      continue;
    }
    if (isChordLine(l)) {
      const next = src[i + 1];
      // a line that already carries inline [chords] is never a merge target: merging by
      // column would put tokens next to/inside its own tokens ("[[Emi]", "[EmiG]")
      if (isTextLine(next) && !/\[[^\]]*\]/.test(next)) {
        const m = marker(next);
        if (m) start(m.type, lineNo);
        const prefixLen = m ? m.len : next.length - next.trimStart().length;
        // a merged line is attributed to the chord line: that is where its brackets were typed
        emit(merge(l, next, prefixLen, lineNo, issues), lineNo);
        i++;
      } else {
        emit(chordTokens(l).map((t) => t.tok).join(' '), lineNo);
      }
      continue;
    }
    const m = marker(l);
    if (m && m.len >= l.length) {
      // marker alone: opens a section, or (followed by blank/EOF) refers to a repeated chorus/verse
      const next = src[i + 1];
      if (next === undefined || isBlank(next)) {
        close(lineNo);
        emit(`{comment: ${l.trim()}}`, lineNo);
      } else {
        start(m.type, lineNo);
      }
      continue;
    }
    if (m) start(m.type, lineNo);
    emit(l.slice(m ? m.len : 0).trimStart(), lineNo);
  }
  close(src.length);

  // collapse blank runs, trim leading/trailing blanks
  const lines = [];
  for (const o of out) {
    if (o.text === '' && (lines.length === 0 || lines[lines.length - 1].text === '')) continue;
    lines.push(o);
  }
  while (lines.length && lines[lines.length - 1].text === '') lines.pop();
  return { lines, issues };
}

/** @returns {{text: string, issues: Issue[]}} */
export function alignToChordPro(raw) {
  const { lines, issues } = alignInternal(raw);
  return { text: lines.map((l) => l.text).join('\n'), issues };
}

function norm(s) {
  return normalizeChord(s.replace(/7maj$/, 'maj7'));
}

// Replace one bracket's content; returns the replacement text.
function normalizeToken(content, lineNo, issues) {
  const t = content.trim();
  if (t === '') {
    issues.push({ line: lineNo, kind: 'unparsable', detail: 'empty []' });
    return '';
  }
  if (TAB_RE.test(t)) {
    issues.push({ line: lineNo, kind: 'tablature', detail: `${safeBracket(content)} is a fingering, not a chord` });
    return t;
  }
  const c = norm(t);
  if (c) return `[${c}]`;
  const parts = t.split(/[\s,]+/).filter(Boolean);
  if (parts.length > 1) {
    const cs = parts.map(norm);
    if (cs.every(Boolean)) return cs.map((x) => `[${x}]`).join(' ');
  }
  issues.push({ line: lineNo, kind: 'unparsable', detail: `${safeBracket(content)} is not a chord, kept as text` });
  return t;
}

function normalizeInternal(lines, issues) {
  const out = [];
  for (const { text, line } of lines) {
    if (DIRECTIVE_RE.test(text)) {
      out.push({ text, line });
      continue;
    }
    const res = text.replace(TOKEN_RE, (_, content) => normalizeToken(content, line, issues));
    if (!isBlank(text) && isBlank(res)) continue; // line consisted only of removed brackets
    out.push({ text: res.trimEnd(), line });
  }
  return out;
}

/** @returns {{text: string, issues: Issue[]}} */
export function normalizeSong(text) {
  const issues = [];
  const lines = String(text)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((t, i) => ({ text: t, line: i + 1 }));
  return { text: normalizeInternal(lines, issues).map((l) => l.text).join('\n'), issues };
}

// Final check of the import result: reports what would stay out of transposition.
//  - 'stray-chord': a line outside brackets that consists only of valid chords (a chord line the converter left
//    as text, e.g. a lone "D" in the middle of a verse without any other chord evidence);
//  - 'untransposable': a bracketed chord that transposeSong cannot shift.
// Reported, never changed: the source text must not be edited behind the user's back.
function checkChords(lines, text, issues) {
  for (const { text: t, line } of lines) {
    if (isBlank(t) || t.includes('[') || t.includes('{')) continue;
    const toks = t.trim().split(/\s+/);
    if (toks.every((x) => /^[A-H]/.test(x) && parseChord(norm(x)) !== null)) {
      issues.push({ line, kind: 'stray-chord', detail: 'line of chords left as text, it will not transpose' });
    }
  }
  try {
    transposeSong(text, 1);
  } catch (e) {
    issues.push({ line: 0, kind: 'untransposable', detail: redactBrackets(e.message) });
  }
}

/** Align + normalize; the result always passes parseSong. Issue lines refer to `raw`. */
export function importSong(raw) {
  const { lines: aligned, issues } = alignInternal(raw);
  const lines = normalizeInternal(aligned, issues);
  // Safety net: neutralise whatever parseSong still rejects (e.g. "{R}" typed as text).
  // Every bracket and brace character of the offending line becomes a parenthesis, so a
  // neutralised line can never be rejected again: each round fixes a new line, and
  // lines.length + 1 rounds always suffice.
  const neutral = new Set();
  for (let round = 0; ; round++) {
    const text = lines.map((l) => l.text).join('\n');
    try {
      parseSong(text);
      checkChords(lines, text, issues);
      return { text, issues };
    } catch (e) {
      if (!(e instanceof ChordProError)) throw e;
      const idx = e.line - 1;
      if (round > lines.length || neutral.has(idx) || !lines[idx]) {
        throw new Error(`importSong: cannot make output parseable (${redactBrackets(e.message)})`);
      }
      neutral.add(idx);
      const bad = lines[idx];
      issues.push({ line: bad.line, kind: 'unparsable', detail: `${redactBrackets(e.message.replace(/ \(line \d+\)$/, ''))}; brackets kept as text` });
      bad.text = bad.text.replace(/[[{]/g, '(').replace(/[\]}]/g, ')');
    }
  }
}
