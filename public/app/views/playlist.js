import { playlistModel } from './lists-model.js';
import { detailView, notFoundEl } from './lists-ui.js';

export function renderPlaylist({ store, id }) {
  const m = playlistModel(store, id);
  if (!m) return notFoundEl();
  return detailView({ title: m.playlist.name, back: { href: '#/playlists', label: '‹ Playlisty' }, songs: m.songs, store, artSeed: 'playlist-' + id, index: 3, empty: 'Playlist je prázdný.' });
}
