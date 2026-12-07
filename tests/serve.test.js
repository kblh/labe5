import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { createStaticServer } from '../scripts/serve.js';

let server, port;
const parent = mkdtempSync(join(tmpdir(), 'serve-'));
const root = join(parent, 'public');

before(async () => {
  mkdirSync(join(root, 'app'), { recursive: true });
  writeFileSync(join(root, 'index.html'), '<!doctype html>');
  writeFileSync(join(root, 'sw.js'), '//sw');
  writeFileSync(join(root, 'manifest.webmanifest'), '{}');
  writeFileSync(join(root, 'data.json'), '{}');
  writeFileSync(join(root, 'app', 'main.js'), '//m');
  writeFileSync(join(parent, 'secret.txt'), 'SECRET');
  server = createStaticServer(root);
  await new Promise((r) => server.listen(0, r));
  port = server.address().port;
});
after(() => server.close());

// raw request so the client does not normalize ../ away
const get = (path) => new Promise((resolve, reject) => {
  request({ host: '127.0.0.1', port, path }, (res) => {
    let body = '';
    res.on('data', (c) => (body += c));
    res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
  }).on('error', reject).end();
});

test('serves index at / with html mime', async () => {
  const r = await get('/');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /text\/html/);
});

test('mime types for js, json, webmanifest', async () => {
  assert.match((await get('/app/main.js')).headers['content-type'], /text\/javascript/);
  assert.match((await get('/data.json')).headers['content-type'], /application\/json/);
  assert.match((await get('/manifest.webmanifest')).headers['content-type'], /manifest\+json/);
});

test('sw.js is no-cache', async () => {
  assert.equal((await get('/sw.js')).headers['cache-control'], 'no-cache');
});

test('path traversal never escapes root', async () => {
  for (const p of ['/../secret.txt', '/..%2Fsecret.txt', '/%2e%2e/secret.txt', '/app/../../secret.txt', '/..%5Csecret.txt', '/%00']) {
    const r = await get(p);
    assert.equal(r.status, 404, p);
    assert.ok(!r.body.includes('SECRET'), p);
  }
});

test('dotfiles and dot segments are 404', async () => {
  writeFileSync(join(root, '.env'), 'SECRET');
  mkdirSync(join(root, '.hidden'), { recursive: true });
  writeFileSync(join(root, '.hidden', 'a.txt'), 'SECRET');
  for (const p of ['/.env', '/%2eenv', '/.hidden/a.txt', '/app/.x']) {
    const r = await get(p);
    assert.equal(r.status, 404, p);
    assert.ok(!r.body.includes('SECRET'), p);
  }
});

test('missing file and directory without index -> 404', async () => {
  assert.equal((await get('/nope.js')).status, 404);
  assert.equal((await get('/app')).status, 404);
});
