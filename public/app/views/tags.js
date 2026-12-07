import { tagsModel } from './lists-model.js';
import { indexView } from './lists-ui.js';

export function renderTags({ store }) {
  return indexView({ title: 'Tagy', route: 'tag', items: tagsModel(store), index: 4, empty: 'Žádné tagy.' });
}
