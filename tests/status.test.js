import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { statusModel } from '../public/app/status.js';

const HASH = '3f9a2c71d0e4b5a6';

test('data version is the shortened meta.hash', () => {
  assert.equal(statusModel({ hash: HASH, swReady: false, online: true }), 'Data 3f9a2c71');
});

test('offline ready once the service worker is active', () => {
  assert.equal(statusModel({ hash: HASH, swReady: true, online: true }), 'Data 3f9a2c71 · offline připraveno');
});

test('offline wins over ready', () => {
  assert.equal(statusModel({ hash: HASH, swReady: true, online: false }), 'Data 3f9a2c71 · offline');
  assert.equal(statusModel({ hash: HASH, swReady: false, online: false }), 'Data 3f9a2c71 · offline');
});

test('built date is preferred when present', () => {
  assert.equal(statusModel({ hash: HASH, built: '2026-12-07T10:00:00Z', swReady: false, online: true }), 'Data 2026-12-07 (3f9a2c71)');
});

test('missing hash / unknown inputs never throw', () => {
  assert.equal(statusModel({}), '');
  assert.equal(statusModel(), '');
  assert.equal(statusModel({ swReady: true, online: true }), 'offline připraveno');
  assert.equal(statusModel({ hash: 42, online: true }), '');
});

test('status.js is DOM-free', () => {
  const src = readFileSync(new URL('../public/app/status.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /\bdocument\b|\bwindow\b|navigator/);
});
