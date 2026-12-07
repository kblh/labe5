import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deriveKey, decryptWith, encryptWith, toB64 } from '../public/app/crypto.js';
import { createVault, createPlainVault, NO_SONGS_MESSAGE } from '../public/app/unlock.js';
import { createKeyStore, saveKey, loadKey, clearKey } from '../public/app/key-store.js';

const GESTURE = [0, 1, 2, 5, 8];
const WRONG = [8, 5, 2, 1, 0];
const SALT = toB64(new Uint8Array(16).fill(7));
const SALT2 = toB64(new Uint8Array(16).fill(9));
const PLAIN = {
  s1: 'Teče voda, teče\n[C]refrén',
  s2: 'Druhá píseň – žluťoučký kůň',
  s3: 'Třetí 🎵 text',
};

// Memoized real PBKDF2 so each (gesture, salt) is derived once per file; counts calls.
const cache = new Map();
let deriveCalls = 0;
const memoDerive = async (gesture, salt) => {
  deriveCalls++;
  const k = `${gesture}|${toB64(salt)}`;
  if (!cache.has(k)) cache.set(k, deriveKey(gesture, salt));
  return cache.get(k);
};
const cryptoDeps = { deriveKey: memoDerive, decryptWith };
const noYield = () => Promise.resolve();

let key, saltKey, data, data2;

const mkData = (salt, songs) => ({ meta: { salt, hash: 'x' }, songs, authors: [], playlists: [], tags: [] });

before(async () => {
  const { fromB64 } = await import('../public/app/crypto.js');
  key = await memoDerive(GESTURE.join('-'), fromB64(SALT));
  saltKey = await memoDerive(GESTURE.join('-'), fromB64(SALT2));
  const songs = [];
  for (const [id, t] of Object.entries(PLAIN)) songs.push({ id, title: id.toUpperCase(), authors: [], tags: [], text: await encryptWith(key, t) });
  data = mkData(SALT, songs);
  const songs2 = [];
  for (const [id, t] of Object.entries(PLAIN)) songs2.push({ id, title: id, authors: [], tags: [], text: await encryptWith(saltKey, t) });
  data2 = mkData(SALT2, songs2);
});

function fakeKeyStore(initial = null) {
  const calls = { save: 0, load: 0, clear: 0 };
  let stored = initial;
  return {
    calls,
    get stored() { return stored; },
    saveKey: async (k) => { calls.save++; stored = k; },
    loadKey: async () => { calls.load++; return stored; },
    clearKey: async () => { calls.clear++; stored = null; },
  };
}

const vaultOf = (keyStore, d = data) => createVault({ data: d, keyStore, crypto: cryptoDeps, yieldFn: noYield });

// --- unlockWithGesture ---

test('correct gesture unlocks, exposes all texts and saves the key', async () => {
  const ks = fakeKeyStore();
  const v = vaultOf(ks);
  assert.equal(v.state, 'locked');
  assert.equal(v.text('s1'), null);
  assert.equal(v.texts().size, 0);
  const before = deriveCalls;
  assert.equal(await v.unlockWithGesture(GESTURE), true);
  assert.equal(deriveCalls - before, 1, 'key derived once');
  assert.equal(v.state, 'unlocked');
  assert.equal(v.texts().size, 3);
  for (const [id, t] of Object.entries(PLAIN)) assert.equal(v.text(id), t);
  assert.equal(v.text('nope'), null);
  assert.deepEqual(v.failed, []);
  assert.equal(ks.calls.save, 1);
  assert.equal(ks.stored, key);
});

test('wrong gesture -> false, stays locked, nothing saved', async () => {
  const ks = fakeKeyStore();
  const v = vaultOf(ks);
  let notified = 0;
  v.onChange(() => notified++);
  assert.equal(await v.unlockWithGesture(WRONG), false);
  assert.equal(v.state, 'locked');
  assert.equal(v.texts().size, 0);
  assert.equal(ks.calls.save, 0);
  assert.equal(notified, 0);
});

test('invalid points -> false without throwing or deriving', async () => {
  const ks = fakeKeyStore();
  const v = vaultOf(ks);
  const before = deriveCalls;
  for (const p of [[0, 1], [0, 0, 1, 2], [0, 1, 2, 9], null, undefined, 'abc', [0, 1, 2, 3.5]]) {
    assert.equal(await v.unlockWithGesture(p), false, JSON.stringify(p));
  }
  assert.equal(deriveCalls, before);
  assert.equal(v.state, 'locked');
  assert.equal(ks.calls.save, 0);
});

