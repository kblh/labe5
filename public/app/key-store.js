// Persists the derived, NON-extractable AES key in IndexedDB (structured clone of the CryptoKey object,
// so the raw key bytes are never readable by script). DB "labe5", store "keys", record id "vault".
//
// createKeyStore({indexedDB}?) -> {saveKey(key), loadKey(), clearKey()}; all return Promises that NEVER
// reject: any failure (no IndexedDB, private mode, quota, blocked, corrupt record) resolves to
// undefined / null. Operations of one store run strictly in order, so save-then-clear cannot reorder.
// The module-level saveKey/loadKey/clearKey use a shared default store, or a one-off store when an
// {indexedDB} option is given (tests).
const DB_NAME = 'labe5';
const STORE = 'keys';
const KEY_ID = 'vault';

function openDb(idb) {
  return new Promise((resolve, reject) => {
    const req = idb.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error || new Error('open failed'));
    req.onblocked = () => reject(new Error('open blocked'));
  });
}

function inTx(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error || new Error('transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('transaction aborted'));
  });
}

const isKey = (v) => (typeof globalThis.CryptoKey === 'function' ? v instanceof globalThis.CryptoKey : v != null && typeof v === 'object' && 'algorithm' in v);

export function createKeyStore(opts = {}) {
  const getIdb = () => ('indexedDB' in opts ? opts.indexedDB : globalThis.indexedDB);
  let chain = Promise.resolve();
  let warned = false;

  const run = (mode, fn, fallback) => {
    const op = chain.then(async () => {
      const idb = getIdb();
      if (!idb || typeof idb.open !== 'function') return fallback;
      let db;
      try {
        db = await openDb(idb);
        return await inTx(db, mode, fn);
      } catch {
        if (!warned) {
          warned = true;
          console.warn('labe5: key storage unavailable; unlock will not be remembered');
        }
        return fallback;
      } finally {
        try { db?.close(); } catch { /* ignore */ }
      }
    });
    chain = op.catch(() => {});
    return op;
  };

  return {
    saveKey: (key) => run('readwrite', (s) => s.put(key, KEY_ID), undefined).then(() => undefined),
    loadKey: () => run('readonly', (s) => s.get(KEY_ID), null).then((v) => (isKey(v) ? v : null)),
    clearKey: () => run('readwrite', (s) => s.delete(KEY_ID), undefined).then(() => undefined),
  };
}

let defaultStore = null;
const storeFor = (opts) => (opts && 'indexedDB' in opts ? createKeyStore(opts) : (defaultStore ??= createKeyStore()));

export const saveKey = (key, opts) => storeFor(opts).saveKey(key);
export const loadKey = (opts) => storeFor(opts).loadKey();
export const clearKey = (opts) => storeFor(opts).clearKey();
