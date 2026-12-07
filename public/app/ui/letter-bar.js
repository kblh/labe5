// Letter filter bar. Buttons are created once per letter and updated in place,
// so keyboard focus survives query changes.

/**
 * @param {{letters:{letter:string}[], onToggle:(letter:string, wasActive:boolean)=>void}} opts
 * @returns {{el:HTMLElement, update:(letters:{letter:string,active:boolean,available:boolean}[])=>void}}
 */
export function createLetterBar({ letters, onToggle }) {
  const el = document.createElement('div');
  el.className = 'letter-bar';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Filtr podle písmene');
  const buttons = new Map();
  const frag = document.createDocumentFragment();
  for (const { letter } of letters) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'letter-btn';
    b.textContent = letter;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      if (b.getAttribute('aria-disabled') === 'true') return;
      onToggle(letter, b.getAttribute('aria-pressed') === 'true');
    });
    buttons.set(letter, b);
    frag.append(b);
  }
  el.append(frag);

  function update(state) {
    for (const { letter, active, available } of state) {
      const b = buttons.get(letter);
      if (!b) continue;
      b.setAttribute('aria-pressed', String(active));
      // The active letter stays usable so it can always be cleared.
      if (available || active) b.removeAttribute('aria-disabled');
      else b.setAttribute('aria-disabled', 'true');
    }
  }
  return { el, update };
}
