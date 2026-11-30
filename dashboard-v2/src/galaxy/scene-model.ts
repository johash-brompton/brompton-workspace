// Turns a map response into the scene graph the renderer draws: bodies with sizes, colours and
// orbits, and flow lines. Pure data plus three.js colours and vectors; no React.

import * as THREE from 'three';
import {
  buildIndex,
  domainRadius,
  domainRingRadius,
  fileScale,
  flowLanes,
  hash01,
  staleIds,
  workflowBend,
  workflowEdgeKind,
  workflowEdgeLayer,
  workflowStepKind,
  type GalaxyIndex,
  type Level,
  type WorkflowLayer,
} from './model';
import type { GalaxyData, GalaxyEdge, GalaxyMode, WorkflowData } from './types';

export interface Palette {
  accent: THREE.Color;
  green: THREE.Color;
  blue: THREE.Color;
  violet: THREE.Color;
  amber: THREE.Color;
  red: THREE.Color;
  muted: THREE.Color;
  grey: THREE.Color;
}

/** Scene colours from the CSS tokens; read again whenever the theme changes. */
export function readPalette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  const c = (name: string, fallback: string) => {
    const v = cs.getPropertyValue(name).trim();
    try {
      return new THREE.Color(v || fallback);
    } catch {
      return new THREE.Color(fallback);
    }
  };
  return {
    accent: c('--accent', '#0a84ff'),
    green: c('--green', '#30d158'),
    blue: c('--blue', '#64d2ff'),
    violet: c('--violet', '#bf5af2'),
    amber: c('--amber', '#ff9f0a'),
    red: c('--red', '#ff453a'),
    muted: c('--muted', '#a1a1a6'),
    grey: c('--grey', '#98989d'),
  };
}

/**
 * Colours that belong to the scene itself rather than to a token. The stage is a dark sky in both
 * themes (it sits in a <Pane>, LANES.md rule 9), so its own text and light stay light.
 */
export const SCENE = {
  space: new THREE.Color('#06070b'),
  light: new THREE.Color('#f5f5f7'),
  moon: new THREE.Color('#e8ecf5'),
  label: '#f5f5f7',
  labelSoft: 'rgb(235 235 245 / .9)',
  caption: 'rgb(161 161 166 / .95)',
  labelShadow: '0 0 8px #000, 0 0 3px #000',
  /** Workflow map: the ship-mode ring, the guard fence ring and its title, the lane names. */
  gold: '#ffd60a',
  fence: '#ff5f6d',
  fenceText: '#ff6961',
  lane: 'rgb(134 134 139 / .9)',
  notePill: 'rgb(12 13 18 / .78)',
  /** Ticket comet rings: waiting on the PO (solid) and folder ahead of its stage (dashed). The light
   *  theme's amber and violet tokens are too dark on the sky, so the rings keep the approved design's. */
  cometPo: '#ff9f0a',
  cometAhead: '#bf5af2',
  /** Ticket overlay: the soft white light around a file the ticket modifies. */
  overlayGlow: 'rgb(255 255 255 / .5)',
};

const TAU = Math.PI * 2;

export interface SNode {
  id: string;
  level: Level;
  kind: string;
  name: string;
  color: THREE.Color;
  /** Body radius in world units. */
  r: number;
  /** Smallest body radius on screen, in pixels. */
  minPx: number;
  star: boolean;
  stale: boolean;
  parent: SNode | null;
  children: SNode[];
  /** Fixed centre for top-level bodies. */
  base: THREE.Vector3;
  /** Tilt of the orbit plane this body's children use (radians about x). */
  tilt: number;
  /** Radii of the rings this body's children ride on. */
  rings: number[];
  /** Own orbit around the parent. */
  orbitR: number;
  phase: number;
  speed: number;
  /** Files only: index among siblings, for alternating label sides. */
  idx: number;
  fns: number;
  /** Drawn as a ring around a small core (the visitor on the system map). */
  ringed: boolean;
  /** Workflow map: stage number, its caption, ship mode and a guard fence. */
  order?: number;
  command?: string;
  produces?: string;
  ship?: boolean;
  fence?: { title: string; detail?: string };
  // ---- runtime, written by the director every frame ----
  pos: THREE.Vector3;
  vis: number;
  dim: number;
  /** 1 when this body's level is revealed (its system or domain is focused), eased. */
  reveal: number;
  /** Displayed radius in world units after the level and minimum-size rules. */
  shown: number;
  sx: number;
  sy: number;
  /** Displayed radius in screen pixels. */
  sr: number;
  onScreen: boolean;
}

