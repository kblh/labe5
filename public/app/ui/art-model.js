// Deterministic "ink painting" composition for a song's background (moon, mist, bamboo, snow, red seal).
//
// artModel(seed: string) -> {w, h, moon, mist[], stems[], branches[], leaves[], dots[], seal}
//   Pure data in a 700x990 viewBox, no DOM and no colours: the same seed always gives the same picture,
//   different seeds differ in moon position, number/lean of stems, branches, leaves, mist and snow.
//   ui/art.js turns the model into SVG; colours come from CSS tokens there, so both themes work.
export const ART_W = 700;
export const ART_H = 990;

function hash(str) { // FNV-1a
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n) => Math.round(n * 10) / 10;

export function artModel(seed) {
  const rand = mulberry32(hash(String(seed)));
  const range = (a, b) => a + (b - a) * rand();
  const int = (a, b) => Math.floor(range(a, b + 1));

  const moon = { cx: round(range(130, 370)), cy: round(range(140, 320)), r: round(range(125, 175)) };

  const mist = Array.from({ length: int(3, 5) }, () => ({
    cx: round(range(0, ART_W)),
    cy: round(range(560, ART_H)),
    rx: round(range(180, 380)),
    ry: round(range(60, 150)),
    o: round(range(0.35, 0.8) * 100) / 100,
  }));

  const stems = [];
  const branches = [];
  const leaves = [];
  const leaf = (x, y, a, len) => leaves.push({
    x: round(x), y: round(y), a: round(a), len: round(len), w: round(len * range(0.08, 0.14)),
    o: round(range(0.55, 1) * 100) / 100,
  });

  const stemCount = int(2, 3);
  for (let s = 0; s < stemCount; s++) {
    const x0 = range(430, ART_W + 40);
    const y0 = ART_H + 10;
    const x1 = x0 - range(140, 340);
    const y1 = range(200, 470);
    const cx = (x0 + x1) / 2 + range(-110, 110);
    const cy = (y0 + y1) / 2 + range(-40, 40);
    stems.push({ d: `M${round(x0)} ${round(y0)}Q${round(cx)} ${round(cy)} ${round(x1)} ${round(y1)}`, w: round(range(2.2, 4.2)) });

    const at = (t) => ({
      x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1,
      y: (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1,
      a: (Math.atan2(2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy), 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx)) * 180) / Math.PI,
    });
    let side = rand() < 0.5 ? -1 : 1;
    for (let t = range(0.22, 0.32); t < 0.98; t += range(0.07, 0.11)) {
      const p = at(t);
      const a = p.a + side * range(25, 55);
      const len = range(50, 120);
      const rad = (a * Math.PI) / 180;
      const ex = p.x + Math.cos(rad) * len;
      const ey = p.y + Math.sin(rad) * len;
      branches.push({ x: round(p.x), y: round(p.y), x2: round(ex), y2: round(ey), w: round(range(0.8, 1.6)) });
      for (let i = 0, n = int(4, 7); i < n; i++) leaf(ex, ey, a + range(-60, 60), range(45, 100));
      side = -side;
    }
    const tip = at(1);
    for (let i = 0, n = int(3, 5); i < n; i++) leaf(tip.x, tip.y, tip.a + range(-60, 60), range(45, 85));
  }

  const dots = Array.from({ length: int(70, 120) }, () => ({
    x: round(range(0, ART_W)),
    y: round(ART_H * (0.25 + 0.75 * rand())),
    r: round(range(0.7, 2.3)),
  }));

  const seal = { x: round(range(190, 360)), y: round(range(500, 660)), w: 22, h: 30 };

  return { w: ART_W, h: ART_H, moon, mist, stems, branches, leaves, dots, seal };
}
