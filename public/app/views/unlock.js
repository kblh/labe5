// Unlock panel: title, hint, gesture grid and a live status.
//
// renderUnlock({vault, onUnlocked, message?}) -> HTMLElement
//   Wrong gesture -> "Špatné gesto" (no detail), grid flashes and resets, input stays ignored for
//   WRONG_DELAY_MS to blunt brute force from the UI. While decrypting -> "Odemykám…", input ignored.
//   Data without encrypted songs -> NO_SONGS_MESSAGE, no flash, no delay.
//   Success -> onUnlocked(). The gesture itself is never shown or logged.
import { gestureGrid, flashError } from '../ui/gesture.js';
import { MIN_POINTS } from '../crypto.js';
import { NO_SONGS_MESSAGE } from '../unlock.js';

const WRONG_DELAY_MS = 400;
let seq = 0;

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

export function renderUnlock({ vault, onUnlocked, message }) {
  const id = `unlock-title-${++seq}`;
  const root = el('section', 'unlock-panel frame');
  root.setAttribute('aria-labelledby', id);

  const title = el('h1', 'unlock-title', 'Odemknout zpěvník');
  title.id = id;
  root.append(title);
  if (message) root.append(el('p', 'unlock-message', message));
  root.append(el('p', 'unlock-hint muted', `Zadej gesto (spoj aspoň ${MIN_POINTS} body)`));

  const status = el('p', 'unlock-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  let busy = false;
  const setStatus = (text, kind) => {
    status.textContent = text;
    status.dataset.kind = kind || '';
  };

  const grid = gestureGrid({
    isBusy: () => busy,
    onTooShort: () => setStatus(`Spoj aspoň ${MIN_POINTS} body`, 'error'),
    onComplete: async (points) => {
      if (busy) return;
      busy = true;
      grid.setAttribute('aria-busy', 'true');
      setStatus('Odemykám…');
      let ok = false;
      try {
        ok = await vault.unlockWithGesture(points);
      } catch {
        ok = false;
      }
      if (ok) {
        setStatus('');
        grid.removeAttribute('aria-busy');
        busy = false;
        onUnlocked?.();
        return;
      }
      let empty = false;
      try { empty = vault.hasEncryptedSongs?.() === false; } catch { empty = false; }
      if (empty) {
        // not a wrong gesture: no error flash, the stored key stays untouched
        setStatus(NO_SONGS_MESSAGE, 'error');
        grid.removeAttribute('aria-busy');
        busy = false;
        return;
      }
      setStatus('Špatné gesto', 'error');
      flashError(grid);
      await new Promise((resolve) => setTimeout(resolve, WRONG_DELAY_MS));
      grid.removeAttribute('aria-busy');
      busy = false;
    },
  });

  root.append(grid, status);
  return root;
}
