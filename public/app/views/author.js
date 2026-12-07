import { authorModel } from './lists-model.js';
import { detailView, notFoundEl } from './lists-ui.js';

export function renderAuthor({ store, id }) {
  const m = authorModel(store, id);
  if (!m) return notFoundEl();
  return detailView({ title: m.author.name, back: { href: '#/authors', label: '‹ Autoři' }, songs: m.songs, store, empty: 'Autor nemá žádné písně.' });
}
