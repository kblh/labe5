import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDebouncer, shouldApplyDraft } from '../public/app/debounce.js';

function fakeTimers() {
  let next = 1;
  const pending = new Map();
  return {
    setTimeout: fn => { pending.set(next, fn); return next++; },
    clearTimeout: id => { pending.delete(id); },
    flush: () => { for (const [id, fn] of [...pending]) { pending.delete(id); fn(); } },
    size: () => pending.size,
  };
}

test('fires once after the delay, coalescing repeated schedules', () => {
  const t = fakeTimers();
  let n = 0;
  const d = createDebouncer(150, () => n++, t);
  d.schedule(); d.schedule(); d.schedule();
  assert.equal(t.size(), 1);
  t.flush();
  assert.equal(n, 1);
  t.flush();
  assert.equal(n, 1);
});

test('cancel (as update() does for a different q) prevents the callback', () => {
  const t = fakeTimers();
  let n = 0;
  const d = createDebouncer(150, () => n++, t);
  d.schedule();
  d.cancel();
  t.flush();
  assert.equal(n, 0);
  d.cancel(); // idempotent
});

test('shouldApplyDraft: only when connected and route is home', () => {
  assert.equal(shouldApplyDraft({ connected: true, hash: '#/?q=a' }), true);
  assert.equal(shouldApplyDraft({ connected: true, hash: '' }), true);
  assert.equal(shouldApplyDraft({ connected: false, hash: '#/' }), false);
  assert.equal(shouldApplyDraft({ connected: true, hash: '#/songs/x' }), false);
  assert.equal(shouldApplyDraft({ connected: true, hash: '#/authors' }), false);
});

test('guarded callback does nothing when view left, fires once when normal', () => {
  const t = fakeTimers();
  let applied = 0;
  const state = { connected: true, hash: '#/' };
  const d = createDebouncer(150, () => { if (shouldApplyDraft(state)) applied++; }, t);
  d.schedule(); state.hash = '#/songs/x'; t.flush();
  assert.equal(applied, 0);
  d.schedule(); state.hash = '#/'; state.connected = false; t.flush();
  assert.equal(applied, 0);
  d.schedule(); state.connected = true; t.flush();
  assert.equal(applied, 1);
});
