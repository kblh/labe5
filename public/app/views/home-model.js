// Pure, DOM-free model of the homepage: query -> letters + groups. Node-testable.
import { availableLetters, byLetter, groupSongs } from '../filters.js';
import { buildIndex, search } from '../search.js';

export const MODES = ['title', 'author', 'playlist'];

// Index building normalizes every lyric; cache so typing does not redo it per keystroke.
const cache = new WeakMap(); // store -> { texts, index }
function indexFor(store, texts) {
  const hit = cache.get(store);
  if (hit && hit.texts === (texts ?? null)) return hit.index;
  const index = buildIndex(store, texts ?? undefined);
  cache.set(store, { texts: texts ?? null, index });
  return index;
}

export function homeModel({ store, query, texts }) {
  const q = String(query?.q ?? '');
  const mode = MODES.includes(query?.g) ? query.g : 'title';
  const all = availableLetters(store.songs);
  // `l` is validated against letters of the FULL song set (not of the current results): the bar stays
  // stable while typing and an active letter with no hits (available:false) remains clearable.
  const letter = all.includes(query?.l) ? query.l : null;

  const found = search(indexFor(store, texts), q); // rank order
  const inResult = new Set(availableLetters(found));
  const letters = all.map(l => ({ letter: l, active: l === letter, available: inResult.has(l) }));

  const shownSongs = byLetter(found, letter);
  const searching = q.trim() !== '';
  let groups;
  if (searching && mode === 'title') {
    groups = shownSongs.length ? [{ key: '_results', label: 'Výsledky', songs: shownSongs }] : [];
  } else {
    groups = groupSongs(store, shownSongs, mode);
    if (searching) {
      const rank = new Map(shownSongs.map((s, i) => [s, i]));
      groups = groups.map(g => ({ ...g, songs: [...g.songs].sort((a, b) => rank.get(a) - rank.get(b)) }));
    }
  }
  return { q, letter, mode, letters, groups, total: store.songs.length, shown: shownSongs.length };
}
