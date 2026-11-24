// Agent Office floor plan (DASH-1). Pure data and maths: no Three.js, no DOM, so node tests can import it.
// Units are metres on the floor plate; x runs left to right, z from the back wall (0) to the front (FLOOR.d).

export const FLOOR = { w: 24, d: 16 };
// The corridor runs the full width between the back row (z 0..6) and the front row (z 9.5..16).
export const CORRIDOR = { z: 7.75, z0: 6, z1: 9.5, x0: 0, x1: 24 };
export const DOOR_HALF = 1; // every door is a 2 m gap in the partition
// The one entrance (DASH-5 D12, DASH-1 D10): at the left end of the corridor, in the outer wall. Brommies arrive and
// leave here, so an empty office is a quiet corridor.
export const ENTRANCE = { x: 0.7, z: CORRIDOR.z };
export const ENTRANCE_HALF = DOOR_HALF; // the gap in the outer wall is as wide as a room door
/** Where a Brommie appears or disappears; `lane` offsets it so two walkers don't share the corridor line. */
export const entrancePoint = (lane = 0) => ({ x: ENTRANCE.x, z: CORRIDOR.z + lane });

// Role accents and props, from dashboard/public/robot-pod.js. The Office uses the props only (officeRole).
export const ROLES = {
  liaison: { accent: '#3b82f6', prop: 'blueprint-cube' },
  analyst: { accent: '#f59e0b', prop: 'holo-clipboard' },
  navigator: { accent: '#06b6d4', prop: 'scanner-loupe' },
  auditor: { accent: '#10b981', prop: 'hex-shield' },
  cartographer: { accent: '#a855f7', prop: 'knowledge-tome' },
  teacher: { accent: '#14b8a6', prop: 'holo-pointer' },
};

// A room's `spot` and `face` are its surface station's stand and face points (STATION_DEFS below): where a Brommie
// rests and what it looks at.
const ROOM_DEFS = [
  { id: 'library', name: 'Wiki Library', short: 'Library', skills: '/stow-knowledge · /wiki-lint · /capture · /teach-me · /extract-architecture · /bearings', role: 'cartographer', x0: 0, x1: 6, z0: 0, z1: 6, door: 'back' },
  { id: 'refine', name: 'Refinement Studio', short: 'Refine', skills: '/refine-story · /triage-bug · /grill-ticket', role: 'analyst', x0: 6, x1: 12, z0: 0, z1: 6, door: 'back' },
  { id: 'spec', name: 'Spec Forge', short: 'Spec', skills: '/technical-analysis', role: 'liaison', x0: 12, x1: 18, z0: 0, z1: 6, door: 'back' },
  { id: 'workflow', name: 'Workflow Lab', short: 'Workflow', skills: '/evolve-workflow · /ship-workspace', role: 'liaison', x0: 18, x1: 24, z0: 0, z1: 6, door: 'back' },
  { id: 'security', name: 'Security Lab', short: 'Security', skills: '/security-scan', role: 'navigator', x0: 0, x1: 6, z0: 9.5, z1: 16, door: 'front', doorX: 3.6 },
  { id: 'workshop', name: 'Workshop', short: 'Workshop', skills: '/implement-ticket', role: 'auditor', x0: 6, x1: 13, z0: 9.5, z1: 16, door: 'front', doorX: 9.8 },
  { id: 'review', name: 'Review Room', short: 'Review', skills: '/senior-review', role: 'auditor', x0: 13, x1: 19, z0: 9.5, z1: 16, door: 'front', doorX: 17.6 },
  { id: 'general', name: 'General room', short: 'General', skills: '/daily-update · any chat without a skill', role: 'liaison', x0: 19, x1: 24, z0: 9.5, z1: 16, door: 'front', doorX: 22.9 },
];

const pt = (a) => (a ? { x: a[0], z: a[1] } : null);