export interface SEdge {
  key: string;
  data: GalaxyEdge;
  from: string;
  to: string;
  fromDomain?: string;
  toDomain?: string;
  fromFile?: string;
  toFile?: string;
  colorA: THREE.Color;
  colorB: THREE.Color;
  dashed: boolean;
  dotted: boolean;
  lanes: number[];
  lift: number;
  bend: number;
  phase: number;
  /** Spark colour. */
  spark: THREE.Color;
  // ---- workflow map only ----
  kind?: string;
  layer?: WorkflowLayer;
  /** A stretch of the road between neighbouring stages (always shown, drawn as a thick tube). */
  road: boolean;
  /** Road only: the trimmed ends of the tube. */
  roadPts?: [THREE.Vector3, THREE.Vector3];
  /** A guard line: no sparks, a stop mark near the guarded end. */
  blocked: boolean;
  /** Offset of the curve's control point on z (world units): loops bend below, shortcuts above. */
  zBend: number;
  /** Drawn on the overview. Lines with the same ends and kind collapse into their first one there. */
  lead: boolean;
  /** Label on the overview, when the line is a lead. */
  note: string | null;
  // runtime: eased brightness and the current curve (start, control, end)
  al: number;
  pa: THREE.Vector3;
  pc: THREE.Vector3;
  pb: THREE.Vector3;
}

export interface SceneLane {
  name: string;
  z0: number;
  z1: number;
  x0: number;
  x1: number;
  /** Where the name sits, top left of the band. */
  labelPos: THREE.Vector3;
}

export interface SceneModel {
  mode: GalaxyMode;
  index: GalaxyIndex;
  nodes: Map<string, SNode>;
  tops: SNode[];
  edges: SEdge[];
  stale: Set<string>;
  home: {
    target: THREE.Vector3;
    /** Half the width the overview must fit. */
    radius: number;
    /** Half the depth (z) the overview must fit. */
    depth: number;
    yaw: number;
    pitch: number;
    /** Smallest overview distance (the workflow map's `homeDistance`). */
    dist: number;
    /** Turns slowly when idle on the overview. */
    spin: boolean;
  };
  /** Workflow map: the horizontal bands. */
  lanes: SceneLane[];
}

function node(o: Partial<SNode> & Pick<SNode, 'id' | 'level' | 'kind' | 'name' | 'color' | 'r'>): SNode {
  return {
    minPx: 2,
    star: false,
    stale: false,
    parent: null,
    children: [],
    base: new THREE.Vector3(),
    tilt: 0,
    rings: [],
    orbitR: 0,
    phase: 0,
    speed: 0,
    idx: 0,
    fns: 0,
    ringed: false,
    pos: new THREE.Vector3(),
    vis: 0,
    dim: 1,
    reveal: 0,
    shown: 0,
    sx: 0,
    sy: 0,
    sr: 0,
    onScreen: false,
    ...o,
  };
}

/**
 * Rings for a domain's file moons. A few files alternate between two rings, as the approved
 * design draws them. A big domain fills rings outward by circumference, so 212 files stay
 * readable instead of piling onto two rings.
 */
