// Seal/unseal songs: readable sources in songs-src/ <-> encrypted songs/ (frontmatter + text blob).
// Never logs song text or the gesture.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { parseEntity, serializeEntity, orderedFields } from './entity-file.js';
import { parseSong } from '../../public/app/chord/chordpro.js';
import { deriveKey, encryptWith, decryptWith, isBlob } from '../../public/app/crypto.js';
import { loadSalt, readSalt } from './keys.js';

export function readSource(path) {
  const id = basename(path).replace(/\.md$/, '');
  const { fields, body } = parseEntity('song', id, readFileSync(path, 'utf8'));
  return { id, fields, body };
}

const mdIds = (dir) => (existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.md')).map((n) => n.slice(0, -3)).sort() : []);
const stripText = ({ text, ...rest }) => orderedFields(rest);

function loadValidSource(dataDir, id) {
  const src = readSource(join(dataDir, 'songs-src', `${id}.md`));
  try {
    parseSong(src.body);
  } catch (e) {
    throw new Error(`songs-src/${id}.md: ${e.message}`);
  }
  return src;
}

// Pure planning step: reads/decrypts the old file, encrypts if needed, never writes.
// A decrypt/parse failure of an existing sealed file is an error, not "changed".
async function planSealed(dataDir, key, src) {
  const file = join(dataDir, 'songs', `${src.id}.md`);
  if (existsSync(file)) {
    const old = parseEntity('song', src.id, readFileSync(file, 'utf8'));
    if (isBlob(old.fields.text)) {
      const plain = await decryptWith(key, old.fields.text);
      if (plain === src.body && isDeepStrictEqual(stripText(old.fields), stripText(src.fields))) return { file, content: null };
    }
  }
  const text = await encryptWith(key, src.body);
  return { file, content: serializeEntity({ type: 'song', fields: { ...stripText(src.fields), text }, body: '' }) };
}

function commit(dataDir, plans) {
  let written = 0;
  for (const { file, content } of plans) {
    if (content === null) continue;
    mkdirSync(join(dataDir, 'songs'), { recursive: true });
    writeFileSync(file, content);
    written++;
  }
  return written;
}

export const WRONG_KEY = 'Špatné gesto / klíč neodpovídá existujícím písním';

// First sealed song (songs/*.md carrying a text blob), or null when nothing is sealed yet.
export function firstSealed(dataDir) {
  for (const id of mdIds(join(dataDir, 'songs'))) {
    const { fields } = parseEntity('song', id, readFileSync(join(dataDir, 'songs', `${id}.md`), 'utf8'));
    if (isBlob(fields.text)) return { id, blob: fields.text };
  }
  return null;
}

export const hasSealedSongs = (dataDir) => firstSealed(dataDir) !== null;

/**
 * Key check before any write: the key must decrypt one existing sealed song, otherwise a wrong gesture would
 * produce a directory sealed with two different keys. Skipped only when nothing is sealed yet.
 */
export async function assertKeyMatches(dataDir, key) {
  const first = firstSealed(dataDir);
  if (!first) return;
  try {
    await decryptWith(key, first.blob);
  } catch {
    throw new Error(`${WRONG_KEY} (ověřeno proti songs/${first.id}.md)`);
  }
}

/**
 * Salt for sealing: with sealed songs it must already exist and be valid (readSalt, never creates).
 * Only the very first seal into an empty songs/ may create it (loadSalt) – that is the one intended place.
 */
export function saltForSealing(dataDir) {
  return hasSealedSongs(dataDir) ? readSalt(dataDir) : loadSalt(dataDir);
}

export async function sealSong({ dataDir, id, key }) {
  await assertKeyMatches(dataDir, key);
  const plan = await planSealed(dataDir, key, loadValidSource(dataDir, id));
  return commit(dataDir, [plan]) ? 'written' : 'unchanged';
}

export async function sealAll(dataDir, gesture) {
  const ids = mdIds(join(dataDir, 'songs-src'));
  const sources = ids.map((id) => loadValidSource(dataDir, id)); // validate everything before writing anything
  const key = await deriveKey(gesture, saltForSealing(dataDir));
  await assertKeyMatches(dataDir, key); // before writing anything
  const plans = [];
  for (const src of sources) plans.push(await planSealed(dataDir, key, src)); // any failure aborts before writing
  const written = commit(dataDir, plans);
  const unchanged = plans.length - written;
  const have = new Set(ids);
  const orphans = mdIds(join(dataDir, 'songs')).filter((id) => !have.has(id));
  return { written, unchanged, orphans };
}

export async function unsealAll(dataDir, gesture, { overwrite = false } = {}) {
  if (!hasSealedSongs(dataDir)) return 0; // nothing to unseal; never creates a salt
  const key = await deriveKey(gesture, readSalt(dataDir));
  await assertKeyMatches(dataDir, key);
  const out = [];
  for (const id of mdIds(join(dataDir, 'songs'))) {
    const { fields, body } = parseEntity('song', id, readFileSync(join(dataDir, 'songs', `${id}.md`), 'utf8'));
    if (!isBlob(fields.text)) continue;
    const plain = await decryptWith(key, fields.text); // throws before anything is written
    const content = serializeEntity({ type: 'song', fields: stripText(fields), body: plain });
    const file = join(dataDir, 'songs-src', `${id}.md`);
    if (!overwrite && existsSync(file) && readFileSync(file, 'utf8') !== content) {
      throw new Error(`songs-src/${id}.md exists and differs from the sealed song; use --overwrite to replace it`);
    }
    out.push([file, content]);
  }
  if (out.length) mkdirSync(join(dataDir, 'songs-src'), { recursive: true });
  for (const [file, content] of out) writeFileSync(file, content);
  return out.length;
}
