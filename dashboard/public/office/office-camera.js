// Agent Office camera maths (DASH-1 Phase 2). Pure functions on plain {x, y, z} objects: no Three.js, no DOM,
// so node tests can import them. The camera is orthographic and always looks at `target` from the direction
// given by `yaw` (around the vertical axis) and `pitch` (elevation above the floor).

export const ZOOM_MIN = 0.7;
export const ZOOM_MAX = 5;
export const ZOOM_STEP = 1.25; // one wheel notch, key press or button click
export const PITCH_DEFAULT = Math.atan2(0.92, Math.SQRT2); // the approved mockup's elevation, about 33°
export const PITCH_MIN = (25 * Math.PI) / 180;
export const PITCH_MAX = (50 * Math.PI) / 180;
export const TARGET_Y = 0.9; // the camera looks at desk height, not the floor
export const PAN_MARGIN = 2; // metres the target may leave the floor plate by
const FIT_HALF_W = 17.5; // half the visible width at zoom 1 on a wide stage (matches the Phase 1 framing)
const FIT_HALF_H = 10.5; // minimum half height at zoom 1, for tall stages

/** Quarter turns are 0..3. Quarter 0 is the approved view: camera at the front-right corner, looking at the back walls. */
export const normQuarter = (q) => ((Math.round(q) % 4) + 4) % 4;
export const yawForQuarter = (q) => Math.PI / 4 + normQuarter(q) * (Math.PI / 2);

/** Unit vector from the target towards the camera. */
export function viewDir(yaw, pitch = PITCH_DEFAULT) {
  const c = Math.cos(pitch);
  return { x: Math.sin(yaw) * c, y: Math.sin(pitch), z: Math.cos(yaw) * c };
}

/** Screen-right and screen-up axes in world space for a camera looking along -viewDir. */
export function screenAxes(yaw, pitch = PITCH_DEFAULT) {
  const right = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const s = Math.sin(pitch), c = Math.cos(pitch);
  const up = { x: -Math.sin(yaw) * s, y: c, z: -Math.cos(yaw) * s };
  return { right, up };
}

/** Orthographic half extents at zoom 1 for a stage of w × h pixels. */
export function frustumHalf(w, h) {
  const aspect = Math.max(1, w) / Math.max(1, h);
  let halfW = FIT_HALF_W, halfH = FIT_HALF_W / aspect;
  if (halfH < FIT_HALF_H) { halfH = FIT_HALF_H; halfW = halfH * aspect; }
  return { halfW, halfH };
}

export const clampZoom = (z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number.isFinite(z) ? z : 1));
export const clampPitch = (p) => Math.min(PITCH_MAX, Math.max(PITCH_MIN, Number.isFinite(p) ? p : PITCH_DEFAULT));

/** Keeps the target over the floor plate plus `margin`, at desk height. */
export function clampTarget(t, floor, margin = PAN_MARGIN) {
  return {
    x: Math.min(floor.w + margin, Math.max(-margin, t.x)),
    y: TARGET_Y,
    z: Math.min(floor.d + margin, Math.max(-margin, t.z)),
  };
}

/**
 * Turns a screen-plane offset into a move of the target that stays at the same height. Sliding along the view
 * direction does not change an orthographic image, so the move looks identical on screen.
 */
function screenToGround(a, b, yaw, pitch) {
  const { right, up } = screenAxes(yaw, pitch);
  const d = { x: right.x * a + up.x * b, y: right.y * a + up.y * b, z: right.z * a + up.z * b };
  const v = viewDir(yaw, pitch);
  const k = d.y / v.y;
  return { x: d.x - v.x * k, z: d.z - v.z * k };
}

/** Target after dragging the scene by (dx, dy) pixels: the floor follows the pointer. */
export function panByPixels({ target, zoom, yaw, pitch = PITCH_DEFAULT, width, height }, dx, dy) {
  const { halfW } = frustumHalf(width, height);
  const perPx = (2 * halfW) / zoom / Math.max(1, width);
  const m = screenToGround(-dx * perPx, dy * perPx, yaw, pitch);
  return { x: target.x + m.x, y: target.y, z: target.z + m.z };
}

/** Target after a keyboard pan of (sx, sy) screen units (right, up), each worth `metres` at zoom 1. */
export function panByKeys({ target, zoom, yaw, pitch = PITCH_DEFAULT }, sx, sy, metres) {
  const m = screenToGround((sx * metres) / zoom, (sy * metres) / zoom, yaw, pitch);
  return { x: target.x + m.x, y: target.y, z: target.z + m.z };
}

