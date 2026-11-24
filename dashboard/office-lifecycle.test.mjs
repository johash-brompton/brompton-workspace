import assert from 'node:assert/strict';
import test from 'node:test';
import { BOOT_RETRY, THREE_D_KEY, bootWithRetry, disposeScene, readThreeD, watchContextLoss } from './public/office/office-lifecycle.js';

// ---------- 3D on by default (DASH-5 D5) ----------

const store = (value) => ({ getItem: (key) => (key === THREE_D_KEY ? value : 'x') });

test('the 3D view is on unless the developer pressed Off', () => {
  assert.equal(readThreeD(store(null)), true, 'nothing stored: on');
  assert.equal(readThreeD(store('1')), true);
  assert.equal(readThreeD(store('0')), false, 'an explicit Off is kept');
  assert.equal(readThreeD(store('')), true, 'only the exact "0" means off');
});

test('blocked storage and the demo or bench pages leave the 3D view on', () => {
  assert.equal(readThreeD({ getItem() { throw new Error('blocked'); } }), true);
  assert.equal(readThreeD(undefined), true);
  assert.equal(readThreeD(store('0'), { forced: true }), true, '?officeDemo=1 and ?officeBench=1 win over a stored Off');
});

// ---------- Boot retry ----------

const instantWait = () => { const waits = []; return { waits, wait: async (ms) => { waits.push(ms); } }; };

test('a boot that works first time runs once and never cleans up', async () => {
  let calls = 0, cleaned = 0;
  const { wait, waits } = instantWait();
  const out = await bootWithRetry({ boot: async () => { calls += 1; return 'office'; }, cleanup: () => { cleaned += 1; }, wait });
  assert.equal(out, 'office');
  assert.equal(calls, 1);
  assert.equal(cleaned, 0);
  assert.deepEqual(waits, []);
});

test('a boot that fails twice and then works returns the office, cleaning up and backing off between tries', async () => {
  const { wait, waits } = instantWait();
  const seen = [];
  const cleaned = [];
  const out = await bootWithRetry({
    boot: async (attempt) => { seen.push(attempt); if (attempt < 3) throw new Error(`fail ${attempt}`); return 'office'; },
    cleanup: (err) => cleaned.push(err.message),
    onRetry: (err, attempt) => seen.push(`retry after ${attempt}: ${err.message}`),
    wait,
  });
  assert.equal(out, 'office');
  assert.deepEqual(seen, [1, 'retry after 1: fail 1', 2, 'retry after 2: fail 2', 3]);
  assert.deepEqual(cleaned, ['fail 1', 'fail 2'], 'the half-built renderer is removed after each failure');
  assert.deepEqual(waits, [400, 1200], 'short back-off: 0.4 s then 1.2 s');
});

test('a boot that fails every time throws the last error only after all tries, with the cleanup done', async () => {
  const { wait, waits } = instantWait();
  let calls = 0, cleaned = 0;
  await assert.rejects(
    bootWithRetry({ boot: async () => { calls += 1; throw new Error(`gl ${calls}`); }, cleanup: () => { cleaned += 1; }, wait }),
    { message: `gl ${BOOT_RETRY.attempts}` },
  );
  assert.equal(calls, BOOT_RETRY.attempts);
  assert.equal(cleaned, BOOT_RETRY.attempts, 'the last failure is cleaned up too');
  assert.equal(waits.length, BOOT_RETRY.attempts - 1, 'no wait after the last try');
});

// ---------- Context loss ----------

function fakeCanvas() {
  const handlers = new Map();
  return {
    handlers,
    addEventListener(type, fn) { handlers.set(type, fn); },
    removeEventListener(type, fn) { if (handlers.get(type) === fn) handlers.delete(type); },
    fire(type) { const e = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } }; handlers.get(type)?.(e); return e; },
  };
}
function fakeTimers() {
  let next = 1; const pending = new Map();
  return { pending, setTimer: (fn, ms) => { pending.set(next, { fn, ms }); return next++; }, clearTimer: (id) => pending.delete(id), runAll() { for (const [id, t] of [...pending]) { pending.delete(id); t.fn(); } } };
}

test('a lost context is cancelled so the browser may restore it, and the view pauses', () => {
  const canvas = fakeCanvas(), timers = fakeTimers(), log = [];
  const watch = watchContextLoss(canvas, { onLost: () => log.push('lost'), onRestored: () => log.push('restored'), ...timers });
  const event = canvas.fire('webglcontextlost');
  assert.equal(event.defaultPrevented, true, 'without preventDefault the browser never restores the context');
  assert.deepEqual(log, ['lost']);
  assert.equal(watch.lost, true);
  assert.equal([...timers.pending.values()][0].ms, 5000, 'gives the browser 5 s to restore it');
});

