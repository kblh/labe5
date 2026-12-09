// Pure, DOM-free models of the authors / playlists / tags views. Node-testable.
import { collator, sortSongs, firstLetter } from '../filters.js';

const byKey = key => (a, b) => collator.compare(a[key] ?? '', b[key] ?? '');

// Display name: a person's sort key "Příjmení Jméno" becomes "Příjmení, Jméno"; bands (sort === name) stay.
export function displayName(name, sort) {
  const n = name ?? '';
  const s = (sort ?? '').trim();
  if (!s || s === n) return n;
  const i = s.indexOf(' ');
  return i > 0 ? `${s.slice(0, i)}, ${s.slice(i + 1)}` : s;
}

// [{id, name, label, sort, count}] sorted by the author's `sort` key (falls back to name), Czech collation.
// `label` is what the index shows ("Bobek, Pavel").
export function authorsModel(store) {
  return store.authors
    .map(a => {
      const sort = a.sort || a.name || '';
      return { id: a.id, name: a.name, label: displayName(a.name, sort), sort, count: store.songsByAuthor(a.id).length };
    })
    .sort(byKey('sort'));
}

// Splits already sorted items into [{key, label, items}] by the first letter of `sort` (or name), keeping order.
export function groupByInitial(items) {
  const groups = [];
  const byKeyMap = new Map();
  for (const it of items) {
    const key = firstLetter(it.sort ?? it.name);
    let g = byKeyMap.get(key);
    if (!g) { g = { key, label: key, items: [] }; byKeyMap.set(key, g); groups.push(g); }
    g.items.push(it);
  }
  return groups;
}

export function authorModel(store, id) {
  const author = store.author(id);
  return author ? { author, songs: sortSongs(store.songsByAuthor(id)) } : null;
}

// Playlists keep their data order inside (not sorted); the list of playlists is sorted by name.
export function playlistsModel(store) {
  return store.playlists
    .map(p => ({ id: p.id, name: p.name, count: store.songsOfPlaylist(p.id).length }))
    .sort(byKey('name'));
}

export function playlistModel(store, id) {
  const playlist = store.playlist(id);
  return playlist ? { playlist, songs: store.songsOfPlaylist(id) } : null;
}

export function tagsModel(store) {
  return store.tags
    .map(t => ({ id: t.id, name: t.name, count: store.songsOfTag(t.id).length }))
    .sort(byKey('name'));
}

export function tagModel(store, id) {
  const tag = store.tag(id);
  return tag ? { tag, songs: sortSongs(store.songsOfTag(id)) } : null;
}