test('zero songs: nothing to verify -> unlock returns false', async () => {
  const ks = fakeKeyStore();
  const v = vaultOf(ks, mkData(SALT, []));
  assert.equal(await v.unlockWithGesture(GESTURE), false);
  assert.equal(v.state, 'locked');
  assert.equal(ks.calls.save, 0);
});

test('missing/invalid meta.salt -> false, no throw', async () => {
  const v = vaultOf(fakeKeyStore(), { songs: data.songs });
  assert.equal(await v.unlockWithGesture(GESTURE), false);
  assert.equal(v.state, 'locked');
});

test('one corrupted blob among three -> unlocks, failed lists it, others decrypt', async () => {
  const songs = data.songs.map((s) => ({ ...s }));
  const [, iv, ct] = songs[1].text.split('.');
  songs[1].text = `v2.${iv}.${ct.slice(0, -4)}AAAA`;
  const ks = fakeKeyStore();
  const v = vaultOf(ks, mkData(SALT, songs));
  assert.equal(await v.unlockWithGesture(GESTURE), true);
  assert.equal(v.state, 'unlocked');
  assert.deepEqual(v.failed, ['s2']);
  assert.equal(v.text('s2'), null);
  assert.equal(v.text('s1'), PLAIN.s1);
  assert.equal(v.text('s3'), PLAIN.s3);
  assert.equal(v.texts().size, 2);
});

const damage = (t) => {
  const [, iv, ct] = t.split('.');
  return `v2.${iv}.AAAA${ct.slice(4)}`;
};

test('damaged FIRST blob is tolerated: any of the first 3 blobs verifies the key', async () => {
  const songs = data.songs.map((s) => ({ ...s }));
  songs[0].text = damage(songs[0].text);
  const ks = fakeKeyStore();
  const v = vaultOf(ks, mkData(SALT, songs));
  assert.equal(await v.unlockWithGesture(GESTURE), true);
  assert.equal(v.state, 'unlocked');
  assert.deepEqual(v.failed, ['s1']);
  assert.equal(v.text('s2'), PLAIN.s2);
  assert.equal(ks.calls.save, 1);
});

test('first 3 blobs damaged -> false even if a later one would decrypt; nothing saved', async () => {
  const songs = data.songs.map((s) => ({ ...s, text: damage(s.text) }));
  songs.push({ id: 's4', title: 'S4', text: await encryptWith(key, 'čtvrtá') });
  const ks = fakeKeyStore();
  const v = vaultOf(ks, mkData(SALT, songs));
  assert.equal(await v.unlockWithGesture(GESTURE), false);
  assert.equal(v.state, 'locked');
  assert.equal(ks.calls.save, 0);
});

test('tryRestore: damaged first blob does not clear the stored key', async () => {
  const songs = data.songs.map((s) => ({ ...s }));
  songs[0].text = damage(songs[0].text);
  const ks = fakeKeyStore(key);
  const v = vaultOf(ks, mkData(SALT, songs));
  assert.equal(await v.tryRestore(), true);
  assert.equal(ks.calls.clear, 0);
  assert.equal(ks.stored, key);
});

test('no blobs in data: unlock/restore return false WITHOUT clearing the stored key', async () => {
  const empty = mkData(SALT, [{ id: 'a', title: 'A', text: 'not a blob' }]);
  const ks = fakeKeyStore(key);
  const v = vaultOf(ks, empty);
  assert.equal(await v.tryRestore(), false);
  assert.equal(await v.unlockWithGesture(GESTURE), false);
  assert.equal(ks.calls.clear, 0);
  assert.equal(ks.stored, key);
  const v2 = vaultOf(fakeKeyStore(key), mkData(SALT, []));
  assert.equal(await v2.tryRestore(), false);
});

test('setData with no blobs while unlocked: locks in memory but keeps the stored key', async () => {
  const ks = fakeKeyStore();
  const v = vaultOf(ks);
  await v.unlockWithGesture(GESTURE);
  assert.equal(await v.setData(mkData(SALT, [])), false);
  assert.equal(v.state, 'locked');
  assert.equal(v.texts().size, 0);
  assert.equal(ks.calls.clear, 0);
  assert.equal(ks.stored, key);
});

test('setData: damaged first blob keeps the vault unlocked', async () => {
  const v = vaultOf(fakeKeyStore());
  await v.unlockWithGesture(GESTURE);
  const songs = data.songs.map((s) => ({ ...s }));
  songs[0].text = damage(songs[0].text);
  assert.equal(await v.setData(mkData(SALT, songs)), true);
  assert.equal(v.state, 'unlocked');
  assert.deepEqual(v.failed, ['s1']);
});

