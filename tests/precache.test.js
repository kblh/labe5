import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildPrecache, checkBuild } from '../scripts/lib/precache.js';
import { renderSw } from '../scripts/lib/sw-template.js';
import { registerSw } from '../public/app/sw-register.js';
import { build } from '../scripts/build.js';
import { deriveKey, encryptWith, toB64 } from '../public/app/crypto.js';

function tree(files) {
  const dir = mkdtempSync(join(tmpdir(), 'precache-'));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(join(dir, rel, '..'), { recursive: true });
    writeFileSync(join(dir, rel), content);
  }
  return dir;
}
const SHELL = {
  'index.html': '<!doctype html>',
  'app/main.js': 'x',
  'app/views/song.js': 'y',
  'css/app.css': 'z',
  'icons/icon-192.png': Buffer.from([1, 2, 3]),
  'manifest.webmanifest': '{}',
  'data.json': '{}',
};

// --- buildPrecache ---

test('same files -> same version; one changed byte -> different version', () => {
  const a = buildPrecache(tree(SHELL));
  const b = buildPrecache(tree(SHELL));
  assert.equal(a.version, b.version);
  assert.match(a.version, /^[0-9a-f]{8,}$/);
  const c = buildPrecache(tree({ ...SHELL, 'app/main.js': 'X' }));
  assert.notEqual(a.version, c.version);
  const d = buildPrecache(tree({ ...SHELL, 'icons/icon-192.png': Buffer.from([1, 2, 4]) }));
  assert.notEqual(a.version, d.version);
});

test('renaming a file changes the version (paths are hashed too)', () => {
  const { 'app/main.js': m, ...rest } = SHELL;
  const a = buildPrecache(tree(SHELL));
  const b = buildPrecache(tree({ ...rest, 'app/main2.js': m }));
  assert.notEqual(a.version, b.version);
});

test('files: sorted posix paths, excludes sw.js, precache.json, dev/ and dotfiles', () => {
  const dir = tree({
    ...SHELL,
    'sw.js': 'old sw',
    'precache.json': '{}',
    'dev/fixture.json': '{}',
    'dev/sub/x.js': '',
    '.DS_Store': 'junk',
    'css/.hidden': 'junk',
  });
  const { files } = buildPrecache(dir);
  assert.deepEqual(files, [...Object.keys(SHELL)].sort());
  assert.ok(files.includes('app/views/song.js'));
  assert.ok(files.includes('data.json'));
});

test('sw.js, precache.json and dev/ do not affect the version', () => {
  const a = buildPrecache(tree(SHELL));
  const b = buildPrecache(tree({ ...SHELL, 'sw.js': 'a', 'precache.json': 'b', 'dev/fixture.json': 'c' }));
  assert.equal(a.version, b.version);
});

// --- renderSw ---

const PRE = { version: 'abc123def456', files: ['app/main.js', 'css/app.css', 'data.json', 'index.html'] };

test('renderSw contains the versioned cache name and every file', () => {
  const src = renderSw(PRE);
  assert.ok(src.includes('labe5-abc123def456'));
  for (const f of PRE.files) assert.ok(src.includes(JSON.stringify(f)), f);
});

test('generated SW parses', () => {
  assert.doesNotThrow(() => new vm.Script(renderSw(PRE)));
  assert.doesNotThrow(() => new vm.Script(renderSw({ version: '0', files: [] })));
});

test('renderSw rejects a version that is not a plain token', () => {
  assert.throws(() => renderSw({ version: "x'; evil()", files: [] }));
});