// ---- Stations (DASH-5 Phase 6 step 3, D15 and D17) ----
// Each room names four working surfaces. `stand` is where a Brommie stands, `face` what it looks at. The tool in
// flight picks the station (office-agents.js), the station never changes the room. `fx` is the patch that glows
// (or shows a draft outline) while the station is in use: centre x, y, z, size w by h, and a rotation. `prop`
// marks a station that has no furniture yet: the Office builds a small shelf or console there, with `face` at
// the front of the prop and the prop's body behind it, away from `stand`.
export const STATION_KINDS = ['shelf', 'board', 'surface', 'console'];
const FLAT = -Math.PI / 2; // a patch lying on a table top
const STATION_DEFS = {
  library: {
    shelf: { stand: [1.6, 1.3], face: [1.6, 0.3], fx: { x: 1.7, y: 1.3, z: 0.64, w: 2.2, h: 2.3 } },
    board: { stand: [4.4, 1.3], face: [4.4, 0.1], fx: { x: 3.0, y: 3.05, z: 0.09, w: 5.1, h: 0.5 } },
    surface: { stand: [3.0, 2.7], face: [3.0, 3.8], fx: { x: 2.8, y: 0.76, z: 3.75, w: 1.0, h: 0.66, rx: FLAT } },
    console: { stand: [4.9, 2.6], face: [5.5, 2.6], prop: 'console' },
  },
  refine: {
    shelf: { stand: [10.7, 2.4], face: [11.55, 2.4], prop: 'shelf' },
    board: { stand: [9.0, 1.3], face: [9.0, 0.1], fx: { x: 9.0, y: 2.55, z: 0.14, w: 4.2, h: 2.0 } },
    surface: { stand: [9.0, 2.55], face: [9.0, 3.9], fx: { x: 9.5, y: 0.78, z: 4.1, w: 0.42, h: 0.52, rx: FLAT } },
    console: { stand: [7.4, 2.4], face: [6.5, 2.4], prop: 'console' },
  },
  spec: {
    shelf: { stand: [17.2, 2.1], face: [17.4, 1.2], fx: { x: 17.4, y: 0.55, z: 1.3, w: 0.8, h: 0.9 } },
    board: { stand: [15.0, 1.3], face: [15.0, 0.1], fx: { x: 15.0, y: 2.5, z: 0.16, w: 3.8, h: 1.9 } },
    surface: { stand: [15.6, 2.75], face: [15.6, 3.8], fx: { x: 15.6, y: 0.98, z: 3.8, w: 1.8, h: 1.0, rx: FLAT - 0.35 } },
    console: { stand: [13.4, 2.4], face: [12.5, 2.4], prop: 'console' },
  },
  workflow: {
    shelf: { stand: [19.6, 2.6], face: [21.0, 2.6], fx: { x: 21.0, y: 0.82, z: 2.6, w: 2.6, h: 2.6, rx: FLAT } },
    board: { stand: [22.6, 5.4], face: [22.6, 4.95], fx: { x: 22.6, y: 1.65, z: 5.0, w: 1.5, h: 0.85 } },
    surface: { stand: [21.0, 3.95], face: [21.0, 2.6], fx: { x: 21.0, y: 0.725, z: 2.6, w: 1.1, h: 1.1, rx: FLAT } },
    console: { stand: [21.6, 5.45], face: [22.1, 5.0], fx: { x: 22.1, y: 0.92, z: 4.88, w: 0.5, h: 0.4 } },
  },
  security: {
    shelf: { stand: [4.7, 10.9], face: [5.5, 10.9], prop: 'shelf' },
    board: { stand: [1.9, 12.7], face: [0.9, 12.7], fx: { x: 0.95, y: 1.5, z: 12.7, w: 4.9, h: 1.2, ry: Math.PI / 2 } },
    surface: { stand: [3.5, 15.1], face: [4.6, 15.1], fx: { x: 4.6, y: 0.775, z: 15.1, w: 1.2, h: 0.6, rx: FLAT } },
    console: { stand: [4.7, 12.3], face: [5.5, 12.3], prop: 'console' },
  },
  workshop: {
    shelf: { stand: [10.5, 14.7], face: [10.5, 15.55], prop: 'shelf' },
    board: { stand: [7.55, 10.5], face: [7.55, 9.7], fx: { x: 7.55, y: 2.3, z: 9.72, w: 2.4, h: 1.45 } },
    surface: { stand: [8.6, 14.4], face: [7.0, 14.4], fx: { x: 7.4, y: 0.76, z: 14.4, w: 1.2, h: 1.7, rx: FLAT } },
    console: { stand: [8.5, 15.3], face: [7.0, 14.87], fx: { x: 7.04, y: 1.42, z: 14.4, w: 1.95, h: 0.6, ry: Math.PI / 2 } },
  },
  review: {
    shelf: { stand: [17.6, 14.0], face: [18.5, 14.0], prop: 'shelf' },
    board: { stand: [15.2, 11.4], face: [15.2, 10.5], fx: { x: 15.2, y: 2.2, z: 10.5, w: 3.0, h: 1.6 } },
    surface: { stand: [15.6, 12.35], face: [15.6, 13.4], fx: { x: 15.6, y: 0.76, z: 13.4, w: 2.6, h: 0.8, rx: FLAT } },
    console: { stand: [14.4, 12.0], face: [13.5, 12.0], prop: 'console' },
  },
  general: {
    shelf: { stand: [22.0, 14.7], face: [22.0, 15.55], prop: 'shelf' },
    board: { stand: [20.6, 10.8], face: [20.6, 9.9], fx: { x: 20.6, y: 1.95, z: 9.9, w: 2.3, h: 1.3 } },
    surface: { stand: [22.0, 11.2], face: [20.6, 11.2], fx: { x: 20.6, y: 0.36, z: 11.2, w: 0.9, h: 0.5, rx: FLAT } },
    console: { stand: [22.6, 14.0], face: [23.5, 14.0], prop: 'console' },
  },
};
const PROP_SIZE = { shelf: { w: 1.7, h: 1.5, d: 0.38, fy: 0.85 }, console: { w: 0.9, h: 0.95, d: 0.5, fy: 1.1 } };

