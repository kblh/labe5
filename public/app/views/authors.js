import { authorsModel } from './lists-model.js';
import { indexView } from './lists-ui.js';

export function renderAuthors({ store }) {
  return indexView({ title: 'Autoři', route: 'author', items: authorsModel(store), index: 2, empty: 'Žádní autoři.' });
}