/**
 * Zoom about a point on screen so the world point under the cursor stays put. `ndc` is the cursor in
 * normalised device coordinates (-1..1, y up). Returns the new target and the clamped zoom.
 */
export function zoomAtCursor({ target, zoom, yaw, pitch = PITCH_DEFAULT, width, height }, newZoom, ndc) {
  const z1 = clampZoom(newZoom);
  const { halfW, halfH } = frustumHalf(width, height);
  const f = 1 / zoom - 1 / z1;
  const m = screenToGround(ndc.x * halfW * f, ndc.y * halfH * f, yaw, pitch);
  return { target: { x: target.x + m.x, y: target.y, z: target.z + m.z }, zoom: z1 };
}

/** The four floor corners (y = 0) of what the camera sees, for the mini floor plan. */
export function visibleFootprint({ target, zoom, yaw, pitch = PITCH_DEFAULT, width, height }) {
  const { halfW, halfH } = frustumHalf(width, height);
  const v = viewDir(yaw, pitch);
  const drop = target.y / v.y; // slide from desk height down to the floor along the view direction
  return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sy]) => {
    const m = screenToGround((sx * halfW) / zoom, (sy * halfH) / zoom, yaw, pitch);
    return { x: target.x + m.x - v.x * drop, z: target.z + m.z - v.z * drop };
  });
}

/** Target and zoom that frame one room with some breathing space, from any quarter turn. */
export function frameRoom(room, { width, height, pitch = PITCH_DEFAULT }, roomHeight = 2.6) {
  const { halfW, halfH } = frustumHalf(width, height);
  const w = room.x1 - room.x0, d = room.z1 - room.z0;
  const extX = (w + d) * Math.SQRT1_2; // a rectangle seen at 45° spans (w + d)/√2 across the screen
  const extY = extX * Math.sin(pitch) + roomHeight * Math.cos(pitch);
  const zoom = clampZoom(Math.min((2 * halfW) / (extX * 1.3), (2 * halfH) / (extY * 1.3)));
  return { target: { x: (room.x0 + room.x1) / 2, y: TARGET_Y, z: (room.z0 + room.z1) / 2 }, zoom };
}

/** Shortest signed angle from a to b, in (-π, π]. */
export function angleDelta(a, b) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

/** Frame-rate independent easing towards a goal; reduced motion snaps. */
export function ease(current, goal, dt, rate = 6, reduced = false) {
  if (reduced) return goal;
  return current + (goal - current) * (1 - Math.exp(-rate * dt));
}

/**
 * Whether an outer wall stays up. A wall stands when its outward normal points away from the camera, so the
 * two walls nearest the viewer drop and the cutaway works from every side.
 */
export function wallStands(normal, yaw) {
  return normal.x * Math.sin(yaw) + normal.z * Math.cos(yaw) < 0;
}

/**
 * Where a room's floor name plate sits for a quarter turn, so its text reads upright from the camera.
 * `base` is the quarter-0 position; odd quarters lay the plate along the room's camera-side x edge.
 */
export function platePose(room, base, W, H, quarter) {
  const q = normQuarter(quarter);
  const rotY = q * (Math.PI / 2); // yaw grows anticlockwise seen from above, so the plate turns with it
  if (q % 2 === 0) return { x: base.x, z: base.z, rotY };
  const x = q === 1 ? room.x1 - H / 2 - 0.25 : room.x0 + H / 2 + 0.25;
  const half = Math.min(W / 2 + 0.15, (room.z1 - room.z0) / 2);
  const z = Math.min(room.z1 - half, Math.max(room.z0 + half, (room.z0 + room.z1) / 2));
  return { x, z, rotY };
}

/** Number key → room id, following the floor plan order (back row left to right, then front row). */
export function roomForKey(key, order) {
  const n = Number(key);
  return Number.isInteger(n) && n >= 1 && n <= order.length ? order[n - 1] : null;
}

/** Parses a saved camera view; returns null when it is missing or malformed. */
export function parseSavedView(raw, floor) {
  let v;
  try { v = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return null; }
  if (!v || typeof v !== 'object') return null;
  const { x, z, zoom, quarter } = v;
  if (![x, z, zoom, quarter].every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  const t = clampTarget({ x, z }, floor);
  return { target: t, zoom: clampZoom(zoom), quarter: normQuarter(quarter) };
}

export function serializeView({ target, zoom, quarter }) {
  const r = (n) => Math.round(n * 100) / 100;
  return JSON.stringify({ x: r(target.x), z: r(target.z), zoom: r(zoom), quarter: normQuarter(quarter) });
}
