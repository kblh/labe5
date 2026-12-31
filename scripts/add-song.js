// node scripts/add-song.js --title <t> --author <name> [--author <name2>] [--source <url>] [--key K] [--capo N (0–12)]
//   [--tag t] [--youtube url] [--data-dir dir] [--file path]    (raw song text from --file or stdin)
// Prints only the slug, issue kinds/counts and notices. Never prints lyrics or the gesture.
import { parseArgs } from 'node:util';
import { readFileSync } from 'node:fs';
import { gestureFromEnv } from './lib/keys.js';
import { addSong, parseCapo } from './lib/add-song.js';

try {
  const { values: v } = parseArgs({
    options: {
      title: { type: 'string' },
      author: { type: 'string', multiple: true },
      source: { type: 'string' },
      key: { type: 'string' },
      capo: { type: 'string' },
      tag: { type: 'string', multiple: true },
      youtube: { type: 'string' },
      'data-dir': { type: 'string' },
      file: { type: 'string' },
    },
  });
  if (!v.title) throw new Error('--title is required');
  if (!v.author?.length) throw new Error('at least one --author is required');
  const capo = parseCapo(v.capo); // 0..12, before reading any input
  const raw = v.file ? readFileSync(v.file, 'utf8') : readFileSync(0, 'utf8');
  const r = await addSong({
    dataDir: v['data-dir'] || 'labe5-data',
    meta: { title: v.title, authors: v.author, source: v.source, key: v.key, capo, tags: v.tag, youtube: v.youtube },
    raw,
    gesture: gestureFromEnv(),
  });
  console.log(`added ${r.id} (${r.issues.length} issues)`);
  const counts = new Map();
  for (const i of r.issues) counts.set(i.kind, (counts.get(i.kind) ?? 0) + 1);
  for (const [kind, n] of counts) console.log(`  ${kind}: ${n}`);
  // chords that will not transpose: list the source line numbers (never the text) so they can be checked
  for (const kind of ['stray-chord', 'untransposable']) {
    const at = r.issues.filter((i) => i.kind === kind && i.line).map((i) => i.line);
    if (at.length) console.log(`  ${kind} lines (in the input): ${at.join(', ')}`);
  }
  if (r.ambiguousB) console.log('ambiguous B');
  for (const a of r.newAuthors) console.log(`new author: ${a}`);
} catch (e) {
  console.error(`add-song failed: ${e.message}`);
  process.exit(1);
}
