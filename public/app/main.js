import { parseHash, isRouteHash } from './router.js';
import { statusModel } from './status.js';
import { loadData, buildStore } from './store.js';
import { renderNotFound } from './views/not-found.js';
import { renderHome } from './views/home.js';
import { renderSong } from './views/song.js';
import { renderAuthors } from './views/authors.js';
import { renderAuthor } from './views/author.js';
import { renderPlaylists } from './views/playlists.js';
import { renderPlaylist } from './views/playlist.js';
import { renderTags } from './views/tags.js';
import { renderTag } from './views/tag.js';
import { createVault, createPlainVault } from './unlock.js';
import { createKeyStore } from './key-store.js';
import { createUnlockDialog } from './unlock-dialog.js';
import { registerSw } from './sw-register.js';
import { showToast } from './ui/toast.js';
import { createHeaderNav } from './ui/header-nav.js';
import { createWakeLockController } from './wake-lock.js';

const THEME_KEY = 'labe5.theme';
const BG_KEY = 'labe5.bg';
const THEME_COLORS = { dark: '#242927', light: '#f9f7ed' };
const APP_TITLE = 'Labe5 – zpěvník';
const RESTORE_TIMEOUT_MS = 1500;

const app = document.getElementById('app');
let store = null;
let vault = null; // see unlock.js; created after the first successful data load
let unlockDialog = null;
// Dev only: ?fixture=1 loads unencrypted invented data (public/dev/fixture.json, see scripts/make-fixture.mjs).
const FIXTURE = new URLSearchParams(location.search).get('fixture') === '1';
const LOCKABLE = !FIXTURE; // a plain (dev fixture) vault is always unlocked, its lock() is a no-op
// decrypted song texts Map<id,string>, or null while locked
const texts = () => (vault?.state === 'unlocked' ? vault.texts() : null);
let current = null; // {route, id, handle} of the last rendered view; handle = {update, focus, destroy} if the view has them
let firstRender = true;
// Search + letters dialogs in the header (all pages); sync() keeps them in step with the route.
const headerNav = createHeaderNav({ navigate: (h, o) => navigate(h, o), getStore: () => store, getTexts: () => texts() });

// --- theme ---
export function setTheme(theme) {
  if (theme !== 'dark' && theme !== 'light') return;
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* private mode */ }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  const btn = document.getElementById('theme-btn');
  if (btn) {
    btn.removeAttribute('aria-pressed'); // the label itself names the action, so no toggle state
    btn.textContent = theme === 'dark' ? 'Světlý režim' : 'Tmavý režim';
  }
}

// Background: 'art' (grain + ink painting, default) or 'plain' (solid colour). Applied early by index.html.
export function setBackground(bg) {
  if (bg !== 'art' && bg !== 'plain') return;
  if (bg === 'plain') document.documentElement.dataset.bg = 'plain';
  else delete document.documentElement.dataset.bg;
  try { localStorage.setItem(BG_KEY, bg); } catch { /* private mode */ }
  const btn = document.getElementById('bg-btn');
  if (btn) btn.textContent = bg === 'plain' ? 'Obrázkové pozadí' : 'Čistá barva pozadí';
}

