// Renders artModel(seed) as a full-page SVG background (home: whole picture, song detail: tone only) (aria-hidden, decorative).
// Colours are CSS tokens set as inline styles, so the picture follows the light/dark theme:
// ink = --text (moon, mist), bamboo = --art-ink, seal = --accent, snow = --surface. Opacity of the whole picture lives in app.css (.song-art).
import { artModel } from './art-model.js';

const NS = 'http://www.w3.org/2000/svg';

function svg(tag, attrs = {}, style = {}) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  for (const [k, v] of Object.entries(style)) e.style.setProperty(k, v);
  return e;
}

// opts.plants=false: only the toned background (moon disc and mist), for song detail.
export function songArt(seed, { plants = true } = {}) {
  const m = artModel(seed);
  const root = svg('svg', {
    class: 'song-art',
    viewBox: `0 0 ${m.w} ${m.h}`,
    preserveAspectRatio: 'xMaxYMax slice',
    'aria-hidden': 'true',
    focusable: 'false',
  });

  const filter = svg('filter', { id: 'song-art-mist', x: '-30%', y: '-30%', width: '160%', height: '160%' });
  filter.append(svg('feGaussianBlur', { stdDeviation: 28 }));
  root.append(svg('defs'));
  root.firstChild.append(filter);

  const ink = { fill: 'var(--text)' };

  root.append(svg('circle', { cx: m.moon.cx, cy: m.moon.cy, r: m.moon.r, opacity: 0.1 }, ink));

  const mist = svg('g', { filter: 'url(#song-art-mist)' });
  for (const e of m.mist) mist.append(svg('ellipse', { cx: e.cx, cy: e.cy, rx: e.rx, ry: e.ry, opacity: e.o * 0.32 }, ink));
  root.append(mist);

  const stems = svg('g', { class: 'art-plants', fill: 'none', 'stroke-linecap': 'round', opacity: 0.7 }, { stroke: 'var(--art-ink)' });
  for (const s of m.stems) stems.append(svg('path', { d: s.d, 'stroke-width': s.w }));
  for (const b of m.branches) stems.append(svg('line', { x1: b.x, y1: b.y, x2: b.x2, y2: b.y2, 'stroke-width': b.w }));
  if (plants) root.append(stems);

  const leaves = svg('g', { class: 'art-plants', opacity: 0.7 }, { fill: 'var(--art-ink)' }); // soft: the bamboo must not compete with the song list
  for (const l of m.leaves) {
    const half = l.len / 2;
    leaves.append(svg('path', {
      d: `M0 0Q${half} ${-l.w} ${l.len} 0Q${half} ${l.w} 0 0Z`,
      transform: `translate(${l.x} ${l.y}) rotate(${l.a})`,
      opacity: l.o,
    }));
  }
  if (plants) root.append(leaves);

  const snow = svg('g', { class: 'art-plants', opacity: 0.8 }, { fill: 'var(--surface)' });
  for (const d of m.dots) snow.append(svg('circle', { cx: d.x, cy: d.y, r: d.r }));
  if (plants) root.append(snow);

  const { seal } = m;
  const stamp = svg('g', { class: 'art-plants', transform: `translate(${seal.x} ${seal.y})` });
  stamp.append(svg('rect', { width: seal.w, height: seal.h, rx: 9, opacity: 0.75 }, { fill: 'var(--accent)' }));
  for (const y of [8, 14, 20]) {
    stamp.append(svg('path', { d: `M5 ${y}h12`, 'stroke-width': 1.2, opacity: 0.7, fill: 'none' }, { stroke: 'var(--surface)' }));
  }
  if (plants) root.append(stamp);

  return root;
}
