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
import { sealSong } from './song-src.js';
import { deriveKey } from '../../public/app/crypto.js';
import { chordsIn } from '../../public/app/chord/chordpro.js';
import { parseChord } from '../../public/app/chord/notation.js';

export const DEFAULT_ALIASES = join(dirname(fileURLToPath(import.meta.url)), '..', 'author-aliases.json');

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

export async function addSong({ dataDir, meta, raw, gesture, aliasesPath = DEFAULT_ALIASES }) {
  const title = String(meta?.title ?? '').trim();
  if (!title) throw new Error('title is required');
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('song text is empty');
  const source = String(meta.source ?? '').trim();

  const aliases = loadAliases(aliasesPath);
  const { ids: authorIds, created, newAuthors } = planAuthors(dataDir, meta.authors ?? [], aliases);
  const firstAuthor = authorIds[0] ?? '';

  // duplicates: checked before anything is written
  const existing = existingSongs(dataDir);
  for (const [id, f] of existing) {
    if (source && f.source && String(f.source).trim() === source) throw new Error(`a song with the same source already exists (${id})`);
    if (normalizeName(String(f.title ?? '')) === normalizeName(title) && ((f.authors ?? [])[0] ?? '') === firstAuthor) {
      throw new Error(`song already exists: ${id} (same title and first author)`);
    }
  }
  const slug = uniqueSlug(title, new Set(existing.keys()), firstAuthor);
  if (!slug) throw new Error(`cannot derive a slug from the title "${title}"`);

  const { text, issues } = importSong(raw);
  const chords = chordsIn(text);
  const ambiguousB = chords.some(usesB) && resolveAmbiguousB(chords) === 'ambiguous';

  const key = await deriveKey(gesture, readSalt(dataDir)); // throws when the salt is missing

  const fields = {
    title,
    authors: authorIds,
    key: meta.key,
    capo: meta.capo,
    transpose: meta.transpose || undefined,
    tags: meta.tags,
    source: source || undefined,
    youtube: meta.youtube,
  };
  const files = [];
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
    await sealSong({ dataDir, id: slug, key });
  } catch (e) {
    for (const f of files) rmSync(f, { force: true });
    throw e;
  }
  return { id: slug, issues, ambiguousB, newAuthors };
}
