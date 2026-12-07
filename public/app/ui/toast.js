// showToast(region, {action, onAction}): non-modal toast inside a persistent live region (role="status"
// exists from page load, so screen readers announce the inserted text). One toast at a time.
// The action button runs onAction; "Zavřít" just hides the toast. Returns {close}.
export function showToast(region, { action, onAction }) {
  const box = document.createElement('div');
  box.className = 'toast';
  const act = document.createElement('button');
  act.type = 'button';
  act.className = 'toast-action';
  act.textContent = action;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'toast-close';
  close.textContent = 'Zavřít';
  const hide = () => {
    // keep focus inside the page when the focused button disappears
    if (box.contains(document.activeElement)) document.getElementById('app')?.focus({ preventScroll: true });
    box.remove();
  };
  act.addEventListener('click', () => {
    act.disabled = true;
    onAction?.();
  });
  close.addEventListener('click', hide);
  box.append(act, close);
  region.replaceChildren(box);
  return { close: hide };
}
