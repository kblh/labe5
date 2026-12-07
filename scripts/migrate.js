// One-time migration: zpevnik.net XML export -> labe5-data/songs-src + authors, then seal.
//
//   npm run migrate -- <export.xml> [--data <dir>] [--report <file>] [--dry-run]
//
// Gesture comes from LABE5_KEY (env or .env); it is never printed.
// --dry-run writes nothing into the data dir and needs no gesture; the report goes to
// --report <file>, or to stdout when --report is not given.
// Refuses to run when songs-src/, songs/ or authors/ already contain .md files.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { parseXml, planMigration, renderReport } from './lib/migrate-xml.js';
import { loadAliases } from './lib/authors.js';
import { serializeEntity } from './lib/entity-file.js';
import { sealAll } from './lib/song-src.js';
import { gestureFromEnv } from './lib/keys.js';

const DEFAULT_ALIASES = fileURLToPath(new URL('./author-aliases.json', import.meta.url));

const hasMd = (dir) => existsSync(dir) && readdirSync(dir).some((n) => n.endsWith('.md'));

export async function migrate({
  xmlPath,
  dataDir = 'labe5-data',
  aliasesPath = DEFAULT_ALIASES,
  gesture,
  reportPath = 'docs/migration-report.md',
  dryRun = false,
}) {
  if (!dryRun && !gesture) throw new Error('gesture missing – set LABE5_KEY (or use --dry-run)');
  if (!dryRun) {
    for (const d of ['songs-src', 'songs', 'authors']) {
      if (hasMd(join(dataDir, d))) throw new Error(`${join(dataDir, d)} already contains .md files – migration runs only once into empty data`);
    }
  }
  const { songs, authors, report } = planMigration(parseXml(readFileSync(xmlPath, 'utf8')), loadAliases(aliasesPath));

  if (!dryRun) {
    mkdirSync(join(dataDir, 'songs-src'), { recursive: true });
    mkdirSync(join(dataDir, 'authors'), { recursive: true });
    for (const s of songs) writeFileSync(join(dataDir, 'songs-src', `${s.slug}.md`), serializeEntity({ type: 'song', fields: s.fields, body: s.body }));
    for (const a of authors) writeFileSync(join(dataDir, 'authors', `${a.id}.md`), serializeEntity({ type: 'author', fields: a.fields, body: '' }));
    const { written, unchanged } = await sealAll(dataDir, gesture);
    report.seal = { written, unchanged };
  }
  if (reportPath) {
    mkdirSync(dirname(reportPath), { recursive: true });
    writeFileSync(reportPath, renderReport(report));
  }
  return report;
}

function parseArgs(argv) {
  const o = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') o.dryRun = true;
    else if (a === '--data') o.dataDir = argv[++i];
    else if (a === '--report') o.reportPath = argv[++i];
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else if (!o.xmlPath) o.xmlPath = a;
    else throw new Error(`unexpected argument ${a}`);
  }
  if (!o.xmlPath) throw new Error('usage: npm run migrate -- <export.xml> [--data <dir>] [--report <file>] [--dry-run]');
  return o;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const o = parseArgs(process.argv.slice(2));
    const toStdout = o.dryRun && !o.reportPath;
    const gesture = o.dryRun ? undefined : gestureFromEnv();
    const r = await migrate({ ...o, gesture, reportPath: toStdout ? null : (o.reportPath ?? 'docs/migration-report.md') });
    if (toStdout) process.stdout.write(renderReport(r));
    const c = r.counts;
    console.error(
      `${o.dryRun ? 'dry run: ' : ''}${c.songs} songs, ${c.authors} authors (${c.unmappedAuthors} unmapped), ` +
        `${c.ambiguousB} ambiguous B, ${c.songsWithIssues} songs with import issues` +
        (r.seal ? `; sealed ${r.seal.written} written, ${r.seal.unchanged} unchanged` : ''),
    );
  } catch (e) {
    console.error(`migrate failed: ${e.message}`);
    process.exit(1);
  }
}
