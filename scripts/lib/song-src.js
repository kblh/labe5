// Seal/unseal songs: readable sources in songs-src/ <-> encrypted songs/ (frontmatter + text blob).
// Never logs song text or the gesture.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { parseEntity, serializeEntity, orderedFields } from './entity-file.js';
import { parseSong } from '../../public/app/chord/chordpro.js';
import { deriveKey, encryptWith, decryptWith, isBlob } from '../../public/app/crypto.js';
import { loadSalt } from './keys.js';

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

async function writeSealed(dataDir, key, src) {
  const dir = join(dataDir, 'songs');
  const file = join(dir, `${src.id}.md`);
  if (existsSync(file)) {
    const old = parseEntity('song', src.id, readFileSync(file, 'utf8'));
    if (isBlob(old.fields.text) && isDeepStrictEqual(stripText(old.fields), stripText(src.fields)) && (await decryptWith(key, old.fields.text)) === src.body) {
      return 'unchanged';
    }
  }
  const text = await encryptWith(key, src.body);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, serializeEntity({ type: 'song', fields: { ...stripText(src.fields), text }, body: '' }));
  return 'written';
}

export async function sealSong({ dataDir, id, key }) {
  return writeSealed(dataDir, key, loadValidSource(dataDir, id));
}

export async function sealAll(dataDir, gesture) {
  const ids = mdIds(join(dataDir, 'songs-src'));
  const sources = ids.map((id) => loadValidSource(dataDir, id)); // validate everything before writing anything
  const key = await deriveKey(gesture, loadSalt(dataDir));
  let written = 0;
  let unchanged = 0;
  for (const src of sources) {
    if ((await writeSealed(dataDir, key, src)) === 'written') written++;
    else unchanged++;
  }
  const have = new Set(ids);
  const orphans = mdIds(join(dataDir, 'songs')).filter((id) => !have.has(id));
  return { written, unchanged, orphans };
}

export async function unsealAll(dataDir, gesture, { overwrite = false } = {}) {
  const key = await deriveKey(gesture, loadSalt(dataDir));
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
