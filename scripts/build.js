import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadAll } from './lib/entity-file.js';
import { readSalt } from './lib/keys.js';
import { validate } from './lib/validate.js';
import { buildData } from './lib/build-data.js';
import { recentSongIds } from './lib/recent.js';
import { buildPrecache } from './lib/precache.js';
import { renderSw } from './lib/sw-template.js';
import { toB64 } from '../public/app/crypto.js';

// Returns { ok, errors, data, precache }. Writes `out` only when validation passes, then (re)generates
// precache.json and sw.js in the same directory (the app's public dir) from everything in it.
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
  // Not part of buildData (pure, hashed): derived from git history, so it must not affect meta.hash.
  data.recent = recentSongIds(dataDir, new Set(data.songs.map((x) => x.id)));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
  const publicDir = dirname(out);
  const precache = buildPrecache(publicDir);
  writeFileSync(join(publicDir, 'precache.json'), JSON.stringify(precache, null, 2) + '\n');
  writeFileSync(join(publicDir, 'sw.js'), renderSw(precache));
  return { ok: true, errors, data, out, precache };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [dataDir, out] = process.argv.slice(2);
  const r = build({ dataDir, out });
  if (!r.ok) {
    console.error(r.errors.join('\n'));
    process.exit(1);
  }
  const { songs, authors, playlists } = r.data;
  console.log(`built ${r.out}: ${songs.length} songs, ${authors.length} authors, ${playlists.length} playlists; sw cache labe5-${r.precache.version} (${r.precache.files.length} files)`);
}
