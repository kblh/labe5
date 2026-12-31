// Stroke icons (24x24 viewBox) built with SVG DOM calls (no HTML strings). The accessible name is set by the button.
const NS = 'http://www.w3.org/2000/svg';
export const ICONS = {
  title: ['M5 6h14M12 6v13'],
  author: ['M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M4 20c0-4 4-6 8-6s8 2 8 6'],
  playlist: ['M3 6h13M3 11h13M3 16h7', 'M15 14v6l5-3z'],
  search: ['M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12z', 'M15.5 15.5L20 20'],
  gear: ['M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', 'M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8'],
  back: ['M15 5l-7 7 7 7'],
  heart: ['M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z'],
  video: ['M3.5 6.5h17v11h-17z', 'M10 9.5v5l4.5-2.5z'],
  letters: ['M2.5 19l5-14 5 14M4.3 14h6.4', 'M14.5 5h6l-6 14h6'], // A–Z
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
    path.setAttribute('stroke-width', '1.5');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
  }
  return svg;
}