// Runs the generated SW in a sandbox with fake self/caches/fetch so its behaviour is testable in Node.
function loadSw(pre = PRE, { network = async (req) => ({ ok: true, from: 'network', url: req.url ?? req }) } = {}) {
  const listeners = {};
  const store = new Map(); // cacheName -> Map(url -> response)
  const log = { skipWaiting: 0, claim: 0, added: [], fetched: [] };
  const BASE = 'https://x.test/labe5/';
  class Req {
    constructor(input, init = {}) {
      this.url = new URL(input.url ?? input, BASE).href;
      this.cache = init.cache;
      this.method = init.method ?? 'GET';
      this.mode = init.mode ?? 'cors';
    }
  }
  const urlOf = (r) => (typeof r === 'string' ? new URL(r, BASE).href : r.url);
  const caches = {
    async open(name) {
      if (!store.has(name)) store.set(name, new Map());
      const m = store.get(name);
      return {
        async addAll(reqs) {
          for (const r of reqs) {
            log.added.push({ url: urlOf(r), cache: r.cache });
            m.set(urlOf(r), { from: name, url: urlOf(r) });
          }
        },
        async put(r) { m.set(urlOf(r), { from: name, url: urlOf(r) }); },
        async match(r) { return m.get(urlOf(r)); },
      };
    },
    async keys() { return [...store.keys()]; },
    async delete(name) { return store.delete(name); },
    async match(r) {
      for (const m of store.values()) if (m.has(urlOf(r))) return m.get(urlOf(r));
      return undefined;
    },
  };
  const self = {
    location: { href: BASE + 'sw.js', origin: 'https://x.test' },
    addEventListener(type, fn) { listeners[type] = fn; },
    skipWaiting() { log.skipWaiting++; return Promise.resolve(); },
    clients: { claim() { log.claim++; return Promise.resolve(); } },
  };
  const fetch = async (r) => { log.fetched.push(urlOf(r)); return network(r); };
  vm.runInNewContext(renderSw(pre), { self, caches, fetch, Request: Req, URL, Promise });
  async function dispatch(type, extra = {}) {
    let p;
    const ev = { ...extra, waitUntil(x) { p = x; }, respondWith(x) { p = x; ev.responded = true; } };
    listeners[type](ev);
    return { ev, result: await p };
  }
  const request = (path, init = {}) => new Req(new URL(path, BASE).href, init);
  return { listeners, store, log, dispatch, request, BASE };
}

test('install precaches every file with a cache-busting fetch, stored under the clean URL, no skipWaiting', async () => {
  const sw = loadSw();
  await sw.dispatch('install');
  const cached = [...sw.store.get('labe5-abc123def456').keys()].sort();
  assert.deepEqual(cached, PRE.files.map((f) => sw.BASE + f).sort());
  assert.deepEqual(
    [...sw.log.fetched].sort(),
    PRE.files.map((f) => `${sw.BASE}${f}?v=labe5-abc123def456`).sort(),
  );
  assert.ok(sw.store.has('labe5-abc123def456'));
  assert.equal(sw.log.skipWaiting, 0);
});

test('activate deletes old labe5-* caches only, then claims clients', async () => {
  const sw = loadSw();
  await sw.dispatch('install');
  sw.store.set('labe5-old', new Map());
  sw.store.set('other-app', new Map());
  await sw.dispatch('activate');
  assert.deepEqual([...sw.store.keys()].sort(), ['labe5-abc123def456', 'other-app']);
  assert.equal(sw.log.claim, 1);
});

test('SKIP_WAITING message activates the waiting worker; other messages do not', async () => {
  const sw = loadSw();
  sw.listeners.message({ data: { type: 'nope' } });
  sw.listeners.message({ data: null });
  assert.equal(sw.log.skipWaiting, 0);
  sw.listeners.message({ data: { type: 'SKIP_WAITING' } });
  assert.equal(sw.log.skipWaiting, 1);
});

test('fetch: cache-first for precached files, no network hit', async () => {
  const sw = loadSw();
  await sw.dispatch('install');
  sw.log.fetched.length = 0; // install fetched; from here on there must be no network hit
  const { result } = await sw.dispatch('fetch', { request: sw.request('data.json') });
  assert.equal(result.from, 'labe5-abc123def456');
  assert.deepEqual(sw.log.fetched, []);
});

