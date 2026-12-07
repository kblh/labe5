import { playlistsModel } from './lists-model.js';
import { indexView } from './lists-ui.js';

export function renderPlaylists({ store }) {
  return indexView({ title: 'Playlisty', route: 'playlist', items: playlistsModel(store), index: 3, empty: 'Žádné playlisty.' });
}
