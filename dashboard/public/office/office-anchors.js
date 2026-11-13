// Where a Brommie stands on screen, for overlays that point at it (DASH-2 Phase 4: the approval bubble).
//
// office-view.js registers a locator once the scene is up; chat panels ask it each frame. A Brommie is
// keyed by its agent id, which for a chat is its Claude session id (spike-notes.md, telemetry). Before
// the Office boots, or for a session with no Brommie yet, `locate` returns null and the caller falls
// back to its own anchor.

let locator = null;

/** `fn(id)` returns { x, y } in client pixels for the top of that Brommie's head, or null. */
export function setLocator(fn) {
  locator = typeof fn === 'function' ? fn : null;
}

export function locate(id) {
  if (!locator || !id) return null;
  try {
    return locator(id);
  } catch {
    return null;
  }
}

// What the chat panels cover (DASH-2 Phase 5), so a followed Brommie stands where you can see it.
// chat-panels.js registers a function that returns the open panels as { left, width } in client pixels.

let cover = null;

export function setCover(fn) {
  cover = typeof fn === 'function' ? fn : null;
}

export function coverRects() {
  if (!cover) return [];
  try {
    const list = cover();
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/**
 * The horizontal centre of the widest strip of a `width`-pixel canvas that no rect covers, in canvas
 * pixels. `rects` are { x, w } in the same pixels. Null when nothing covers the canvas, or when the
 * widest strip is narrower than `min` (then the camera keeps the Brommie in the middle).
 */
export function freeCentreX(width, rects, min = 200) {
  const spans = (Array.isArray(rects) ? rects : [])
    .map((r) => [Math.max(0, r.x), Math.min(width, r.x + r.w)])
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0]);
  if (!spans.length) return null;
  let best = { x: 0, w: 0 };
  let at = 0;
  for (const [a, b] of spans) {
    if (a - at > best.w) best = { x: at, w: a - at };
    at = Math.max(at, b);
  }
  if (width - at > best.w) best = { x: at, w: width - at };
  return best.w >= min ? best.x + best.w / 2 : null;
}
