import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

function makeEl(tag) {
  const attrs = {};
  return {
    tag, className: '', textContent: '', children: [],
    append(...c) { this.children.push(...c); },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] ?? null; },
  };
}
globalThis.document = { createElement: makeEl };

const { formatIndex, sectionLabel, frame } = await import('../public/app/ui/frame.js');

test('formatIndex pads to two digits', () => {
  assert.equal(formatIndex(1), '01');
  assert.equal(formatIndex(12), '12');
});

test('sectionLabel(2, text) has num, text and rule, and is decorative', () => {
  const l = sectionLabel(2, 'Autoři');
  assert.equal(l.className, 'section-label');
  assert.equal(l.getAttribute('aria-hidden'), 'true');
  assert.deepEqual(l.children.map(c => c.className), ['section-label-num', 'section-label-text', 'section-label-rule']);
  assert.deepEqual(l.children.slice(0, 2).map(c => c.textContent), ['02', 'Autoři']);
});

test('sectionLabel(null, text) has no number', () => {
  const l = sectionLabel(null, 'Chyba');
  assert.deepEqual(l.children.map(c => c.className), ['section-label-text', 'section-label-rule']);
});

test('sectionLabel keeps markup in text literal (textContent)', () => {
  assert.equal(sectionLabel(1, '<b>x</b>').children[1].textContent, '<b>x</b>');
});

test('frame wraps the child and appends the extra class', () => {
  const child = makeEl('p');
  const f = frame(child, 'toolbar');
  assert.equal(f.className, 'frame toolbar');
  assert.deepEqual(f.children, [child]);
  assert.equal(frame(child).className, 'frame');
});
