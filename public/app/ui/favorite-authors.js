// Favorite authors: a strip of links at the top of home and /authors, and the heart toggle on the author
// detail. Favorites live in localStorage (prefs.js); ids no longer in the data are skipped.
import { buildHash } from '../router.js';
import { getFavoriteAuthors, isFavoriteAuthor, toggleFavoriteAuthor } from '../prefs.js';
import { displayName } from '../views/lists-model.js';
import { icon } from './icons.js';

// -> <nav> element, or null when there are no (known) favorites.
export function favoriteAuthorsEl(store) {
  const authors = getFavoriteAuthors().map(id => store.author(id)).filter(Boolean);
  if (!authors.length) return null;
  const nav = document.createElement('nav');
  nav.className = 'fav-authors';
  nav.setAttribute('aria-label', 'Oblíbení autoři');
  const ul = document.createElement('ul');
  for (const a of authors) {
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = buildHash('author', { id: a.id });
    link.append(icon('heart', 14), displayName(a.name, a.sort || a.name));
    li.append(link);
    ul.append(li);
  }
  nav.append(ul);
  return nav;
}

// Toggle button (aria-pressed) for the author detail.
export function favoriteButton(id) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'fav-btn';
  b.setAttribute('aria-label', 'Oblíbený autor');
  b.append(icon('heart', 22));
  const sync = (on) => { b.setAttribute('aria-pressed', String(on)); b.title = on ? 'Odebrat z oblíbených' : 'Přidat do oblíbených'; };
  sync(isFavoriteAuthor(id));
  b.addEventListener('click', () => sync(toggleFavoriteAuthor(id)));
  return b;
}
