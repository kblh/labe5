// Czech chord notation + transposition. Shared by Node and browser (no imports, no DOM).

export const ROOTS = ['C', 'C#', 'D', 'Es', 'E', 'F', 'F#', 'G', 'As', 'A', 'B', 'H'];

const QUALITIES = new Set([
  '', 'mi', '7', 'maj7', 'mi7', '6', 'mi6', '9', 'sus', 'sus4', 'add9', 'dim', 'aug', 'dim7', 'mi9', '5', '7sus',
]);

// Longest alternatives first; regex backtracking resolves Es/E+sus and As/A+sus.
const ROOT_RE = 'C#|C|D|Es|E|F#|F|G|As|A|B|H';
const CHORD_RE = new RegExp(`^(${ROOT_RE})([^/]*)(?:/(${ROOT_RE}))?$`);

export function parseChord(s) {
  if (typeof s !== 'string') return null;
  // try every root/quality split that the regex backtracking could offer
  const m = CHORD_RE.exec(s);
  if (m && QUALITIES.has(m[2])) return { root: m[1], quality: m[2], bass: m[3] ?? null };
  // regex picked the greedy root (Es/As) but quality invalid: retry with shorter root
  const m2 = /^(E|A)(sus[^/]*)(?:\/(.+))?$/.exec(s);
  if (m2 && QUALITIES.has(m2[2]) && (m2[3] === undefined || ROOTS.includes(m2[3]))) {
    return { root: m2[1], quality: m2[2], bass: m2[3] ?? null };
  }
  return null;
}

export function formatChord(c) {
  return c.root + c.quality + (c.bass ? `/${c.bass}` : '');
}

function shiftRoot(root, n) {
  const i = ROOTS.indexOf(root);
  return ROOTS[(((i + n) % 12) + 12) % 12];
}

export function transposeChord(s, n) {
  const c = parseChord(s);
  if (!c) throw new Error(`Cannot parse chord: ${JSON.stringify(s)}`);
  return formatChord({
    root: shiftRoot(c.root, n),
    quality: c.quality,
    bass: c.bass ? shiftRoot(c.bass, n) : null,
  });
}

// Import-tolerant root spellings -> canonical Czech root.
const ROOT_ALIASES = {
  C: 'C', 'C#': 'C#', Db: 'C#', D: 'D', 'D#': 'Es', Eb: 'Es', Es: 'Es', E: 'E', F: 'F', 'F#': 'F#', Gb: 'F#',
  G: 'G', 'G#': 'As', Ab: 'As', As: 'As', A: 'A', 'A#': 'B', Bb: 'B', B: 'B', H: 'H',
};

function normalizeQuality(q) {
  if (q.startsWith('maj')) return q;
  if (q.startsWith('min')) return 'mi' + q.slice(3);
  if (q.startsWith('mi')) return q;
  if (q.startsWith('m')) return 'mi' + q.slice(1);
  return q;
}

function splitRoot(str, allowLower) {
  // candidate root tokens, 2 chars then 1 char; first that yields a valid rest wins (caller validates)
  const out = [];
  for (const len of [2, 1]) {
    let tok = str.slice(0, len);
    if (tok.length !== len) continue;
    let lower = false;
    if (allowLower && /^[a-h]/.test(tok)) {
      tok = tok[0].toUpperCase() + tok.slice(1);
      lower = true;
    }
    if (Object.hasOwn(ROOT_ALIASES, tok)) out.push({ root: ROOT_ALIASES[tok], rest: str.slice(len), lower });
  }
  return out;
}

export function normalizeChord(s) {
  if (typeof s !== 'string') return null;
  const t = s.trim();
  if (!t) return null;
  const slash = t.indexOf('/');
  const head = slash === -1 ? t : t.slice(0, slash);
  const bassStr = slash === -1 ? null : t.slice(slash + 1);
  let bass = null;
  if (bassStr !== null) {
    if (!Object.hasOwn(ROOT_ALIASES, bassStr)) return null;
    bass = ROOT_ALIASES[bassStr];
  }
  for (const { root, rest, lower } of splitRoot(head, true)) {
    // lower-case roots are accepted only for explicit minor forms (ami, dmi7)
    if (lower && !rest.startsWith('mi')) continue;
    const quality = normalizeQuality(rest);
    if (QUALITIES.has(quality)) return formatChord({ root, quality, bass });
  }
  return null;
}
