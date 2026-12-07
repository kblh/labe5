// Pure, DOM-free models of the authors / playlists / tags views. Node-testable.
import { collator, sortSongs } from '../filters.js';

const byKey = key => (a, b) => collator.compare(a[key] ?? '', b[key] ?? '');

// [{id, name, count}] sorted by the author's `sort` key (falls back to name), Czech collation.
export function authorsModel(store) {
  return store.authors
    .map(a => ({ id: a.id, name: a.name, sort: a.sort || a.name || '', count: store.songsByAuthor(a.id).length }))
    .sort(byKey('sort'))
    .map(({ id, name, count }) => ({ id, name, count }));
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
