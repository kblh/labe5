import { parseHash } from './router.js';
import { loadData, buildStore } from './store.js';
import { plural } from './text.js';
import { renderNotFound } from './views/not-found.js';

const THEME_KEY = 'labe5.theme';
const THEME_COLORS = { dark: '#000000', light: '#faf7f2' };
const APP_TITLE = 'Labe5 – zpěvník';

const app = document.getElementById('app');
let store = null;

// --- theme ---
export function setTheme(theme) {
  if (theme !== 'dark' && theme !== 'light') return;
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* private mode */ }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  const btn = document.getElementById('theme-btn');
  if (btn) {
    btn.setAttribute('aria-pressed', String(theme === 'dark'));
    btn.textContent = 'Tmavý režim';
  }
}

function initThemeToggle() {
  setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  document.getElementById('theme-btn')?.addEventListener('click', () => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
}

// --- views: registry, easy to extend ---
// A view is (container, {store, route}) => string | void (title part).
const views = new Map();
export function registerView(route, fn) { views.set(route, fn); }

const PLACEHOLDERS = {
  home: ['Písně', s => [s.songs.length, 'píseň', 'písně', 'písní']],
  song: ['Píseň', s => [s.songs.length, 'píseň', 'písně', 'písní']],
  authors: ['Autoři', s => [s.authors.length, 'autor', 'autoři', 'autorů']],
  author: ['Autor', s => [s.authors.length, 'autor', 'autoři', 'autorů']],
  playlists: ['Playlisty', s => [s.playlists.length, 'playlist', 'playlisty', 'playlistů']],
  playlist: ['Playlist', s => [s.playlists.length, 'playlist', 'playlisty', 'playlistů']],
  tags: ['Tagy', s => [s.tags.length, 'tag', 'tagy', 'tagů']],
  tag: ['Tag', s => [s.tags.length, 'tag', 'tagy', 'tagů']],
};

function placeholder(route) {
  const [title, count] = PLACEHOLDERS[route];
  return (container, ctx) => {
    const [n, one, few, many] = count(ctx.store);
    const h = document.createElement('h1');
    h.textContent = title;
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = `route: ${route}${ctx.route.id ? ` (${ctx.route.id})` : ''} – ${n} ${plural(n, one, few, many)}`;
    container.replaceChildren(h, p);
    return title;
  };
}

for (const r of Object.keys(PLACEHOLDERS)) registerView(r, placeholder(r));
registerView('notfound', renderNotFound);

// --- rendering ---
function navSection(route) {
  if (route === 'home' || route === 'song') return 'home';
  return route.replace(/s?$/, 's');
}

function render() {
  if (!store) return;
  const route = parseHash(location.hash);
  const view = views.get(route.route) ?? renderNotFound;
  let title;
  try {
    title = view(app, { store, route });
  } catch (e) {
    console.error(e);
    showError('Zobrazení selhalo', e.message);
    return;
  }
  document.title = title ? `${title} – ${APP_TITLE}` : APP_TITLE;
  const section = navSection(route.route);
  for (const a of document.querySelectorAll('.app-nav a')) {
    if (a.dataset.nav === section) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  app.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function showError(heading, message) {
  const box = document.createElement('div');
  box.className = 'error-state';
  box.setAttribute('role', 'alert');
  const h = document.createElement('h1');
  h.textContent = heading;
  const p = document.createElement('p');
  p.textContent = message;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Zkusit znovu';
  btn.addEventListener('click', start);
  box.append(h, p, btn);
  app.replaceChildren(box);
  document.title = `Chyba – ${APP_TITLE}`;
}

async function start() {
  app.replaceChildren(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Načítám…' }));
  try {
    store = buildStore(await loadData('data.json'));
  } catch (e) {
    showError('Zpěvník se nepodařilo načíst', e.message);
    return;
  }
  render();
}

initThemeToggle();
window.addEventListener('hashchange', render);
start();
