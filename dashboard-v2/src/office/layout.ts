// Office floor plan, rebuilt for the React Three Fiber scene. Same geometry as the server-side layout
// the old Office used (metres; x left to right, z from the back wall 0 to the front 16), written fresh here.

export const FLOOR = { w: 24, d: 16 };
export const CORRIDOR = { z: 7.75, z0: 6, z1: 9.5 };
export const DOOR_HALF = 1;
export const ENTRANCE = { x: 0.7, z: CORRIDOR.z };

export type StationKind = 'shelf' | 'board' | 'surface' | 'console';
export type Pt = { x: number; z: number };
export interface Station { stand: Pt; face: Pt }
export interface Room {
  id: string;
  name: string;
  short: string;
  skills: string;
  x0: number; x1: number; z0: number; z1: number;
  door: 'back' | 'front';
  cx: number; cz: number;
  doorX: number; doorZ: number;
  inside: Pt;
  stations: Record<StationKind, Station>;
}

type S = [number, number];
const st = (stand: S, face: S): Station => ({ stand: { x: stand[0], z: stand[1] }, face: { x: face[0], z: face[1] } });

interface Def {
  id: string; name: string; short: string; skills: string;
  x0: number; x1: number; z0: number; z1: number;
  door: 'back' | 'front'; doorX?: number;
  s: Record<StationKind, [S, S]>;
}

const DEFS: Def[] = [
  { id: 'library', name: 'Wiki Library', short: 'Library', skills: '/stow-knowledge, /wiki-lint, /capture, /teach-me, /extract-architecture, /bearings', x0: 0, x1: 6, z0: 0, z1: 6, door: 'back',
    s: { shelf: [[1.6, 1.3], [1.6, 0.3]], board: [[4.4, 1.3], [4.4, 0.1]], surface: [[3.0, 2.7], [3.0, 3.8]], console: [[4.9, 2.6], [5.5, 2.6]] } },
  { id: 'refine', name: 'Refinement Studio', short: 'Refine', skills: '/refine-story, /triage-bug, /grill-ticket', x0: 6, x1: 12, z0: 0, z1: 6, door: 'back',
    s: { shelf: [[10.7, 2.4], [11.55, 2.4]], board: [[9.0, 1.3], [9.0, 0.1]], surface: [[9.0, 2.55], [9.0, 3.9]], console: [[7.4, 2.4], [6.5, 2.4]] } },
  { id: 'spec', name: 'Spec Forge', short: 'Spec', skills: '/technical-analysis', x0: 12, x1: 18, z0: 0, z1: 6, door: 'back',
    s: { shelf: [[17.2, 2.1], [17.4, 1.2]], board: [[15.0, 1.3], [15.0, 0.1]], surface: [[15.6, 2.75], [15.6, 3.8]], console: [[13.4, 2.4], [12.5, 2.4]] } },
  { id: 'workflow', name: 'Workflow Lab', short: 'Workflow', skills: '/evolve-workflow, /ship-workspace', x0: 18, x1: 24, z0: 0, z1: 6, door: 'back',
    s: { shelf: [[19.6, 2.6], [21.0, 2.6]], board: [[22.6, 5.4], [22.6, 4.95]], surface: [[21.0, 3.95], [21.0, 2.6]], console: [[21.6, 5.45], [22.1, 5.0]] } },
  { id: 'security', name: 'Security Lab', short: 'Security', skills: '/security-scan', x0: 0, x1: 6, z0: 9.5, z1: 16, door: 'front', doorX: 3.6,
    s: { shelf: [[4.7, 10.9], [5.5, 10.9]], board: [[1.9, 12.7], [0.9, 12.7]], surface: [[3.5, 15.1], [4.6, 15.1]], console: [[4.7, 12.3], [5.5, 12.3]] } },
  { id: 'workshop', name: 'Workshop', short: 'Workshop', skills: '/implement-ticket', x0: 6, x1: 13, z0: 9.5, z1: 16, door: 'front', doorX: 9.8,
    s: { shelf: [[10.5, 14.7], [10.5, 15.55]], board: [[7.55, 10.5], [7.55, 9.7]], surface: [[8.6, 14.4], [7.0, 14.4]], console: [[8.5, 15.3], [7.0, 14.87]] } },
  { id: 'review', name: 'Review Room', short: 'Review', skills: '/senior-review', x0: 13, x1: 19, z0: 9.5, z1: 16, door: 'front', doorX: 17.6,
    s: { shelf: [[17.6, 14.0], [18.5, 14.0]], board: [[15.2, 11.4], [15.2, 10.5]], surface: [[15.6, 12.35], [15.6, 13.4]], console: [[14.4, 12.0], [13.5, 12.0]] } },
  { id: 'general', name: 'General room', short: 'General', skills: '/daily-update, any chat without a skill', x0: 19, x1: 24, z0: 9.5, z1: 16, door: 'front', doorX: 22.9,
    s: { shelf: [[22.0, 14.7], [22.0, 15.55]], board: [[20.6, 10.8], [20.6, 9.9]], surface: [[22.0, 11.2], [20.6, 11.2]], console: [[22.6, 14.0], [23.5, 14.0]] } },
];

export const ROOMS: Record<string, Room> = Object.fromEntries(
  DEFS.map((d) => {
    const doorX = d.doorX ?? (d.x0 + d.x1) / 2;
    const doorZ = d.door === 'back' ? d.z1 : d.z0;
    const room: Room = {
      id: d.id, name: d.name, short: d.short, skills: d.skills,
      x0: d.x0, x1: d.x1, z0: d.z0, z1: d.z1, door: d.door,
      cx: (d.x0 + d.x1) / 2, cz: (d.z0 + d.z1) / 2,
      doorX, doorZ,
      inside: { x: doorX, z: doorZ + (d.door === 'back' ? -1 : 1) },
      stations: {
        shelf: st(...d.s.shelf), board: st(...d.s.board), surface: st(...d.s.surface), console: st(...d.s.console),
      },
    };
    return [d.id, room];
  }),
);
export const ROOM_LIST = Object.values(ROOMS);

/** Waypoints from one room (or the corridor when `from` is null) to a room (or the corridor), ending at `end`. */
export function routePoints(from: Room | null, to: Room | null, end: Pt, lane = 0): Pt[] {
  const pts: Pt[] = [];
  const laneZ = CORRIDOR.z + lane;
  if (from) pts.push({ ...from.inside }, { x: from.doorX, z: from.doorZ }, { x: from.doorX, z: laneZ });
  if (to) pts.push({ x: to.doorX, z: laneZ }, { x: to.doorX, z: to.doorZ }, { ...to.inside });
  pts.push({ x: end.x, z: end.z });
  return pts;
}

const MARGIN = 0.45;
const OFFSETS: S[] = [[0, 0], [1.0, 0.55], [-1.0, 0.55], [0, 1.15], [1.0, -0.55], [-1.0, -0.55], [2.0, 0.2], [-2.0, 0.2]];

/** The k-th standing point near a station's stand, kept inside the room. */
export function slotPoint(room: Room, base: Pt, k: number): Pt {
  const [dx, dz] = OFFSETS[k % OFFSETS.length];
  const ring = Math.floor(k / OFFSETS.length) * 0.35;
  return {
    x: Math.min(room.x1 - MARGIN, Math.max(room.x0 + MARGIN, base.x + dx + ring)),
    z: Math.min(room.z1 - MARGIN, Math.max(room.z0 + MARGIN, base.z + dz + ring)),
  };
}
