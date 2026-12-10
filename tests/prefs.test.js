import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getTranspose, setTranspose, resetTranspose,
  getFontSize, setFontSize, getChordsVisible, setChordsVisible,
  FONT_SIZE_DEFAULT, FONT_SIZE_MIN, FONT_SIZE_MAX,
} from '../public/app/prefs.js';

function fakeStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    map: m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}
const throwing = {
  getItem() { throw new Error('SecurityError'); },
  setItem() { throw new Error('QuotaExceededError'); },
  removeItem() { throw new Error('SecurityError'); },
};

// --- transpose ---
test('getTranspose: missing record -> default from data', () => {
  assert.equal(getTranspose('x', 3, fakeStorage()), 3);
  assert.equal(getTranspose('x', 0, fakeStorage()), 0);
});

test('setTranspose then getTranspose round-trips', () => {
  const s = fakeStorage();
  setTranspose('x', -2, s);
  assert.equal(s.map.get('labe5.t.x'), '-2');
  assert.equal(getTranspose('x', 3, s), -2);
});

test('def=0: n===0 deletes the key', () => {
  const s = fakeStorage({ 'labe5.t.x': '5' });
  setTranspose('x', 0, s);
  assert.equal(s.map.has('labe5.t.x'), false);
  assert.equal(getTranspose('x', 0, s), 0);
});

test('def=2: choosing 0 is stored explicitly, choosing def removes the key', () => {
  const s = fakeStorage();
  setTranspose('x', 0, s, 2);
  assert.equal(s.map.get('labe5.t.x'), '0');
  assert.equal(getTranspose('x', 2, s), 0);
  setTranspose('x', 2, s, 2);
  assert.equal(s.map.has('labe5.t.x'), false);
  assert.equal(getTranspose('x', 2, s), 2);
});

test('corrupt stored values fall back to default', () => {
  for (const bad of ['abc', '99', '-12', '12', '1.5', '', ' ', '0x3', '3abc', 'NaN', 'Infinity']) {
    const s = fakeStorage({ 'labe5.t.x': bad });
    assert.equal(getTranspose('x', 4, s), 4, `value ${JSON.stringify(bad)}`);
  }
});

test('stored boundary values are accepted', () => {
  assert.equal(getTranspose('x', 0, fakeStorage({ 'labe5.t.x': '11' })), 11);
  assert.equal(getTranspose('x', 0, fakeStorage({ 'labe5.t.x': '-11' })), -11);
  assert.equal(getTranspose('x', 0, fakeStorage({ 'labe5.t.x': '+3' })), 3);
});

test('setTranspose clamps to -11..11 and rounds; non-finite is ignored', () => {
  const s = fakeStorage();
  setTranspose('x', 40, s);
  assert.equal(s.map.get('labe5.t.x'), '11');
  setTranspose('x', -40, s);
  assert.equal(s.map.get('labe5.t.x'), '-11');
  setTranspose('x', 2.4, s);
  assert.equal(s.map.get('labe5.t.x'), '2');
  setTranspose('x', NaN, s);
  setTranspose('x', Infinity, s);
  setTranspose('x', '3', s);
  assert.equal(s.map.get('labe5.t.x'), '2');
});

test('invalid default falls back to 0', () => {
  assert.equal(getTranspose('x', undefined, fakeStorage()), 0);
  assert.equal(getTranspose('x', 'abc', fakeStorage()), 0);
  assert.equal(getTranspose('x', 99, fakeStorage()), 0);
});

test('resetTranspose removes the key', () => {
  const s = fakeStorage({ 'labe5.t.x': '3', 'labe5.t.y': '1' });
  resetTranspose('x', s);
  assert.equal(s.map.has('labe5.t.x'), false);
  assert.equal(s.map.get('labe5.t.y'), '1');
  assert.equal(getTranspose('x', 2, s), 2);
});

test('slugs with diacritics and odd chars are used verbatim', () => {
  const s = fakeStorage();
  setTranspose('žluťoučký kůň/?#', 5, s);
  assert.equal(s.map.get('labe5.t.žluťoučký kůň/?#'), '5');
  assert.equal(getTranspose('žluťoučký kůň/?#', 0, s), 5);
});

