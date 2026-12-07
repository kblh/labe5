// Adds one song: authors -> ChordPro import -> songs-src/<slug>.md -> sealed songs/<slug>.md.
// All-or-nothing; never logs song text or the gesture.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importSong } from './chordpro-align.js';
import { slugify, uniqueSlug, normalizeName } from './slug.js';
import { loadAliases, resolveAuthor, isIgnoredAuthor, authorAliases } from './authors.js';
import { resolveAmbiguousB } from './migrate-xml.js';
import { serializeEntity, parseEntity } from './entity-file.js';
import { readSalt } from './keys.js';
import { sealSong, assertKeyMatches } from './song-src.js';
import { deriveKey } from '../../public/app/crypto.js';
import { chordsIn } from '../../public/app/chord/chordpro.js';
import { parseChord, normalizeChord } from '../../public/app/chord/notation.js';

export const DEFAULT_ALIASES = join(dirname(fileURLToPath(import.meta.url)), '..', 'author-aliases.json');

/** Comparison key for a source URL: no scheme, fragment, tracking params, `www.` or trailing slash. */
export function normalizeSourceUrl(url) {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  let u;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return raw.toLowerCase();
  }
  const keep = [...u.searchParams].filter(([k]) => !/^utm_/i.test(k) && !['fbclid', 'gclid'].includes(k.toLowerCase()));
  keep.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const q = keep.length ? `?${new URLSearchParams(keep)}` : '';
  const host = u.host.toLowerCase().replace(/^www\./, '');
  return `${host}${u.pathname.replace(/\/+$/, '')}${q}`;
}

/** CLI --capo value -> integer 0..12 (undefined when not given); throws otherwise. */
export function parseCapo(value) {
  if (value === undefined) return undefined;
  const s = String(value).trim();
  const n = /^\d+$/.test(s) ? Number(s) : NaN;
  if (!Number.isInteger(n) || n < 0 || n > 12) throw new Error('--capo must be an integer 0..12');
  return n;
}

const usesB = (c) => {
  const p = parseChord(c);
  return Boolean(p && (p.root === 'B' || p.bass === 'B'));
};

function existingSongs(dataDir) {
  const byId = new Map();
  for (const d of ['songs', 'songs-src']) {
    const dir = join(dataDir, d);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
      const id = f.slice(0, -3);
      const { fields } = parseEntity('song', id, readFileSync(join(dir, f), 'utf8'));
      if (!byId.has(id)) byId.set(id, fields);
    }
  }
  return byId;
}

function planAuthors(dataDir, names, aliases) {
  const ids = [];
  const created = []; // {id, fields}
  const newAuthors = [];
  for (const raw of names) {
    const name = String(raw ?? '').trim();
    if (!name) continue;
    if (isIgnoredAuthor(name, aliases)) continue;
    const known = resolveAuthor(name, aliases);
    const id = known ? known.id : slugify(name);
    if (!id) throw new Error(`cannot derive an author id from "${name}"`);
    if (!ids.includes(id)) ids.push(id);
    if (existsSync(join(dataDir, 'authors', `${id}.md`)) || created.some((c) => c.id === id)) continue;
    if (known) created.push({ id, fields: { name: known.name, sort: known.sort, aliases: authorAliases(id, aliases) } });
    else {
      created.push({ id, fields: { name, sort: name } });
      newAuthors.push(name);
    }
  }
  return { ids, created, newAuthors };
}

export async function addSong({ dataDir, meta, raw, gesture, aliasesPath = DEFAULT_ALIASES, seal = sealSong }) {
  const title = String(meta?.title ?? '').trim();
  if (!title) throw new Error('title is required');
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('song text is empty');
  const source = String(meta.source ?? '').trim();
  let songKey;
  if (meta.key != null && String(meta.key).trim() !== '') {
    songKey = normalizeChord(String(meta.key));
    if (!songKey) throw new Error(`key "${meta.key}" is not a chord (e.g. C, Ami, F#mi)`);
  }
  const sourceKey = normalizeSourceUrl(source);

  const aliases = loadAliases(aliasesPath);
  const { ids: authorIds, created, newAuthors } = planAuthors(dataDir, meta.authors ?? [], aliases);
  const firstAuthor = authorIds[0] ?? '';

  // duplicates: checked before anything is written
  const existing = existingSongs(dataDir);
  for (const [id, f] of existing) {
    if (sourceKey && f.source && normalizeSourceUrl(f.source) === sourceKey) throw new Error(`a song with the same source already exists (${id})`);
    if (normalizeName(String(f.title ?? '')) === normalizeName(title) && ((f.authors ?? [])[0] ?? '') === firstAuthor) {
      throw new Error(`song already exists: ${id} (same title and first author)`);
    }
  }
  const slug = uniqueSlug(title, new Set(existing.keys()), firstAuthor);
  if (!slug) throw new Error(`cannot derive a slug from the title "${title}"`);

  const { text, issues } = importSong(raw);
  const chords = chordsIn(text);
  const ambiguousB = chords.some(usesB) && resolveAmbiguousB(chords) === 'ambiguous';

  // readSalt: throws when the salt is missing or corrupt (add-song never creates the first salt).
  const key = await deriveKey(gesture, readSalt(dataDir));
  await assertKeyMatches(dataDir, key); // wrong gesture: abort before writing anything

  const fields = {
    title,
    authors: authorIds,
    key: songKey,
    capo: meta.capo,
    transpose: meta.transpose || undefined,
    tags: meta.tags,
    source: source || undefined,
    youtube: meta.youtube,
  };
  const files = [];
  const sealedFile = join(dataDir, 'songs', `${slug}.md`);
  const sealedBefore = existsSync(sealedFile);
  try {
    for (const a of created) {
      const f = join(dataDir, 'authors', `${a.id}.md`);
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, serializeEntity({ type: 'author', fields: a.fields, body: '' }));
      files.push(f);
    }
    const srcFile = join(dataDir, 'songs-src', `${slug}.md`);
    mkdirSync(dirname(srcFile), { recursive: true });
    writeFileSync(srcFile, serializeEntity({ type: 'song', fields, body: text + '\n' }));
    files.push(srcFile);
    await seal({ dataDir, id: slug, key });
  } catch (e) {
    for (const f of files) rmSync(f, { force: true });
    if (!sealedBefore) rmSync(sealedFile, { force: true });
    throw e;
  }
  return { id: slug, issues, ambiguousB, newAuthors };
}
