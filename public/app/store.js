export async function loadData(url) {
  let res;
  try {
    res = await fetch(url);
  } catch (e) {
    throw new Error(`Nepodařilo se načíst data (${e.message || 'síťová chyba'}).`);
  }
  if (!res.ok) throw new Error(`Nepodařilo se načíst data: HTTP ${res.status} ${res.statusText || ''}`.trim());
  try {
    return await res.json();
  } catch {
    throw new Error('Data nejsou platný JSON.');
  }
}

function group(items, keysOf) {
  const m = new Map();
  for (const it of items) {
    for (const k of keysOf(it)) {
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(it);
    }
  }
  return m;
}

export function buildStore(data) {
  const songs = data.songs ?? [];
  const authors = data.authors ?? [];
  const playlists = data.playlists ?? [];
  const tags = data.tags ?? [];
  const songById = new Map(songs.map(s => [s.id, s]));
  const authorById = new Map(authors.map(a => [a.id, a]));
  const playlistById = new Map(playlists.map(p => [p.id, p]));
  const tagById = new Map(tags.map(t => [t.id, t]));
  const byAuthor = group(songs, s => s.authors ?? []);
  const byTag = group(songs, s => s.tags ?? []);
  const plOfSong = group(playlists, p => p.songs ?? []);
  return {
    data,
    songs,
    authors,
    playlists,
    tags,
    song: id => songById.get(id),
    author: id => authorById.get(id),
    playlist: id => playlistById.get(id),
    tag: id => tagById.get(id),
    songsByAuthor: id => byAuthor.get(id) ?? [],
    songsOfTag: id => byTag.get(id) ?? [],
    playlistsOf: songId => plOfSong.get(songId) ?? [],
    authorsOf: song => (song?.authors ?? []).map(id => authorById.get(id)).filter(Boolean),
    recentSongs: () => (data.recent ?? []).map(id => songById.get(id)).filter(Boolean),
    songsOfPlaylist: id => (playlistById.get(id)?.songs ?? []).map(sid => songById.get(sid)).filter(Boolean),
  };
}
