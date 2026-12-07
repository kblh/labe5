// Node-only key material helpers. Never log or print the gesture.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gestureKey, toB64, fromB64 } from '../../public/app/crypto.js';

// Read-only: never creates anything. Used by build.
export function readSalt(dataDir) {
  const file = join(dataDir, '_meta', 'salt');
  if (!existsSync(file)) throw new Error(`${file} missing – run npm run seal first`);
  let salt;
  try {
    salt = fromB64(readFileSync(file, 'utf8').trim());
  } catch {
    throw new Error(`${file} is corrupt – expected 16 bytes base64url`);
  }
  if (salt.length !== 16) throw new Error(`${file} is corrupt – expected 16 bytes, got ${salt.length}`);
  return salt;
}

// Creating: returns the existing (validated) salt or creates a new one. Use ONLY where a first-ever salt is
// intended (the first seal into an empty songs/); everything else uses readSalt.
export function loadSalt(dataDir) {
  const file = join(dataDir, '_meta', 'salt');
  if (existsSync(file)) return readSalt(dataDir);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  mkdirSync(join(dataDir, '_meta'), { recursive: true });
  writeFileSync(file, toB64(salt) + '\n');
  return salt;
}

function readEnvFile(envFile) {
  if (!existsSync(envFile)) return {};
  const out = {};
  for (const raw of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    const q = v.match(/^(["'])(.*?)\1/);
    v = q ? q[2] : v.replace(/\s+#.*$/, '').trim();
    out[m[1]] = v;
  }
  return out;
}

export function gestureFromEnv(env = process.env, envFile = '.env') {
  const value = env.LABE5_KEY || readEnvFile(envFile).LABE5_KEY;
  if (!value) throw new Error('LABE5_KEY missing – see .env.example');
  try {
    return gestureKey(value.split('-').map((x) => (/^\d$/.test(x) ? Number(x) : NaN)));
  } catch {
    throw new Error('LABE5_KEY invalid – expected e.g. 0-1-2-5-8 (at least 4 unique points 0–8)');
  }
}
