// Author name resolution for imports (migration, add-song).
//
// Aliases file (scripts/author-aliases.json) format:
//   {
//     "authors": [
//       { "id": "michal-tucny",            // = slugify(name), file name in labe5-data/authors/
//         "name": "Michal Tučný",           // display name: "Jméno Příjmení" for persons, bands by their name
//         "sort": "Tučný Michal",           // sort key: "Příjmení Jméno" for persons, bands by their name
//         "aliases": ["Tučný Michal"],      // other spellings found in sources
//         "kind": "person" }                // "person" | "band" (informational)
//     ],
//     "ignore": ["Rock"],                   // pseudo-authors (categories, song titles): the song gets no author
//     "split": {                            // one credit naming several authors -> their names (each must resolve)
//       "Simonová, Chladil": ["Yvetta Simonová", "Milan Chladil"]
//     }
//   }
//
// All lookups compare normalizeName() forms: case-, diacritics- and whitespace-insensitive.
import { readFileSync } from 'node:fs';
import { normalizeName } from './slug.js';

export function loadAliases(path) {
  const al = JSON.parse(readFileSync(path, 'utf8'));
  return { authors: al.authors ?? [], ignore: al.ignore ?? [], split: al.split ?? {} };
}

const same = (a, b) => normalizeName(String(a)) === normalizeName(String(b));

export function isIgnoredAuthor(name, aliases) {
  return (aliases.ignore ?? []).some((x) => same(x, name));
}

/** @returns {string[]|null} the names a joint credit stands for, or null */
export function splitAuthor(name, aliases) {
  const hit = Object.entries(aliases.split ?? {}).find(([raw]) => same(raw, name));
  return hit ? [...hit[1]] : null;
}

/** @returns {{id: string, name: string, sort: string}|null} null = ignored or unknown */
export function resolveAuthor(name, aliases) {
  if (typeof name !== 'string' || !normalizeName(name)) return null;
  if (isIgnoredAuthor(name, aliases)) return null;
  const a = (aliases.authors ?? []).find((x) => same(x.name, name) || (x.aliases ?? []).some((al) => same(al, name)));
  return a ? { id: a.id, name: a.name, sort: a.sort ?? a.name } : null;
}

/** Aliases of a known author, without spellings equal to its name. */
export function authorAliases(id, aliases) {
  const a = (aliases.authors ?? []).find((x) => x.id === id);
  if (!a) return [];
  return (a.aliases ?? []).filter((x) => !same(x, a.name));
}
