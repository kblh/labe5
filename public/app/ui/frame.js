// Shared decorative DOM helpers: numbered section label on a hairline, and a framed panel.
// textContent only (data is untrusted). Corner marks and the rule are pure CSS (.frame, .section-label).

export function formatIndex(n) {
  return String(n).padStart(2, '0');
}

function span(className, text) {
  const e = document.createElement('span');
  e.className = className;
  if (text != null) e.textContent = text;
  return e;
}

// Decorative (aria-hidden): the real heading next to it is the accessible name.
export function sectionLabel(index, text) {
  const root = document.createElement('div');
  root.className = 'section-label';
  root.setAttribute('aria-hidden', 'true');
  if (index != null) root.append(span('section-label-num', formatIndex(index)));
  root.append(span('section-label-text', text), span('section-label-rule'));
  return root;
}

export function frame(child, className) {
  const root = document.createElement('div');
  root.className = className ? `frame ${className}` : 'frame';
  root.append(child);
  return root;
}
