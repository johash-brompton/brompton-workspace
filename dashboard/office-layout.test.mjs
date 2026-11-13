import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOOR, CORRIDOR, DOOR_HALF, ROLES, buildRooms, routePoints, inRect, rectsOverlap, ROOM_ORDER } from './public/office/office-layout.js';

const rooms = buildRooms();
const list = Object.values(rooms);
const corridor = { x0: CORRIDOR.x0, x1: CORRIDOR.x1, z0: CORRIDOR.z0, z1: CORRIDOR.z1 };
const EPS = 1e-9;

test('there are eight rooms, each with a known role, inside the floor plate', () => {
  assert.equal(list.length, 8);
  assert.deepEqual(ROOM_ORDER, Object.keys(rooms));
  for (const r of list) {
    assert.ok(ROLES[r.role], `${r.id} has role ${r.role}`);
    assert.ok(r.x0 >= 0 && r.x1 <= FLOOR.w && r.z0 >= 0 && r.z1 <= FLOOR.d, `${r.id} sits on the floor plate`);
    assert.ok(!rectsOverlap(r, corridor), `${r.id} stays out of the corridor`);
  }
});

test('no two rooms overlap', () => {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      assert.ok(!rectsOverlap(list[i], list[j]), `${list[i].id} and ${list[j].id} overlap`);
    }
  }
});

test('every room has a door on the corridor, inside its own wall', () => {
  for (const r of list) {
    assert.ok(r.doorZ === CORRIDOR.z0 || r.doorZ === CORRIDOR.z1, `${r.id} door is on the corridor`);
    assert.equal(r.doorZ, r.door === 'back' ? r.z1 : r.z0, `${r.id} door is on its corridor-side wall`);
    assert.ok(r.doorX - DOOR_HALF >= r.x0 && r.doorX + DOOR_HALF <= r.x1, `${r.id} door gap fits in its wall`);
    assert.ok(inRect(r, r.inside, 0.1), `${r.id} entry point is inside the room`);
  }
});

test('every work spot sits inside its room', () => {
  for (const r of list) {
    assert.ok(inRect(r, r.spot, 0.2), `${r.id} spot`);
    if (r.glassSpot) assert.ok(inRect(r, r.glassSpot, 0.2), `${r.id} glass spot`);
  }
});

// A point is allowed if it lies in the corridor or in one of the two rooms of the route.
function allowed(p, from, to) {
  return inRect(corridor, p) || (from && inRect(from, p)) || (to && inRect(to, p));
}
// Crossing a corridor wall line is allowed only through a door gap of the room on that side.
function crossesThroughDoor(a, b, from, to) {
  for (const zLine of [CORRIDOR.z0, CORRIDOR.z1]) {
    if ((a.z - zLine) * (b.z - zLine) >= 0 && !(a.z === zLine || b.z === zLine)) continue;
    if (a.z === b.z) continue; // running along the line, not through it
    const t = (zLine - a.z) / (b.z - a.z);
    if (t < -EPS || t > 1 + EPS) continue;
    const x = a.x + (b.x - a.x) * t;
    const door = [from, to].find((r) => r && r.doorZ === zLine && Math.abs(x - r.doorX) <= DOOR_HALF + EPS);
    if (!door) return false;
  }
  return true;
}

test('every route between two rooms stays on the corridor or inside those two rooms', () => {
  for (const lane of [0, -0.45, 0.45]) {
    for (const from of list) {
      for (const to of list) {
        if (from === to) continue;
        for (const end of [to.spot, to.glassSpot].filter(Boolean)) {
          const pts = [{ ...from.spot }, ...routePoints(from, to, end, lane)];
          for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i];
            for (let k = 0; k <= 20; k++) {
              const p = { x: a.x + ((b.x - a.x) * k) / 20, z: a.z + ((b.z - a.z) * k) / 20 };
              assert.ok(allowed(p, from, to), `${from.id}→${to.id} lane ${lane}: (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) leaves the route`);
            }
            assert.ok(crossesThroughDoor(a, b, from, to), `${from.id}→${to.id} lane ${lane}: segment ${i} passes through a wall`);
          }
        }
      }
    }
  }
});

test('a route to the corridor alone leaves through the door', () => {
  const pts = routePoints(rooms.refine, null, { x: rooms.workshop.doorX, z: CORRIDOR.z });
  assert.deepEqual(pts.at(-1), { x: rooms.workshop.doorX, z: CORRIDOR.z });
  assert.deepEqual(pts[1], { x: rooms.refine.doorX, z: rooms.refine.doorZ });
});

test('buildRooms returns fresh objects each call', () => {
  const a = buildRooms(), b = buildRooms();
  a.library.visits = 3;
  assert.equal(b.library.visits, undefined);
  assert.notEqual(a.library.spot, b.library.spot);
});
