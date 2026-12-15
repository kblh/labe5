// Song detail view model. Pure: no DOM, no storage (Node-testable).
//
// songViewModel({song, text, transpose, chordsVisible = true, authors?})
//   -> {title, authors?, key: string|null, capo: number|null, transpose, chordsVisible, sections, error?}
//   key       song.key transposed by `transpose`; an unparsable key is returned raw; missing -> null
//   sections  parseSong(text).sections with every chord transposed (a chord that cannot transpose stays as is).
//             With chordsVisible false, chords are stripped: each line becomes one lyric segment, lines that
//             held only chords are dropped and so are sections left empty.
//   error     PARSE_ERROR when the text is not valid ChordPro (sections are then []). The message never
//             echoes the parser's detail or any lyric content. Empty/missing text -> sections [] and no error.
// Never throws.
import { parseSong } from '../chord/chordpro.js';
import { transposeChord } from '../chord/notation.js';

export const PARSE_ERROR = 'Text písně se nepodařilo zpracovat';

const safeTranspose = (chord, n) => {
  if (!n) return chord;
  try {
    return transposeChord(chord, n);
  } catch {
    return chord;
  }
};

const validShift = (n) => (Number.isInteger(n) && n >= -11 && n <= 11 ? n : 0);

function stripChords(sections) {
  const out = [];
  for (const s of sections) {
    if (s.type === 'comment') {
      out.push(s);
      continue;
    }
    const lines = s.lines
      .map((segs) => segs.map((g) => g.text).join(''))
      .filter((t) => t.trim() !== '')
      .map((t) => [{ chord: null, text: t }]);
    if (lines.length) out.push({ type: s.type, lines });
  }
  return out;
}

export function songViewModel({ song, text, transpose, chordsVisible = true, authors }) {
  const n = validShift(transpose);
  const rawKey = typeof song?.key === 'string' && song.key.trim() ? song.key.trim() : null;
  const capo = Number.isInteger(song?.capo) && song.capo > 0 ? song.capo : null;
  const m = {
    title: String(song?.title ?? ''),
    key: rawKey === null ? null : safeTranspose(rawKey, n),
    capo,
    transpose: n,
    chordsVisible: chordsVisible !== false,
    sections: [],
  };
  if (authors !== undefined) m.authors = authors;
  if (typeof text !== 'string' || text.trim() === '') return m;

  let parsed;
  try {
    parsed = parseSong(text).sections;
  } catch {
    m.error = PARSE_ERROR;
    return m;
  }
  const sections = parsed.map((s) =>
    s.type === 'comment'
      ? { type: 'comment', text: s.text }
      : { type: s.type, lines: s.lines.map((segs) => segs.map((g) => ({ chord: g.chord === null ? null : safeTranspose(g.chord, n), text: g.text }))) },
  );
  m.sections = m.chordsVisible ? sections : stripChords(sections);
  return m;
}

// Visible text + accessible name of every song-view button (WCAG 2.5.3 Label in Name: when a control has
// an aria-label, it must CONTAIN the visible text; tests/web-song.test.js checks this). `symbol: true`
// marks pure-symbol buttons (− + A− A+) whose visible text is not a word, so they are exempt.
// `label` undefined -> no aria-label, the visible text is the name.
export const CONTROLS = {
  down: { text: '−', label: 'O půltón níž', symbol: true },
  up: { text: '+', label: 'O půltón výš', symbol: true },
  reset: { text: 'Původní tónina' },
  chords: { text: 'Akordy' },
  smaller: { text: 'A−', label: 'Zmenšit písmo', symbol: true },
  bigger: { text: 'A+', label: 'Zvětšit písmo', symbol: true },
  scroll: { text: 'Posouvat', label: 'Posouvat automaticky' },
  speed1: { text: '1', label: '1 – pomalu' },
  speed2: { text: '2', label: '2 – středně' },
  speed3: { text: '3', label: '3 – rychle' },
  unlock: { text: 'Odemknout' },
};

// Next transposition after a ±1 step; a full octave (±12) folds back to 0.
export function stepTranspose(n, delta) {
  const next = validShift(n) + delta;
  return Math.abs(next) >= 12 ? 0 : next;
}

// The URL itself when it parses as an absolute http(s) URL, else null (blocks javascript:, data:, ...).
export function safeHttpUrl(s) {
  if (typeof s !== 'string' || !s.trim()) return null;
  try {
    const u = new URL(s.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

// The 11-character video ID of a YouTube watch / youtu.be / embed URL, else null (used to build the embed URL).
export function youtubeId(s) {
  const href = safeHttpUrl(s);
  if (!href) return null;
  const u = new URL(href);
  const host = u.hostname.replace(/^(www|m)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = u.pathname === '/watch' ? u.searchParams.get('v') : /^\/(?:embed|shorts)\/([^/]+)/.exec(u.pathname)?.[1] ?? null;
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}
