// Debounce + guard helpers, DOM-free so they are Node-testable (timers are injectable).
import { parseHash } from './router.js';

export function createDebouncer(delay, run, { setTimeout: st = globalThis.setTimeout, clearTimeout: ct = globalThis.clearTimeout } = {}) {
  let id = null;
  const cancel = () => {
    if (id !== null) ct(id);
    id = null;
  };
  const schedule = () => {
    cancel();
    id = st(() => {
      id = null;
      run();
    }, delay);
  };
  return { schedule, cancel, get pending() { return id !== null; } };
}

// A pending draft may only be written to the hash while the home view is still on screen and current.
export function shouldApplyDraft({ connected, hash }) {
  return Boolean(connected) && parseHash(hash).route === 'home';
}