test('fetch: navigation falls back to cached index.html (any hash/query)', async () => {
  const net = { up: true };
  const sw = loadSw(PRE, { network: async (r) => { if (!net.up) throw new Error('offline'); return { ok: true, url: r.url }; } });
  await sw.dispatch('install');
  net.up = false;
  const { result } = await sw.dispatch('fetch', { request: sw.request('?fixture=1', { mode: 'navigate' }) });
  assert.equal(result.url, sw.BASE + 'index.html');
});

test('fetch: uncached same-origin GET goes to the network; non-GET and cross-origin are not handled', async () => {
  const sw = loadSw();
  await sw.dispatch('install');
  const { result } = await sw.dispatch('fetch', { request: sw.request('dev/fixture.json') });
  assert.equal(result.from, 'network');
  const post = await sw.dispatch('fetch', { request: sw.request('data.json', { method: 'POST' }) });
  assert.equal(post.ev.responded, undefined);
  const yt = await sw.dispatch('fetch', { request: sw.request('https://www.youtube.com/watch?v=1') });
  assert.equal(yt.ev.responded, undefined);
});

test('fetch: evicted current cache -> navigation still served from any cache holding index.html', async () => {
  const net = { up: true };
  const sw = loadSw(PRE, { network: async (r) => { if (!net.up) throw new Error('offline'); return { ok: true, url: r.url }; } });
  await sw.dispatch('install');
  net.up = false;
  const cur = sw.store.get('labe5-abc123def456');
  sw.store.delete('labe5-abc123def456');
  sw.store.set('labe5-old', new Map([[sw.BASE + 'index.html', { from: 'labe5-old', url: sw.BASE + 'index.html' }]]));
  const nav = await sw.dispatch('fetch', { request: sw.request('', { mode: 'navigate' }) });
  assert.equal(nav.result.from, 'labe5-old');
  // an asset from the older cache, too
  sw.store.get('labe5-old').set(sw.BASE + 'app/main.js', { from: 'labe5-old', url: sw.BASE + 'app/main.js' });
  const js = await sw.dispatch('fetch', { request: sw.request('app/main.js') });
  assert.equal(js.result.from, 'labe5-old');
  assert.ok(cur);
});

test('fetch: offline and uncached navigation/asset fall back to any cached index.html, never reject', async () => {
  const sw = loadSw(PRE, { network: async () => { throw new Error('offline'); } });
  sw.store.set('labe5-old', new Map([[sw.BASE + 'index.html', { from: 'labe5-old', url: sw.BASE + 'index.html' }]]));
  const nav = await sw.dispatch('fetch', { request: sw.request('', { mode: 'navigate' }) });
  assert.equal(nav.result.url, sw.BASE + 'index.html');
});

// --- checkBuild ---

test('checkBuild: fresh build -> no mismatches; changed app file -> mismatch for precache.json and sw.js', () => {
  const pub = tree(SHELL);
  const pre = buildPrecache(pub);
  writeFileSync(join(pub, 'precache.json'), JSON.stringify(pre, null, 2) + '\n');
  writeFileSync(join(pub, 'sw.js'), renderSw(pre));
  assert.deepEqual(checkBuild(pub), []);
  writeFileSync(join(pub, 'app/main.js'), 'changed');
  const errs = checkBuild(pub);
  assert.equal(errs.length, 2);
  assert.match(errs[0], /precache\.json/);
  assert.match(errs[1], /sw\.js/);
});

test('checkBuild: missing generated files are reported', () => {
  const errs = checkBuild(tree(SHELL));
  assert.equal(errs.length, 2);
  assert.ok(errs.every((e) => /missing/.test(e)));
});

test('npm run check CLI exits 1 on a stale build, 0 on a fresh one', () => {
  const pub = tree(SHELL);
  const run = () => spawnSync(process.execPath, ['scripts/lib/precache.js', pub], { encoding: 'utf8' });
  let r = run();
  assert.equal(r.status, 1);
  assert.match(r.stderr, /npm run build/);
  const pre = buildPrecache(pub);
  writeFileSync(join(pub, 'precache.json'), JSON.stringify(pre, null, 2) + '\n');
  writeFileSync(join(pub, 'sw.js'), renderSw(pre));
  r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(readFileSync('package.json', 'utf8')).scripts.check, 'node scripts/lib/precache.js public');
});