function initThemeToggle() {
  // Menu links navigate; close the popover afterwards.
  document.getElementById('app-menu')?.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('a')) e.currentTarget.hidePopover?.();
  });
  // Light dismiss of a non-modal popover lets the click through to the page below: swallow a click that
  // started outside the open menu (the menu button itself still toggles it).
  const menu = document.getElementById('app-menu');
  let swallow = false;
  document.addEventListener('pointerdown', (e) => {
    swallow = Boolean(menu?.matches(':popover-open') && e.target instanceof Element
      && !e.target.closest('#app-menu, #menu-btn'));
  }, true);
  document.addEventListener('click', (e) => {
    if (!swallow) return;
    swallow = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  setBackground(document.documentElement.dataset.bg === 'plain' ? 'plain' : 'art');
  document.getElementById('bg-btn')?.addEventListener('click', () => {
    setBackground(document.documentElement.dataset.bg === 'plain' ? 'art' : 'plain');
  });
  document.getElementById('theme-btn')?.addEventListener('click', () => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
}

// --- unlock ---
// requestUnlock({message?}) -> Promise<boolean>: opens the modal unlock dialog (resolves true at once when
// already unlocked). For views that need song texts: vault.text(id) === null -> await requestUnlock().
// Also passed to every view as ctx.requestUnlock, together with ctx.vault.
export function requestUnlock(opts) {
  return unlockDialog ? unlockDialog.open(opts) : Promise.resolve(false);
}

// Non-blocking banner on the home page while locked (titles and lists work without unlocking).
const unlockBanner = document.createElement('button');
unlockBanner.type = 'button';
unlockBanner.className = 'unlock-banner';
unlockBanner.textContent = 'Odemknout fulltext a písně';
unlockBanner.addEventListener('click', async () => {
  if (await requestUnlock()) app.focus({ preventScroll: true });
});

const lockBtn = document.getElementById('lock-btn');
lockBtn?.addEventListener('click', () => {
  vault?.lock();
  // the button hides itself; keep focus somewhere sensible
  (unlockBanner.isConnected ? unlockBanner : app).focus({ preventScroll: true });
});

function syncLockUi() {
  const unlocked = vault?.state === 'unlocked';
  if (lockBtn) lockBtn.hidden = !unlocked || !LOCKABLE;
  unlockBanner.hidden = unlocked;
}

function onVaultChange() {
  syncLockUi();
  render(); // home updates in place with the new texts; other views re-render
}

const withTimeout = (p, ms, fallback) => Promise.race([p, new Promise((r) => setTimeout(r, ms, fallback))]);

// --- views: registry, easy to extend ---
// A view is (container, {store, route}) => string | void (title part).
const views = new Map();
export function registerView(route, fn) { views.set(route, fn); }

// List/detail views return an element whose dataset.title is the document title part.
function listView(render) {
  return (container, { store, route }) => {
    const el = render({ store, id: route.id, navigate });
    container.replaceChildren(el);
    return el.dataset.title;
  };
}
registerView('authors', listView(renderAuthors));
registerView('author', listView(renderAuthor));
registerView('playlists', listView(renderPlaylists));
registerView('playlist', listView(renderPlaylist));
registerView('tags', listView(renderTags));
registerView('tag', listView(renderTag));
registerView('notfound', renderNotFound);

// Home keeps a live handle so query-only hash changes update it in place (no re-render, input keeps focus).
registerView('home', (container, { store, route }) => {
  const handle = renderHome({ store, query: route.query, texts: texts(), navigate });
  container.replaceChildren(unlockBanner, handle.el);
  viewHandle = handle;
  return 'Písně';
});
let viewHandle = null;

// Song detail keeps a handle: update() re-checks the vault in place, destroy() stops timers/wake lock.
registerView('song', (container, { store, route, vault, requestUnlock }) => {
  const handle = renderSong({ store, vault, requestUnlock, id: route.id, navigate });
  container.replaceChildren(handle.el);
  viewHandle = handle;
  return handle.title;
});

// Lets the previous view release listeners, timers and wake locks before it is replaced.
function destroyCurrent() {
  const handle = current?.handle;
  if (!handle) return;
  current.handle = null;
  try {
    handle.destroy?.();
  } catch (e) {
    console.error(e);
  }
}

// navigate(hash, {replace}): replace uses history.replaceState (no history entry) and renders directly,
// since replaceState does not fire hashchange.
export function navigate(hash, { replace = false } = {}) {
  if (replace) {
    history.replaceState(null, '', hash);
    render();
  } else if (location.hash === hash) {
    render();
  } else {
    location.hash = hash;
  }
}

// --- rendering ---
function render() {
  if (!store) return;
  // In-page anchors (e.g. "#app") are not routes: keep the current view; with none yet, show home.
  if (!isRouteHash(location.hash) && current) return;
  const route = parseHash(isRouteHash(location.hash) ? location.hash : '');
  headerNav.sync(route);
  const sameView = current && current.route === route.route && current.id === route.id;
  if (sameView && current.handle?.update && app.contains(current.handle.el)) {
    try {
      current.handle.update(route.query, texts());
    } catch (e) {
      console.error(e);
      showError('Zobrazení selhalo', e.message);
    }
    return;
  }
  const view = views.get(route.route) ?? renderNotFound;
  let title;
  destroyCurrent();
  viewHandle = null;
  try {
    title = view(app, { store, route, vault, requestUnlock });
  } catch (e) {
    console.error(e);
    showError('Zobrazení selhalo', e.message);
    return;
  }
  document.title = title ? `${title} – ${APP_TITLE}` : APP_TITLE;
  current = { route: route.route, id: route.id, handle: viewHandle };
  // Only on real navigation (route/id changed), not for same-route re-renders or the first paint.
  if (!sameView) {
    if (!firstRender) {
      app.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    viewHandle?.focus?.();
  }
  firstRender = false;
}

function showError(heading, message) {
  destroyCurrent();
  current = null;
  const box = document.createElement('div');
  box.className = 'error-state frame';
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
  let data;
  try {
    data = await loadData(FIXTURE ? 'dev/fixture.json' : 'data.json');
    store = buildStore(data);
    setStatus({ hash: data?.meta?.hash ?? '', built: data?.meta?.built ?? '' });
  } catch (e) {
    showError('Zpěvník se nepodařilo načíst', e.message);
    return;
  }
  if (!vault) {
    vault = FIXTURE ? createPlainVault(data) : createVault({ data, keyStore: createKeyStore() });
    unlockDialog = createUnlockDialog({ vault });
    // A hung IndexedDB must not block the app: after the timeout start locked; a late success still
    // unlocks through onChange.
    await withTimeout(vault.tryRestore(), RESTORE_TIMEOUT_MS, false);
    vault.onChange(onVaultChange);
  } else {
    await vault.setData(data);
  }
  syncLockUi();
  render();
}

// --- offline / updates ---
// A new version only announces itself; the reload happens when the user taps the toast (never mid-song).
function initServiceWorker() {
  const region = document.getElementById('toast-region');
  registerSw({
    onUpdate(apply) {
      if (region) showToast(region, { action: 'Nová verze, obnovit', onAction: apply });
    },
  });
}

// --- skip link ---
// "#app" would change the hash the router owns; just move focus to the main content instead.
function initSkipLink() {
  document.querySelector('.skip-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    app.focus();
  });
}

// --- status line: data version + offline state (app/status.js) ---
const statusEl = document.getElementById('app-status');
const statusState = { hash: '', built: '', swReady: false, online: navigator.onLine !== false };
function renderStatus() {
  if (!statusEl) return;
  const text = statusModel(statusState);
  statusEl.textContent = text;
  statusEl.hidden = !text;
}
function setStatus(patch) {
  Object.assign(statusState, patch);
  renderStatus();
}
function initStatus() {
  window.addEventListener('online', () => setStatus({ online: true }));
  window.addEventListener('offline', () => setStatus({ online: false }));
  try {
    // .ready never rejects, it only resolves once a worker is active; unsupported -> no "offline připraveno"
    navigator.serviceWorker?.ready?.then(() => setStatus({ swReady: true }), () => {});
  } catch { /* not supported */ }
  renderStatus();
}

// Keep the screen on while the app is open (Screen Wake Lock; silently skipped where unsupported or refused).
function initWakeLock() {
  if (!('wakeLock' in navigator)) return;
  const wake = createWakeLockController({
    request: () => navigator.wakeLock.request('screen'),
    isVisible: () => document.visibilityState === 'visible',
  });
  document.addEventListener('visibilitychange', () => wake.onVisible()); // the system drops the lock on hide
  wake.enable();
}

initThemeToggle();
initSkipLink();
initWakeLock();
initStatus();
window.addEventListener('hashchange', render);
start();
initServiceWorker();
