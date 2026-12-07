// Homepage view.
//
// renderHome({store, query, texts, navigate}) -> {el, update(query, texts), focus()}
//   el      the view root (built once)
//   update  re-renders ONLY the results region/letters/mode/status in place for a new
//           query (and optionally new texts). The search input is never replaced, so
//           focus and caret survive typing. main.js calls it for query-only hash changes.
//   focus   focuses the search input unless the device is touch-first (no keyboard pop-up).
// navigate(hash, {replace?}) is supplied by main.js; typing uses replace, letter/mode push.
import { buildHash } from '../router.js';
import { plural } from '../text.js';
import { availableLetters } from '../filters.js';
import { createLetterBar } from '../ui/letter-bar.js';
import { sectionLabel } from '../ui/frame.js';
import { renderSongList } from '../ui/song-list.js';
import { createDebouncer, shouldApplyDraft } from '../debounce.js';
import { homeModel } from './home-model.js';

const DEBOUNCE_MS = 150;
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
  root.append(el('h1', 'visually-hidden', 'Písně'), sectionLabel(1, 'Písně'));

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

  const letterBar = createLetterBar({
    letters: availableLetters(store.songs).map(letter => ({ letter })),
    onToggle: (letter, wasActive) => {
      debouncer.cancel();
      go({ ...draft(), l: wasActive ? '' : letter });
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
    l.append(r, el('span', null, label));
    modeSet.append(l);
  }

  const status = el('p', 'home-status muted');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const results = el('div', 'home-results');

  controls.append(input, letterBar.el, modeSet);
  root.append(controls, status, results);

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

  function focus() {
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    input.focus({ preventScroll: true });
  }

  update(state.query, state.texts);
  return { el: root, update, focus };
}
