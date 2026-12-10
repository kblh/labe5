// Per-device preferences in localStorage. No DOM. Every function takes an optional `storage`
// (defaults to globalThis.localStorage). ALL storage access is try/catch-wrapped: Safari private mode,
// disabled storage or a SecurityError on merely touching `localStorage` must never throw; getters then
// return their defaults and setters silently do nothing.
//
// Keys (used verbatim, slugs may contain diacritics or odd characters):
//   labe5.t.<slug>   transposition, integer -11..11
//   labe5.fontSize   song text font size in px, integer 14..40 (default 20)
//   labe5.chords     '1' | '0' (default visible)
//   labe5.favAuthors JSON array of author ids (favorites, shown at the top of home and /authors)
//
// Transposition semantics: `def` is the song's data default (`song.transpose ?? 0`). A stored record means
// "the user chose something other than the default", so:
//   setTranspose(slug, n, storage, def)  n === def -> key removed; otherwise n is stored, INCLUDING 0
//                                        (def=2, user picks 0 -> "0" is stored, getTranspose -> 0).
//   getTranspose(slug, def, storage)     missing/corrupt/non-integer/out-of-range record -> def.
// `def` defaults to 0, so with a zero data default setTranspose(slug, 0) deletes the record.

export const TRANSPOSE_MIN = -11;
export const TRANSPOSE_MAX = 11;
export const FONT_SIZE_MIN = 14;
export const FONT_SIZE_MAX = 40;
export const FONT_SIZE_DEFAULT = 20;

const T_PREFIX = 'labe5.t.';
const FONT_KEY = 'labe5.fontSize';
const CHORDS_KEY = 'labe5.chords';
const FAV_AUTHORS_KEY = 'labe5.favAuthors';
const INT_RE = /^[+-]?\d{1,3}$/;

function resolve(storage) {
  if (storage !== undefined) return storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function read(key, storage) {
  try {
    return resolve(storage)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(key, value, storage) {
  try {
    resolve(storage)?.setItem(key, value);
  } catch { /* storage unavailable or full */ }
}

function remove(key, storage) {
  try {
    resolve(storage)?.removeItem(key);
  } catch { /* storage unavailable */ }
}

// Stored integer within [min, max], else null.
function readInt(key, min, max, storage) {
  const raw = read(key, storage);
  if (typeof raw !== 'string' || !INT_RE.test(raw)) return null;
  const n = Number(raw);
  return n >= min && n <= max ? n : null;
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, Math.round(n)));
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const validDef = (def) => (Number.isInteger(def) && def >= TRANSPOSE_MIN && def <= TRANSPOSE_MAX ? def : 0);

export function getTranspose(slug, def, storage) {
  const d = validDef(def);
  const n = readInt(T_PREFIX + slug, TRANSPOSE_MIN, TRANSPOSE_MAX, storage);
  return n ?? d;
}

export function setTranspose(slug, n, storage, def = 0) {
  if (!isNum(n)) return;
  const v = clamp(n, TRANSPOSE_MIN, TRANSPOSE_MAX);
  if (v === validDef(def)) remove(T_PREFIX + slug, storage);
  else write(T_PREFIX + slug, String(v), storage);
}

export function resetTranspose(slug, storage) {
  remove(T_PREFIX + slug, storage);
}

export function getFontSize(storage) {
  return readInt(FONT_KEY, FONT_SIZE_MIN, FONT_SIZE_MAX, storage) ?? FONT_SIZE_DEFAULT;
}

export function setFontSize(n, storage) {
  if (!isNum(n)) return;
  write(FONT_KEY, String(clamp(n, FONT_SIZE_MIN, FONT_SIZE_MAX)), storage);
}

export function getChordsVisible(storage) {
  return read(CHORDS_KEY, storage) !== '0';
}

export function setChordsVisible(visible, storage) {
  write(CHORDS_KEY, visible ? '1' : '0', storage);
}

// Favorite authors: ordered list of ids, in the order they were added. Corrupt data -> [].
export function getFavoriteAuthors(storage) {
  try {
    const v = JSON.parse(read(FAV_AUTHORS_KEY, storage) ?? '[]');
    return Array.isArray(v) ? [...new Set(v.filter(x => typeof x === 'string' && x))] : [];
  } catch {
    return [];
  }
}

export function isFavoriteAuthor(id, storage) {
  return getFavoriteAuthors(storage).includes(id);
}

// Adds or removes `id`; returns whether it is a favorite afterwards.
export function toggleFavoriteAuthor(id, storage) {
  const list = getFavoriteAuthors(storage);
  const had = list.includes(id);
  const next = had ? list.filter(x => x !== id) : [...list, id];
  if (next.length) write(FAV_AUTHORS_KEY, JSON.stringify(next), storage);
  else remove(FAV_AUTHORS_KEY, storage);
  return !had;
}
