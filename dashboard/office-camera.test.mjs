import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOOR, ROOM_ORDER, buildRooms } from './public/office/office-layout.js';
import {
  ZOOM_MIN, ZOOM_MAX, PITCH_DEFAULT, PITCH_MIN, PITCH_MAX, TARGET_Y, PAN_MARGIN,
  normQuarter, yawForQuarter, viewDir, screenAxes, frustumHalf, clampZoom, clampPitch, clampTarget,
  panByPixels, panByKeys, zoomAtCursor, frameRoom, visibleFootprint, angleDelta, ease, wallStands, platePose,
  roomForKey, parseSavedView, serializeView,
} from './public/office/office-camera.js';

const rooms = buildRooms();
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const W = 1600, H = 900;

/** Independent check: where a world point lands in NDC for an orthographic camera at this state. */
function project(p, { target, zoom, yaw, pitch = PITCH_DEFAULT, width, height }) {
  const { right, up } = screenAxes(yaw, pitch);
  const { halfW, halfH } = frustumHalf(width, height);
  const d = { x: p.x - target.x, y: p.y - target.y, z: p.z - target.z };
  return { x: (dot(d, right) * zoom) / halfW, y: (dot(d, up) * zoom) / halfH };
}

test('quarter turns snap to 45° + n·90° and wrap', () => {
  assert.equal(normQuarter(5), 1);
  assert.equal(normQuarter(-1), 3);
  assert.ok(near(yawForQuarter(0), Math.PI / 4));
  assert.ok(near(yawForQuarter(4), yawForQuarter(0)));
  assert.ok(near(yawForQuarter(2) - yawForQuarter(1), Math.PI / 2));
});

test('quarter 0 keeps the approved iso direction (1, 0.92, 1)', () => {
  const v = viewDir(yawForQuarter(0));
  const iso = { x: 1, y: 0.92, z: 1 };
  const n = Math.hypot(iso.x, iso.y, iso.z);
  assert.ok(near(v.x, iso.x / n) && near(v.y, iso.y / n) && near(v.z, iso.z / n));
});

test('screen axes are orthonormal and perpendicular to the view direction', () => {
  for (const q of [0, 1, 2, 3]) {
    for (const pitch of [PITCH_MIN, PITCH_DEFAULT, PITCH_MAX]) {
      const yaw = yawForQuarter(q);
      const { right, up } = screenAxes(yaw, pitch);
      const v = viewDir(yaw, pitch);
      assert.ok(near(dot(right, right), 1) && near(dot(up, up), 1));
      assert.ok(near(dot(right, up), 0) && near(dot(right, v), 0) && near(dot(up, v), 0));
      assert.ok(up.y > 0, 'screen up points skywards');
    }
  }
});

test('zoom and pitch clamp to their limits', () => {
  assert.equal(clampZoom(0.1), ZOOM_MIN);
  assert.equal(clampZoom(99), ZOOM_MAX);
  assert.equal(clampZoom(NaN), 1);
  assert.equal(clampPitch(0), PITCH_MIN);
  assert.equal(clampPitch(2), PITCH_MAX);
  assert.ok(PITCH_MIN < PITCH_DEFAULT && PITCH_DEFAULT < PITCH_MAX);
});

test('the target cannot leave the floor plate plus the margin, and stays at desk height', () => {
  assert.deepEqual(clampTarget({ x: -50, z: 99 }, FLOOR), { x: -PAN_MARGIN, y: TARGET_Y, z: FLOOR.d + PAN_MARGIN });
  assert.deepEqual(clampTarget({ x: 5, y: 7, z: 5 }, FLOOR), { x: 5, y: TARGET_Y, z: 5 });
});

test('dragging moves the floor with the pointer, from every quarter', () => {
  const p = { x: 10, y: TARGET_Y, z: 6 };
  for (const q of [0, 1, 2, 3]) {
    const s = { target: { x: 12, y: TARGET_Y, z: 8 }, zoom: 1.7, yaw: yawForQuarter(q), width: W, height: H };
    const before = project(p, s);
    const t = panByPixels(s, 120, -45);
    assert.ok(near(t.y, TARGET_Y), 'pan keeps the target height');
    const after = project(p, { ...s, target: t });
    // Pixels are square, so a 120 px drag right and a 45 px drag up move the point by that many pixels in NDC.
    assert.ok(near(after.x - before.x, (120 / W) * 2, 1e-9), `q${q}: x follows the pointer`);
    assert.ok(near(after.y - before.y, (45 / H) * 2, 1e-9), `q${q}: y follows the pointer`);
  }
});