/** One station with points as { x, z } and its glow patch. A propped station gets its patch from its face and stand. */
function buildStation(kind, d) {
  const stand = pt(d.stand), face = pt(d.face);
  let fx = d.fx ? { rx: 0, ry: 0, ...d.fx } : null;
  let prop = null;
  if (d.prop) {
    const size = PROP_SIZE[d.prop];
    const dx = stand.x - face.x, dz = stand.z - face.z, len = Math.hypot(dx, dz) || 1;
    const nx = dx / len, nz = dz / len;
    const ry = Math.atan2(nx, nz);
    prop = { kind: d.prop, x: face.x - nx * (size.d / 2), z: face.z - nz * (size.d / 2), ry, ...size };
    fx = { x: face.x + nx * 0.015, y: size.fy, z: face.z + nz * 0.015, w: size.w * 0.92, h: d.prop === 'shelf' ? size.h * 0.9 : 0.5, rx: 0, ry };
  }
  return { kind, stand, face, fx, prop };
}

/** Builds the room table with derived door and centre positions. Each call returns fresh objects. */
export function buildRooms() {
  const rooms = {};
  for (const d of ROOM_DEFS) {
    const doorX = d.doorX ?? (d.x0 + d.x1) / 2;
    const doorZ = d.door === 'back' ? d.z1 : d.z0;
    const stations = Object.fromEntries(STATION_KINDS.map((k) => [k, buildStation(k, STATION_DEFS[d.id][k])]));
    rooms[d.id] = {
      ...d,
      cx: (d.x0 + d.x1) / 2,
      cz: (d.z0 + d.z1) / 2,
      doorX,
      doorZ,
      // one metre inside the door, where a route enters or leaves the room
      inside: { x: doorX, z: doorZ + (d.door === 'back' ? -1 : 1) },
      spot: stations.surface.stand,
      face: stations.surface.face,
      glassSpot: null,
      stations,
    };
  }
  return rooms;
}

export const ROOM_ORDER = ROOM_DEFS.map((d) => d.id);

/**
 * Waypoints from one room to another (or to a corridor point when `to` is null), ending at `end`.
 * `lane` offsets the corridor run so two walkers don't overlap.
 */
export function routePoints(from, to, end, lane = 0) {
  const pts = [];
  const laneZ = CORRIDOR.z + lane;
  if (from) pts.push({ ...from.inside }, { x: from.doorX, z: from.doorZ }, { x: from.doorX, z: laneZ });
  if (to) pts.push({ x: to.doorX, z: laneZ }, { x: to.doorX, z: to.doorZ }, { ...to.inside });
  pts.push({ x: end.x, z: end.z });
  return pts;
}

/** True when p lies inside the rectangle, shrunk by `margin` on every side. */
export function inRect(r, p, margin = 0) {
  return p.x >= r.x0 + margin && p.x <= r.x1 - margin && p.z >= r.z0 + margin && p.z <= r.z1 - margin;
}

/** True when two rectangles share any area (touching edges do not count). */
export function rectsOverlap(a, b) {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
}

// Brompton Blue is the Office's one identity accent (DASH-1 D9, D13). A Brommie wears it whatever its role and keeps
// only the role's prop as a small role mark; the dashboard's robot pods keep the role colours above.
export const OFFICE_ACCENT = '#2f5bd8';
export function officeRole(key) {
  const role = ROLES[key] || ROLES.liaison;
  return { accent: OFFICE_ACCENT, prop: role.prop };
}
