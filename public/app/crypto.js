// Text encryption v2: PBKDF2-SHA256 -> AES-256-GCM. Shared by Node scripts and the browser.
// One fixed per-repo salt; the key is derived once and reused. Blob: v2.<iv>.<ciphertext> (base64url, no padding).
const ITERATIONS = 300000;
const BAD = 'wrong gesture or damaged text';
export const MIN_POINTS = 4;

const enc = new TextEncoder();
const dec = new TextDecoder();

export const toB64 = (bytes) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const fromB64 = (s) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

export function gestureKey(points) {
  if (!Array.isArray(points) || points.length < MIN_POINTS) throw new Error(`gesture needs at least ${MIN_POINTS} points`);
  if (!points.every((p) => Number.isInteger(p) && p >= 0 && p <= 8)) throw new Error('gesture points must be 0–8');
  if (new Set(points).size !== points.length) throw new Error('gesture points must be unique');
  return points.join('-');
}

const normalizeGesture = (g) => gestureKey(String(g).split('-').map((x) => (/^\d$/.test(x) ? Number(x) : NaN)));

export const isBlob = (s) => typeof s === 'string' && /^v2\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(s);

// Non-extractable key (safe to persist in IndexedDB).
export async function deriveKey(gesture, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(normalizeGesture(gesture)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptWith(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
  return `v2.${toB64(iv)}.${toB64(ct)}`;
}

export async function decryptWith(key, blob) {
  try {
    if (!isBlob(blob)) throw new Error('invalid blob');
    const [, i, c] = blob.split('.');
    return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(i) }, key, fromB64(c)));
  } catch {
    throw new Error(BAD);
  }
}
