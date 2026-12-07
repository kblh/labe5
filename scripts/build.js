import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadAll } from './lib/entity-file.js';
import { readSalt } from './lib/keys.js';
import { validate } from './lib/validate.js';
import { buildData } from './lib/build-data.js';
import { toB64 } from '../public/app/crypto.js';

// Returns { ok, errors, data }. Writes `out` only when validation passes.
export function build({ dataDir = 'labe5-data', out = 'public/data.json' } = {}) {
  const entities = loadAll(dataDir);
  const errors = validate(entities);
  if (errors.length) return { ok: false, errors };
  let salt;
  try {
    salt = toB64(readSalt(dataDir));
  } catch (e) {
    return { ok: false, errors: [e.message] };
  }
  const data = buildData(entities, { salt });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
  return { ok: true, errors, data, out };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [dataDir, out] = process.argv.slice(2);
  const r = build({ dataDir, out });
  if (!r.ok) {
    console.error(r.errors.join('\n'));
    process.exit(1);
  }
  const { songs, authors, playlists } = r.data;
  console.log(`built ${r.out}: ${songs.length} songs, ${authors.length} authors, ${playlists.length} playlists`);
}
