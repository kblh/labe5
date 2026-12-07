import { gestureFromEnv } from './lib/keys.js';
import { sealAll } from './lib/song-src.js';

try {
  const dataDir = process.argv[2] || 'labe5-data';
  const r = await sealAll(dataDir, gestureFromEnv());
  console.log(`sealed: ${r.written} written, ${r.unchanged} unchanged`);
  if (r.orphans.length) console.log(`orphans (sealed without source, not deleted): ${r.orphans.join(', ')}`);
} catch (e) {
  console.error(`seal failed: ${e.message}`);
  process.exit(1);
}
