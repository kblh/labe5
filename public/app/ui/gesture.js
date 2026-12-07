// Gesture grid: 3x3 dots numbered 0–8 row-major (labelled 1–9 for people).
//
// gestureGrid({onComplete(points), onTooShort?(), isBusy?()}) -> HTMLElement
//   Pointer: press and drag across dots. Hit testing uses document.elementFromPoint on every (coalesced)
//   move, so a touch drag works even though the pointer is captured by the pad. Release with >= MIN_POINTS
//   dots -> onComplete(points); fewer -> brief error flash + onTooShort().
//   Keyboard / assistive tech: every dot is a <button>; activating it (Enter/Space, or an AT "click",
//   both of which produce click events with detail === 0) toggles it in the sequence; "Potvrdit" submits,
//   "Smazat" clears. Mouse/touch clicks (detail >= 1) are ignored there: the drag already handled them.
//   The grid resets itself BEFORE calling onComplete, so the entered gesture never stays in the DOM.
//   Screen readers hear only "Bod N" / "Bod N, vybráno" – never the order.
//   isBusy() -> true makes the grid ignore all input (e.g. while decrypting).
import { MIN_POINTS } from '../crypto.js';

export function pointsFromPath(hits) {
  const out = [];
  for (const i of hits) if (Number.isInteger(i) && i >= 0 && i <= 8 && !out.includes(i)) out.push(i);
  return out;
}

// Keyboard sequence editing: unselected dot -> appended; selected dot -> removed (others keep their order).
export function toggleDot(seq, i) {
  if (!Number.isInteger(i) || i < 0 || i > 8) return [...seq];
  return seq.includes(i) ? seq.filter((p) => p !== i) : [...seq, i];
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const ERROR_MS = 600;

// Brief error state on a grid element (used for "too short" here and "wrong gesture" by the unlock view).
export function flashError(el) {
  el.classList.remove('is-error');
  void el.offsetWidth; // restart the animation
  el.classList.add('is-error');
  clearTimeout(el._errorTimer);
  el._errorTimer = setTimeout(() => el.classList.remove('is-error'), ERROR_MS);
}

function button(className, text) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  if (text) b.textContent = text;
  return b;
}

export function gestureGrid({ onComplete, onTooShort, isBusy = () => false }) {
  const root = document.createElement('div');
  root.className = 'gesture';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Gesto: mřížka 3 × 3 body');

  const pad = document.createElement('div');
  pad.className = 'gesture-pad';

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'gesture-svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const line = document.createElementNS(SVG_NS, 'polyline');
  line.setAttribute('class', 'gesture-line');
  svg.append(line);

  const dots = Array.from({ length: 9 }, (_, i) => {
    const b = button('gesture-dot');
    b.setAttribute('aria-label', `Bod ${i + 1}`);
    return b;
  });
  pad.append(svg, ...dots);

  const actions = document.createElement('div');
  actions.className = 'gesture-actions';
  const clearBtn = button('gesture-clear', 'Smazat');
  const submitBtn = button('gesture-submit', 'Potvrdit');
  actions.append(clearBtn, submitBtn);
  root.append(pad, actions);

  let path = [];
  let pointerId = null; // non-null while drawing

  const center = (i, box) => {
    const d = dots[i].getBoundingClientRect();
    return [d.left + d.width / 2 - box.left, d.top + d.height / 2 - box.top];
  };

  function paint(cursor) {
    const box = pad.getBoundingClientRect();
    const pts = path.map((i) => center(i, box));
    if (cursor) pts.push([cursor[0] - box.left, cursor[1] - box.top]);
    line.setAttribute('points', pts.map((p) => `${Math.round(p[0])},${Math.round(p[1])}`).join(' '));
    dots.forEach((d, i) => {
      const on = path.includes(i);
      d.classList.toggle('is-on', on);
      d.setAttribute('aria-label', on ? `Bod ${i + 1}, vybráno` : `Bod ${i + 1}`);
    });
  }

  function reset() {
    path = [];
    pointerId = null;
    paint();
  }

  // fromPointer: releasing without touching any dot is not an attempt, so it gets no error feedback.
  function submit(fromPointer) {
    const points = path;
    reset(); // clear the DOM before handing the gesture on
    if (points.length >= MIN_POINTS) {
      onComplete(points);
    } else if (points.length > 0 || !fromPointer) {
      flashError(root);
      onTooShort?.();
    }
  }

  function addAt(x, y) {
    const hit = document.elementFromPoint(x, y)?.closest?.('.gesture-dot');
    const i = hit ? dots.indexOf(hit) : -1;
    if (i >= 0 && !path.includes(i)) path = pointsFromPath([...path, i]);
  }

  pad.addEventListener('pointerdown', (e) => {
    if (isBusy() || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); // no text selection / native drag while drawing
    pad.setPointerCapture?.(e.pointerId);
    path = [];
    pointerId = e.pointerId;
    addAt(e.clientX, e.clientY);
    paint();
  });

  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointerId) return;
    for (const ev of e.getCoalescedEvents?.() ?? [e]) addAt(ev.clientX, ev.clientY);
    paint([e.clientX, e.clientY]);
  });

  pad.addEventListener('pointerup', (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    submit(true);
  });

  pad.addEventListener('pointercancel', (e) => { if (e.pointerId === pointerId) reset(); });
  pad.addEventListener('lostpointercapture', (e) => { if (e.pointerId === pointerId) reset(); });

  dots.forEach((d, i) => {
    d.addEventListener('click', (e) => {
      if (e.detail !== 0 || isBusy()) return; // pointer clicks are handled by the drag
      path = toggleDot(path, i);
      paint();
    });
  });
  clearBtn.addEventListener('click', () => { if (!isBusy()) reset(); });
  submitBtn.addEventListener('click', () => { if (!isBusy()) submit(false); });

  return root;
}
