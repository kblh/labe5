// Homepage view.
//
// renderHome({store, query, texts, navigate}) -> {el, update(query, texts), destroy()}
//   el      the view root (built once)
//   update  re-renders ONLY the results region/letters/mode/status in place for a new
//           query (and optionally new texts). The search input is never replaced, so
//           focus and caret survive typing. main.js calls it for query-only hash changes.
//   destroy removes the header search button (the search dialog is part of the view).
// navigate(hash, {replace?}) is supplied by main.js; typing uses replace, letter/mode push.
import { songArt } from '../ui/art.js';
import { buildHash } from '../router.js';
import { plural } from '../text.js';
import { availableLetters } from '../filters.js';
import { createLetterBar } from '../ui/letter-bar.js';
import { renderSongList } from '../ui/song-list.js';
import { createDebouncer, shouldApplyDraft } from '../debounce.js';
import { homeModel } from './home-model.js';

const DEBOUNCE_MS = 150;
const MODE_LABELS = [['title', 'Název'], ['author', 'Autor'], ['playlist', 'Playlist']];
// Stroke icons (24x24 viewBox) for the grouping modes and the search button; the accessible name is the label.
const MODE_ICONS = {
  title: ['M5 6h14M12 6v13'],
  author: ['M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M4 20c0-4 4-6 8-6s8 2 8 6'],
  playlist: ['M3 6h13M3 11h13M3 16h7', 'M15 14v6l5-3z'],
  search: ['M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12z', 'M15.5 15.5L20 20'],
};
function modeIcon(value) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const d of MODE_ICONS[value]) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
  }
  return svg;
}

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

  // Search, letters and grouping live in a modal dialog opened from a magnifier button in the header.
  const dialog = el('dialog', 'search-dialog');
  dialog.setAttribute('aria-label', 'Hledání a filtry');
  const controls = el('div', 'home-controls');
  controls.setAttribute('role', 'search');

  const input = document.createElement('input');
  input.type = 'search';
  input.className = 'home-search';
  input.setAttribute('aria-label', 'Hledej píseň nebo autora');
  input.placeholder = 'Hledej píseň nebo autora';
  input.autocomplete = 'off';
  input.enterKeyHint = 'search';
  input.inputMode = 'search';
  input.spellcheck = false;
  input.name = 'q';

  // Current query as shown in the UI (input may be ahead of the debounced hash).
  const draft = () => ({ ...state.query, q: input.value });
  const go = (q, opts) => navigate(buildHash('home', { query: q }), opts);

  // Guarded: a stale timer must not rewrite the hash after the view was left or the URL changed.
  const debouncer = createDebouncer(DEBOUNCE_MS, () => {
    if (shouldApplyDraft({ connected: root.isConnected, hash: location.hash })) go(draft(), { replace: true });
  });
  input.addEventListener('input', () => debouncer.schedule());
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    debouncer.cancel();
    go(draft(), { replace: true });
    dialog.close();
  });

  const letterBar = createLetterBar({
    letters: availableLetters(store.songs).map(letter => ({ letter })),
    onToggle: (letter, wasActive) => {
      debouncer.cancel();
      go({ ...draft(), l: wasActive ? '' : letter });
      dialog.close();
    },
  });

  const modeSet = document.createElement('fieldset');
  modeSet.className = 'mode-switch';
  const legend = el('legend', 'visually-hidden', 'Seskupit podle');
  modeSet.append(legend);
  const radios = new Map();
  for (const [value, label] of MODE_LABELS) {
    const l = el('label', 'mode-option');
    const r = document.createElement('input');
    r.type = 'radio';
    r.name = 'g';
    r.value = value;
    r.addEventListener('change', () => {
      if (!r.checked) return;
      debouncer.cancel();
      go({ ...draft(), g: value === 'title' ? '' : value });
    });
    radios.set(value, r);
    r.setAttribute('aria-label', label);
    l.title = label;
    l.append(r, modeIcon(value));
    modeSet.append(l);
  }

  const status = el('p', 'home-status muted');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const results = el('div', 'home-results');

  const searchRow = el('div', 'home-search-row');
  searchRow.append(input, modeSet);
  const closeBtn = el('button', 'search-close', 'Zavřít');
  closeBtn.type = 'button';
  closeBtn.addEventListener('click', () => dialog.close());
  controls.append(searchRow, letterBar.el, closeBtn);
  dialog.append(controls);
  // click on the backdrop (the dialog element itself) closes it
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  root.append(dialog, status, results);

  const openBtn = el('button', 'menu-btn search-btn');
  openBtn.type = 'button';
  openBtn.setAttribute('aria-label', 'Hledání');
  openBtn.setAttribute('aria-haspopup', 'dialog');
  openBtn.append(modeIcon('search'));
  openBtn.addEventListener('click', () => dialog.showModal());
  const slot = document.getElementById('header-tools');
  slot?.replaceChildren(openBtn);

  function update(nextQuery, nextTexts) {
    const prevQ = state.query?.q ?? '';
    state = { query: nextQuery ?? {}, texts: nextTexts === undefined ? state.texts : nextTexts };
    const m = homeModel({ store, query: state.query, texts: state.texts });
    // Incoming query differs from the box (history back etc.): a pending draft is stale. But when the
    // query did not change (e.g. the vault unlocked) and the user is typing, keep their text and draft.
    const typing = document.activeElement === input && (state.query.q ?? '') === prevQ;
    if (input.value !== m.q && !typing) {
      debouncer.cancel();
      input.value = m.q;
    }
    openBtn.classList.toggle('is-active', Boolean(m.q || state.query.l || m.mode !== 'title'));
    letterBar.update(m.letters);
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

  function destroy() {
    debouncer.cancel();
    if (dialog.open) dialog.close();
    if (openBtn.parentNode === slot) slot.replaceChildren();
  }

  update(state.query, state.texts);
  return { el: root, update, destroy };
}