test('a first song with no blob at all is skipped for verification and listed as failed', async () => {
  const songs = data.songs.map((s) => ({ ...s }));
  songs[0].text = 'not a blob';
  const v = vaultOf(fakeKeyStore(), mkData(SALT, songs));
  assert.equal(await v.unlockWithGesture(GESTURE), true);
  assert.deepEqual(v.failed, ['s1']);
  assert.equal(v.text('s2'), PLAIN.s2);
});

test('decrypts in batches with a yield between them', async () => {
  const many = [];
  for (let i = 0; i < 45; i++) many.push({ id: `x${i}`, title: 't', text: await encryptWith(key, `t${i}`) });
  let yields = 0;
  const v = createVault({ data: mkData(SALT, many), keyStore: fakeKeyStore(), crypto: cryptoDeps, yieldFn: async () => { yields++; }, batchSize: 20 });
  assert.equal(await v.unlockWithGesture(GESTURE), true);
  assert.equal(v.texts().size, 45);
  assert.ok(yields >= 2, `yields=${yields}`);
});

test('a failing keyStore never breaks unlock', async () => {
  const boom = () => { throw new Error('idb broken'); };
  const rejecting = { saveKey: () => Promise.reject(new Error('quota')), loadKey: () => Promise.reject(new Error('x')), clearKey: () => Promise.reject(new Error('x')) };
  for (const ks of [{ saveKey: boom, loadKey: boom, clearKey: boom }, rejecting]) {
    const v = vaultOf(ks);
    assert.equal(await v.tryRestore(), false);
    assert.equal(await v.unlockWithGesture(GESTURE), true);
    assert.equal(v.state, 'unlocked');
    await v.lock();
    assert.equal(v.state, 'locked');
  }
});

test('a hung keyStore.loadKey does not hang tryRestore forever', async () => {
  const ks = { saveKey: async () => {}, loadKey: () => new Promise(() => {}), clearKey: async () => {} };
  const v = createVault({ data, keyStore: ks, crypto: cryptoDeps, yieldFn: noYield, storeTimeoutMs: 20 });
  assert.equal(await v.tryRestore(), false);
});

// --- tryRestore ---

test('tryRestore with a saved key from the right gesture -> true without gesture', async () => {
  const ks = fakeKeyStore();
  await vaultOf(ks).unlockWithGesture(GESTURE);
  const v = vaultOf(ks);
  let notified = 0;
  v.onChange(() => notified++);
  const before = deriveCalls;
  assert.equal(await v.tryRestore(), true);
  assert.equal(deriveCalls, before, 'no derivation');
  assert.equal(v.state, 'unlocked');
  assert.equal(v.texts().size, 3);
  assert.equal(v.text('s2'), PLAIN.s2);
  assert.equal(notified, 1);
  assert.equal(ks.calls.clear, 0);
});

test('tryRestore with a key from a DIFFERENT salt -> false and key cleared', async () => {
  const ks = fakeKeyStore(saltKey);
  const v = vaultOf(ks);
  assert.equal(await v.tryRestore(), false);
  assert.equal(v.state, 'locked');
  assert.equal(ks.calls.clear, 1);
  assert.equal(ks.stored, null);
});

test('tryRestore with no key -> false, nothing cleared', async () => {
  const ks = fakeKeyStore();
  const v = vaultOf(ks);
  assert.equal(await v.tryRestore(), false);
  assert.equal(v.state, 'locked');
  assert.equal(ks.calls.load, 1);
});

test('tryRestore with a stored non-key value -> false and cleared', async () => {
  const ks = fakeKeyStore({ not: 'a key' });
  const v = vaultOf(ks);
  assert.equal(await v.tryRestore(), false);
  assert.equal(ks.stored, null);
});

// --- lock / onChange / setData ---

test('lock() clears texts and key and notifies listeners', async () => {
  const ks = fakeKeyStore();
  const v = vaultOf(ks);
  await v.unlockWithGesture(GESTURE);
  const map = v.texts();
  const events = [];
  v.onChange(() => events.push(v.state));
  await v.lock();
  assert.equal(v.state, 'locked');
  assert.equal(v.texts().size, 0);
  assert.equal(map.size, 0, 'previously handed-out map is wiped too');
  assert.equal(v.text('s1'), null);
  assert.equal(ks.calls.clear, 1);
  assert.equal(await ks.loadKey(), null);
  assert.deepEqual(events, ['locked']);
});

