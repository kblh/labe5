// Vault: holds the decrypted song texts in memory. No DOM, no IndexedDB here (keyStore is injected).
//
// createVault({data, keyStore, crypto?, yieldFn?, batchSize?, storeTimeoutMs?}) -> Vault
//   state            'locked' | 'unlocked' (getter)
//   hasEncryptedSongs() -> boolean  false when data has no blob-carrying songs (unlock then returns false
//                    for that reason, not a wrong gesture; UIs show NO_SONGS_MESSAGE)
//   failed           ids of songs whose blob did not decrypt during the last successful unlock (getter)
//   unlockWithGesture(points) -> Promise<boolean>   never rejects
//   tryRestore()     -> Promise<boolean>  uses the key from keyStore; a key that no longer decrypts is cleared
//   lock()           -> Promise<void>     wipes texts, forgets the key in memory and in keyStore
//   setData(data)    -> Promise<boolean>  swap in newer data; re-verifies the in-memory key (locks if it fails;
//                                         data without blobs only wipes memory and keeps the stored key)
//   text(id)         -> string | null
//   texts()          -> Map<id, text>     live, treat as read-only; wiped in place on lock()
//   onChange(cb)     -> unsubscribe()     cb fires after every state change (unlock, lock, re-decrypt)
//
// Verification rule: the first VERIFY_COUNT (3) songs carrying a text blob are the gesture check; the key is
// accepted when ANY of them decrypts (one damaged blob must not lock everybody out). Only when all tried blobs
// fail is the gesture (or stored key) wrong: stay locked, store nothing, and only then is a stored key cleared
// (tryRestore) or the vault locked (setData). Once accepted, every other song is decrypted; individual
// failures are tolerated and listed in `failed`. With zero songs (or none carrying a blob) there is nothing to
// verify: unlocking/restoring returns false and the vault stays locked, but a stored key is NOT cleared –
// empty data says nothing about the key.
// Decryption runs in batches of `batchSize` with `yieldFn()` awaited between batches to keep the UI responsive.
// Any newer operation (lock, unlock, restore, setData) supersedes an in-flight one, which then returns false.
import { deriveKey, decryptWith, fromB64, gestureKey, isBlob } from './crypto.js';

export const NO_SONGS_MESSAGE = 'Data neobsahují žádné zašifrované písně – zkus aplikaci obnovit (Ctrl+Shift+R) nebo spusť znovu npm run build.';

const defaultYield = () => new Promise((resolve) => setTimeout(resolve, 0));
const VERIFY_COUNT = 3;
const NO_BLOBS = Symbol('no-blobs'); // decryptAll: nothing to verify against (not a wrong key)

// Calls a keyStore method without ever throwing; gives up after `ms` so a hung IndexedDB cannot block.
function settle(fn, ms, fallback) {
  let timer;
  let p;
  try {
    p = Promise.resolve(fn());
  } catch {
    return Promise.resolve(fallback);
  }
  const timeout = new Promise((resolve) => { timer = setTimeout(resolve, ms, fallback); });
  return Promise.race([p.catch(() => fallback), timeout]).finally(() => clearTimeout(timer));
}

