// Song detail view: header, reading toolbar, text with chords above syllables.
//
// renderSong({store, vault, requestUnlock, id, navigate}) -> {el, title, update, destroy}
//   el       view root
//   title    document title part (song title or 'Nenalezeno')
//   update() re-checks the vault and re-renders ONLY the text area (main.js calls it on same-route renders,
//            e.g. after a vault change); toolbar state, scroll position and focus are kept.
//   destroy() removes every listener/timer, stops autoscroll. main.js calls it
//            before rendering another view.
// Locked vault (vault.text(id) === null while locked) -> calm locked state with an "Odemknout" button. The
// vault's onChange is the primary re-render trigger; after requestUnlock() settles the text is re-checked
// anyway, because it can resolve false while the vault still ends unlocked (Esc during decrypt).
// Pure logic lives in song-model.js; DOM built with createElement/textContent only (data is untrusted).
import { buildHash } from '../router.js';
import {
  getTranspose, setTranspose, resetTranspose,
  getFontSize, setFontSize, getChordsVisible, setChordsVisible,
  FONT_SIZE_MIN, FONT_SIZE_MAX,
} from '../prefs.js';
import { renderLine } from '../ui/chord-line.js';
import { frame } from '../ui/frame.js';
import { songArt } from '../ui/art.js';
import { icon } from '../ui/icons.js';
import { attachSongGestures } from './song-gestures.js';
import { songViewModel, stepTranspose, safeHttpUrl, youtubeId, CONTROLS } from './song-model.js';

export { songViewModel } from './song-model.js';

const FONT_STEP = 2;
// Autoscroll speeds: control spec (CONTROLS) + CSS px per second.
const SPEEDS = [[CONTROLS.speed1, 15], [CONTROLS.speed2, 30], [CONTROLS.speed3, 55]];
const SECTION_LABELS = { verse: 'Sloka', chorus: 'Refrén', bridge: 'Bridge' };
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

// spec = CONTROLS entry {text, label?}: visible text and accessible name come only from that table
// (Label in Name is unit-tested there).
function button(spec, { pressed, className } = {}) {
  const b = el('button', className ? `tool-btn ${className}` : 'tool-btn', spec.text);
  b.type = 'button';
  if (spec.symbol) b.classList.add('tool-symbol');
  if (spec.label) b.setAttribute('aria-label', spec.label);
  if (pressed !== undefined) b.setAttribute('aria-pressed', String(Boolean(pressed)));
  return b;
}

function group(label, ...children) {
  const g = el('div', 'tool-group');
  g.setAttribute('role', 'group');
  g.setAttribute('aria-label', label);
  const h = el('span', 'tool-heading', label);
  h.setAttribute('aria-hidden', 'true'); // the group's aria-label already names it
  const row = el('div', 'tool-row');
  row.append(...children);
  g.append(h, row);
  return g;
}

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

function renderNotFoundSong() {
  const root = el('div', 'song song-missing');
  const p = el('p', 'muted', 'Tato píseň ve zpěvníku není. ');
  const a = el('a', null, 'Zpět na seznam písní');
  a.href = '#/';
  p.append(a);
  root.append(el('h1', null, 'Píseň nenalezena'), p);
  return { el: root, title: 'Nenalezeno', update() {}, destroy() {} };
}