test('onChange unsubscribe works; a throwing listener does not break others', async () => {
  const v = vaultOf(fakeKeyStore());
  let a = 0, b = 0;
  const offA = v.onChange(() => { a++; throw new Error('listener bug'); });
  v.onChange(() => b++);
  await v.unlockWithGesture(GESTURE);
  offA();
  await v.lock();
  assert.equal(a, 1);
  assert.equal(b, 2);
});

test('setData with a new salt locks and clears the key', async () => {
  const ks = fakeKeyStore();
  const v = vaultOf(ks);
  await v.unlockWithGesture(GESTURE);
  assert.equal(await v.setData(data2), false);
  assert.equal(v.state, 'locked');
  assert.equal(v.texts().size, 0);
  assert.equal(ks.stored, null);
});

test('setData with same salt re-decrypts the new songs', async () => {
  const v = vaultOf(fakeKeyStore());
  await v.unlockWithGesture(GESTURE);
  let notified = 0;
  v.onChange(() => notified++);
  const songs = [...data.songs, { id: 's4', title: 'S4', text: await encryptWith(key, 'čtvrtá') }];
  assert.equal(await v.setData(mkData(SALT, songs)), true);
  assert.equal(v.state, 'unlocked');
  assert.equal(v.text('s4'), 'čtvrtá');
  assert.equal(v.texts().size, 4);
  assert.equal(notified, 1);
});

test('setData while locked just swaps data', async () => {
  const v = vaultOf(fakeKeyStore());
  assert.equal(await v.setData(data2), false);
  assert.equal(v.state, 'locked');
  assert.equal(await v.unlockWithGesture(GESTURE), true, 'now verifies against data2 (same gesture, new salt)');
  assert.equal(v.text('s3'), PLAIN.s3);
});

test('lock() during an in-flight unlock wins (stays locked)', async () => {
  const ks = fakeKeyStore();
  const v = vaultOf(ks);
  const p = v.unlockWithGesture(GESTURE);
  await v.lock();
  assert.equal(await p, false);
  assert.equal(v.state, 'locked');
  assert.equal(v.texts().size, 0);
  assert.equal(ks.calls.save, 0);
});

// --- plain vault ---

test('createPlainVault: unlocked, texts as-is, lock is a no-op', async () => {
  const d = mkData(undefined, [{ id: 'a', title: 'A', text: '{title: A}\n[C]la' }, { id: 'b', title: 'B', text: 'bb' }]);
  const v = createPlainVault(d);
  assert.equal(v.state, 'unlocked');
  assert.equal(v.text('a'), '{title: A}\n[C]la');
  assert.equal(v.text('zz'), null);
  assert.equal(v.texts().size, 2);
  assert.deepEqual(v.failed, []);
  assert.equal(await v.unlockWithGesture([0, 1]), true);
  assert.equal(await v.tryRestore(), true);
  await v.lock();
  assert.equal(v.state, 'unlocked');
  const off = v.onChange(() => {});
  assert.equal(typeof off, 'function');
  off();
  await v.setData(mkData(undefined, [{ id: 'c', title: 'C', text: 'cc' }]));
  assert.equal(v.text('c'), 'cc');
  assert.equal(v.text('a'), null);
});

// --- key-store ---

