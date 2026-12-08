// Shared decorative DOM helper: a framed panel.
// textContent only (data is untrusted). Corner marks and the rule are pure CSS (.frame).

export function formatIndex(n) {
  return String(n).padStart(2, '0');
}

export function frame(child, className) {
  const root = document.createElement('div');
  root.className = className ? `frame ${className}` : 'frame';
  root.append(child);
  return root;
}
