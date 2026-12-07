// ChordPro subset parser + body transposition. Shared by Node and browser (no Node imports, no DOM).
import { parseChord, transposeChord } from './notation.js';

export class ChordProError extends Error {
  constructor(message, line) {
    super(`${message} (line ${line})`);
    this.name = 'ChordProError';
    this.line = line;
  }
}

const BLOCKS = { sov: 'verse', soc: 'chorus', sob: 'bridge', start_of_verse: 'verse', start_of_chorus: 'chorus', start_of_bridge: 'bridge' };
const ENDS = { eov: 'verse', eoc: 'chorus', eob: 'bridge', end_of_verse: 'verse', end_of_chorus: 'chorus', end_of_bridge: 'bridge' };
const COMMENTS = new Set(['comment', 'c']);

const DIRECTIVE_RE = /^\s*\{([^}]*)\}\s*$/;
const BRACKET_RE = /\[([^\]]*)\]/g;

const splitLines = (text) => text.split(/\r?\n/);

function parseDirective(body) {
  const i = body.indexOf(':');
  return i < 0 ? { name: body.trim(), arg: '' } : { name: body.slice(0, i).trim(), arg: body.slice(i + 1).trim() };
}

function parseLine(raw, lineNo) {
  const segs = [];
  let last = 0;
  let cur = null;
  for (const m of raw.matchAll(BRACKET_RE)) {
    const pre = raw.slice(last, m.index);
    if (cur) cur.text = pre;
    else if (pre) segs.push({ chord: null, text: pre });
    if (!parseChord(m[1])) throw new ChordProError(`Invalid chord [${m[1]}]`, lineNo);
    cur = { chord: m[1], text: '' };
    segs.push(cur);
    last = m.index + m[0].length;
  }
  const rest = raw.slice(last);
  if (cur) cur.text = rest;
  else if (rest) segs.push({ chord: null, text: rest });
  return segs;
}

// Sections: {sov}/{soc}/{sob} blocks; blank lines inside a block are dropped.
// Outside blocks, consecutive lines form a 'plain' section and a blank line ends it.
// {comment: x} yields a comment section at its position; inside a block it splits
// the block (same type resumes after the comment). Empty blocks yield no section.
export function parseSong(text) {
  const sections = [];
  let block = null; // type of open block, with line of opening
  let blockLine = 0;
  let cur = null; // section currently receiving lines

  const lines = splitLines(text);
  lines.forEach((raw, idx) => {
    const lineNo = idx + 1;
    const d = DIRECTIVE_RE.exec(raw);
    if (d) {
      const { name, arg } = parseDirective(d[1]);
      if (BLOCKS[name]) {
        if (block) throw new ChordProError(`Nested {${name}}`, lineNo);
        block = BLOCKS[name];
        blockLine = lineNo;
        cur = null;
      } else if (ENDS[name]) {
        if (!block) throw new ChordProError(`{${name}} without opening`, lineNo);
        if (ENDS[name] !== block) throw new ChordProError(`{${name}} does not match open ${block}`, lineNo);
        block = null;
        cur = null;
      } else if (COMMENTS.has(name)) {
        sections.push({ type: 'comment', text: arg });
        cur = null;
      } else {
        throw new ChordProError(`Unknown directive {${name}}`, lineNo);
      }
      return;
    }
    if (raw.trim() === '') {
      if (!block) cur = null;
      return;
    }
    if (!cur) {
      cur = { type: block ?? 'plain', lines: [] };
      sections.push(cur);
    }
    cur.lines.push(parseLine(raw, lineNo));
  });
  if (block) throw new ChordProError(`Unclosed ${block} block`, blockLine);
  return { sections };
}

export function chordsIn(text) {
  const out = [];
  for (const raw of splitLines(text)) {
    if (DIRECTIVE_RE.test(raw)) continue;
    for (const m of raw.matchAll(BRACKET_RE)) out.push(m[1]);
  }
  return out;
}

export function transposeSong(text, n) {
  return splitLines(text)
    .map((raw) => (DIRECTIVE_RE.test(raw) ? raw : raw.replace(BRACKET_RE, (_, c) => `[${transposeChord(c, n)}]`)))
    .join('\n');
}
