// Screen Wake Lock state machine. No DOM: the request function and visibility check are injected, so it is
// Node-testable with fake, controllable promises.
//
// createWakeLockController({request, isVisible?, onChange?}) -> controller
//   request()    -> Promise<WakeLockSentinel-like {release(): Promise, addEventListener?(type, fn)}>
//   isVisible()  -> boolean (default: always true); no request is made while the page is hidden
//   onChange(wanted) fires when the toggle is reset because a request failed (NotAllowedError, battery saver)
//
//   wanted / held   getters (held = a lock is currently owned)
//   enable() / disable() / toggle()
//   onVisible()     re-acquire after the system released the lock on page hide (call on visibilitychange)
//   destroy()       release everything; later results are released immediately
//
// Invariants: at most ONE request is in flight (pending guard), at most one lock is held, and a lock that
// resolves after disable()/destroy() is released immediately instead of being kept (no orphaned lock).
export function createWakeLockController({ request, isVisible = () => true, onChange = () => {} }) {
  let wanted = false;
  let lock = null;
  let pending = false;
  let destroyed = false;

  const releaseQuietly = (l) => {
    try {
      Promise.resolve(l?.release?.()).catch(() => {});
    } catch { /* already released */ }
  };

  function drop() {
    const l = lock;
    lock = null;
    if (l) releaseQuietly(l);
  }

  async function acquire() {
    if (destroyed || !wanted || lock || pending) return;
    if (!isVisible()) return;
    pending = true;
    let l;
    try {
      l = await request();
    } catch {
      pending = false;
      if (destroyed) return;
      wanted = false;
      onChange(false);
      return;
    }
    pending = false;
    if (destroyed || !wanted) {
      releaseQuietly(l);
      return;
    }
    if (lock && lock !== l) drop(); // defensive: never hold two
    lock = l;
    // The system releases the lock when the page is hidden; onVisible() then re-acquires.
    l?.addEventListener?.('release', () => { if (lock === l) lock = null; });
  }

  const ctl = {
    get wanted() { return wanted; },
    get held() { return lock !== null; },
    enable() {
      if (destroyed) return Promise.resolve();
      wanted = true;
      return acquire();
    },
    disable() {
      wanted = false;
      drop();
    },
    toggle() {
      if (wanted) {
        ctl.disable();
        return Promise.resolve();
      }
      return ctl.enable();
    },
    onVisible() {
      return acquire();
    },
    destroy() {
      destroyed = true;
      wanted = false;
      drop();
    },
  };
  return ctl;
}