export function createVault({ data, keyStore, crypto = {}, yieldFn = defaultYield, batchSize = 20, storeTimeoutMs = 3000 }) {
  const derive = crypto.deriveKey ?? deriveKey;
  const decrypt = crypto.decryptWith ?? decryptWith;
  let current = data;
  let state = 'locked';
  let key = null;
  let map = new Map();
  let failed = [];
  let gen = 0; // bumps on every operation; a stale operation must not commit
  const listeners = new Set();

  const notify = () => {
    for (const cb of [...listeners]) {
      try { cb(); } catch { /* a broken listener must not break the vault */ }
    }
  };
  const store = (method, fallback, arg) => settle(() => keyStore?.[method]?.(arg), storeTimeoutMs, fallback);

  const songsWithBlob = () => (current?.songs ?? []).filter((s) => s && typeof s.id === 'string' && isBlob(s.text));

  // -> {map, failed}; NO_BLOBS when there is nothing to verify; null when k decrypts none of the first
  // VERIFY_COUNT blobs (wrong key), when k is missing, or when superseded.
  async function decryptAll(k, myGen) {
    const songs = songsWithBlob();
    if (!songs.length) return NO_BLOBS;
    if (!k) return null;
    const out = new Map();
    const bad = [];
    const head = songs.slice(0, VERIFY_COUNT);
    const first = await Promise.allSettled(head.map((s) => decrypt(k, s.text)));
    if (!first.some((r) => r.status === 'fulfilled')) return null;
    first.forEach((r, j) => {
      if (r.status === 'fulfilled') out.set(head[j].id, r.value);
      else bad.push(head[j].id);
    });
    for (let i = head.length; i < songs.length; i += batchSize) {
      await yieldFn();
      if (myGen !== gen) return null;
      const batch = songs.slice(i, i + batchSize);
      const results = await Promise.allSettled(batch.map((s) => decrypt(k, s.text)));
      results.forEach((r, j) => {
        if (r.status === 'fulfilled') out.set(batch[j].id, r.value);
        else bad.push(batch[j].id);
      });
    }
    // Songs present in data but without a valid blob are also unreadable.
    for (const s of current?.songs ?? []) if (s && !out.has(s.id) && !bad.includes(s.id)) bad.push(s.id);
    return { map: out, failed: bad };
  }

  function commit(k, result) {
    key = k;
    map.clear(); // wipe the old map in place (holders of it see it emptied), then hand out a new one
    map = result.map;
    failed = result.failed;
    state = 'unlocked';
  }

  function wipe() {
    key = null;
    map.clear();
    map = new Map();
    failed = [];
    state = 'locked';
  }

  async function unlockWithGesture(points) {
    const myGen = ++gen;
    try {
      const gesture = gestureKey(points); // throws on invalid points
      const salt = fromB64(current.meta.salt); // throws on missing salt
      if (!songsWithBlob().length) return false;
      const k = await derive(gesture, salt);
      if (myGen !== gen) return false;
      const result = await decryptAll(k, myGen);
      if (!result || result === NO_BLOBS || myGen !== gen) return false;
      commit(k, result);
      // Persist without awaiting: a slow or hung IndexedDB must not delay the unlock. key-store serializes
      // its operations, so a later lock()'s clearKey cannot overtake this save.
      store('saveKey', undefined, k);
      notify();
      return true;
    } catch {
      return false;
    }
  }

  async function tryRestore() {
    if (state === 'unlocked') return true;
    const myGen = ++gen;
    try {
      const k = await store('loadKey', null);
      if (myGen !== gen) return false;
      if (!k) return false;
      const result = await decryptAll(k, myGen);
      if (myGen !== gen) return false;
      if (result === NO_BLOBS) return false; // nothing to verify: keep the stored key
      if (!result) {
        await store('clearKey');
        return false;
      }
      commit(k, result);
      notify();
      return true;
    } catch {
      return false;
    }
  }

  async function lock() {
    ++gen;
    const wasUnlocked = state === 'unlocked';
    wipe();
    if (wasUnlocked) notify();
    await store('clearKey');
  }

  async function setData(newData) {
    const myGen = ++gen;
    current = newData;
    if (state !== 'unlocked') return false;
    try {
      const result = await decryptAll(key, myGen);
      if (myGen !== gen) return state === 'unlocked';
      if (result === NO_BLOBS) {
        // nothing to show or verify: forget texts and key in memory, keep the stored key for a later restore
        wipe();
        notify();
        return false;
      }
      if (!result) {
        await lock();
        return false;
      }
      commit(key, result);
      notify();
      return true;
    } catch {
      await lock();
      return false;
    }
  }

  return {
    get state() { return state; },
    get failed() { return [...failed]; },
    hasEncryptedSongs: () => songsWithBlob().length > 0,
    unlockWithGesture,
    tryRestore,
    lock,
    setData,
    text: (id) => map.get(id) ?? null,
    texts: () => map,
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

// Same interface, no crypto: texts are plain (dev fixture mode). Always unlocked; lock() is a no-op.
export function createPlainVault(data) {
  let map = new Map();
  const load = (d) => {
    map = new Map((d?.songs ?? []).filter((s) => s && typeof s.text === 'string').map((s) => [s.id, s.text]));
  };
  load(data);
  const listeners = new Set();
  return {
    get state() { return 'unlocked'; },
    get failed() { return []; },
    hasEncryptedSongs: () => true,
    unlockWithGesture: async () => true,
    tryRestore: async () => true,
    lock: async () => {},
    async setData(d) {
      load(d);
      for (const cb of [...listeners]) {
        try { cb(); } catch { /* ignore */ }
      }
      return true;
    },
    text: (id) => map.get(id) ?? null,
    texts: () => map,
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
