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

// spot: where Brommie works. face: what it looks at while working (may sit on a wall).
const ROOM_DEFS = [
  { id: 'library', name: 'Wiki Library', short: 'Library', skills: '/stow-knowledge · /wiki-lint · /capture · /teach-me · /extract-architecture · /bearings', role: 'cartographer', x0: 0, x1: 6, z0: 0, z1: 6, door: 'back', spot: [2.2, 1.55], face: [2.2, 0] },
  { id: 'refine', name: 'Refinement Studio', short: 'Refine', skills: '/refine-story · /triage-bug · /grill-ticket', role: 'analyst', x0: 6, x1: 12, z0: 0, z1: 6, door: 'back', spot: [9.4, 1.65], face: [9.4, 0] },
  { id: 'spec', name: 'Spec Forge', short: 'Spec', skills: '/technical-analysis', role: 'liaison', x0: 12, x1: 18, z0: 0, z1: 6, door: 'back', spot: [14.2, 1.75], face: [14.6, 0] },
  { id: 'workflow', name: 'Workflow Lab', short: 'Workflow', skills: '/evolve-workflow · /ship-workspace', role: 'liaison', x0: 18, x1: 24, z0: 0, z1: 6, door: 'back', spot: [21, 4.15], face: [21, 2.6] },
  { id: 'security', name: 'Security Lab', short: 'Security', skills: '/security-scan', role: 'navigator', x0: 0, x1: 6, z0: 9.5, z1: 16, door: 'front', doorX: 3.6, spot: [2.5, 12.5], face: [1, 12.5] },
  { id: 'workshop', name: 'Workshop', short: 'Workshop', skills: '/implement-ticket', role: 'auditor', x0: 6, x1: 13, z0: 9.5, z1: 16, door: 'front', doorX: 9.8, spot: [8.6, 14.4], face: [7.0, 14.4] },
  { id: 'review', name: 'Review Room', short: 'Review', skills: '/senior-review', role: 'auditor', x0: 13, x1: 19, z0: 9.5, z1: 16, door: 'front', doorX: 17.6, spot: [15.2, 12.1], face: [15.2, 10.4] },
  { id: 'general', name: 'General room', short: 'General', skills: '/daily-update · any chat without a skill', role: 'liaison', x0: 19, x1: 24, z0: 9.5, z1: 16, door: 'front', doorX: 22.9, spot: [21.3, 14.15], face: [20.6, 9.85] },
];

const pt = (a) => (a ? { x: a[0], z: a[1] } : null);

/** Builds the room table with derived door and centre positions. Each call returns fresh objects. */
export function buildRooms() {
  const rooms = {};
  for (const d of ROOM_DEFS) {
    const doorX = d.doorX ?? (d.x0 + d.x1) / 2;
    const doorZ = d.door === 'back' ? d.z1 : d.z0;
    rooms[d.id] = {
      ...d,
      cx: (d.x0 + d.x1) / 2,
      cz: (d.z0 + d.z1) / 2,
      doorX,
      doorZ,
      // one metre inside the door, where a route enters or leaves the room
      inside: { x: doorX, z: doorZ + (d.door === 'back' ? -1 : 1) },
      spot: pt(d.spot),
      face: pt(d.face),
      glassSpot: null,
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