test('a restored context rebuilds the scene once and cancels the give-up timer', () => {
  const canvas = fakeCanvas(), timers = fakeTimers(), log = [];
  const watch = watchContextLoss(canvas, { onLost: () => log.push('lost'), onRestored: () => log.push('restored'), onGaveUp: () => log.push('gave up'), ...timers });
  canvas.fire('webglcontextlost');
  canvas.fire('webglcontextrestored');
  assert.deepEqual(log, ['lost', 'restored']);
  assert.equal(watch.lost, false);
  assert.equal(timers.pending.size, 0);
  timers.runAll();
  assert.deepEqual(log, ['lost', 'restored'], 'no give-up after a restore');
  canvas.fire('webglcontextrestored');
  assert.deepEqual(log, ['lost', 'restored'], 'a restore with nothing lost does nothing');
});

test('a context that never comes back triggers one full rebuild', () => {
  const canvas = fakeCanvas(), timers = fakeTimers(), log = [];
  watchContextLoss(canvas, { onLost: () => log.push('lost'), onRestored: () => log.push('restored'), onGaveUp: () => log.push('gave up'), ...timers });
  canvas.fire('webglcontextlost');
  canvas.fire('webglcontextlost');
  assert.equal(timers.pending.size, 1, 'a second lost event does not start a second timer');
  timers.runAll();
  assert.deepEqual(log, ['lost', 'gave up']);
  canvas.fire('webglcontextrestored');
  assert.deepEqual(log, ['lost', 'gave up'], 'a late restore after the rebuild started is ignored');
});

test('stop() unbinds the listeners and the timer', () => {
  const canvas = fakeCanvas(), timers = fakeTimers(), log = [];
  const watch = watchContextLoss(canvas, { onLost: () => log.push('lost'), onGaveUp: () => log.push('gave up'), ...timers });
  canvas.fire('webglcontextlost');
  watch.stop();
  assert.equal(canvas.handlers.size, 0);
  assert.equal(timers.pending.size, 0);
  timers.runAll();
  assert.deepEqual(log, ['lost']);
});

// ---------- Dispose ----------

const disposable = (log, name, extra = {}) => ({ ...extra, dispose() { log.push(name); } });
const texture = (log, name) => disposable(log, name, { isTexture: true });

test('disposeScene frees geometry, material textures, environment, shadow maps, renderer and canvas once each', () => {
  const log = [];
  const shared = disposable(log, 'material:shared', { map: texture(log, 'texture:map'), roughnessMap: texture(log, 'texture:rough'), color: { r: 1 } });
  const mesh = (name, material) => ({ geometry: disposable(log, `geometry:${name}`), material });
  const light = { shadow: { map: disposable(log, 'shadow-map') } };
  const objects = [mesh('a', shared), mesh('b', shared), mesh('c', [disposable(log, 'material:c1'), disposable(log, 'material:c2')]), light];
  const scene = {
    environment: texture(log, 'environment'), background: texture(log, 'background'),
    traverse(fn) { objects.forEach(fn); },
  };
  const removed = [];
  const renderer = { dispose: () => log.push('renderer'), forceContextLoss: () => log.push('context-loss'), domElement: { remove: () => removed.push('canvas') } };
  disposeScene({ renderer, scene, extras: [disposable(log, 'extra')] });
  for (const name of ['geometry:a', 'geometry:b', 'geometry:c', 'material:shared', 'texture:map', 'texture:rough', 'material:c1', 'material:c2', 'shadow-map', 'environment', 'background', 'extra', 'renderer', 'context-loss']) {
    assert.equal(log.filter((l) => l === name).length, 1, `${name} disposed exactly once`);
  }
  assert.deepEqual(removed, ['canvas']);
  assert.ok(log.indexOf('renderer') < log.indexOf('context-loss'), 'the renderer is disposed before its context is released');
});

test('disposeScene copes with a half-built office (no scene, no renderer, a colour background)', () => {
  disposeScene({ renderer: undefined, scene: undefined });
  const log = [];
  disposeScene({ renderer: { dispose: () => log.push('renderer'), domElement: { remove: () => log.push('canvas') } }, scene: { background: { r: 0 }, traverse() {} } });
  assert.deepEqual(log, ['renderer', 'canvas']);
});