// Minimal in-memory IndexedDB factory: just enough of open/upgrade/transaction/get/put/delete.
function fakeIDB() {
  const dbs = new Map();
  const later = (fn) => setTimeout(fn, 0);
  const request = () => ({ result: undefined, error: null });
  return {
    dbs,
    open(name, version) {
      const req = request();
      later(() => {
        let db = dbs.get(name);
        const isNew = !db;
        if (isNew) {
          const stores = new Map();
          db = {
            version,
            stores,
            objectStoreNames: { contains: (n) => stores.has(n) },
            createObjectStore(n) { stores.set(n, new Map()); },
            close() {},
            transaction(n, mode) {
              const store = stores.get(n);
              if (!store) throw new Error('NotFoundError');
              const tx = {};
              const op = (fn) => { const r = request(); later(() => { r.result = fn(); r.onsuccess?.(); later(() => tx.oncomplete?.()); }); return r; };
              tx.objectStore = () => ({
                get: (k) => op(() => store.get(k)),
                put: (v, k) => { if (mode !== 'readwrite') throw new Error('ReadOnlyError'); return op(() => { store.set(k, v); return k; }); },
                delete: (k) => { if (mode !== 'readwrite') throw new Error('ReadOnlyError'); return op(() => { store.delete(k); }); },
              });
              return tx;
            },
          };
          dbs.set(name, db);
        }
        req.result = db;
        if (isNew) req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  };
}

test('key-store: save/load/clear round trip with a fake IndexedDB', async () => {
  const idb = fakeIDB();
  const ks = createKeyStore({ indexedDB: idb });
  assert.equal(await ks.loadKey(), null);
  await ks.saveKey(key);
  assert.equal(await ks.loadKey(), key);
  assert.ok(idb.dbs.get('labe5').stores.get('keys').has('vault'));
  await ks.clearKey();
  assert.equal(await ks.loadKey(), null);
});

test('key-store: module functions accept an indexedDB option', async () => {
  const idb = fakeIDB();
  await saveKey(key, { indexedDB: idb });
  assert.equal(await loadKey({ indexedDB: idb }), key);
  await clearKey({ indexedDB: idb });
  assert.equal(await loadKey({ indexedDB: idb }), null);
});

test('key-store: operations are serialized (save then clear -> cleared)', async () => {
  const ks = createKeyStore({ indexedDB: fakeIDB() });
  ks.saveKey(key);
  ks.clearKey();
  assert.equal(await ks.loadKey(), null);
});

test('key-store: no IndexedDB -> all no-ops, loadKey null, never throws', async () => {
  const ks = createKeyStore({ indexedDB: undefined });
  assert.equal(await ks.saveKey(key), undefined);
  assert.equal(await ks.loadKey(), null);
  assert.equal(await ks.clearKey(), undefined);
  assert.equal(await loadKey({ indexedDB: undefined }), null);
});

test('key-store: throwing / erroring IndexedDB resolves to null/no-op', async () => {
  const warn = console.warn;
  let warns = 0;
  console.warn = () => { warns++; };
  try {
    const throwing = { open() { throw new Error('SecurityError'); } };
    const erroring = { open() { const r = {}; setTimeout(() => { r.error = new Error('denied'); r.onerror?.(); }, 0); return r; } };
    const blocked = { open() { const r = {}; setTimeout(() => r.onblocked?.(), 0); return r; } };
    for (const idb of [throwing, erroring, blocked]) {
      const ks = createKeyStore({ indexedDB: idb });
      assert.equal(await ks.saveKey(key), undefined);
      assert.equal(await ks.loadKey(), null);
      assert.equal(await ks.clearKey(), undefined);
    }
    assert.ok(warns <= 3, 'warns at most once per store');
  } finally {
    console.warn = warn;
  }
});

test('key-store: a stored non-CryptoKey value loads as null', async () => {
  const idb = fakeIDB();
  const ks = createKeyStore({ indexedDB: idb });
  await ks.saveKey(key);
  idb.dbs.get('labe5').stores.get('keys').set('vault', 'raw-string');
  assert.equal(await ks.loadKey(), null);
});

test('unlock.js and key-store.js use no DOM globals and never log secrets', () => {
  for (const f of ['../public/app/unlock.js', '../public/app/key-store.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /\bdocument\b|\bwindow\b|innerHTML/, f);
    assert.doesNotMatch(src, /console\.(log|info|debug|error)/, f);
  }
  assert.doesNotMatch(readFileSync(new URL('../public/app/unlock.js', import.meta.url), 'utf8'), /indexedDB/);
});

test('hasEncryptedSongs distinguishes empty data from a wrong gesture; setData updates it', async () => {
  const v = vaultOf(fakeKeyStore(null), mkData(SALT, []));
  assert.equal(v.hasEncryptedSongs(), false);
  assert.equal(await v.unlockWithGesture(GESTURE), false);
  assert.equal(vaultOf(fakeKeyStore(null), mkData(SALT, [{ id: 'a', text: 'plain' }])).hasEncryptedSongs(), false);
  const w = vaultOf(fakeKeyStore(null), data);
  assert.equal(w.hasEncryptedSongs(), true);
  assert.equal(await w.unlockWithGesture(WRONG), false);
  assert.equal(w.hasEncryptedSongs(), true);
  await w.setData(mkData(SALT, []));
  assert.equal(w.hasEncryptedSongs(), false);
  assert.equal(createPlainVault(data).hasEncryptedSongs(), true);
  assert.match(NO_SONGS_MESSAGE, /Data neobsahují žádné zašifrované písně/);
  assert.match(NO_SONGS_MESSAGE, /Ctrl\+Shift\+R/);
  assert.match(NO_SONGS_MESSAGE, /npm run build/);
});