function moonRings(count: number, base: number): { rings: number[]; slot: (i: number) => { ring: number; phase: number } } {
  if (count <= 24) {
    const rings = count > 1 ? [base, base * 1.45] : [base];
    const per = [Math.ceil(count / 2), Math.floor(count / 2)];
    return {
      rings,
      slot: (i) => {
        const ring = rings.length === 1 ? 0 : i % 2;
        const j = Math.floor(i / rings.length);
        return { ring, phase: (j / Math.max(1, per[ring])) * TAU + ring * 0.6 };
      },
    };
  }
  const spacing = 7;
  const rings: number[] = [];
  const caps: number[] = [];
  let left = count;
  for (let k = 0; left > 0; k++) {
    const r = base + k * 9;
    const cap = Math.max(6, Math.floor((TAU * r) / spacing));
    rings.push(r);
    caps.push(Math.min(cap, left));
    left -= cap;
  }
  return {
    rings,
    slot: (i) => {
      let ring = 0;
      let j = i;
      while (j >= caps[ring]) j -= caps[ring++];
      return { ring, phase: (j / caps[ring]) * TAU + ring * 0.35 };
    },
  };
}

export function mix(c: THREE.Color, to: THREE.Color, w: number) {
  return c.clone().lerp(to, w);
}

/** Builds the system map's scene: systems as stars and planets, domains on a ring, files as moons. */
export function buildSystemScene(data: GalaxyData, p: Palette): SceneModel {
  const index = buildIndex(data);
  const stale = staleIds(index);
  const nodes = new Map<string, SNode>();
  const repoHues = [p.accent, p.violet, p.green];
  const externalHues = [p.amber, p.red, p.blue, p.violet, p.accent, p.green];
  let repoN = 0;

  const domainsBySystem = new Map<string, typeof data.domains>();
  for (const d of data.domains) {
    if (!domainsBySystem.has(d.system)) domainsBySystem.set(d.system, []);
    domainsBySystem.get(d.system)!.push(d);
  }

  const tops: SNode[] = [];
  for (const s of data.systems) {
    const [x = 0, z = 0] = s.layout ?? [];
    const doms = domainsBySystem.get(s.id) ?? [];
    const repo = s.kind === 'repo';
    const color = repo
      ? repoHues[repoN++ % repoHues.length].clone()
      : s.kind === 'client'
        ? SCENE.light.clone()
        : externalHues[Math.floor(hash01(s.id) * externalHues.length)].clone();
    const n = node({
      id: s.id,
      level: 0,
      kind: s.kind,
      name: s.name,
      color,
      r: repo ? 22 + doms.length * 0.7 : s.kind === 'client' ? 12 : 13,
      minPx: repo ? 6 : 4,
      star: repo,
      ringed: s.kind === 'client',
      stale: stale.has(s.id),
      base: new THREE.Vector3(x, (hash01(s.id) - 0.5) * (repo ? 60 : 200), z),
      tilt: 0.32,
      rings: doms.length ? [domainRingRadius(doms.length)] : [],
    });
    nodes.set(s.id, n);
    tops.push(n);

    doms.forEach((d, i) => {
      const dn = node({
        id: d.id,
        level: 1,
        kind: 'domain',
        name: d.name,
        color: d.generated ? mix(p.grey, SCENE.light, 0.2) : mix(color, SCENE.light, 0.28 + hash01(d.id) * 0.2),
        r: domainRadius(d.files.length),
        minPx: 2,
        stale: stale.has(d.id),
        parent: n,
        tilt: 0.32,
        orbitR: n.rings[0],
        phase: (i / doms.length) * TAU + hash01(s.id) * TAU,
        speed: 0.012,
        idx: i,
      });
      n.children.push(dn);
      nodes.set(d.id, dn);

      const files = d.files.filter((id) => data.files?.[id]);
      const base = dn.r * 2.2 + 6;
      const layout = moonRings(files.length, base);
      dn.rings = layout.rings;
      files.forEach((fid, j) => {
        const f = data.files![fid];
        const slot = layout.slot(j);
        const fr = layout.rings[slot.ring];
        const fn = node({
          id: fid,
          level: 2,
          kind: 'file',
          name: index.nodes.get(fid)?.name ?? f.path,
          color: stale.has(fid) ? p.amber.clone() : mix(color, SCENE.moon, 0.72),
          r: 1.7 * fileScale(f.functions.length),
          minPx: 1.6,
          stale: stale.has(fid),
          parent: dn,
          tilt: 0.32,
          orbitR: fr,
          phase: slot.phase,
          // Inner rings turn faster; alternate rings turn the other way.
          speed: (slot.ring % 2 ? -0.035 : 0.05) * (base / fr),
          idx: j,
          fns: f.functions.length,
        });
        dn.children.push(fn);
        nodes.set(fid, fn);
      });
    });
  }

  const edges: SEdge[] = data.edges.map((e, i) => {
    const a = nodes.get(e.from);
    const b = nodes.get(e.to);
    const stale = !!e.stale;
    const unverified = e.verified === false;
    return {
      key: `${e.from}>${e.to}#${i}`,
      data: e,
      from: e.from,
      to: e.to,
      fromDomain: e.fromDomain,
      toDomain: e.toDomain,
      fromFile: e.fromFile,
      toFile: e.toFile,
      colorA: stale ? p.amber.clone() : unverified ? p.grey.clone() : (a?.color ?? p.accent).clone(),
      colorB: stale ? p.amber.clone() : unverified ? p.grey.clone() : (b?.color ?? p.accent).clone(),
      dashed: unverified,
      dotted: unverified && stale,
      lanes: flowLanes(e.flow),
      lift: 0.18,
      bend: 0.08,
      phase: hash01(`${e.from}${e.to}${i}`),
      spark: stale ? p.amber.clone() : SCENE.light.clone(),
      road: false,
      blocked: false,
      zBend: 0,
      lead: true,
      note: null,
      al: 0,
      pa: new THREE.Vector3(),
      pc: new THREE.Vector3(),
      pb: new THREE.Vector3(),
    };
  });

  const box = new THREE.Box3();
  for (const t of tops) box.expandByPoint(t.base);
  const target = box.getCenter(new THREE.Vector3());
  target.y = 0;
  let radius = 0;
  for (const t of tops) radius = Math.max(radius, Math.hypot(t.base.x - target.x, t.base.z - target.z) + t.r);

  return {
    mode: 'system',
    index,
    nodes,
    tops,
    edges,
    stale,
    home: { target, radius, depth: radius, yaw: 0.55, pitch: 0.42, dist: 0, spin: true },
    lanes: [],
  };
}

