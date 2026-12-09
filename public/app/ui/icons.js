// Stroke icons (24x24 viewBox) built with SVG DOM calls (no HTML strings). The accessible name is set by the button.
const NS = 'http://www.w3.org/2000/svg';
export const ICONS = {
  title: ['M5 6h14M12 6v13'],
  author: ['M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M4 20c0-4 4-6 8-6s8 2 8 6'],
  playlist: ['M3 6h13M3 11h13M3 16h7', 'M15 14v6l5-3z'],
  search: ['M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12z', 'M15.5 15.5L20 20'],
  letters: ['M4 7h16M4 12h16M4 17h16', 'M7 7v0M11 7v0M15 7v0M5.5 12v0M9.5 12v0M13.5 12v0M7 17v0M11 17v0'],
};

export function icon(name, size = 20) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const d of ICONS[name]) {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', name === 'letters' ? '2.5' : '1.5');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
  }
  return svg;
}