test('generated sw.js and precache.json are gitignored', () => {
  const gi = readFileSync('.gitignore', 'utf8').split('\n');
  assert.ok(gi.includes('public/sw.js'));
  assert.ok(gi.includes('public/precache.json'));
});

// --- registerSw ---

function fakeNav({ controller = true, waiting = null, persist = true } = {}) {
  const swListeners = {};
  const regListeners = {};
  const calls = { register: [], persist: 0, update: 0 };
  const reg = {
    waiting,
    installing: null,
    addEventListener(t, fn) { regListeners[t] = fn; },
    update() { calls.update++; return Promise.resolve(); },
  };
  const nav = {
    serviceWorker: {
      controller: controller ? {} : null,
      register(url, opts) { calls.register.push([url, opts]); return Promise.resolve(reg); },
      addEventListener(t, fn) { swListeners[t] = fn; },
    },
  };
  if (persist) nav.storage = { persist() { calls.persist++; return Promise.resolve(true); } };
  return { nav, reg, calls, swListeners, regListeners };
}
function fakeWorker(state = 'installing') {
  const l = {};
  return {
    state,
    posted: [],
    postMessage(m) { this.posted.push(m); },
    addEventListener(t, fn) { l[t] = fn; },
    fire(t) { l[t]?.(); },
  };
}
const flush = () => new Promise((r) => setImmediate(r));

test('registerSw: registers sw.js with updateViaCache none and asks for persistent storage', async () => {
  const f = fakeNav();
  await registerSw({ onUpdate() {}, nav: f.nav, reload() {} });
  assert.deepEqual(f.calls.register, [['sw.js', { updateViaCache: 'none' }]]);
  assert.equal(f.calls.persist, 1);
});

test('registerSw: no serviceWorker / no storage support -> no throw', async () => {
  assert.equal(await registerSw({ onUpdate() {}, nav: {}, reload() {} }), null);
  const f = fakeNav({ persist: false });
  await registerSw({ onUpdate() {}, nav: f.nav, reload() {} });
  assert.equal(f.calls.register.length, 1);
});

test('registerSw: a rejected register or persist does not throw', async () => {
  const f = fakeNav();
  f.nav.serviceWorker.register = () => Promise.reject(new Error('insecure'));
  f.nav.storage.persist = () => Promise.reject(new Error('nope'));
  assert.equal(await registerSw({ onUpdate() {}, nav: f.nav, reload() {} }), null);
});

test('registerSw: already-waiting worker -> onUpdate; apply posts SKIP_WAITING and reloads on controllerchange', async () => {
  const w = fakeWorker('installed');
  const f = fakeNav({ waiting: w });
  let apply = null;
  let reloads = 0;
  await registerSw({ onUpdate(a) { apply = a; }, nav: f.nav, reload() { reloads++; } });
  assert.equal(typeof apply, 'function');
  assert.equal(reloads, 0);
  apply();
  assert.deepEqual(w.posted, [{ type: 'SKIP_WAITING' }]);
  f.swListeners.controllerchange();
  f.swListeners.controllerchange(); // fires once per activation, but never reload twice
  assert.equal(reloads, 1);
});

test('registerSw: update found later -> onUpdate once the new worker is installed', async () => {
  const f = fakeNav();
  let n = 0;
  await registerSw({ onUpdate() { n++; }, nav: f.nav, reload() {} });
  const w = fakeWorker();
  f.reg.installing = w;
  f.regListeners.updatefound();
  assert.equal(n, 0);
  w.state = 'installed';
  w.fire('statechange');
  assert.equal(n, 1);
});

