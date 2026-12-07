import { sectionLabel } from '../ui/frame.js';

// View contract: (container: HTMLElement, ctx: {store, route}) => string | void  (returns document title part)
export function renderNotFound(container) {
  container.replaceChildren();
  const h = document.createElement('h1');
  h.textContent = 'Stránka nenalezena';
  const p = document.createElement('p');
  p.className = 'muted';
  p.append('Tato adresa neexistuje. ');
  const a = document.createElement('a');
  a.href = '#/';
  a.textContent = 'Zpět na seznam písní';
  p.append(a);
  container.append(sectionLabel(null, 'Chyba 404'), h, p);
  return 'Nenalezeno';
}