test('keyboard pan moves the view in screen directions, slower when zoomed in', () => {
  const s = { target: { x: 12, y: TARGET_Y, z: 8 }, zoom: 1, yaw: yawForQuarter(0) };
  const right = panByKeys(s, 1, 0, 1);
  assert.ok(right.x > 12 && right.z < 8, 'right moves along +x, -z at quarter 0');
  const up = panByKeys(s, 0, 1, 1);
  assert.ok(up.x < 12 && up.z < 8, 'up moves towards the back walls at quarter 0');
  const zoomed = panByKeys({ ...s, zoom: 4 }, 1, 0, 1);
  assert.ok(near(Math.hypot(zoomed.x - 12, zoomed.z - 8) * 4, Math.hypot(right.x - 12, right.z - 8)));
});

test('zooming at the cursor keeps the point under the cursor fixed', () => {
  for (const q of [0, 1, 2, 3]) {
    const s = { target: { x: 12, y: TARGET_Y, z: 8 }, zoom: 1.2, yaw: yawForQuarter(q), width: W, height: H };
    const ndc = { x: 0.6, y: -0.35 };
    const { halfW, halfH } = frustumHalf(W, H);
    const { right, up } = screenAxes(s.yaw);
    // The world point currently under the cursor, on the plane through the target.
    const a = (ndc.x * halfW) / s.zoom, b = (ndc.y * halfH) / s.zoom;
    const p = { x: s.target.x + right.x * a + up.x * b, y: s.target.y + right.y * a + up.y * b, z: s.target.z + right.z * a + up.z * b };
    const z = zoomAtCursor(s, 3, ndc);
    assert.equal(z.zoom, 3);
    const after = project(p, { ...s, target: z.target, zoom: z.zoom });
    assert.ok(near(after.x, ndc.x, 1e-9) && near(after.y, ndc.y, 1e-9), `q${q}: cursor point stays put`);
    assert.ok(near(z.target.y, TARGET_Y));
  }
});

test('zooming past a limit clamps and does not drift the target', () => {
  const s = { target: { x: 12, y: TARGET_Y, z: 8 }, zoom: ZOOM_MAX, yaw: yawForQuarter(0), width: W, height: H };
  const z = zoomAtCursor(s, ZOOM_MAX * 2, { x: 0.9, y: 0.9 });
  assert.equal(z.zoom, ZOOM_MAX);
  assert.ok(near(z.target.x, 12) && near(z.target.z, 8));
});

test('framing a room centres it and fits all of its floor on screen, from every quarter', () => {
  for (const id of ROOM_ORDER) {
    const r = rooms[id];
    for (const q of [0, 1, 2, 3]) {
      const s = { width: W, height: H };
      const f = frameRoom(r, s);
      assert.ok(f.zoom >= ZOOM_MIN && f.zoom <= ZOOM_MAX);
      assert.ok(f.zoom > 1.5, `${id} is closer than the overview`);
      const st = { target: f.target, zoom: f.zoom, yaw: yawForQuarter(q), width: W, height: H };
      for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]]) {
        const p = project({ x, y: 0, z }, st);
        assert.ok(Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, `${id} corner (${x}, ${z}) on screen at q${q}`);
      }
    }
  }
});

test('the visible footprint surrounds the target and shrinks when zooming in', () => {
  const s = { target: { x: 12, y: TARGET_Y, z: 8 }, zoom: 1, yaw: yawForQuarter(0), width: W, height: H };
  const area = (pts) => Math.abs(pts.reduce((a, p, i) => { const n = pts[(i + 1) % pts.length]; return a + p.x * n.z - n.x * p.z; }, 0)) / 2;
  const wide = visibleFootprint(s), close = visibleFootprint({ ...s, zoom: 2 });
  assert.equal(wide.length, 4);
  assert.ok(near(area(close) * 4, area(wide), 1e-6));
  const cx = wide.reduce((a, p) => a + p.x, 0) / 4;
  assert.ok(cx > 10 && cx < 14, 'centred near the target');
});