const COUNT_WORD: Record<string, [string, string]> = {
  writes: ['write', 'writes'],
  reads: ['read', 'reads'],
  delegates: ['delegation', 'delegations'],
  uses: ['writing pass', 'writing passes'],
  runs: ['start', 'starts'],
  blocked: ['guard', 'guards'],
  you: ['hand-back', 'hand-backs'],
  handoff: ['hand-off', 'hand-offs'],
};

/** A count for a line kind, e.g. "3 writes". */
export function countWord(kind: string | undefined, n: number): string {
  const w = COUNT_WORD[kind ?? ''] ?? ['line', 'lines'];
  return `${n} ${n === 1 ? w[0] : w[1]}`;
}

/**
 * Builds the workflow map's scene: lifecycle stages and stations as stars on their lanes, each
 * star's parts (skills, subagents, templates...) on a ring, and checklist steps as moons. Lines
 * take their kind's colour and layer; the road joins neighbouring stages left to right.
 */
export function buildWorkflowScene(data: WorkflowData, p: Palette): SceneModel {
  const index = buildIndex(data);
  const stale = staleIds(index);
  const nodes = new Map<string, SNode>();
  const tilt = 0.32;

  const partsBySystem = new Map<string, typeof data.domains>();
  for (const d of data.domains) {
    if (!partsBySystem.has(d.system)) partsBySystem.set(d.system, []);
    partsBySystem.get(d.system)!.push(d);
  }

  const tops: SNode[] = [];
  for (const s of data.systems) {
    // Workflow layout is [x, z, height].
    const [x = 0, z = 0, h = 0] = s.layout ?? [];
    const parts = partsBySystem.get(s.id) ?? [];
    const stage = s.kind === 'stage';
    const color = new THREE.Color(s.color || (stage ? '#ffffff' : '#98989d'));
    const r = s.radius ?? (stage ? 30 : 22);
    const n = node({
      id: s.id,
      level: 0,
      kind: s.kind,
      name: stage && s.order ? `${s.order}  ${s.name}` : s.name,
      color,
      r,
      minPx: stage ? 7 : 5,
      star: stage,
      stale: stale.has(s.id),
      base: new THREE.Vector3(x, h, z),
      tilt,
      rings: parts.length ? [Math.max(domainRingRadius(parts.length), r * 4.4)] : [],
      order: s.order,
      command: s.command,
      produces: s.produces,
      ship: s.mode === 'ship',
      fence: s.fence,
    });
    nodes.set(s.id, n);
    tops.push(n);

    parts.forEach((d, i) => {
      const steps = d.files.filter((id) => data.files?.[id]);
      const dn = node({
        id: d.id,
        level: 1,
        kind: d.kind || 'part',
        name: d.name,
        color: new THREE.Color(d.color || '#c9d6ff'),
        r: domainRadius(steps.length) * 0.85,
        minPx: 2.4,
        stale: stale.has(d.id),
        parent: n,
        tilt,
        orbitR: n.rings[0],
        phase: (i / parts.length) * TAU + hash01(s.id) * TAU,
        speed: 0.01,
        idx: i,
      });
      n.children.push(dn);
      nodes.set(d.id, dn);

      if (!steps.length) return;
      const base = dn.r * 2.2 + 6;
      const layout = moonRings(steps.length, base);
      dn.rings = layout.rings;
      steps.forEach((fid, j) => {
        const f = data.files![fid];
        const slot = layout.slot(j);
        const fr = layout.rings[slot.ring];
        const fn = node({
          id: fid,
          level: 2,
          kind: 'step',
          name: f.name || `Step ${j + 1}`,
          color: stale.has(fid) ? p.amber.clone() : new THREE.Color(workflowStepKind(f.stepKind).color),
          r: f.size ? Math.max(1.2, Math.min(2.6, 0.62 * f.size)) : 1.7,
          minPx: 2,
          stale: stale.has(fid),
          parent: dn,
          tilt,
          orbitR: fr,
          phase: slot.phase,
          speed: (slot.ring % 2 ? -0.03 : 0.04) * (base / fr),
          idx: j,
        });
        dn.children.push(fn);
        nodes.set(fid, fn);
      });
    });
  }

  // On the overview, lines with the same ends and kind would lie on top of each other, so only the
  // first of each group is drawn there, labelled with the group's count.
  const groups = new Map<string, GalaxyEdge[]>();
  for (const e of data.edges) {
    if (e.onRoad || e.from === e.to) continue;
    const k = `${e.from}>${e.to}>${e.kind}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(e);
  }
  const loopsSeen = new Set<string>();
  const edges: SEdge[] = data.edges.map((e, i) => {
    const a = nodes.get(e.from);
    const b = nodes.get(e.to);
    const k = workflowEdgeKind(e.kind);
    const color = e.stale ? p.amber.clone() : new THREE.Color(e.color || k?.color || '#c7c7cc');
    const group = groups.get(`${e.from}>${e.to}>${e.kind}`);
    const lead = !!group && group[0] === e;
    const sign = workflowBend(data, e);
    const d = a && b ? a.base.distanceTo(b.base) : 0;
    let note: string | null = null;
    if (lead && group) {
      if (sign && e.kind === 'handoff') {
        // One label per loop or shortcut, as V1 does.
        const text = e.short || e.label;
        if (!loopsSeen.has(`${e.from}|${e.to}`) && !loopsSeen.has(text)) note = text;
        loopsSeen.add(`${e.from}|${e.to}`).add(text);
      } else if (group.length > 1) {
        note = countWord(e.kind, group.length);
      } else {
        note = e.short || (e.label.length <= 28 ? e.label : null);
      }
    }
    return {
      key: `${e.from}>${e.to}#${i}`,
      data: e,
      from: e.from,
      to: e.to,
      fromDomain: e.fromDomain,
      toDomain: e.toDomain,
      fromFile: e.fromFile,
      toFile: e.toFile,
      colorA: color.clone(),
      colorB: color.clone(),
      dashed: e.verified === false,
      dotted: e.verified === false && !!e.stale,
      lanes: flowLanes(e.flow),
      lift: 0.04,
      bend: sign ? 0 : 0.08,
      phase: hash01(`${e.from}${e.to}${i}`),
      spark: e.stale ? p.amber.clone() : mix(color, SCENE.light, 0.35),
      kind: e.kind,
      layer: workflowEdgeLayer(e),
      road: false,
      blocked: e.flow === 'blocked' || e.kind === 'blocked',
      // A quadratic curve peaks at half its control offset, so this clears the stage captions.
      zBend: sign * (380 + d * 0.3),
      lead,
      note,
      al: 0,
      pa: new THREE.Vector3(),
      pc: new THREE.Vector3(),
      pb: new THREE.Vector3(),
    };
  });

  // The road: one cited stretch per pair of neighbouring stages.
  (data.road ?? []).forEach((s, i) => {
    const a = nodes.get(s.from);
    const b = nodes.get(s.to);
    if (!a || !b) return;
    const dir = b.base.clone().sub(a.base).normalize();
    const start = a.base.clone().addScaledVector(dir, a.r + 12);
    const end = b.base.clone().addScaledVector(dir, -(b.r + 26));
    edges.push({
      key: `road:${s.from}>${s.to}`,
      data: { from: s.from, to: s.to, label: s.label, kind: 'road', flow: 'next', verified: true, cite: s.cite, stale: s.stale, staleness: s.staleness },
      from: s.from,
      to: s.to,
      colorA: s.stale ? p.amber.clone() : a.color.clone(),
      colorB: s.stale ? p.amber.clone() : b.color.clone(),
      dashed: false,
      dotted: false,
      lanes: [1],
      lift: 0,
      bend: 0,
      phase: hash01(`road${i}`),
      spark: s.stale ? p.amber.clone() : SCENE.light.clone(),
      kind: 'road',
      layer: 'journey',
      road: true,
      roadPts: [start, end],
      blocked: false,
      zBend: 0,
      lead: true,
      note: s.label,
      al: 0,
      pa: new THREE.Vector3(),
      pc: new THREE.Vector3(),
      pb: new THREE.Vector3(),
    });
  });

  const xs = tops.map((t) => t.base.x);
  const x0 = Math.min(...xs) - 190;
  const x1 = Math.max(...xs) + 190;
  const lanes: SceneLane[] = (data.lanes ?? []).map((l) => ({
    name: l.name,
    z0: l.z[0],
    z1: l.z[1],
    x0,
    x1,
    // Far enough into the band that the comet rows above it never touch the name.
    labelPos: new THREE.Vector3(x0 + 14, 0, l.z[0] + 44),
  }));

  const [hx = 0, hz = 0] = data.home ?? [];
  const target = new THREE.Vector3(hx, 0, hz);
  let radius = 0;
  let depth = 0;
  // Wide enough for the lane bands and the outer stars' captions.
  radius = Math.max(Math.abs(x0 - target.x), Math.abs(x1 - target.x)) + 110;
  for (const t of tops) {
    radius = Math.max(radius, Math.abs(t.base.x - target.x) + t.r + 90);
    depth = Math.max(depth, Math.abs(t.base.z - target.z) + t.r + 70);
  }
  for (const l of lanes) depth = Math.max(depth, Math.abs(l.z0 - target.z), Math.abs(l.z1 - target.z));

  return {
    mode: 'workflow',
    index,
    nodes,
    tops,
    edges,
    stale,
    home: {
      target,
      radius,
      depth,
      yaw: 0,
      pitch: THREE.MathUtils.degToRad(90 - (data.homeTilt ?? 15)),
      dist: data.homeDistance ?? 0,
      spin: false,
    },
    lanes,
  };
}


/** Writes a child's orbit position around its parent into `out`. */
export function orbitPosition(n: SNode, t: number, out: THREE.Vector3) {
  const parent = n.parent!;
  const a = n.phase + t * n.speed;
  const lx = Math.cos(a) * n.orbitR;
  const lz = Math.sin(a) * n.orbitR;
  const tilt = parent.tilt;
  return out.set(parent.pos.x + lx, parent.pos.y - Math.sin(tilt) * lz, parent.pos.z + Math.cos(tilt) * lz);
}
