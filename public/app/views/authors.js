import { authorsModel } from './lists-model.js';
import { indexView } from './lists-ui.js';

export function renderAuthors({ store }) {
  return indexView({ title: 'Autoři', route: 'author', items: authorsModel(store), empty: 'Žádní autoři.' });
}
