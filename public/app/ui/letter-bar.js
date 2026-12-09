// Letter filter laid out like a (Czech QWERTZ) keyboard. Buttons are created once and updated in place.
export const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Z', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Y', 'X', 'C', 'V', 'B', 'N', 'M'],
  ['Č', 'Š', 'Ž', 'Ř', 'Ď', 'Ť', 'Ň', 'Ch', '#'],
];

/**
 * @param {{rows?:string[][], onToggle:(letter:string, wasActive:boolean)=>void}} opts
 * @returns {{el:HTMLElement, update:(letters:{letter:string,active:boolean,available:boolean}[])=>void}}
 */
export function createLetterBar({ rows = KEYBOARD_ROWS, onToggle }) {
  const el = document.createElement('div');
  el.className = 'letter-bar';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Filtr podle písmene');
  const buttons = new Map();
  for (const row of rows) {
    const r = document.createElement('div');
    r.className = 'letter-row';
    for (const letter of row) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'letter-btn';
      b.textContent = letter;
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-disabled', 'true');
      b.addEventListener('click', () => {
        if (b.getAttribute('aria-disabled') === 'true') return;
        onToggle(letter, b.getAttribute('aria-pressed') === 'true');
      });
      buttons.set(letter, b);
      r.append(b);
    }
    el.append(r);
  }

  function update(state) {
    const known = new Map(state.map(s => [s.letter, s]));
    for (const [letter, b] of buttons) {
      const s = known.get(letter);
      const active = Boolean(s?.active);
      b.setAttribute('aria-pressed', String(active));
      // The active letter stays usable so it can always be cleared; letters without songs are inert.
      if (s && (s.available || active)) b.removeAttribute('aria-disabled');
      else b.setAttribute('aria-disabled', 'true');
    }
  }
  return { el, update };
}
