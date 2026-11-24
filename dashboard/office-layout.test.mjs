import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOOR, CORRIDOR, DOOR_HALF, ROLES, ENTRANCE, ENTRANCE_HALF, entrancePoint, buildRooms, routePoints, inRect, rectsOverlap, ROOM_ORDER } from './public/office/office-layout.js';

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
    assert.equal(r.glassSpot, null, `${r.id} has no front-glass spot (a waiting lead stays at its desk)`);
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

test('the Lounge is the General room, last in the floor-plan order, and nothing else is named Lounge', () => {
  assert.equal(rooms.lounge, undefined);
  assert.equal(ROOM_ORDER.at(-1), 'general');
  assert.equal(rooms.general.name, 'General room');
  assert.match(rooms.general.skills, /daily-update/);
});

test('there is one entrance, at the left end of the corridor, with no room door of its own', () => {
  assert.equal(ENTRANCE.z, CORRIDOR.z);
  assert.ok(ENTRANCE.x >= CORRIDOR.x0 && ENTRANCE.x <= CORRIDOR.x0 + 1.5, 'at the left end');
  assert.ok(inRect(corridor, ENTRANCE));
  assert.ok(ENTRANCE_HALF >= DOOR_HALF, 'the gap in the outer wall is at least as wide as a room door');
  assert.deepEqual(entrancePoint(0), { x: ENTRANCE.x, z: CORRIDOR.z });
  assert.deepEqual(entrancePoint(0.35), { x: ENTRANCE.x, z: CORRIDOR.z + 0.35 });
  for (const r of list) assert.ok(!inRect(r, ENTRANCE), `${r.id} does not contain the entrance`);
});

test('the entrance reaches every room and every room leads back to it, through the room door only', () => {
  for (const lane of [0, -0.45, 0.45]) {
    for (const r of list) {
      const start = entrancePoint(lane);
      const inbound = [start, ...routePoints(null, r, r.spot, lane)];
      const outbound = [{ ...r.spot }, ...routePoints(r, null, entrancePoint(lane), lane)];
      assert.deepEqual(inbound.at(-1), r.spot);
      assert.deepEqual(outbound.at(-1), entrancePoint(lane));
      for (const pts of [inbound, outbound]) {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          for (let k = 0; k <= 20; k++) {
            const p = { x: a.x + ((b.x - a.x) * k) / 20, z: a.z + ((b.z - a.z) * k) / 20 };
            assert.ok(inRect(corridor, p) || inRect(r, p), `${r.id} lane ${lane}: (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) leaves the route`);
          }
          assert.ok(crossesThroughDoor(a, b, r, null), `${r.id} lane ${lane}: segment ${i} passes through a wall`);
        }
      }
    }
  }
});
