// Shared DOM helpers for the authors / playlists / tags views (textContent only; data is untrusted).
// The title of a view is exposed as root.dataset.title (main.js uses it for document.title).
import { buildHash } from '../router.js';
import { plural } from '../text.js';
import { renderSongList } from '../ui/song-list.js';
import { renderNotFound } from './not-found.js';
import { groupTitle } from '../ui/group-title.js';
import { groupByInitial } from './lists-model.js';
import { songArt } from '../ui/art.js';

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

export function notFoundEl() {
  const root = el('div', 'list-view');
  root.dataset.title = renderNotFound(root);
  return root;
}

// items: [{id, name, count}]; route: 'author' | 'playlist' | 'tag'
export function indexView({ title, route, items, empty, index = null }) {
  const root = el('div', 'list-view');
  root.dataset.title = title;
  root.append(songArt(route, { plants: false }), el('h1', null, title)); // tone only, like the song detail
  if (!items.length) {
    root.append(el('p', 'muted', empty));
    return root;
  }
  for (const g of groupByInitial(items)) {
    const section = el('section', 'song-group');
    section.append(groupTitle(g.label));
    const ul = el('ul', 'entity-items');
    for (const it of g.items) {
      const li = document.createElement('li');
      const a = el('a', 'entity-link');
      a.href = buildHash(route, { id: it.id });
      a.append(el('span', 'entity-name', it.label ?? it.name ?? ''));
      a.append(el('span', 'entity-count', `${it.count} ${plural(it.count, 'píseň', 'písně', 'písní')}`));
      li.append(a);
      ul.append(li);
    }
    section.append(ul);
    root.append(section);
  }
  return root;
}

// back: {href, label}; songs: song objects in display order
export function detailView({ title, back, songs, store, empty, index = null, action = null, artSeed = null }) {
  const root = el('div', 'list-view');
  root.dataset.title = title;
  if (artSeed) root.append(songArt(artSeed, { plants: false }));
  const nav = el('p', 'list-back');
  const a = el('a', null, back.label);
  a.href = back.href;
  nav.append(a);
  if (action) {
    const head = el('div', 'list-head');
    head.append(el('h1', null, title), action);
    root.append(nav, head);
  } else root.append(nav, el('h1', null, title));
  const n = songs.length;
  root.append(el('p', 'muted list-count', `${n} ${plural(n, 'píseň', 'písně', 'písní')}`));
  if (!n) root.append(el('p', 'muted', empty));
  else root.append(renderSongList([{ key: '_all', label: title, songs }], store, { showHeadings: false }));
  return root;
}