test('throwing storage: getters return defaults, setters do not throw', () => {
  assert.equal(getTranspose('x', 3, throwing), 3);
  assert.doesNotThrow(() => setTranspose('x', 2, throwing));
  assert.doesNotThrow(() => setTranspose('x', 0, throwing));
  assert.doesNotThrow(() => resetTranspose('x', throwing));
  assert.equal(getFontSize(throwing), FONT_SIZE_DEFAULT);
  assert.doesNotThrow(() => setFontSize(24, throwing));
  assert.equal(getChordsVisible(throwing), true);
  assert.doesNotThrow(() => setChordsVisible(false, throwing));
});

test('missing storage (null) behaves like throwing storage', () => {
  assert.equal(getTranspose('x', 3, null), 3);
  assert.doesNotThrow(() => setTranspose('x', 2, null));
  assert.equal(getFontSize(null), FONT_SIZE_DEFAULT);
  assert.equal(getChordsVisible(null), true);
});

// --- font size ---
test('font size: default 20, bounds 14..40', () => {
  assert.equal(FONT_SIZE_DEFAULT, 20);
  assert.equal(FONT_SIZE_MIN, 14);
  assert.equal(FONT_SIZE_MAX, 40);
  assert.equal(getFontSize(fakeStorage()), 20);
});

test('font size: round-trip, clamping on set', () => {
  const s = fakeStorage();
  setFontSize(26, s);
  assert.equal(s.map.get('labe5.fontSize'), '26');
  assert.equal(getFontSize(s), 26);
  setFontSize(100, s);
  assert.equal(getFontSize(s), 40);
  setFontSize(2, s);
  assert.equal(getFontSize(s), 14);
  setFontSize(NaN, s);
  assert.equal(getFontSize(s), 14);
});

test('font size: corrupt or out-of-range stored values -> default', () => {
  for (const bad of ['abc', '', '13', '41', '20.5', '-20', 'px']) {
    assert.equal(getFontSize(fakeStorage({ 'labe5.fontSize': bad })), 20, `value ${JSON.stringify(bad)}`);
  }
  assert.equal(getFontSize(fakeStorage({ 'labe5.fontSize': '14' })), 14);
  assert.equal(getFontSize(fakeStorage({ 'labe5.fontSize': '40' })), 40);
});

// --- chords flag ---
test('chords visible: default true, stored as 1/0, corrupt -> true', () => {
  const s = fakeStorage();
  assert.equal(getChordsVisible(s), true);
  setChordsVisible(false, s);
  assert.equal(s.map.get('labe5.chords'), '0');
  assert.equal(getChordsVisible(s), false);
  setChordsVisible(true, s);
  assert.equal(s.map.get('labe5.chords'), '1');
  assert.equal(getChordsVisible(s), true);
  for (const bad of ['abc', '', 'false', '2']) {
    assert.equal(getChordsVisible(fakeStorage({ 'labe5.chords': bad })), true, `value ${JSON.stringify(bad)}`);
  }
});

// --- favorite authors ---
import { getFavoriteAuthors, isFavoriteAuthor, toggleFavoriteAuthor } from '../public/app/prefs.js';

test('favorite authors: toggle adds, removes and keeps order', () => {
  const s = fakeStorage();
  assert.deepEqual(getFavoriteAuthors(s), []);
  assert.equal(toggleFavoriteAuthor('b', s), true);
  assert.equal(toggleFavoriteAuthor('a', s), true);
  assert.deepEqual(getFavoriteAuthors(s), ['b', 'a']);
  assert.equal(isFavoriteAuthor('a', s), true);
  assert.equal(toggleFavoriteAuthor('b', s), false);
  assert.deepEqual(getFavoriteAuthors(s), ['a']);
  toggleFavoriteAuthor('a', s);
  assert.equal(s.map.has('labe5.favAuthors'), false);
});

test('favorite authors: corrupt or unavailable storage -> []', () => {
  assert.deepEqual(getFavoriteAuthors(fakeStorage({ 'labe5.favAuthors': '{oops' })), []);
  assert.deepEqual(getFavoriteAuthors(fakeStorage({ 'labe5.favAuthors': '{"a":1}' })), []);
  assert.deepEqual(getFavoriteAuthors(throwing), []);
  assert.doesNotThrow(() => toggleFavoriteAuthor('a', throwing));
});
