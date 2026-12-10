import { authorsModel } from './lists-model.js';
import { indexView } from './lists-ui.js';
import { favoriteAuthorsEl } from '../ui/favorite-authors.js';

export function renderAuthors({ store }) {
  const root = indexView({ title: 'Autoři', route: 'author', items: authorsModel(store), index: 2, empty: 'Žádní autoři.' });
  const fav = favoriteAuthorsEl(store);
  if (fav) root.querySelector('h1').after(fav);
  return root;
}
