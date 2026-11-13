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
