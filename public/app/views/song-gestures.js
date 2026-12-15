// Two-finger gestures of the song detail (touch screens):
//   pinch                       -> song text font size (instead of the browser's page zoom)
//   two fingers dragged up/down -> autoscroll speed (up = slower, down = faster)
//
// Pure helpers (unit-tested in tests/web-song-gestures.test.js) + attachSongGestures(), the DOM wiring.
// There is no high-level pinch API in browsers: the gesture is composed from Touch Events (two entries in
// e.touches). touchmove needs { passive: false } so preventDefault() can stop the native page zoom/scroll
// (iOS Safari makes document-level touch listeners passive by default).

export const SPEED_FACTOR_MIN = 0.25;
export const SPEED_FACTOR_MAX = 4;
export const SPEED_DRAG_PX_PER_DOUBLING = 150; // dragging this far down doubles the speed, up halves it
export const GESTURE_THRESHOLD_PX = 12; // finger movement before a two-finger gesture picks pinch or drag
export const TAP_SLOP_PX = 8; // a one-finger touch that moves further is a scroll, not a tap

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const finite = (n) => typeof n === 'number' && Number.isFinite(n);

// New font size (integer px) for a pinch: start size scaled by the change of the finger distance.
export function pinchFontSize(startSize, startDist, dist, min, max) {
  if (![startSize, startDist, dist, min, max].every(finite) || startDist <= 0 || dist <= 0) {
    return finite(startSize) ? clamp(Math.round(startSize), min, max) : min;
  }
  return clamp(Math.round(startSize * (dist / startDist)), min, max);
}

// New autoscroll speed multiplier for a vertical two-finger drag. dy > 0 = fingers moved down = faster.
export function speedFactorFromDrag(startFactor, dy) {
  const base = finite(startFactor) && startFactor > 0 ? startFactor : 1;
  if (!finite(dy)) return clamp(base, SPEED_FACTOR_MIN, SPEED_FACTOR_MAX);
  return clamp(base * 2 ** (dy / SPEED_DRAG_PX_PER_DOUBLING), SPEED_FACTOR_MIN, SPEED_FACTOR_MAX);
}

// Which two-finger gesture is it? Decided once the fingers moved far enough, by the dominant movement:
// change of the finger distance ('pinch') or of the midpoint's height ('drag'). null = not decided yet.
export function classifyTwoFinger(dDist, dMidY, threshold = GESTURE_THRESHOLD_PX) {
  if (!finite(dDist) || !finite(dMidY)) return null;
  const a = Math.abs(dDist);
  const b = Math.abs(dMidY);
  if (Math.max(a, b) < threshold) return null;
  return a >= b ? 'pinch' : 'drag';
}

const distance = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

// Wires the gestures onto `document`; returns detach(). Callbacks (all required unless noted):
//   getFontSize() / previewFontSize(px, anchorY)  live change while pinching (anchorY = midpoint, client px)
//   commitFontSize(px)                            fingers lifted: persist
//   getSpeedFactor() / setSpeedFactor(f)          autoscroll speed multiplier
//   ignore(target)  true when touches starting in `target` belong to something else (open dialog, controls)
//   onTakeover()    a plain one-finger touch (tap or scroll): the user takes over, autoscroll must stop
//   fontMin, fontMax
// The page-level listeners live on `document`, so a two-finger gesture works anywhere on the song page.
export function attachSongGestures({
  getFontSize, previewFontSize, commitFontSize, getSpeedFactor, setSpeedFactor,
  ignore = () => false, onTakeover = () => {}, fontMin, fontMax,
}) {
  let g = null; // active two-finger gesture
  let multi = false; // the current touch sequence has had 2+ fingers: it never counts as a tap/scroll
  let single = null; // {x, y, target, moved} of a one-finger touch

  const pair = (e) => (e.touches.length === 2 ? [e.touches[0], e.touches[1]] : null);

  function onStart(e) {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      multi = false;
      single = { x: t.clientX, y: t.clientY, target: e.target, moved: false };
      return;
    }
    multi = true;
    single = null;
    const p = pair(e);
    if (!p || ignore(e.target)) { g = null; return; }
    g = {
      mode: null,
      dist0: distance(p[0], p[1]),
      midY0: (p[0].clientY + p[1].clientY) / 2,
      font0: getFontSize(),
      factor0: getSpeedFactor(),
    };
  }

  function onMove(e) {
    if (g) {
      const p = pair(e);
      if (!p) return;
      // Stops the native page zoom / two-finger scroll (no effect when the browser already started scrolling).
      if (e.cancelable) e.preventDefault();
      const dist = distance(p[0], p[1]);
      const midY = (p[0].clientY + p[1].clientY) / 2;
      if (!g.mode) g.mode = classifyTwoFinger(dist - g.dist0, midY - g.midY0);
      if (g.mode === 'pinch') {
        previewFontSize(pinchFontSize(g.font0, g.dist0, dist, fontMin, fontMax), midY);
      } else if (g.mode === 'drag') {
        setSpeedFactor(speedFactorFromDrag(g.factor0, midY - g.midY0));
      }
      return;
    }
    if (single && !multi && !single.moved && e.touches.length === 1) {
      const t = e.touches[0];
      if (Math.hypot(t.clientX - single.x, t.clientY - single.y) > TAP_SLOP_PX) {
        single.moved = true;
        if (!ignore(single.target)) onTakeover();
      }
    }
  }

  function onEnd(e) {
    if (g && e.touches.length < 2) {
      if (g.mode === 'pinch') commitFontSize(getFontSize());
      g = null;
    }
    if (e.touches.length === 0) {
      // a clean one-finger tap also takes over (it used to stop autoscroll on touchstart)
      if (single && !multi && !single.moved && !ignore(single.target)) onTakeover();
      single = null;
      multi = false;
    }
  }

  const block = (e) => { if (e.cancelable) e.preventDefault(); }; // iOS Safari page-zoom gesture events
  const opts = { passive: false };
  document.addEventListener('touchstart', onStart, { passive: true });
  document.addEventListener('touchmove', onMove, opts);
  document.addEventListener('touchend', onEnd, { passive: true });
  document.addEventListener('touchcancel', onEnd, { passive: true });
  document.addEventListener('gesturestart', block, opts);
  document.addEventListener('gesturechange', block, opts);

  return function detach() {
    document.removeEventListener('touchstart', onStart);
    document.removeEventListener('touchmove', onMove, opts);
    document.removeEventListener('touchend', onEnd);
    document.removeEventListener('touchcancel', onEnd);
    document.removeEventListener('gesturestart', block, opts);
    document.removeEventListener('gesturechange', block, opts);
  };
}
