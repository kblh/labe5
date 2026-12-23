// Homepage view.
//
// renderHome({store, query, texts, navigate}) -> {el, update(query, texts)}
//   el      the view root (built once)
//   update  re-renders ONLY the results region/mode/status in place for a new query (and optionally new
//           texts). main.js calls it for query-only hash changes. Search and letters live in the header
//           dialogs (ui/header-nav.js), the grouping switch sits at the right of the status line.
// navigate(hash, {replace?}) is supplied by main.js.
import { songArt } from '../ui/art.js';
import { buildHash } from '../router.js';
import { plural } from '../text.js';
import { icon } from '../ui/icons.js';
import { groupTitle } from '../ui/group-title.js';
import { renderSongList } from '../ui/song-list.js';
import { favoriteAuthorsEl } from '../ui/favorite-authors.js';
import { homeModel } from './home-model.js';

const MODE_LABELS = [['title', 'Název'], ['author', 'Autor'], ['playlist', 'Playlist']];

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

function statusText(m) {
  if (m.shown === 0) return 'Nic nenalezeno';
  const verb = m.shown === 1 ? 'Nalezena' : m.shown <= 4 ? 'Nalezeny' : 'Nalezeno';
  return `${verb} ${m.shown} ${plural(m.shown, 'píseň', 'písně', 'písní')}`;
}

export function renderHome({ store, query, texts, navigate }) {
  let state = { query: query ?? {}, texts: texts ?? null };

  const root = el('div', 'home');
  const art = songArt('home');
  art.setAttribute('class', 'song-art home-art'); // on phones only its tone is shown (app.css)
  root.append(art, el('h1', 'visually-hidden', 'Písně'));

  const go = (q, opts) => navigate(buildHash('home', { query: q }), opts);

  const modeSet = document.createElement('fieldset');
  modeSet.className = 'mode-switch';
  modeSet.append(el('legend', 'visually-hidden', 'Seskupit podle'));
  const radios = new Map();
  for (const [value, label] of MODE_LABELS) {
    const l = el('label', 'mode-option');
    const r = document.createElement('input');
    r.type = 'radio';
    r.name = 'g';
    r.value = value;
    r.addEventListener('change', () => {
      if (r.checked) go({ ...state.query, g: value === 'title' ? '' : value });
    });
    radios.set(value, r);
    r.setAttribute('aria-label', label);
    l.title = label;
    l.append(r, icon(value, 18));
    modeSet.append(l);
  }

  const status = el('p', 'home-status muted');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const statusBar = el('div', 'home-statusbar');
  statusBar.append(status, modeSet);
  const results = el('div', 'home-results');
  const fav = favoriteAuthorsEl(store);
  if (fav) root.append(fav);
  const recent = el('section', 'home-recent');
  recent.setAttribute('aria-labelledby', 'home-recent-title');
  const recentTitle = groupTitle('Poslední přidané', 2);
  recentTitle.id = 'home-recent-title';
  const recentList = el('div');
  recent.append(recentTitle, recentList);
  const recentSongs = store.recentSongs();
  if (recentSongs.length) recentList.append(renderSongList([{ key: '_recent', label: '', songs: recentSongs }], store, { showHeadings: false }));
  root.append(recent, statusBar, results);

  function update(nextQuery, nextTexts) {
    state = { query: nextQuery ?? {}, texts: nextTexts === undefined ? state.texts : nextTexts };
    const m = homeModel({ store, query: state.query, texts: state.texts });
    recent.hidden = !recentSongs.length || m.q.trim() !== '' || m.letter !== null;
    radios.get(m.mode).checked = true;
    const s = statusText(m);
    if (status.textContent !== s) status.textContent = s;

    if (!m.groups.length) {
      const p = el('p', 'home-empty', 'Nic nenalezeno.');
      if (!state.texts) p.append(' Hledá se jen v názvech a autorech.');
      results.replaceChildren(p);
    } else {
      results.replaceChildren(renderSongList(m.groups, store, { headingLevel: 2 }));
    }
  }

  update(state.query, state.texts);
  return { el: root, update };
}