test('turning takes the short way round', () => {
  assert.ok(near(angleDelta(yawForQuarter(3), yawForQuarter(0) + 2 * Math.PI), Math.PI / 2));
  assert.ok(near(angleDelta(0.1, -0.1), -0.2));
});

test('easing approaches the goal and reduced motion snaps', () => {
  const v = ease(0, 10, 0.1);
  assert.ok(v > 0 && v < 10);
  assert.equal(ease(0, 10, 0.1, 6, true), 10);
  assert.ok(near(ease(0, 10, 100), 10));
});

test('the two outer walls facing the camera drop, the other two stand', () => {
  const walls = { back: { x: 0, z: -1 }, left: { x: -1, z: 0 }, front: { x: 0, z: 1 }, right: { x: 1, z: 0 } };
  const standing = (q) => Object.entries(walls).filter(([, n]) => wallStands(n, yawForQuarter(q))).map(([k]) => k).sort();
  assert.deepEqual(standing(0), ['back', 'left']);
  assert.deepEqual(standing(1), ['front', 'left']);
  assert.deepEqual(standing(2), ['front', 'right']);
  assert.deepEqual(standing(3), ['back', 'right']);
});

test('floor plates turn with the view and stay inside their room', () => {
  for (const id of ROOM_ORDER) {
    const r = rooms[id];
    const base = { x: r.cx, z: r.door === 'back' ? r.z1 - 0.62 : r.z0 + 0.62 };
    const Wp = 3.6, Hp = 0.9;
    for (const q of [0, 1, 2, 3]) {
      const p = platePose(r, base, Wp, Hp, q);
      assert.ok(near(p.rotY, q * (Math.PI / 2)));
      const along = q % 2 ? 'z' : 'x';
      const halfX = along === 'x' ? Wp / 2 : Hp / 2, halfZ = along === 'x' ? Hp / 2 : Math.min(Wp / 2, (r.z1 - r.z0) / 2);
      assert.ok(p.x - halfX >= r.x0 - 1e-9 && p.x + halfX <= r.x1 + 1e-9, `${id} q${q} x inside`);
      assert.ok(p.z - halfZ >= r.z0 - 1e-9 && p.z + halfZ <= r.z1 + 1e-9, `${id} q${q} z inside`);
    }
  }
  // Odd quarters lay the plate on the camera's side of the room.
  const r = rooms.refine, base = { x: r.cx, z: r.z1 - 0.62 };
  assert.ok(platePose(r, base, 3.6, 0.9, 1).x > r.cx);
  assert.ok(platePose(r, base, 3.6, 0.9, 3).x < r.cx);
});

test('number keys 1–8 map to rooms in floor-plan order', () => {
  assert.equal(roomForKey('1', ROOM_ORDER), 'library');
  assert.equal(roomForKey('8', ROOM_ORDER), 'lounge');
  assert.equal(roomForKey('9', ROOM_ORDER), null);
  assert.equal(roomForKey('0', ROOM_ORDER), null);
  assert.equal(roomForKey('q', ROOM_ORDER), null);
});

test('a saved view round-trips, and bad or hostile values are clamped or refused', () => {
  const s = serializeView({ target: { x: 3.14159, z: 9.876 }, zoom: 2.345, quarter: 5 });
  assert.deepEqual(JSON.parse(s), { x: 3.14, z: 9.88, zoom: 2.35, quarter: 1 });
  assert.deepEqual(parseSavedView(s, FLOOR), { target: { x: 3.14, y: TARGET_Y, z: 9.88 }, zoom: 2.35, quarter: 1 });
  const far = parseSavedView(JSON.stringify({ x: 1e9, z: -1e9, zoom: 1e9, quarter: 2 }), FLOOR);
  assert.deepEqual(far, { target: { x: FLOOR.w + PAN_MARGIN, y: TARGET_Y, z: -PAN_MARGIN }, zoom: ZOOM_MAX, quarter: 2 });
  assert.equal(parseSavedView(null, FLOOR), null);
  assert.equal(parseSavedView('{not json', FLOOR), null);
  assert.equal(parseSavedView(JSON.stringify({ x: '1', z: 2, zoom: 1, quarter: 0 }), FLOOR), null);
  assert.equal(parseSavedView(JSON.stringify({ x: 1, z: 2, zoom: 1 }), FLOOR), null);
});
