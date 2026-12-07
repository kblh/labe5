import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MIN_POINTS, gestureKey, isBlob, deriveKey, encryptWith, decryptWith, toB64, fromB64 } from '../public/app/crypto.js';
import { loadSalt, gestureFromEnv } from '../scripts/lib/keys.js';

const MSG = 'wrong gesture or damaged text';
const salt = new Uint8Array(16).fill(7);
const salt2 = new Uint8Array(16).fill(9);
let key, key2, otherKey, saltKey;

before(async () => {
  key = await deriveKey('0-1-2-5-8', salt);
  key2 = await deriveKey('0-1-2-5-8', salt);
  otherKey = await deriveKey('8-5-2-1-0', salt);
  saltKey = await deriveKey('0-1-2-5-8', salt2);
});

test('base64url helpers round-trip without padding', () => {
  const b = Uint8Array.from([251, 255, 0, 1, 2]);
  const s = toB64(b);
  assert.match(s, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(fromB64(s), b);
});

test('round-trip incl. unicode, newlines and ~50 KB', async () => {
  for (const t of ['', 'Příliš žluťoučký kůň\núpěl ďábelské ódy 🎵', 'Ž\n' + 'abc ěščř '.repeat(6000)]) {
    assert.equal(await decryptWith(key, await encryptWith(key, t)), t);
  }
});

test('blob format and random IV', async () => {
  const a = await encryptWith(key, 'text');
  const b = await encryptWith(key, 'text');
  assert.notEqual(a, b);
  assert.equal(isBlob(a), true);
  assert.equal(a.split('.').length, 3);
  assert.equal(a.split('.')[0], 'v2');
});

test('wrong key throws exact message', async () => {
  const blob = await encryptWith(key, 'secret');
  await assert.rejects(decryptWith(otherKey, blob), { message: MSG });
});

test('tampered blob throws', async () => {
  const blob = await encryptWith(key, 'secret text');
  const flip = (s, i) => s.slice(0, i) + (s[i] === 'A' ? 'B' : 'A') + s.slice(i + 1);
  await assert.rejects(decryptWith(key, flip(blob, blob.length - 3)), { message: MSG });
  await assert.rejects(decryptWith(key, flip(blob, blob.indexOf('.') + 2)), { message: MSG });
});

test('malformed input throws the same error', async () => {
  for (const bad of ['', 'v1.a.b.c', 'v2.a', 'v2.!!.??', 'v2.a.b', null, undefined, 42]) {
    await assert.rejects(decryptWith(key, bad), { message: MSG });
  }
});

test('gestureKey validation', () => {
  assert.equal(MIN_POINTS, 4);
  assert.throws(() => gestureKey([0, 1]));
  assert.throws(() => gestureKey([0, 0, 1, 2]));
  assert.throws(() => gestureKey([0, 1, 2, 9]));
  assert.equal(gestureKey([0, 1, 2, 5, 8]), '0-1-2-5-8');
});

test('isBlob', async () => {
  assert.equal(isBlob('v1.a.b.c'), false);
  assert.equal(isBlob('v2.a.b'), true);
  assert.equal(isBlob(await encryptWith(key, 'x')), true);
});

test('deriveKey: non-extractable, usages, validates gesture', async () => {
  assert.equal(key.extractable, false);
  assert.deepEqual([...key.usages].sort(), ['decrypt', 'encrypt']);
  await assert.rejects(deriveKey('0-1', salt));
  await assert.rejects(deriveKey('0-0-1-2', salt));
  await assert.rejects(deriveKey('a-b-c-d', salt));
});

test('same gesture+salt interoperate; different salt does not', async () => {
  const blob = await encryptWith(key, 'hello');
  assert.equal(await decryptWith(key2, blob), 'hello');
  await assert.rejects(decryptWith(saltKey, blob), { message: MSG });
});

test('loadSalt creates once and is stable', () => {
  const dir = mkdtempSync(join(tmpdir(), 'labe5-salt-'));
  const a = loadSalt(dir);
  assert.equal(a.length, 16);
  assert.ok(existsSync(join(dir, '_meta', 'salt')));
  assert.deepEqual(fromB64(readFileSync(join(dir, '_meta', 'salt'), 'utf8').trim()), a);
  assert.deepEqual(loadSalt(dir), a);
});

test('gestureFromEnv', () => {
  const dir = mkdtempSync(join(tmpdir(), 'labe5-env-'));
  const file = join(dir, '.env');
  assert.equal(gestureFromEnv({ LABE5_KEY: '0-1-2-5-8' }, file), '0-1-2-5-8');
  writeFileSync(file, '# comment\nOTHER=x\nLABE5_KEY="3-4-5-6" # trailing\n');
  assert.equal(gestureFromEnv({}, file), '3-4-5-6');
  writeFileSync(file, "LABE5_KEY='1-2-3-4'\n");
  assert.equal(gestureFromEnv({}, file), '1-2-3-4');
  assert.equal(gestureFromEnv({ LABE5_KEY: '' }, file), '1-2-3-4');
  assert.throws(() => gestureFromEnv({}, join(dir, 'nope')), /LABE5_KEY missing/);
  assert.throws(() => gestureFromEnv({ LABE5_KEY: '0-0-9-supersecret' }, file), (e) => {
    assert.ok(!e.message.includes('supersecret') && !e.message.includes('0-0-9'));
    return /LABE5_KEY/.test(e.message);
  });
});
