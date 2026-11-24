// Agent Office start, recovery and teardown rules (DASH-5 Phase 2). Pure: no Three.js import and no DOM
// lookups, so the tests drive them with fake renderers, canvases and timers. office-view.js applies them.

export const THREE_D_KEY = 'office-3d';

// The 3D view is on by default (DASH-5 D5). Only an explicit '0', written by the Off button, turns it off;
// ?officeDemo=1 and ?officeBench=1 always turn it on. Blocked storage leaves it on.
export function readThreeD(storage, { forced = false } = {}) {
  if (forced) return true;
  try { return storage?.getItem(THREE_D_KEY) !== '0'; } catch { return true; }
}

// A boot can fail on one import, one /api/office call, WebGL creation or the shader compile. Two short
// back-offs (0.4 s, 1.2 s) give a busy GPU or a slow disk time to recover before the error is shown.
export const BOOT_RETRY = Object.freeze({ attempts: 3, backoffMs: Object.freeze([400, 1200]) });

/**
 * Runs `boot()` until it resolves or `attempts` have failed. Between attempts it calls `cleanup()` (remove
 * a half-built renderer from the DOM) and waits `backoffMs[i]`. The last error is thrown, after cleanup,
 * so the caller shows it only when every try failed.
 */
export async function bootWithRetry({
  boot, cleanup = () => {}, onRetry = () => {}, wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  attempts = BOOT_RETRY.attempts, backoffMs = BOOT_RETRY.backoffMs,
}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await boot(attempt);
    } catch (err) {
      lastError = err;
      cleanup(err);
      if (attempt === attempts) break;
      onRetry(err, attempt);
      await wait(backoffMs[Math.min(attempt - 1, backoffMs.length - 1)] ?? 0);
    }
  }
  throw lastError;
}

/**
 * WebGL context loss on the Office canvas. A browser only restores a lost context when the lost event is
 * cancelled, so the handler does that first. `onRestored` runs when the context comes back (the caller
 * re-uploads what three.js cannot: the environment map, the shadow map). When it has not come back after
 * `giveUpMs`, `onGaveUp` runs once (the caller rebuilds the whole view). Returns `stop()` for teardown.
 */
export function watchContextLoss(canvas, {
  onLost = () => {}, onRestored = () => {}, onGaveUp = () => {}, giveUpMs = 5000,
  setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (id) => clearTimeout(id),
} = {}) {
  let timer = null, lost = false;
  const lostHandler = (event) => {
    event?.preventDefault?.();
    if (lost) return;
    lost = true;
    onLost();
    timer = setTimer(() => { timer = null; if (lost) { lost = false; onGaveUp(); } }, giveUpMs);
  };
  const restoredHandler = () => {
    if (!lost) return;
    lost = false;
    if (timer !== null) { clearTimer(timer); timer = null; }
    onRestored();
  };
  canvas.addEventListener('webglcontextlost', lostHandler);
  canvas.addEventListener('webglcontextrestored', restoredHandler);
  return {
    get lost() { return lost; },
    stop() {
      canvas.removeEventListener('webglcontextlost', lostHandler);
      canvas.removeEventListener('webglcontextrestored', restoredHandler);
      if (timer !== null) { clearTimer(timer); timer = null; }
      lost = false;
    },
  };
}

const disposeTextures = (material) => {
  for (const value of Object.values(material)) if (value && value.isTexture) value.dispose();
};

/**
 * Frees everything the Office holds on the GPU: geometries, materials and their textures, the
 * environment map, every light's shadow map, then the renderer and its canvas. Call it when the Office is
 * left for good (page unload, a failed boot, a context that never came back), never for the 3D Off button,
 * which keeps the scene for a fast resume. Safe to call twice.
 */
export function disposeScene({ renderer, scene, extras = [] }) {
  const seen = new Set();
  const free = (material) => { if (!material || seen.has(material)) return; seen.add(material); disposeTextures(material); material.dispose?.(); };
  scene?.traverse?.((obj) => {
    obj.geometry?.dispose?.();
    if (Array.isArray(obj.material)) obj.material.forEach(free); else free(obj.material);
    obj.shadow?.map?.dispose?.();
  });
  scene?.environment?.dispose?.();
  if (scene?.background?.isTexture) scene.background.dispose();
  for (const extra of extras) extra?.dispose?.();
  renderer?.dispose?.();
  renderer?.forceContextLoss?.();
  renderer?.domElement?.remove?.();
}
