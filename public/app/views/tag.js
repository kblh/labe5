import { tagModel } from './lists-model.js';
import { detailView, notFoundEl } from './lists-ui.js';

export function renderTag({ store, id }) {
  const m = tagModel(store, id);
  if (!m) return notFoundEl();
  return detailView({ title: m.tag.name, back: { href: '#/tags', label: '‹ Tagy' }, songs: m.songs, store, artSeed: 'tag-' + id, index: 4, empty: 'Tag nemá žádné písně.' });
}
