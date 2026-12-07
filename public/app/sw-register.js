// registerSw({onUpdate}) registers sw.js and calls onUpdate(apply) when a new version is installed and
// waiting. apply() tells the waiting worker to take over; the page reloads once it does. Nothing happens
// automatically, so a song on stage is never interrupted. Also asks for persistent storage.
// An installed app can stay open for hours, so it re-checks for a new version whenever it becomes visible.
// nav/reload/onVisible are injectable for tests.
function onDocumentVisible(fn) {
  const doc = globalThis.document;
  doc?.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'visible') fn();
  });
}

export async function registerSw({
  onUpdate,
  nav = globalThis.navigator,
  reload = () => globalThis.location.reload(),
  onVisible = onDocumentVisible,
} = {}) {
  try {
    nav?.storage?.persist?.()?.catch?.(() => {});
  } catch { /* not supported */ }
  const sw = nav?.serviceWorker;
  if (!sw) return null;

  let applied = false;
  let reloaded = false;
  sw.addEventListener('controllerchange', () => {
    // also fires on the very first install (clients.claim) – only reload when the user asked for it
    if (!applied || reloaded) return;
    reloaded = true;
    reload();
  });

  const notify = (worker) => {
    if (!sw.controller) return; // first install: nothing to update from
    onUpdate?.(() => {
      applied = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    });
  };

  let reg;
  try {
    reg = await sw.register('sw.js', { updateViaCache: 'none' });
  } catch (e) {
    console.warn('Service worker se nepodařilo zaregistrovat:', e?.message ?? e);
    return null;
  }
  if (reg.waiting) notify(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    if (!w) return;
    w.addEventListener('statechange', () => {
      if (w.state === 'installed') notify(w);
    });
  });
  onVisible(() => {
    try {
      reg.update()?.catch?.(() => {}); // offline: try again next time
    } catch { /* ignore */ }
  });
  return reg;
}
