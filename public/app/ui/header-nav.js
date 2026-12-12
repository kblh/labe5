// Header search and letter dialogs, available on every page (built once by main.js).
//
// createHeaderNav({navigate, getStore, getTexts}) -> {sync(route)}
//   Appends the search and letters buttons to #header-tools-fixed (left of the hamburger) and two native
//   modal dialogs to <body>. Searching or picking a letter navigates to the home route; from the home
//   route the other query parts (q / l / g) are kept. sync(route) keeps input and active states in step
//   with the hash (history back, vault unlock, route change).
import { buildHash } from '../router.js';
import { createDebouncer } from '../debounce.js';
import { homeModel } from '../views/home-model.js';
import { createLetterBar } from './letter-bar.js';
import { availableLetters } from '../filters.js';
import { icon } from './icons.js';

const DEBOUNCE_MS = 150;

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

function makeDialog(label) {
  const dialog = el('dialog', 'header-dialog');
  dialog.setAttribute('aria-label', label);
  const close = el('button', 'dialog-close', 'Zavřít');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  // click on the backdrop (the dialog element itself) closes it
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  return { dialog, close };
}

function makeButton(label, name, dialog) {
  const b = el('button', 'menu-btn header-btn');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.setAttribute('aria-haspopup', 'dialog');
  b.append(icon(name));
  b.addEventListener('click', () => dialog.showModal());
  return b;
}

export function createHeaderNav({ navigate, getStore, getTexts }) {
  let route = { route: '', query: {} };
  const homeQuery = () => (route.route === 'home' ? route.query ?? {} : {});
  const go = (query, { replace = false } = {}) => navigate(buildHash('home', { query }), { replace });

  // --- search dialog ---
  const search = makeDialog('Hledání');
  const form = el('div', 'dialog-body');
  form.setAttribute('role', 'search');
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
  const draft = () => ({ ...homeQuery(), q: input.value });
  const apply = () => go(draft(), { replace: route.route === 'home' });
  const debouncer = createDebouncer(DEBOUNCE_MS, () => {
    // a stale timer must not navigate after the dialog was closed
    if (search.dialog.open) apply();
  });
  input.addEventListener('input', () => debouncer.schedule());
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    debouncer.cancel();
    apply();
    search.dialog.close();
  });
  search.dialog.addEventListener('close', () => {
    if (debouncer.pending) { debouncer.cancel(); apply(); }
  });
  form.append(input, search.close);
  search.dialog.append(form);

  // --- letters dialog ---
  const letters = makeDialog('Abeceda');
  const lettersBody = el('div', 'dialog-body');
  let bar = null; // built on first open, once the store is loaded
  function ensureBar(store) {
    if (bar) return;
    bar = createLetterBar({
      letters: availableLetters(store.songs).map(letter => ({ letter })),
      onToggle: (letter, wasActive) => {
        go({ ...homeQuery(), l: wasActive ? '' : letter });
        letters.dialog.close();
      },
    });
    lettersBody.prepend(bar.el);
  }
  lettersBody.append(letters.close);
  letters.dialog.append(lettersBody);

  const searchBtn = makeButton('Hledání', 'search', search.dialog);
  const lettersBtn = makeButton('Abeceda', 'letters', letters.dialog);
  lettersBtn.addEventListener('click', refreshLetters);

  function refreshLetters() {
    const store = getStore();
    if (!store) return;
    ensureBar(store);
    bar.update(homeModel({ store, query: homeQuery(), texts: getTexts() }).letters);
  }

  document.getElementById('header-tools-fixed')?.prepend(searchBtn, lettersBtn);
  document.body.append(search.dialog, letters.dialog);

  // Cmd+K (Ctrl+K elsewhere) opens the search; not on the song detail, where search is hidden.
  document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'k' || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
    if (searchBtn.hidden || letters.dialog.open) return;
    e.preventDefault();
    if (!search.dialog.open) search.dialog.showModal();
    input.focus();
    input.select();
  });

  function sync(nextRoute) {
    route = nextRoute ?? route;
    // the song detail has its own controls (gear) instead of search and letters
    searchBtn.hidden = lettersBtn.hidden = route.route === 'song';
    const q = String(homeQuery().q ?? '');
    const typing = search.dialog.open && document.activeElement === input;
    if (!typing && input.value !== q) input.value = q;
    searchBtn.classList.toggle('is-active', q !== '');
    lettersBtn.classList.toggle('is-active', Boolean(homeQuery().l));
    if (letters.dialog.open) refreshLetters();
  }

  return { sync };
}
