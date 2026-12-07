// Modal unlock dialog around renderUnlock (native <dialog> + showModal: focus containment, Esc, inert page).
//
// createUnlockDialog({vault}) -> {open({message?}?): Promise<boolean>}
//   open() resolves true once the vault is unlocked, false when the dialog is closed without unlocking.
//   Already unlocked -> resolves true immediately. A second open() while open returns the same promise.
//   The panel (and its gesture grid) is rebuilt on every open and removed on close.
import { renderUnlock } from './views/unlock.js';

export function createUnlockDialog({ vault }) {
  let dialog = null;
  let pending = null;

  function build() {
    dialog = document.createElement('dialog');
    dialog.className = 'unlock-dialog';
    dialog.addEventListener('close', () => {
      const p = pending;
      pending = null;
      dialog.replaceChildren();
      p?.resolve(vault.state === 'unlocked');
    });
    document.body.append(dialog);
    // e.g. a slow tryRestore() finishing while the dialog is open
    vault.onChange(() => { if (vault.state === 'unlocked' && dialog.open) dialog.close(); });
  }

  function open({ message } = {}) {
    if (vault.state === 'unlocked') return Promise.resolve(true);
    if (pending) return pending.promise;
    if (!dialog) build();

    const panel = renderUnlock({ vault, message, onUnlocked: () => dialog.close() });
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'unlock-close';
    close.textContent = 'Zavřít';
    close.addEventListener('click', () => dialog.close());
    panel.append(close);
    panel.querySelector('.gesture-dot')?.setAttribute('autofocus', '');
    dialog.setAttribute('aria-labelledby', panel.getAttribute('aria-labelledby'));
    dialog.replaceChildren(panel);

    let resolve;
    const promise = new Promise((r) => { resolve = r; });
    pending = { promise, resolve };
    dialog.showModal();
    return promise;
  }

  return { open };
}
