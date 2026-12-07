import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';

export const TYPES = ['song', 'author', 'playlist', 'tag'];
export const DIRS = { song: 'songs', author: 'authors', playlist: 'playlists', tag: 'tags' };
export const KEY_ORDER = ['title', 'name', 'authors', 'key', 'capo', 'transpose', 'tags', 'source', 'youtube', 'aliases', 'sort', 'songs', 'text'];

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

export function orderedFields(fields) {
  const keys = Object.keys(fields).filter((k) => !isEmpty(fields[k]));
  const rank = (k) => (KEY_ORDER.includes(k) ? KEY_ORDER.indexOf(k) : KEY_ORDER.length);
  keys.sort((a, b) => rank(a) - rank(b));
  return Object.fromEntries(keys.map((k) => [k, fields[k]]));
}

export function serializeEntity(e) {
  const fm = YAML.stringify(orderedFields(e.fields));
  return `---\n${fm}---\n` + (e.body ? `\n${e.body}` : '');
}

export function parseEntity(type, id, text) {
  const m = text.match(/^---\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)([\s\S]*)$/);
  if (!m) throw new Error(`${type}/${id}: missing frontmatter`);
  const fields = YAML.parse(m[1] ?? '') ?? {};
  const body = m[2].replace(/^\n/, '');
  return { type, id, fields, body };
}

// Reads only the DIRS folders (never songs-src, never Clippings).
export function loadAll(dataDir) {
  const out = [];
  for (const type of TYPES) {
    const dir = join(dataDir, DIRS[type]);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.md')).sort()) {
      out.push(parseEntity(type, f.slice(0, -3), readFileSync(join(dir, f), 'utf8')));
    }
  }
  return out;
}