export function renderSong({ store, vault, requestUnlock, id }) {
  const song = store.song(id);
  if (!song) return renderNotFoundSong();

  const cleanups = [];
  const listen = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  };
  let destroyed = false;

  const def = Number.isInteger(song.transpose) ? song.transpose : 0;
  let transpose = getTranspose(id, def);
  let chordsVisible = getChordsVisible();
  let fontSize = getFontSize();

  const root = el('article', 'song');
  root.style.setProperty('--song-font-size', `${fontSize}px`);

  // Back: one step in history when the app has any (the user came from a list), else to the home page.
  const backBtn = el('button', 'back-btn');
  backBtn.type = 'button';
  backBtn.append(icon('back'), el('span', null, 'Zpět'));
  listen(backBtn, 'click', () => {
    if (history.length > 1) history.back();
    else location.hash = '#/';
  });

  // --- header ---
  const header = el('header', 'song-header');
  const h1 = el('h1', 'song-title', song.title ?? '');
  header.append(h1);

  const authors = store.authorsOf(song);
  if (authors.length) {
    const p = el('p', 'song-authors-line');
    authors.forEach((a, i) => {
      if (i) p.append(', ');
      const link = el('a', null, a.name ?? a.id);
      link.href = buildHash('author', { id: a.id });
      p.append(link);
    });
    header.append(p);
  }

  const meta = el('p', 'song-meta muted');
  const keyOut = el('span', 'song-key');
  meta.append(keyOut);
  const capo = songViewModel({ song, text: '' }).capo;
  if (capo) meta.append(el('span', 'song-capo', `Kapodastr: ${capo}`));
  header.append(meta);

  const tags = (song.tags ?? []).map((t) => store.tag(t)).filter(Boolean);
  if (tags.length) {
    const ul = el('ul', 'song-tags');
    ul.setAttribute('aria-label', 'Tagy');
    for (const t of tags) {
      const li = el('li');
      const link = el('a', 'song-tag', t.name ?? t.id);
      link.href = buildHash('tag', { id: t.id });
      li.append(link);
      ul.append(li);
    }
    header.append(ul);
  }

  // --- toolbar ---
  // Controls live in a modal dialog opened by a floating button, so the text gets the whole screen.
  const toolbar = el('dialog', 'tools-dialog');
  toolbar.setAttribute('aria-labelledby', 'tools-title');
  const panel = el('div', 'tools-panel');
  const toolsTitle = el('h2', 'tools-title', 'Ovládání');
  toolsTitle.id = 'tools-title';
  panel.append(toolsTitle);
  toolbar.append(panel);
  // The same dialog opens from a gear icon in the app header, left of the hamburger.
  const gearBtn = el('button', 'menu-btn header-btn gear-btn');
  gearBtn.type = 'button';
  gearBtn.setAttribute('aria-label', 'Ovládání');
  gearBtn.setAttribute('aria-haspopup', 'dialog');
  gearBtn.append(icon('gear'));
  gearBtn.addEventListener('click', () => toolbar.showModal());
  document.getElementById('header-tools-fixed')?.prepend(gearBtn);

  // transposition
  const down = button(CONTROLS.down);
  const up = button(CONTROLS.up);
  const reset = button(CONTROLS.reset, { className: 'tool-text' });
  const tOut = el('output', 'transpose-value');
  tOut.setAttribute('aria-live', 'polite');
  tOut.setAttribute('aria-label', 'Posun v půltónech');
  const keyShift = el('p', 'key-shift muted');
  keyShift.setAttribute('aria-live', 'polite');
  panel.append(group('Transpozice', keyShift, down, tOut, up, reset));

  // chords on/off
  const chordsBtn = button(CONTROLS.chords, { pressed: chordsVisible, className: 'tool-text' });
  // font size
  const smaller = button(CONTROLS.smaller);
  const bigger = button(CONTROLS.bigger);
  const sample = el('p', 'font-sample', 'Ukázka textu');
  sample.setAttribute('aria-hidden', 'true');
  const fontOut = el('output', 'transpose-value font-value');
  fontOut.setAttribute('aria-live', 'polite');
  fontOut.setAttribute('aria-label', 'Velikost písma');
  panel.append(group('Zobrazení', sample, chordsBtn, smaller, fontOut, bigger));

  // reading helpers: autoscroll
  const reading = [];
  // play/stop lives in the app header, left of the hamburger (bare icon, same look)
  const ICONS = {
    play: 'M7 4.5v15l12-7.5z',
    stop: 'M6 6h12v12H6z',
  };
  const scrollBtn = el('button', 'menu-btn scroll-btn');
  scrollBtn.type = 'button';
  const scrollSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  scrollSvg.setAttribute('viewBox', '0 0 24 24');
  scrollSvg.setAttribute('width', '20');
  scrollSvg.setAttribute('height', '20');
  scrollSvg.setAttribute('aria-hidden', 'true');
  scrollSvg.setAttribute('focusable', 'false');
  const scrollPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  scrollPath.setAttribute('fill', 'currentColor');
  scrollSvg.append(scrollPath);
  scrollBtn.append(scrollSvg);
  const slot = typeof document !== 'undefined' ? document.getElementById('header-tools') : null;
  slot?.replaceChildren(scrollBtn);
  const speedBtns = SPEEDS.map(([spec]) => button(spec, { pressed: false }));
  const speedGroup = group('Rychlost posouvání', ...speedBtns);
  if (reading.length) panel.append(group('Displej', ...reading));
  panel.append(speedGroup);

  // YouTube: "Video" section under the text with the embedded player (online only, hidden otherwise).
  // Hidden section + loading="lazy" means the iframe is not fetched while offline or before it is scrolled to.
  const ytUrl = safeHttpUrl(song.youtube);
  let videoSection = null;
  if (ytUrl) {
    videoSection = el('section', 'song-video');
    videoSection.append(el('h2', 'song-video-title', 'Video'));
    const ytId = youtubeId(ytUrl);
    if (ytId) {
      const frameBox = el('div', 'song-video-frame');
      const player = el('iframe');
      player.src = `https://www.youtube-nocookie.com/embed/${ytId}`;
      player.title = `Video: ${song.title ?? ''}`;
      player.loading = 'lazy';
      player.allow = 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      frameBox.append(player);
      videoSection.append(frameBox);
    } else {
      const yt = el('a', 'tool-link', 'Přehrát na YouTube');
      yt.href = ytUrl;
      yt.target = '_blank';
      yt.rel = 'noopener noreferrer';
      videoSection.append(yt);
    }
    const syncOnline = () => { videoSection.hidden = !navigator.onLine; };
    syncOnline();
    listen(window, 'online', syncOnline);
    listen(window, 'offline', syncOnline);
  }

  // --- text area ---
  const textArea = el('div', 'song-text');
  textArea.tabIndex = -1;
  const closeTools = el('button', 'tools-close', 'Zavřít');
  closeTools.type = 'button';
  closeTools.addEventListener('click', () => toolbar.close());
  panel.append(closeTools);
  // click on the backdrop (the dialog element itself) closes it
  toolbar.addEventListener('click', (e) => { if (e.target === toolbar) toolbar.close(); });
  // Transient read-out of the two-finger gestures (font size / autoscroll speed). Purely visual feedback.
  const hud = el('div', 'gesture-hud');
  hud.hidden = true;
  hud.setAttribute('aria-hidden', 'true');
  root.append(backBtn, songArt(id, { plants: false }), header, textArea, ...(videoSection ? [videoSection] : []), toolbar, hud);

  function renderSections(sections) {
    const frag = document.createDocumentFragment();
    for (const s of sections) {
      if (s.type === 'comment') {
        frag.append(el('p', 'comment', s.text));
        continue;
      }
      const sec = el('section', `part part-${s.type}`);
      const label = SECTION_LABELS[s.type];
      if (label) sec.append(el('h2', 'visually-hidden', label));
      for (const line of s.lines) sec.append(renderLine(line, { chordsVisible }));
      frag.append(sec);
    }
    return frag;
  }

  function renderLocked() {
    const box = el('div', 'song-locked');
    box.append(el('p', 'song-locked-title', 'Text je zamčený'));
    const btn = el('button', 'song-unlock-btn', CONTROLS.unlock.text);
    btn.type = 'button';
    btn.addEventListener('click', async () => {
      try {
        await requestUnlock?.();
      } catch { /* dialog failure: stay locked */ }
      if (destroyed) return;
      const wasFocused = btn.isConnected && document.activeElement === btn;
      refreshText();
      // the button is gone once unlocked: keep focus in the text
      if (!btn.isConnected && (wasFocused || document.activeElement === document.body)) {
        textArea.focus({ preventScroll: true });
      }
    });
    box.append(btn);
    return frame(box, 'song-locked-frame');
  }

  function refreshText() {
    if (destroyed) return;
    const text = vault?.text(id) ?? null;
    const m = songViewModel({ song, text, transpose, chordsVisible });
    tOut.textContent = signed(transpose);
    // Songs rarely carry an explicit key; fall back to the first chord of the text (usually the tonic).
    const keyOf = (shift) => {
      const full = songViewModel({ song, text: text ?? '', transpose: shift });
      if (full.key) return full.key;
      for (const sec of full.sections) {
        for (const line of sec.lines ?? []) {
          for (const seg of line) if (seg.chord) return seg.chord;
        }
      }
      return null;
    };
    const origKey = keyOf(0);
    const curKey = keyOf(transpose);
    keyShift.textContent = !curKey ? '' : curKey === origKey
      ? `Tónina: ${curKey}` : `Tónina: ${origKey} → ${curKey}`;
    keyShift.hidden = !curKey;
    // the header shows the key only when it differs from the original
    const changed = Boolean(curKey) && curKey !== origKey;
    keyOut.textContent = changed ? keyShift.textContent : '';
    keyOut.hidden = !changed;
    if (text === null) {
      textArea.replaceChildren(vault?.state === 'unlocked'
        ? el('p', 'song-empty muted', 'Text této písně není k dispozici.')
        : renderLocked());
      return;
    }
    if (m.error) {
      const p = el('p', 'song-error', m.error);
      p.setAttribute('role', 'alert');
      textArea.replaceChildren(p);
      return;
    }
    if (!m.sections.length) {
      textArea.replaceChildren(el('p', 'song-empty muted', 'Píseň zatím nemá text.'));
      return;
    }
    textArea.replaceChildren(renderSections(m.sections));
  }

  // --- transposition ---
  const applyTranspose = (n) => {
    transpose = n;
    setTranspose(id, n, undefined, def);
    refreshText();
  };
  down.addEventListener('click', () => applyTranspose(stepTranspose(transpose, -1)));
  up.addEventListener('click', () => applyTranspose(stepTranspose(transpose, 1)));
  reset.addEventListener('click', () => {
    resetTranspose(id);
    transpose = def;
    refreshText();
  });

  // --- chords + font size ---
  chordsBtn.addEventListener('click', () => {
    chordsVisible = !chordsVisible;
    setChordsVisible(chordsVisible);
    chordsBtn.setAttribute('aria-pressed', String(chordsVisible));
    refreshText();
  });
  const syncFont = () => {
    root.style.setProperty('--song-font-size', `${fontSize}px`);
    fontOut.textContent = `${fontSize} px`;
    smaller.setAttribute('aria-disabled', String(fontSize <= FONT_SIZE_MIN));
    bigger.setAttribute('aria-disabled', String(fontSize >= FONT_SIZE_MAX));
  };
  const changeFont = (d) => {
    const next = Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, fontSize + d));
    if (next === fontSize) return;
    fontSize = next;
    setFontSize(fontSize);
    syncFont();
  };
  smaller.addEventListener('click', () => changeFont(-FONT_STEP));
  bigger.addEventListener('click', () => changeFont(FONT_STEP));
  syncFont();

  let hudTimer = 0;
  const showHud = (text) => {
    hud.textContent = text;
    hud.hidden = false;
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => { hud.hidden = true; }, 900);
  };
  cleanups.push(() => clearTimeout(hudTimer));

  // --- autoscroll ---
  let speed = 0; // index into SPEEDS
  let speedFactor = 1; // multiplier set by the two-finger drag; the speed buttons reset it
  let scrolling = false;
  let raf = 0;
  let lastTs = 0;
  let carry = 0; // sub-pixel remainder, scrollBy rounds on some engines
  const syncScroll = () => {
    scrollPath.setAttribute('d', scrolling ? ICONS.stop : ICONS.play);
    scrollBtn.setAttribute('aria-label', scrolling ? 'Zastavit posouvání' : 'Spustit posouvání');
    speedBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === speed)));
  };
  const atEnd = () => {
    const se = document.scrollingElement ?? document.documentElement;
    return se.scrollTop + window.innerHeight >= se.scrollHeight - 1;
  };
  function tick(ts) {
    raf = 0;
    if (!scrolling) return;
    const dt = lastTs ? Math.min(ts - lastTs, 100) : 0; // clamp after a stall (tab switch, jank)
    lastTs = ts;
    carry += (SPEEDS[speed][1] * speedFactor * dt) / 1000;
    const step = Math.trunc(carry);
    if (step) {
      carry -= step;
      window.scrollBy(0, step);
    }
    if (atEnd()) {
      stopScroll();
      return;
    }
    raf = requestAnimationFrame(tick);
  }
  function startScroll() {
    if (scrolling) return;
    if (atEnd()) return;
    scrolling = true;
    lastTs = 0;
    carry = 0;
    syncScroll();
    raf = requestAnimationFrame(tick);
  }
  function stopScroll() {
    scrolling = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    syncScroll();
  }
  scrollBtn.addEventListener('click', () => {
    scrollBtn.classList.add('is-pinned');
    if (scrolling) stopScroll();
    else startScroll();
  });
  speedBtns.forEach((b, i) => b.addEventListener('click', () => {
    speed = i;
    speedFactor = 1;
    syncScroll();
  }));
  syncScroll();
  // Any manual scroll input stops autoscroll (the user takes over).
  // Touches on the toolbar itself are taps on its controls, not scrolling.
  const ownControl = (t) => t instanceof Node && (toolbar.contains(t) || scrollBtn.contains(t));
  const userScroll = (e) => {
    if (scrolling && !ownControl(e.target)) stopScroll();
  };
  listen(window, 'wheel', userScroll, { passive: true });
  listen(window, 'keydown', (e) => {
    // Space/Enter on a focused control activates it; only page-scrolling keys stop autoscroll.
    if (SCROLL_KEYS.has(e.key) && !(e.key === ' ' && e.target instanceof HTMLButtonElement)) {
      if (scrolling) stopScroll();
    }
  });

  // --- touch gestures: pinch = font size, two fingers up/down = autoscroll speed ---
  const previewFont = (next, anchorY) => {
    if (next !== fontSize) {
      const prev = fontSize;
      // keep the text under the fingers in place while it reflows
      const textTop = textArea.getBoundingClientRect().top + window.scrollY;
      const docY = window.scrollY + anchorY;
      fontSize = next;
      syncFont();
      if (docY > textTop) window.scrollBy(0, (docY - textTop) * (next / prev - 1));
    }
    showHud(`Písmo ${fontSize} px`);
  };
  const detachGestures = attachSongGestures({
    getFontSize: () => fontSize,
    previewFontSize: previewFont,
    commitFontSize: (n) => setFontSize(n),
    getSpeedFactor: () => speedFactor,
    setSpeedFactor: (f) => {
      speedFactor = f;
      showHud(`Rychlost ×${f.toLocaleString('cs', { maximumFractionDigits: 2 })}`);
    },
    ignore: ownControl,
    onTakeover: () => { if (scrolling) stopScroll(); },
    fontMin: FONT_SIZE_MIN,
    fontMax: FONT_SIZE_MAX,
  });
  cleanups.push(detachGestures);

  listen(document, 'visibilitychange', () => {
    if (document.visibilityState === 'hidden') stopScroll();
  });

  // --- vault ---
  const unsubscribe = vault?.onChange?.(() => refreshText());
  if (unsubscribe) cleanups.push(unsubscribe);

  refreshText();

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    stopScroll();
    scrollBtn.remove();
    gearBtn.remove();
    for (const c of cleanups.splice(0)) {
      try { c(); } catch { /* ignore */ }
    }
  }

  return { el: root, title: song.title ?? 'Píseň', update: () => refreshText(), destroy };
}
