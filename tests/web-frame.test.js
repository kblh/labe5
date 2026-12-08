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

const { formatIndex, frame } = await import('../public/app/ui/frame.js');

test('formatIndex pads to two digits', () => {
  assert.equal(formatIndex(1), '01');
  assert.equal(formatIndex(12), '12');
});

test('frame wraps the child and appends the extra class', () => {
  const child = makeEl('p');
  const f = frame(child, 'toolbar');
  assert.equal(f.className, 'frame toolbar');
  assert.deepEqual(f.children, [child]);
  assert.equal(frame(child).className, 'frame');
});
