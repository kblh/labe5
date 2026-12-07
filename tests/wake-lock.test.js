import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWakeLockController } from '../public/app/wake-lock.js';

// Fake navigator.wakeLock.request: each call returns a promise the test resolves/rejects by hand.
function fakeRequest() {
  const calls = [];
  const request = () => new Promise((resolve, reject) => {
    const listeners = {};
    const lock = {
      released: false,
      release() { lock.released = true; listeners.release?.(); return Promise.resolve(); },
      addEventListener(type, fn) { listeners[type] = fn; },
      systemRelease() { lock.released = true; listeners.release?.(); },
    };
    calls.push({ lock, resolve: () => resolve(lock), reject });
  });
  return { request, calls };
}
const flush = () => new Promise((r) => setImmediate(r));

test('enable acquires one lock; disable releases it', async () => {
  const f = fakeRequest();
  const c = createWakeLockController({ request: f.request });
  c.enable();
  assert.equal(f.calls.length, 1);
  f.calls[0].resolve();
  await flush();
  assert.equal(c.held, true);
  c.disable();
  assert.equal(c.held, false);
  assert.equal(f.calls[0].lock.released, true);
});

test('rapid on -> off -> on while pending: one request, exactly one lock held', async () => {
  const f = fakeRequest();
  const c = createWakeLockController({ request: f.request });
  c.enable();
  c.disable();
  c.enable();
  c.onVisible(); // a visibilitychange during the pending request must not double-request
  assert.equal(f.calls.length, 1);
  f.calls[0].resolve();
  await flush();
  assert.equal(c.held, true);
  assert.equal(c.wanted, true);
  assert.equal(f.calls[0].lock.released, false);
});

test('on -> off while pending: the late lock is released immediately', async () => {
  const f = fakeRequest();
  const c = createWakeLockController({ request: f.request });
  c.enable();
  c.disable();
  f.calls[0].resolve();
  await flush();
  assert.equal(c.held, false);
  assert.equal(f.calls[0].lock.released, true);
});

test('on -> off -> on after resolve: old lock released, only the new one held', async () => {
  const f = fakeRequest();
  const c = createWakeLockController({ request: f.request });
  c.enable();
  f.calls[0].resolve();
  await flush();
  c.disable();
  c.enable();
  assert.equal(f.calls.length, 2);
  f.calls[1].resolve();
  await flush();
  assert.equal(f.calls[0].lock.released, true);
  assert.equal(f.calls[1].lock.released, false);
  assert.equal(c.held, true);
});

test('resolve after destroy: lock released, nothing held', async () => {
  const f = fakeRequest();
  const c = createWakeLockController({ request: f.request });
  c.enable();
  c.destroy();
  f.calls[0].resolve();
  await flush();
  assert.equal(f.calls[0].lock.released, true);
  assert.equal(c.held, false);
  c.enable();
  assert.equal(f.calls.length, 1, 'no requests after destroy');
});

test('destroy releases a held lock', async () => {
  const f = fakeRequest();
  const c = createWakeLockController({ request: f.request });
  c.enable();
  f.calls[0].resolve();
  await flush();
  c.destroy();
  assert.equal(f.calls[0].lock.released, true);
});

test('request rejection resets the toggle and reports it; no throw', async () => {
  const f = fakeRequest();
  const changes = [];
  const c = createWakeLockController({ request: f.request, onChange: (w) => changes.push(w) });
  const p = c.enable();
  f.calls[0].reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
  await assert.doesNotReject(p);
  assert.equal(c.wanted, false);
  assert.equal(c.held, false);
  assert.deepEqual(changes, [false]);
});

test('rejection after destroy is silent', async () => {
  const f = fakeRequest();
  const changes = [];
  const c = createWakeLockController({ request: f.request, onChange: (w) => changes.push(w) });
  const p = c.enable();
  c.destroy();
  f.calls[0].reject(new Error('x'));
  await p;
  assert.deepEqual(changes, []);
});

test('system release on page hide; onVisible re-acquires while still wanted', async () => {
  const f = fakeRequest();
  let visible = true;
  const c = createWakeLockController({ request: f.request, isVisible: () => visible });
  c.enable();
  f.calls[0].resolve();
  await flush();
  visible = false;
  f.calls[0].lock.systemRelease();
  assert.equal(c.held, false);
  c.onVisible(); // still hidden: no request
  assert.equal(f.calls.length, 1);
  visible = true;
  c.onVisible();
  assert.equal(f.calls.length, 2);
  f.calls[1].resolve();
  await flush();
  assert.equal(c.held, true);
  c.disable();
  c.onVisible();
  assert.equal(f.calls.length, 2, 'not re-acquired once disabled');
});