test('registerSw: first install (no controller) shows no toast and does not reload on claim', async () => {
  const f = fakeNav({ controller: false, waiting: fakeWorker('installed') });
  let n = 0;
  let reloads = 0;
  await registerSw({ onUpdate() { n++; }, nav: f.nav, reload() { reloads++; } });
  const w = fakeWorker();
  f.reg.installing = w;
  f.regListeners.updatefound();
  w.state = 'installed';
  w.fire('statechange');
  f.swListeners.controllerchange?.();
  await flush();
  assert.equal(n, 0);
  assert.equal(reloads, 0);
});

test('registerSw: checks for a new version whenever the app becomes visible again', async () => {
  const f = fakeNav();
  let visible;
  await registerSw({ onUpdate() {}, nav: f.nav, reload() {}, onVisible(fn) { visible = fn; } });
  assert.equal(f.calls.update, 0);
  visible();
  visible();
  assert.equal(f.calls.update, 2);
  f.reg.update = () => Promise.reject(new Error('offline'));
  assert.doesNotThrow(() => visible());
  await flush();
});

// --- build integration ---

const SALT = new Uint8Array(16).fill(3);
const SECRET = 'Zlatozelenyplamen';
let blob;
before(async () => {
  blob = await encryptWith(await deriveKey('0-1-2-5-8', SALT), SECRET);
});

test('build writes precache.json and sw.js next to data.json, without plaintext', () => {
  const dataDir = tree({
    '_meta/salt': toB64(SALT) + '\n',
    'songs/a.md': `---\ntitle: A\ntext: ${blob}\n---\n`,
    'songs-src/a.md': `---\ntitle: A\n---\n\n${SECRET}\n`,
  });
  const pub = tree({ 'index.html': '<!doctype html>', 'app/main.js': 'x', 'dev/fixture.json': SECRET });
  const res = build({ dataDir, out: join(pub, 'data.json') });
  assert.equal(res.ok, true);
  const pre = JSON.parse(readFileSync(join(pub, 'precache.json'), 'utf8'));
  assert.deepEqual(pre.files, ['app/main.js', 'data.json', 'index.html']);
  assert.deepEqual(pre, buildPrecache(pub));
  const sw = readFileSync(join(pub, 'sw.js'), 'utf8');
  assert.ok(sw.includes(`labe5-${pre.version}`));
  for (const f of ['data.json', 'precache.json', 'sw.js']) {
    assert.ok(!readFileSync(join(pub, f), 'utf8').includes(SECRET), f);
  }
  // rebuilding without changes keeps the version
  build({ dataDir, out: join(pub, 'data.json') });
  assert.equal(JSON.parse(readFileSync(join(pub, 'precache.json'), 'utf8')).version, pre.version);
});

test('failed build writes neither precache.json nor sw.js', () => {
  const dataDir = tree({ '_meta/salt': toB64(SALT) + '\n', 'songs/a.md': '---\ntitle: A\ntext: plain\n---\n' });
  const pub = tree({ 'index.html': '' });
  assert.equal(build({ dataDir, out: join(pub, 'data.json') }).ok, false);
  assert.ok(!existsSync(join(pub, 'precache.json')));
  assert.ok(!existsSync(join(pub, 'sw.js')));
});

// --- static shell ---

test('index.html links the manifest and theme-color; manifest icons exist', () => {
  const html = readFileSync('public/index.html', 'utf8');
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<meta name="theme-color"/);
  const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  assert.equal(m.lang, 'cs');
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  const sizes = m.icons.map((i) => `${i.sizes}:${i.purpose ?? 'any'}`);
  for (const s of ['192x192:any', '512x512:any', '192x192:maskable', '512x512:maskable']) assert.ok(sizes.includes(s), s);
  for (const i of m.icons) {
    const png = readFileSync(join('public', i.src));
    assert.deepEqual([...png.subarray(1, 4)], [0x50, 0x4e, 0x47]); // "PNG"
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    assert.equal(`${w}x${h}`, i.sizes);
  }
});
