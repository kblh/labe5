import { gestureFromEnv } from './lib/keys.js';
import { unsealAll } from './lib/song-src.js';

try {
  const args = process.argv.slice(2);
  const overwrite = args.includes('--overwrite');
  const dataDir = args.find((a) => !a.startsWith('--')) || 'labe5-data';
  const n = await unsealAll(dataDir, gestureFromEnv(), { overwrite });
  console.log(`unsealed: ${n} songs`);
} catch (e) {
  console.error(`unseal failed: ${e.message}`);
  process.exit(1);
}
