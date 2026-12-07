import { DIRS } from './entity-file.js';
import { normalizeName } from './slug.js';
import { isBlob } from '../../public/app/crypto.js';
import { normalizeChord } from '../../public/app/chord/notation.js';

const list = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

export function validate(entities) {
  const errors = [];
  const file = (e) => `${DIRS[e.type]}/${e.id}.md`;
  const err = (e, msg) => errors.push(`${file(e)}: ${msg}`);
  const ids = { song: new Set(), author: new Set(), playlist: new Set(), tag: new Set() };
  const seen = new Set();

  for (const e of entities) {
    const k = `${e.type}/${e.id}`;
    if (seen.has(k)) err(e, `duplicate id "${e.id}"`);
    seen.add(k);
    ids[e.type]?.add(e.id);
  }

  const aliasOwner = new Map();
  const authors = entities.filter((e) => e.type === 'author');
  const names = new Map(authors.filter((a) => a.fields.name).map((a) => [normalizeName(String(a.fields.name)), a.id]));

  for (const e of entities) {
    const f = e.fields;
    if (e.type === 'song') {
      if (!f.title) err(e, 'missing title');
      if (!isBlob(f.text)) err(e, 'text missing or not an encrypted blob');
      for (const a of list(f.authors)) if (!ids.author.has(a)) err(e, `unknown author "${a}"`);
      for (const t of list(f.tags)) if (!ids.tag.has(t)) err(e, `unknown tag "${t}"`);
      if (f.transpose !== undefined && !isInt(f.transpose, -11, 11)) err(e, 'transpose must be an integer -11..11');
      if (f.key != null && normalizeChord(String(f.key)) === null) err(e, `key "${f.key}" is not a chord`);
      if (f.capo !== undefined && !isInt(f.capo, 0, 12)) err(e, 'capo must be an integer 0..12');
    } else if (e.type === 'author') {
      if (!f.name) err(e, 'missing name');
      for (const al of list(f.aliases)) {
        const n = normalizeName(String(al));
        if (aliasOwner.has(n) && aliasOwner.get(n) !== e.id) err(e, `duplicate alias "${al}" (also used by ${aliasOwner.get(n)})`);
        else if (names.has(n) && names.get(n) !== e.id) err(e, `alias "${al}" equals name of author ${names.get(n)}`);
        aliasOwner.set(n, aliasOwner.get(n) ?? e.id);
      }
    } else if (e.type === 'playlist') {
      if (!f.name) err(e, 'missing name');
      const seenSongs = new Set();
      for (const s of list(f.songs)) {
        if (!ids.song.has(s)) err(e, `unknown song "${s}"`);
        if (seenSongs.has(s)) err(e, `duplicate song "${s}"`);
        seenSongs.add(s);
      }
    } else if (e.type === 'tag') {
      if (!f.name) err(e, 'missing name');
    }
  }
  return errors;
}
