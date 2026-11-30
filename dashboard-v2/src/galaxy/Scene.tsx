// The Galaxy renderer (React Three Fiber). One director loop per frame moves the bodies along their
// orbits, eases brightness toward the focus rules, flies the camera, and projects every body to the
// screen so the label and ring layer (plain DOM over the canvas) stays crisp at any zoom.

import { Fragment, createContext, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type MutableRefObject, type ReactNode } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { fileName, type OverlayKind, type OverlayState, type WorkflowLayer } from './model';
import { SCENE, orbitPosition, type Palette, type SEdge, type SNode, type SceneLane, type SceneModel } from './scene-model';
import { cometRelated, cometStage, type CometBody, type CometSet } from './comets';

export interface SceneControls {
  zoom: (factor: number) => void;
  home: () => void;
}

/** The current tour stop as the renderer needs it. */
export interface SceneTour {
  /** The one line the stop lights; every other line dims. */
  edgeKey: string | null;
  /** Two stars the camera frames, when the stop's line joins two different ones. */
  frame: [string, string] | null;
}

/** A file the overlay plans that the graph does not have yet, drawn as a dashed ghost moon. */
interface GhostBody {
  key: string;
  path: string;
  name: string;
  kind: OverlayKind;
  phase: number;
}

export interface SceneProps {
  model: SceneModel;
  palette: Palette;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onHover?: (id: string | null) => void;
  /** Pixels on the right covered by the inspector; the view centres in what is left. */
  rightInset: number;
  controls: MutableRefObject<SceneControls | null>;
  /** Workflow map: the overview layer whose lines show. */
  layer?: WorkflowLayer;
  /** Workflow map: ticket comets, whether they show, the picked one and how to pick. */
  comets?: CometSet | null;
  showComets?: boolean;
  pickedComet?: string | null;
  onPickComet?: (id: string) => void;
  /** A guided tour's current stop: one bright line, and the camera on its node or both its ends. */
  tour?: SceneTour | null;
  /** System map: the ticket overlay's footprint. */
  overlay?: OverlayState | null;
}

const FOV = 45;
const TAN_HALF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------------------------------------
// Runtime shared by the director, the bodies, the lines and the DOM mark layer.
// ---------------------------------------------------------------------------------------------

interface Runtime {
  model: SceneModel;
  selected: string | null;
  hover: string | null;
  focusTop: SNode | null;
  focusMid: SNode | null;
  rightInset: number;
  adj: Map<string, Set<string>>;
  cam: { yaw: number; pitch: number; dist: number; target: THREE.Vector3 };
  goal: { yaw: number; pitch: number; dist: number };
  idle: number;
  t: number;
  /** World units per screen pixel at distance 1. */
  wpp1: number;
  H: number;
  marks: Map<string, { root: HTMLDivElement; label: HTMLDivElement | null }>;
  /** Workflow map: the active layer, and the eased overview-only fade for lanes and notes. */
  layer: WorkflowLayer;
  laneA: number;
  // ---- ticket comets (workflow map) ----
  comets: CometSet | null;
  showComets: boolean;
  /** Eased overall comet brightness: 0 while hidden, flown in or touring. */
  cometA: number;
  picked: string | null;
  /** Stages and parts the picked comet's evidence touches; everything else dims. */
  cometRel: Set<string> | null;
  /** Index of the picked comet's stage along the road. */
  pickedAt: number;
  stageAt: Map<string, number>;
  cometHover: string | null;
  pickComet: (id: string) => void;
  hoverComet: (id: string | null) => void;
  // ---- tours and the ticket overlay ----
  tour: SceneTour | null;
  tourEdge: SEdge | null;
  overlay: OverlayState | null;
  /** Ghost moons of the focused domain. */
  ghosts: GhostBody[];
  /** Eased upward shift of the view centre in pixels (the tour card's room). */
  lift: number;
}

const RuntimeContext = createContext<MutableRefObject<Runtime> | null>(null);
const useRuntime = () => useContext(RuntimeContext)!;

function focusOf(model: SceneModel, id: string | null): { top: SNode | null; mid: SNode | null } {
  const n = id ? model.nodes.get(id) : null;
  if (!n) return { top: null, mid: null };
  if (n.level === 0) return { top: n, mid: null };
  if (n.level === 1) return { top: n.parent, mid: n };
  return { top: n.parent!.parent, mid: n.parent };
}

const rootOf = (n: SNode): SNode => (n.level === 0 ? n : n.level === 1 ? n.parent! : n.parent!.parent!);

function touches(e: SEdge, id: string | null) {
  return !!id && (e.from === id || e.to === id || e.fromDomain === id || e.toDomain === id || e.fromFile === id || e.toFile === id);
}

/** Bodies drawn this frame: every system and domain, plus the moons of the focused domain only. */
function drawn(rt: Runtime): SNode[] {
  const out: SNode[] = [];
  for (const t of rt.model.tops) {
    out.push(t);
    for (const d of t.children) out.push(d);
  }
  if (rt.focusMid) for (const f of rt.focusMid.children) out.push(f);
  return out;
}

function homeDistance(rt: Runtime, W: number, H: number) {
  const effW = Math.max(200, W - (W > 900 ? rt.rightInset : 0));
  const home = rt.model.home;
  const dh = (home.radius * (rt.model.mode === 'workflow' ? 1 : 0.92)) / (TAN_HALF * (effW / H));
  // The workflow overview looks almost straight down, so its depth fills the screen's height.
  const dv = (home.depth * (rt.model.mode === 'workflow' ? 1.04 : 0.74)) / TAN_HALF;
  return Math.max(dh, dv, home.dist);
}

/** The home yaw nearest the current one, so going home never spins the long way round. */
const nearYaw = (from: number, to: number) => to + Math.round((from - to) / (Math.PI * 2)) * Math.PI * 2;

/**
 * Workflow lines: one layer at a time on the overview (first line of each group only), and a line
 * of another layer still shows when one of its ends is hovered, selected or flown into. The road
 * always shows. Hand-offs along the road and lines inside one star wait for a fly-in.
 */
function workflowAlpha(rt: Runtime, e: SEdge, hl: boolean) {
  const top = rt.focusTop;
  const mid = rt.focusMid;
  if (e.road) return mid ? 0.05 : top ? (touches(e, top.id) ? 0.35 : 0.08) : 0.78;
  if (!top) {
    if (!e.lead) return 0;
    if (e.layer !== rt.layer && !hl) return 0;
    return hl ? 0.95 : 0.5;
  }
  const near = touches(e, top.id) || touches(e, mid?.id ?? null);
  if (e.layer === rt.layer) return hl ? 0.95 : near ? 0.6 : 0.04;
  // Another layer's line: bright when its end is hovered, faint when its end is selected or flown into.
  if (touches(e, rt.hover)) return 0.95;
  return hl || near ? 0.2 : 0;
}

/**
 * A picked comet lights the road up to its stage and dims the road past it, as the approved design
 * does, and pushes back lines whose ends its folder's evidence does not touch.
 */
function cometLineAlpha(rt: Runtime, e: SEdge, al: number) {
  if (e.road) return (rt.stageAt.get(e.to) ?? 99) <= rt.pickedAt ? 0.7 : 0.12;
  const rel = rt.cometRel!;
  return rel.has(e.from) && rel.has(e.to) ? al : al * 0.25;
}

/** Where a note sits along its line: the middle, or near the guarded end for a stop mark. */
const STOP_AT = 0.82;

function flyDistance(n: SNode, wf: boolean) {
  // Workflow stars are big for the overview, so stand further back from them.
  if (wf && n.level === 0) return n.rings.length ? Math.max(380, n.rings[0] * 3.5) : Math.max(240, n.r * 11);
  if (n.level === 0) return n.rings.length ? Math.max(260, n.rings[0] * 2.9) : Math.max(150, n.r * 11);
  if (n.level === 1) return Math.max(110, (n.rings[n.rings.length - 1] ?? 30) * 3.4);
  return 110;
}

// ---------------------------------------------------------------------------------------------
// Director: positions, brightness, camera, projection.
// ---------------------------------------------------------------------------------------------

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const tmp3 = new THREE.Vector3();
/** Pixels the view centre rises during a tour, half the tour card's usual height. */
const TOUR_LIFT = 110;

function endpoint(rt: Runtime, sys: string, dom: string | undefined, file: string | undefined, out: THREE.Vector3) {
  const s = rt.model.nodes.get(sys);
  out.copy(s ? s.pos : tmp2.set(0, 0, 0));
  const d = dom ? rt.model.nodes.get(dom) : null;
  if (d) out.lerp(d.pos, d.reveal);
  const f = file ? rt.model.nodes.get(file) : null;
  if (f && f.parent === rt.focusMid) out.lerp(f.pos, f.reveal);
  return out;
}

function Director() {
  const rtRef = useRuntime();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);

  useFrame((_, rawDt) => {
    const rt = rtRef.current;
    const dt = Math.min(0.05, rawDt || 0.016);
    rt.t += dt;
    const t = rt.t;
    const k = 1 - Math.exp(-dt * 3.4);
    const k2 = 1 - Math.exp(-dt * 6);
    const { focusTop, focusMid } = rt;
    const list = drawn(rt);

    // Positions: systems stay put, domains ride their ring, moons ride their domain's rings.
    for (const n of list) {
      if (n.level === 0) n.pos.copy(n.base);
      else orbitPosition(n, t, n.pos);
    }

    const wf = rt.model.mode === 'workflow';

    // Brightness: vis says whether a level is shown, dim pushes everything outside the focus back.
    // The workflow overview keeps parts hidden until you fly into their star, as the design does.
    for (const n of list) {
      let v = 1;
      let d = 1;
      if (n.level === 1) v = focusTop === n.parent ? 1 : wf ? 0 : 0.3;
      if (n.level === 2) v = focusMid === n.parent ? 1 : 0;
      if (focusTop) {
        const root = rootOf(n);
        if (root !== focusTop) d = n.level === 0 && rt.adj.get(root.id)?.has(focusTop.id) ? 0.75 : 0.2;
        if (focusMid && n.level === 1 && n !== focusMid) d = 0.5;
        if (focusMid && n === focusTop) d = 0.3;
      }
      // A picked comet keeps the overview and pushes back what its folder's evidence does not touch.
      if (wf && rt.cometRel && !focusTop && n.level === 0 && !rt.cometRel.has(n.id)) d = 0.35;
      // A tour stop that frames a line between two stars pushes back every other star.
      const frame = rt.tour?.frame;
      if (frame && !frame.includes(rootOf(n).id)) d = 0.3;
      // The ticket overlay dims everything outside its footprint; untouched files of a touched domain less so.
      const ov = rt.overlay;
      if (ov && !wf && !ov.lit.has(n.id)) d *= n.level === 2 && n.parent && ov.lit.has(n.parent.id) ? 0.55 : 0.3;
      n.vis += (v - n.vis) * k2;
      n.dim += (d - n.dim) * k2;
      const reveal = n.level === 1 ? (focusTop === n.parent ? 1 : 0) : n.level === 2 ? (focusMid === n.parent ? 1 : 0) : 1;
      n.reveal += (reveal - n.reveal) * k;
    }

    // Lines: brightness and the current curve.
    for (const e of rt.model.edges) {
      const hl = touches(e, rt.hover) || touches(e, rt.selected);
      let al = 0.34;
      if (wf) {
        al = workflowAlpha(rt, e, hl);
        if (rt.cometRel && !focusTop) al = cometLineAlpha(rt, e, al);
      } else {
        if (focusTop) al = touches(e, focusTop.id) || touches(e, focusMid?.id ?? null) ? 0.6 : 0.04;
        if (hl) al = 0.95;
      }
      // A tour stop's line is the one bright line; the road stays faintly visible for bearings.
      if (rt.tour) al = e === rt.tourEdge ? 1 : e.road ? 0.2 : 0.05;
      const ov = rt.overlay;
      if (ov && !wf && !(ov.lit.has(e.fromDomain ?? e.from) || ov.lit.has(e.toDomain ?? e.to))) al *= 0.25;
      e.al += (al - e.al) * k2;
      endpoint(rt, e.from, e.fromDomain, e.fromFile, e.pa);
      endpoint(rt, e.to, e.toDomain, e.toFile, e.pb);
      const dx = e.pb.x - e.pa.x;
      const dz = e.pb.z - e.pa.z;
      const len = e.pa.distanceTo(e.pb);
      const hl2 = Math.hypot(dx, dz) || 1;
      if (e.zBend) {
        // Workflow loops and shortcuts bend straight down or up the screen, off the road.
        e.pc.set((e.pa.x + e.pb.x) / 2, (e.pa.y + e.pb.y) / 2 + len * e.lift, (e.pa.z + e.pb.z) / 2 + e.zBend);
      } else {
        e.pc.set(
          (e.pa.x + e.pb.x) / 2 - (dz / hl2) * len * e.bend,
          (e.pa.y + e.pb.y) / 2 + len * e.lift,
          (e.pa.z + e.pb.z) / 2 + (dx / hl2) * len * e.bend,
        );
      }
    }
    rt.laneA += ((focusTop ? 0 : 1) - rt.laneA) * k;

    // Camera: ease toward the goal; the target follows the focused body as it orbits.
    // The workflow overview stays level, so it never turns on its own.
    rt.idle += dt;
    if (!focusTop && !rt.tour && rt.model.home.spin && rt.idle > 3) rt.goal.yaw += dt * 0.025;
    let target = (focusMid || focusTop)?.pos ?? rt.model.home.target;
    const frame = rt.tour?.frame;
    const fa = frame && rt.model.nodes.get(frame[0]);
    const fb = frame && rt.model.nodes.get(frame[1]);
    if (fa && fb) target = tmp3.copy(fa.pos).add(fb.pos).multiplyScalar(0.5);
    rt.cam.target.lerp(target, k);
    rt.cam.yaw += (rt.goal.yaw - rt.cam.yaw) * k;
    rt.cam.pitch += (rt.goal.pitch - rt.cam.pitch) * k;
    rt.cam.dist += (rt.goal.dist - rt.cam.dist) * k;
    const cp = Math.cos(rt.cam.pitch);
    camera.position.set(
      rt.cam.target.x + rt.cam.dist * cp * Math.sin(rt.cam.yaw),
      rt.cam.target.y + rt.cam.dist * Math.sin(rt.cam.pitch),
      rt.cam.target.z + rt.cam.dist * cp * Math.cos(rt.cam.yaw),
    );
    camera.lookAt(rt.cam.target);
    const W = size.width;
    const H = size.height;
    const inset = W > 900 ? rt.rightInset : 0;
    // During a tour the card covers the bottom of the stage, so the view centres above it.
    rt.lift += ((rt.tour ? TOUR_LIFT : 0) - rt.lift) * k;
    if (Math.abs(rt.lift) < 0.5) rt.lift = 0;
    const lift = Math.round(rt.lift);
    if (camera.view?.offsetX !== inset / 2 || camera.view?.offsetY !== lift || camera.view?.fullWidth !== W || camera.view?.fullHeight !== H) {
      camera.setViewOffset(W, H, inset / 2, lift, W, H);
    }
    camera.updateMatrixWorld();
    rt.H = H;
    rt.wpp1 = (2 * TAN_HALF) / H;

    // Projection: screen position and pixel radius of every drawn body.
    for (const n of list) {
      const dist = camera.position.distanceTo(n.pos);
      const wpp = dist * rt.wpp1;
      const r = n.level === 0 ? n.r : n.r * (0.45 + 0.55 * n.vis);
      n.shown = Math.max(r, n.minPx * wpp);
      tmp.copy(n.pos).project(camera);
      n.onScreen = tmp.z < 1 && tmp.x > -1.3 && tmp.x < 1.3 && tmp.y > -1.3 && tmp.y < 1.3;
      n.sx = ((tmp.x + 1) / 2) * W;
      n.sy = ((1 - tmp.y) / 2) * H;
      n.sr = n.shown / wpp;
    }

    // The DOM mark layer: labels and rings follow their bodies.
    for (const n of list) {
      const m = rt.marks.get(n.id);
      if (!m) continue;
      const a = n.vis * n.dim;
      const hot = n.id === rt.hover || n.id === rt.selected;
      if (!n.onScreen || (a < 0.02 && !hot)) {
        if (m.root.style.display !== 'none') m.root.style.display = 'none';
        continue;
      }
      if (m.root.style.display === 'none') m.root.style.display = '';
      m.root.style.transform = `translate3d(${n.sx.toFixed(1)}px, ${n.sy.toFixed(1)}px, 0)`;
      m.root.style.setProperty('--r', `${n.sr.toFixed(1)}px`);
      m.root.style.opacity = String(hot ? 1 : Math.min(1, a * 1.1).toFixed(3));
      if (m.label) {
        // Files the ticket overlay plans always keep their name, however crowded the domain.
        const planned = n.level === 2 && !!rt.overlay?.fileKind.has(n.id);
        const show = n.level === 0 ? true : n.level === 1 ? n.vis > 0.75 : n.vis > 0.75 && (hot || planned || n.parent!.children.length <= 18);
        m.label.style.opacity = show || hot ? (n.level === 2 && !hot && !planned ? '0.8' : '1') : '0';
      }
    }

    const place = (m: { root: HTMLDivElement } | undefined, at: THREE.Vector3, a: number) => {
      if (!m) return;
      tmp.copy(at).project(camera);
      const on = a > 0.02 && tmp.z < 1 && tmp.x > -1.2 && tmp.x < 1.2 && tmp.y > -1.2 && tmp.y < 1.2;
      if (!on) {
        if (m.root.style.display !== 'none') m.root.style.display = 'none';
        return;
      }
      if (m.root.style.display === 'none') m.root.style.display = '';
      m.root.style.transform = `translate3d(${(((tmp.x + 1) / 2) * W).toFixed(1)}px, ${(((1 - tmp.y) / 2) * H).toFixed(1)}px, 0)`;
      m.root.style.opacity = Math.min(1, a).toFixed(3);
    };

    // The tour stop's line carries its label at the middle of its curve.
    const te = rt.tourEdge;
    if (te) place(rt.marks.get('tour:edge'), curveAt(te, 0.5, tmp2), te.al > 0.5 ? 1 : 0);

    // Ghost moons: the overlay's new files on a ring just outside the focused domain's real moons.
    const gd = focusMid;
    if (gd && rt.ghosts.length) {
      const outer = (gd.rings[gd.rings.length - 1] ?? gd.r * 2.2 + 6) + 9;
      const ct = Math.cos(gd.tilt);
      const st = Math.sin(gd.tilt);
      for (const g of rt.ghosts) {
        const ang = g.phase - t * 0.02;
        tmp2.set(gd.pos.x + Math.cos(ang) * outer, gd.pos.y - st * Math.sin(ang) * outer, gd.pos.z + ct * Math.sin(ang) * outer);
        const m = rt.marks.get(g.key);
        if (!m) continue;
        const wpp = camera.position.distanceTo(tmp2) * rt.wpp1;
        m.root.style.setProperty('--r', `${(Math.max(1.7, 1.6 * wpp) / wpp).toFixed(1)}px`);
        place(m, tmp2, gd.reveal * gd.dim);
      }
    }

    if (!wf) return;
    // Lane names fade out with the overview.
    rt.model.lanes.forEach((l, i) => place(rt.marks.get(`lane:${i}`), l.labelPos, rt.laneA * 0.9));
    // Line notes and stop marks ride their curve.
    const selLevel = rt.selected ? rt.model.nodes.get(rt.selected)?.level ?? 0 : 0;
    for (const e of rt.model.edges) {
      const note = rt.marks.get(`n:${e.key}`);
      if (note) {
        let a = 0;
        // The tour's own label stands in for the note of the tour's line.
        if (e === rt.tourEdge) a = 0;
        else if (!focusTop) a = e.note && e.al > 0.3 && (!e.road || rt.layer === 'journey') ? Math.min(1, e.al * 1.5) * rt.laneA : 0;
        else if (e.al > 0.85 && !e.road && (touches(e, rt.hover) || (selLevel > 0 && touches(e, rt.selected)))) a = 1;
        if (e.road) {
          // Above the tube, so it never covers the glints.
          tmp2.copy(e.roadPts![0]).lerp(e.roadPts![1], 0.5);
          tmp2.z -= 34;
        } else curveAt(e, 0.5, tmp2);
        place(note, tmp2, a);
      }
      const stop = rt.marks.get(`s:${e.key}`);
      if (stop) place(stop, curveAt(e, STOP_AT, tmp2), e.al > 0.1 ? Math.min(1, e.al * 1.6) : 0);
    }

    // Ticket comets: shown on the overview only, never during a fly-in.
    const set = rt.comets;
    if (!set) return;
    rt.cometA += ((rt.showComets && !focusTop && !rt.tour ? 1 : 0) - rt.cometA) * k2;
    for (const c of set.list) {
      const picked = rt.picked === c.id;
      const hot = picked || rt.cometHover === c.id;
      c.a = rt.cometA * (rt.picked ? (picked ? 1 : 0.22) : 1) * (c.dust ? 0.5 : 1);
      const wpp = camera.position.distanceTo(c.pos) * rt.wpp1;
      // Never smaller than about 11 screen pixels across the bright head, so clusters still read.
      const base = c.dust ? Math.max(2, 1.6 / wpp) : Math.max(3.4, 2.8 / wpp);
      c.rPx = base * (picked ? 1.3 + 0.08 * Math.sin(t * 4) : hot ? 1.2 : 1);
      tmp.copy(c.pos).project(camera);
      c.onScreen = tmp.z < 1 && tmp.x > -1.2 && tmp.x < 1.2 && tmp.y > -1.2 && tmp.y < 1.2;
      c.sx = ((tmp.x + 1) / 2) * W;
      c.sy = ((1 - tmp.y) / 2) * H;
      const m = rt.marks.get(`c:${c.id}`);
      if (!m) continue;
      if (!c.onScreen || c.a < 0.02) {
        if (m.root.style.display !== 'none') m.root.style.display = 'none';
        continue;
      }
      if (m.root.style.display === 'none') m.root.style.display = '';
      m.root.style.transform = `translate3d(${c.sx.toFixed(1)}px, ${c.sy.toFixed(1)}px, 0)`;
      m.root.style.setProperty('--r', `${c.rPx.toFixed(1)}px`);
      m.root.style.opacity = (hot ? rt.cometA : Math.min(1, c.a * 1.15)).toFixed(3);
    }
    if (set.dustNote) place(rt.marks.get('c:dust'), set.dustNote.pos, rt.cometA * (rt.picked ? 0.35 : 0.85));
  }, -1);

  return null;
}

// ---------------------------------------------------------------------------------------------
// Materials and textures
// ---------------------------------------------------------------------------------------------

// three.js defines USE_INSTANCING_COLOR for the vertex stage only, so the colour is chosen here
// and handed to the fragment stage in a varying.
const BODY_VERT = /* glsl */ `
  uniform vec3 uColor;
  varying vec3 vN;
  varying vec3 vCol;
  void main() {
    vCol = uColor;
    vec4 local = vec4(position, 1.0);
    vec3 nrm = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      nrm = mat3(instanceMatrix) * nrm;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vCol = instanceColor;
    #endif
    vN = normalize(normalMatrix * nrm);
    gl_Position = projectionMatrix * modelViewMatrix * local;
  }
`;

// A fake key light from the upper left in view space, so every body reads like the approved
// design's shaded sphere whatever side of it the camera is on. Stars are white-hot in the middle.
const BODY_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform float uStar;
  uniform float uWhite;
  varying vec3 vN;
  varying vec3 vCol;
  void main() {
    vec3 col = vCol;
    vec3 n = normalize(vN);
    vec3 L = normalize(vec3(-0.45, 0.5, 0.75));
    float d = max(dot(n, L), 0.0);
    float facing = max(n.z, 0.0);
    vec3 planet = mix(col * 0.38, col, smoothstep(0.0, 0.65, d));
    planet = mix(planet, mix(col, vec3(1.0), 0.6), pow(d, 6.0) * 0.85);
    planet += pow(1.0 - facing, 3.0) * 0.22 * col;
    vec3 star = mix(col * 0.9, mix(col, vec3(1.0), 0.45), smoothstep(0.2, 0.75, facing));
    star = mix(star, vec3(1.0), smoothstep(0.86, 1.0, facing) * 0.75);
    star += pow(1.0 - facing, 2.0) * 0.25 * col;
    vec3 c = mix(planet, star, uStar);
    c = mix(c, vec3(1.0), uWhite);
    gl_FragColor = vec4(c, uOpacity);
  }
`;

function bodyMaterial(color: THREE.Color, star: boolean) {
  return new THREE.ShaderMaterial({
    vertexShader: BODY_VERT,
    fragmentShader: BODY_FRAG,
    transparent: true,
    uniforms: {
      uColor: { value: color.clone() },
      uOpacity: { value: 1 },
      uStar: { value: star ? 1 : 0 },
      uWhite: { value: 0 },
    },
  });
}

function radialTexture(stops: [number, number][]) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of stops) grad.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#fff';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(64, 64, 58, 0, Math.PI * 2);
  g.stroke();
  return new THREE.CanvasTexture(c);
}

interface Assets {
  sphere: THREE.SphereGeometry;
  moon: THREE.SphereGeometry;
  glow: THREE.Texture;
  corona: THREE.Texture;
  ring: THREE.Texture;
}

const AssetsContext = createContext<Assets | null>(null);

function AssetsProvider({ children }: { children: ReactNode }) {
  const assets = useMemo<Assets>(
    () => ({
      sphere: new THREE.SphereGeometry(1, 40, 28),
      moon: new THREE.SphereGeometry(1, 16, 12),
      glow: radialTexture([[0, 1], [0.4, 0.35], [1, 0]]),
      corona: radialTexture([[0, 1], [0.12, 0.6], [0.3, 0.27], [0.6, 0.07], [1, 0]]),
      ring: ringTexture(),
    }),
    [],
  );
  useEffect(
    () => () => {
      assets.sphere.dispose();
      assets.moon.dispose();
      assets.glow.dispose();
      assets.corona.dispose();
      assets.ring.dispose();
    },
    [assets],
  );
  return <AssetsContext.Provider value={assets}>{children}</AssetsContext.Provider>;
}

// ---------------------------------------------------------------------------------------------
// Backdrop: space, a soft nebula wash that drifts with the camera, and a vignette.
// ---------------------------------------------------------------------------------------------

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }
`;

const NEBULA_FRAG = /* glsl */ `
  uniform vec3 uSpace; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC;
  uniform vec2 uRes; uniform float uOx;
  varying vec2 vUv;
  float blob(vec2 p, vec2 c, float r) {
    vec2 d = (p - c) * vec2(uRes.x / uRes.y, 1.0);
    return clamp(1.0 - length(d) / r, 0.0, 1.0);
  }
  void main() {
    float asp = uRes.x / uRes.y;
    vec3 col = uSpace;
    col = mix(col, uA, 0.20 * blob(vUv, vec2(0.2 + uOx, 0.82), 0.6 * asp));
    col = mix(col, uB, 0.17 * blob(vUv, vec2(0.78 - uOx, 0.10), 0.55 * asp));
    col = mix(col, uC, 0.06 * blob(vUv, vec2(0.62 + uOx * 0.5, 0.95), 0.4 * asp));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const VIGNETTE_FRAG = /* glsl */ `
  uniform vec2 uRes;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * uRes;
    float d = length(p);
    float a = smoothstep(uRes.y * 0.35, max(uRes.x, uRes.y) * 0.75, d) * 0.5;
    gl_FragColor = vec4(0.0, 0.0, 0.0, a);
  }
`;

function Backdrop({ palette }: { palette: Palette }) {
  const rtRef = useRuntime();
  const size = useThree((s) => s.size);
  const nebula = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: NEBULA_FRAG,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uSpace: { value: SCENE.space.clone() },
          uA: { value: palette.accent.clone() },
          uB: { value: palette.violet.clone() },
          uC: { value: palette.red.clone() },
          uRes: { value: new THREE.Vector2(1, 1) },
          uOx: { value: 0 },
        },
      }),
    [palette],
  );
  const vignette = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: VIGNETTE_FRAG,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        uniforms: { uRes: { value: new THREE.Vector2(1, 1) } },
      }),
    [],
  );
  useEffect(() => () => nebula.dispose(), [nebula]);
  useEffect(() => () => vignette.dispose(), [vignette]);
  useFrame(() => {
    nebula.uniforms.uRes.value.set(size.width, size.height);
    vignette.uniforms.uRes.value.set(size.width, size.height);
    nebula.uniforms.uOx.value = (Math.sin(rtRef.current.cam.yaw) * 70) / Math.max(1, size.width);
  });
  return (
    <>
      <mesh renderOrder={-1000} frustumCulled={false} material={nebula}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <mesh renderOrder={1000} frustumCulled={false} material={vignette}>
        <planeGeometry args={[2, 2]} />
      </mesh>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Point sprites: the starfield and the flow sparks share one shader.
// ---------------------------------------------------------------------------------------------

const POINT_VERT = /* glsl */ `
  attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
  uniform float uPx; uniform float uTime;
  varying vec3 vColor; varying float vAlpha;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    #ifdef TWINKLE
      vAlpha *= 0.75 + 0.25 * sin(uTime * 1.3 + position.x * 0.013 + position.z * 0.007);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPx;
  }
`;

const POINT_FRAG = /* glsl */ `
  varying vec3 vColor; varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    #ifdef TWINKLE
      float a = smoothstep(1.0, 0.2, d);
    #else
      float a = 1.0 - smoothstep(0.0, 1.0, d);
      a *= a;
    #endif
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`;

function pointMaterial(twinkle: boolean) {
  return new THREE.ShaderMaterial({
    vertexShader: POINT_VERT,
    fragmentShader: POINT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    defines: twinkle ? { TWINKLE: '' } : {},
    uniforms: { uPx: { value: 1 }, uTime: { value: 0 } },
  });
}

function pointGeometry(count: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(count), 1));
  g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(count), 1));
  return g;
}

function Starfield() {
  const ref = useRef<THREE.Points>(null);
  const dpr = useThree((s) => s.viewport.dpr);
  const { geo, mat } = useMemo(() => {
    const n = 900;
    const geo = pointGeometry(n);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const col = geo.getAttribute('aColor') as THREE.BufferAttribute;
    const size = geo.getAttribute('aSize') as THREE.BufferAttribute;
    const alpha = geo.getAttribute('aAlpha') as THREE.BufferAttribute;
    let seed = 7;
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1;
      const a = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const m = rnd() ** 3;
      pos.setXYZ(i, s * Math.cos(a) * 9000, u * 9000, s * Math.sin(a) * 9000);
      col.setXYZ(i, 1, 1, 1);
      size.setX(i, 1.4 + m * 2.4);
      alpha.setX(i, 0.12 + m * 0.7);
    }
    return { geo, mat: pointMaterial(true) };
  }, []);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  useFrame(({ camera, clock }) => {
    // The stars sit at infinity: they turn with the camera but never get closer.
    ref.current?.position.copy(camera.position);
    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uPx.value = dpr;
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={-900} />;
}

// ---------------------------------------------------------------------------------------------
// Bodies
// ---------------------------------------------------------------------------------------------

interface PickHandlers {
  onPick: (id: string) => void;
  onHoverId: (id: string | null) => void;
}

function pickProps(id: string, h: PickHandlers) {
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (e.delta > 5) return;
      e.stopPropagation();
      h.onPick(id);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      h.onHoverId(id);
    },
    onPointerOut: () => h.onHoverId(null),
  };
}

/** A body can be picked once it is shown at least this much, as in the approved design. */
const pickable = (n: SNode) => n.vis > 0.6 && n.vis * n.dim > 0.15;

function Body({ n, h }: { n: SNode; h: PickHandlers }) {
  const assets = useContext(AssetsContext)!;
  const rtRef = useRuntime();
  const group = useRef<THREE.Group>(null);
  const core = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Sprite>(null);
  const ring = useRef<THREE.Sprite>(null);
  const hit = useRef<THREE.Mesh>(null);
  const client = n.ringed;
  const mat = useMemo(() => bodyMaterial(client ? SCENE.light : n.color, n.star), [n, client]);
  const glowMat = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: n.star ? assets.corona : assets.glow,
        color: n.color,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [n, assets],
  );
  const ringMat = useMemo(
    () => (client ? new THREE.SpriteMaterial({ map: assets.ring, color: n.color, transparent: true, depthWrite: false }) : null),
    [n, client, assets],
  );
  useEffect(
    () => () => {
      mat.dispose();
      glowMat.dispose();
      ringMat?.dispose();
    },
    [mat, glowMat, ringMat],
  );

  useFrame(({ camera }) => {
    const g = group.current;
    if (!g) return;
    const rt = rtRef.current;
    const a = n.vis * n.dim;
    g.visible = a > 0.01;
    if (!g.visible) return;
    g.position.copy(n.pos);
    const r = n.shown;
    mat.uniforms.uOpacity.value = a;
    if (client) {
      core.current!.scale.setScalar(r * 0.38);
      ring.current!.scale.setScalar(r * 2);
      ringMat!.opacity = a;
      glow.current!.scale.setScalar(r * 6);
      glowMat.opacity = a * 0.22;
    } else {
      core.current!.scale.setScalar(r);
      const pulse = n.star ? 1 + 0.04 * Math.sin(rt.t * 1.4 + n.base.x) : 1;
      glow.current!.scale.setScalar(r * (n.star ? 8.8 : 4.6) * pulse);
      glowMat.opacity = a * (n.star ? 0.5 : 0.28);
    }
    const on = pickable(n);
    hit.current!.layers.set(on ? 0 : 31);
    const wpp = camera.position.distanceTo(n.pos) * rt.wpp1;
    hit.current!.scale.setScalar(Math.max(r * 1.25, 11 * wpp));
  });

  return (
    <group ref={group}>
      <sprite ref={glow} material={glowMat} renderOrder={1} />
      <mesh ref={core} geometry={assets.sphere} material={mat} renderOrder={2} />
      {ringMat && <sprite ref={ring} material={ringMat} renderOrder={2} />}
      <mesh ref={hit} geometry={assets.moon} {...pickProps(n.id, h)}>
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** The focused domain's files, as one instanced mesh. Only this domain's moons are ever built. */
function Moons({ domain, h, overlay }: { domain: SNode; h: PickHandlers; overlay: OverlayState | null }) {
  const assets = useContext(AssetsContext)!;
  const rtRef = useRuntime();
  const files = domain.children;
  const mesh = useRef<THREE.InstancedMesh>(null);
  const hitMesh = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => bodyMaterial(SCENE.moon, false), []);
  const hitMat = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), []);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  useEffect(
    () => () => {
      mat.dispose();
      hitMat.dispose();
    },
    [mat, hitMat],
  );
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    // One opacity serves every moon, so the overlay dims a file outside its footprint by darkening
    // its colour instead, and turns a file to modify white.
    const c = new THREE.Color();
    files.forEach((f, i) => {
      if (!overlay) c.copy(f.color);
      else if (overlay.fileKind.get(f.id) === 'modify') c.copy(SCENE.light);
      else if (overlay.lit.has(f.id)) c.copy(f.color);
      else c.copy(f.color).multiplyScalar(0.4);
      m.setColorAt(i, c);
    });
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [files, overlay]);

  useFrame(({ camera }) => {
    const m = mesh.current;
    const hm = hitMesh.current;
    if (!m || !hm) return;
    const rt = rtRef.current;
    const a = files[0] ? files[0].vis * domain.dim : 0;
    m.visible = a > 0.01;
    mat.uniforms.uOpacity.value = a;
    const kinds = rt.overlay?.fileKind;
    files.forEach((f, i) => {
      // Files the ticket modifies are drawn larger as well as white.
      sc.setScalar(f.shown * (kinds?.get(f.id) === 'modify' ? 1.4 : 1));
      m4.compose(f.pos, q, sc);
      m.setMatrixAt(i, m4);
      const wpp = camera.position.distanceTo(f.pos) * rt.wpp1;
      sc.setScalar(Math.max(f.shown * 1.6, 8 * wpp));
      m4.compose(f.pos, q, sc);
      hm.setMatrixAt(i, m4);
    });
    m.instanceMatrix.needsUpdate = true;
    hm.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    hm.computeBoundingSphere();
    hm.layers.set(files[0] && pickable(files[0]) ? 0 : 31);
  });

  const id = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.instanceId != null ? files[e.instanceId]?.id : undefined);
  return (
    <>
      <instancedMesh ref={mesh} args={[assets.moon, mat, files.length]} frustumCulled={false} renderOrder={2} />
      <instancedMesh
        ref={hitMesh}
        args={[assets.moon, hitMat, files.length]}
        frustumCulled={false}
        onClick={(e) => {
          if (e.delta > 5) return;
          const f = id(e);
          if (!f) return;
          e.stopPropagation();
          h.onPick(f);
        }}
        onPointerMove={(e) => {
          const f = id(e);
          if (!f) return;
          e.stopPropagation();
          if (rtRef.current.hover !== f) h.onHoverId(f);
        }}
        onPointerOut={() => h.onHoverId(null)}
      />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Orbit rings and flow lines
// ---------------------------------------------------------------------------------------------

const UNIT_CIRCLE = Array.from({ length: 97 }, (_, i) => {
  const a = (i / 96) * Math.PI * 2;
  return [Math.cos(a), 0, Math.sin(a)] as [number, number, number];
});

function OrbitRing({ n, radius, inner }: { n: SNode; radius: number; inner?: boolean }) {
  const rtRef = useRuntime();
  const group = useRef<THREE.Group>(null);
  const line = useRef<THREE.Object3D & { material: THREE.Material & { opacity: number } }>(null);
  useFrame(() => {
    const g = group.current;
    const l = line.current;
    if (!g || !l) return;
    const rt = rtRef.current;
    const on = n === rt.focusTop || n === rt.focusMid;
    // The workflow overview shows no part rings; a star's ring appears when you fly in.
    const rest = rt.model.mode === 'workflow' ? 0 : inner ? 0.05 : 0.07;
    const a = (on ? 0.26 : rest) * n.vis * n.dim;
    g.visible = a > 0.008;
    g.position.copy(n.pos);
    l.material.opacity = a;
  });
  return (
    <group ref={group} rotation={[n.tilt, 0, 0]} scale={radius}>
      <Line ref={line as never} points={UNIT_CIRCLE} color={n.color} lineWidth={1} transparent depthWrite={false} />
    </group>
  );
}

const SEG = 24;
const curveAt = (e: SEdge, u: number, out: THREE.Vector3) => {
  const v = 1 - u;
  return out.set(
    v * v * e.pa.x + 2 * v * u * e.pc.x + u * u * e.pb.x,
    v * v * e.pa.y + 2 * v * u * e.pc.y + u * u * e.pb.y,
    v * v * e.pa.z + 2 * v * u * e.pc.z + u * u * e.pb.z,
  );
};

type Line2Like = THREE.Mesh & {
  geometry: THREE.BufferGeometry;
  material: THREE.Material & { opacity: number; linewidth: number };
  computeLineDistances: () => unknown;
};

function FlowLine({ e }: { e: SEdge }) {
  const ref = useRef<Line2Like>(null);
  const points = useMemo(() => Array.from({ length: SEG + 1 }, () => [0, 0, 0] as [number, number, number]), []);
  const colors = useMemo(() => Array.from({ length: SEG + 1 }, (_, i) => e.colorA.clone().lerp(e.colorB, i / SEG)), [e]);
  const p = useMemo(() => new THREE.Vector3(), []);
  const q = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const l = ref.current;
    if (!l) return;
    l.visible = e.al > 0.015;
    if (!l.visible) return;
    const start = l.geometry.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute;
    const arr = start.data.array as Float32Array;
    curveAt(e, 0, p);
    for (let i = 0; i < SEG; i++) {
      curveAt(e, (i + 1) / SEG, q);
      const o = i * 6;
      arr[o] = p.x;
      arr[o + 1] = p.y;
      arr[o + 2] = p.z;
      arr[o + 3] = q.x;
      arr[o + 4] = q.y;
      arr[o + 5] = q.z;
      p.copy(q);
    }
    start.data.needsUpdate = true;
    if (e.dashed) l.computeLineDistances();
    l.material.opacity = e.al;
    l.material.linewidth = e.al > 0.8 ? 1.6 : 1;
  });
  return (
    <Line
      ref={ref as never}
      points={points}
      vertexColors={colors}
      lineWidth={1}
      dashed={e.dashed}
      dashSize={e.dotted ? 2 : 6}
      gapSize={e.dotted ? 5 : 7}
      transparent
      depthWrite={false}
      blending={THREE.AdditiveBlending}
      frustumCulled={false}
      renderOrder={0}
    />
  );
}

/** A stretch of the workflow road: a thick tube in world units, a soft glow and an arrowhead. */
function RoadLine({ e }: { e: SEdge }) {
  const rtRef = useRuntime();
  const core = useRef<Line2Like>(null);
  const glow = useRef<Line2Like>(null);
  const [a, b] = e.roadPts!;
  const points = useMemo(() => [a.toArray(), b.toArray()] as [number, number, number][], [a, b]);
  const colors = useMemo(() => [e.colorA, e.colorB], [e]);
  const tip = useMemo(() => {
    const geo = new THREE.ConeGeometry(11, 26, 16);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: e.colorB, transparent: true, depthWrite: false });
    const dir = b.clone().sub(a).normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    return { geo, mat, quat, pos: b.clone().addScaledVector(dir, 10) };
  }, [a, b, e]);
  useEffect(
    () => () => {
      tip.geo.dispose();
      tip.mat.dispose();
    },
    [tip],
  );
  useFrame(() => {
    const show = e.al > 0.015;
    if (core.current) {
      core.current.visible = show;
      core.current.material.opacity = e.al;
    }
    if (glow.current) {
      glow.current.visible = show;
      // Only on the overview: up close the soft glow would cover the parts.
      glow.current.material.opacity = e.al * 0.22 * rtRef.current.laneA;
    }
    tip.mat.opacity = e.al;
  });
  return (
    <>
      <Line ref={glow as never} points={points} vertexColors={colors} worldUnits lineWidth={30} transparent depthWrite={false} blending={THREE.AdditiveBlending} renderOrder={0} />
      <Line ref={core as never} points={points} vertexColors={colors} worldUnits lineWidth={8} transparent depthWrite={false} renderOrder={1} />
      <mesh geometry={tip.geo} material={tip.mat} position={tip.pos} quaternion={tip.quat} renderOrder={1} />
    </>
  );
}

const LANE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

// A faint band that fades out toward both ends, as in the approved design.
const LANE_FRAG = /* glsl */ `
  uniform float uA;
  varying vec2 vUv;
  void main() {
    float x = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 2.0);
    float y = smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.18, 1.0 - vUv.y);
    gl_FragColor = vec4(1.0, 1.0, 1.0, uA * x * y);
  }
`;

/** The workflow overview's lane bands: who starts it on top, the journey, what is read and written below. */
function Lanes({ lanes }: { lanes: SceneLane[] }) {
  const rtRef = useRuntime();
  const items = useMemo(
    () =>
      lanes.map((l) => {
        const journey = l.z0 <= 0 && l.z1 >= 0;
        const mat = new THREE.ShaderMaterial({
          vertexShader: LANE_VERT,
          fragmentShader: LANE_FRAG,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: { uA: { value: 0 } },
        });
        return { l, mat, peak: journey ? 0.025 : 0.065 };
      }),
    [lanes],
  );
  useEffect(() => () => items.forEach((i) => i.mat.dispose()), [items]);
  useFrame(() => {
    for (const i of items) i.mat.uniforms.uA.value = i.peak * rtRef.current.laneA;
  });
  return (
    <>
      {items.map(({ l, mat }, i) => (
        <mesh key={i} material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[(l.x0 + l.x1) / 2, -2, (l.z0 + l.z1) / 2]} renderOrder={-10}>
          <planeGeometry args={[l.x1 - l.x0, l.z1 - l.z0]} />
        </mesh>
      ))}
    </>
  );
}

const SPARKS = 3;
const TRAIL = 6;

function Sparks({ edges, palette }: { edges: SEdge[]; palette: Palette }) {
  const rtRef = useRuntime();
  const dpr = useThree((s) => s.viewport.dpr);
  const max = Math.max(1, edges.reduce((s, e) => s + e.lanes.length, 0) * SPARKS * TRAIL);
  const { geo, mat } = useMemo(() => ({ geo: pointGeometry(max), mat: pointMaterial(false) }), [max]);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const t = rtRef.current.t;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const col = geo.getAttribute('aColor') as THREE.BufferAttribute;
    const size = geo.getAttribute('aSize') as THREE.BufferAttribute;
    const alpha = geo.getAttribute('aAlpha') as THREE.BufferAttribute;
    let i = 0;
    for (const e of edges) {
      if (e.al < 0.015 || !e.lanes.length || e.blocked) continue;
      const c = e.data.stale ? palette.amber : e.spark;
      // The road carries two bigger, quicker glints so it reads as one direction at a glance.
      const n = e.road ? 2 : SPARKS;
      const speed = e.road ? 0.22 : 0.16;
      const big = e.road ? 13 : 9;
      for (const lane of e.lanes) {
        for (let s = 0; s < n; s++) {
          const tt = (((t * speed + e.phase + s / n) % 1) + 1) % 1;
          for (let j = 0; j < TRAIL; j++) {
            const u = Math.max(0, tt - j * 0.012);
            curveAt(e, lane < 0 ? 1 - u : u, v);
            pos.setXYZ(i, v.x, v.y, v.z);
            col.setXYZ(i, c.r, c.g, c.b);
            size.setX(i, big * (1 - j / 7));
            alpha.setX(i, e.al * (1 - j / TRAIL) * 0.9);
            i++;
          }
        }
      }
    }
    geo.setDrawRange(0, i);
    pos.needsUpdate = col.needsUpdate = size.needsUpdate = alpha.needsUpdate = true;
    mat.uniforms.uPx.value = dpr;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={3} />;
}

// ---------------------------------------------------------------------------------------------
// Ticket comets: a bright head in the stage's colour with a short tail pointing back along the road.
// ---------------------------------------------------------------------------------------------

/** World units the tail reaches back along the road (toward the previous stage, at -x). */
const TAIL = 28;

function Comet({ c, glowTex, discTex }: { c: CometBody; glowTex: THREE.Texture; discTex: THREE.Texture }) {
  const rtRef = useRuntime();
  const glow = useRef<THREE.Sprite>(null);
  const core = useRef<THREE.Sprite>(null);
  const tail = useRef<Line2Like>(null);
  const group = useRef<THREE.Group>(null);
  const mats = useMemo(
    () => ({
      glow: new THREE.SpriteMaterial({ map: glowTex, color: c.color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }),
      core: new THREE.SpriteMaterial({ map: discTex, color: SCENE.light.clone().lerp(c.color, c.dust ? 0.6 : 0.12), transparent: true, depthWrite: false, depthTest: false }),
    }),
    [c, glowTex, discTex],
  );
  useEffect(
    () => () => {
      mats.glow.dispose();
      mats.core.dispose();
    },
    [mats],
  );
  // The tail fades to black, which reads as transparent under additive blending.
  const tailPts = useMemo(() => [[0, 0, 0], [-TAIL, 0, 0]] as [number, number, number][], []);
  const tailCols = useMemo(() => [c.color.clone(), new THREE.Color(0, 0, 0)], [c]);
  useFrame(({ camera }) => {
    const g = group.current;
    if (!g) return;
    g.visible = c.a > 0.01;
    if (!g.visible) return;
    const wpp = camera.position.distanceTo(c.pos) * rtRef.current.wpp1;
    const r = c.rPx * wpp;
    core.current!.scale.setScalar(r * 2);
    mats.core.opacity = Math.min(1, c.a * 1.1);
    glow.current!.scale.setScalar(r * 8);
    mats.glow.opacity = c.a * 0.55;
    const l = tail.current;
    if (l) {
      // Never shorter than a few head widths, so the direction still reads when zoomed out.
      l.scale.set(Math.max(1, (c.rPx * 4 * wpp) / TAIL), 1, 1);
      l.material.opacity = c.a * 0.9;
      l.material.linewidth = c.rPx * 1.5;
    }
  });
  return (
    <group ref={group} position={c.pos}>
      {!c.dust && (
        <Line ref={tail as never} points={tailPts} vertexColors={tailCols} lineWidth={4} transparent depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} renderOrder={4} />
      )}
      <sprite ref={glow} material={mats.glow} renderOrder={5} />
      <sprite ref={core} material={mats.core} renderOrder={6} />
    </group>
  );
}

function Comets({ set }: { set: CometSet }) {
  const assets = useContext(AssetsContext)!;
  const disc = useMemo(() => radialTexture([[0, 1], [0.72, 1], [0.86, 0.6], [1, 0]]), []);
  useEffect(() => () => disc.dispose(), [disc]);
  return (
    <>
      {set.list.map((c) => (
        <Comet key={c.id} c={c} glowTex={assets.glow} discTex={disc} />
      ))}
    </>
  );
}

/** The comet under a point (canvas pixels), within a few pixels of its head. */
function cometAt(rt: Runtime, x: number, y: number): string | null {
  const set = rt.comets;
  if (!set || rt.cometA < 0.4) return null;
  let best: string | null = null;
  let bd = Infinity;
  for (const c of set.list) {
    if (!c.onScreen || c.a < 0.08) continue;
    const d = Math.hypot(c.sx - x, c.sy - y);
    const reach = Math.max(c.dust ? 7 : 11, c.rPx + 4);
    if (d < reach && d < bd) {
      bd = d;
      best = c.id;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------------------------
// Input: drag to orbit, wheel to zoom. Clicks are left to the bodies' own handlers.
// ---------------------------------------------------------------------------------------------

function Input() {
  const rtRef = useRuntime();
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const el = gl.domElement;
    let drag: { x: number; y: number; moved: boolean } | null = null;
    const local = (e: PointerEvent): [number, number] => {
      const r = el.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, moved: false };
    };
    const move = (e: PointerEvent) => {
      const rt = rtRef.current;
      rt.idle = 0;
      if (!drag && rt.comets && e.target === el) {
        const id = cometAt(rt, ...local(e));
        if (id !== rt.cometHover) {
          rt.cometHover = id;
          rt.hoverComet(id);
        }
        el.style.cursor = id || rt.hover ? 'pointer' : 'grab';
      }
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      rt.goal.yaw -= dx * 0.005;
      rt.goal.pitch = clamp(rt.goal.pitch + dy * 0.005, -0.15, 1.5);
      drag.x = e.clientX;
      drag.y = e.clientY;
      el.style.cursor = 'grabbing';
    };
    const up = (e: PointerEvent) => {
      const rt = rtRef.current;
      // A click (not a drag) on a comet's head picks it; bodies handle their own clicks.
      if (drag && !drag.moved && e.target === el && rt.comets && !rt.hover) {
        const id = cometAt(rt, ...local(e));
        if (id) rt.pickComet(id);
      }
      drag = null;
      el.style.cursor = rt.hover || rt.cometHover ? 'pointer' : 'grab';
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const rt = rtRef.current;
      rt.idle = 0;
      rt.goal.dist = clamp(rt.goal.dist * Math.exp(e.deltaY * 0.0012), 40, 9000);
    };
    el.style.cursor = 'grab';
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      el.removeEventListener('wheel', wheel);
    };
  }, [gl, rtRef]);
  return null;
}

/** Keeps the goal in step with the selection, and exposes zoom and home to the chrome. */
function CameraGoals({ controls }: { controls: SceneProps['controls'] }) {
  const rtRef = useRuntime();
  const size = useThree((s) => s.size);
  const first = useRef(true);
  const sel = rtRef.current.selected;
  const inset = rtRef.current.rightInset;
  const model = rtRef.current.model;
  const frameKey = rtRef.current.tour?.frame?.join('>') ?? '';

  useEffect(() => {
    const rt = rtRef.current;
    const n = sel ? rt.model.nodes.get(sel) : null;
    const fly = rt.focusMid || rt.focusTop;
    const frame = rt.tour?.frame;
    const fa = frame && rt.model.nodes.get(frame[0]);
    const fb = frame && rt.model.nodes.get(frame[1]);
    if (fa && fb) {
      // Stand back far enough to see both ends of the stop's line, side on to it.
      const len = fa.base.distanceTo(fb.base);
      const effW = Math.max(200, size.width - (size.width > 900 ? rt.rightInset : 0));
      rt.goal.dist = Math.max(len * 1.25 + 260, (len * 0.62 + 140) / (TAN_HALF * (effW / size.height)));
      if (rt.model.mode === 'workflow') {
        // The workflow map reads like a diagram, so it keeps its own orientation and tilts a little.
        rt.goal.pitch = 0.95;
        rt.goal.yaw = nearYaw(rt.cam.yaw, rt.model.home.yaw);
      } else {
        rt.goal.pitch = 0.4;
        const side = Math.atan2(-(fb.base.z - fa.base.z), fb.base.x - fa.base.x);
        const a = nearYaw(rt.cam.yaw, side);
        const b = nearYaw(rt.cam.yaw, side + Math.PI);
        rt.goal.yaw = Math.abs(a - rt.cam.yaw) < Math.abs(b - rt.cam.yaw) ? a : b;
      }
      rt.idle = 0;
    } else if (!n || !fly) {
      const home = rt.model.home;
      rt.goal.dist = homeDistance(rt, size.width, size.height);
      rt.goal.pitch = home.pitch;
      // The workflow overview always comes back to its level, near top-down angle.
      if (!home.spin) rt.goal.yaw = nearYaw(rt.cam.yaw, home.yaw);
      if (first.current) {
        // Arrive from far out, as the approved design does on load.
        rt.goal.yaw = home.yaw;
        rt.cam.dist = rt.goal.dist * (home.spin ? 1.9 : 1.45);
        rt.cam.pitch = home.spin ? rt.goal.pitch + 0.25 : rt.goal.pitch - 0.45;
        rt.cam.yaw = home.spin ? rt.goal.yaw - 0.5 : rt.goal.yaw;
        rt.cam.target.copy(home.target);
      }
    } else {
      rt.goal.dist = flyDistance(fly, rt.model.mode === 'workflow');
      rt.goal.pitch = 0.36;
    }
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, model, inset, size.width, size.height, frameKey]);

  useImperativeHandle(
    controls,
    () => ({
      zoom: (f) => {
        const rt = rtRef.current;
        rt.goal.dist = clamp(rt.goal.dist * f, 40, 9000);
        rt.idle = 0;
      },
      home: () => {
        const rt = rtRef.current;
        rt.goal.dist = homeDistance(rt, size.width, size.height);
        rt.goal.pitch = rt.model.home.pitch;
        if (!rt.model.home.spin) rt.goal.yaw = nearYaw(rt.cam.yaw, rt.model.home.yaw);
      },
    }),
    [rtRef, size.width, size.height],
  );
  return null;
}

// ---------------------------------------------------------------------------------------------
// DOM mark layer: labels and rings, positioned by the director.
// ---------------------------------------------------------------------------------------------

function Ring({ gap, color, width = 1, dashed, spin, soft }: { gap: number; color: string; width?: number; dashed?: boolean; spin?: number; soft?: boolean }) {
  const r = `calc(var(--r) + ${gap}px)`;
  return (
    <span
      className={spin ? 'absolute animate-spin rounded-full' : 'absolute rounded-full'}
      style={{
        width: `calc(2 * ${r})`,
        height: `calc(2 * ${r})`,
        left: `calc(-1 * ${r})`,
        top: `calc(-1 * ${r})`,
        border: `${width}px ${dashed ? 'dashed' : 'solid'} ${color}`,
        opacity: soft ? 0.55 : 1,
        animationDuration: spin ? `${spin}s` : undefined,
      }}
    />
  );
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Workflow-only marks that ride lines and lanes: line notes, stop marks and lane names. */
function WorkflowMarks({ rtRef, model, focusTop }: { rtRef: MutableRefObject<Runtime>; model: SceneModel; focusTop: SNode | null }) {
  const reg = (key: string) => (el: HTMLDivElement | null) => {
    const marks = rtRef.current.marks;
    if (el) marks.set(key, { root: el, label: null });
    else marks.delete(key);
  };
  const hidden = { display: 'none', willChange: 'transform' } as const;
  return (
    <>
      {model.lanes.map((l, i) => (
        <div key={`lane:${i}`} ref={reg(`lane:${i}`)} className="absolute left-0 top-0" style={hidden}>
          <div
            className="-translate-y-1/2 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[.08em]"
            style={{ color: SCENE.lane, textShadow: SCENE.labelShadow }}
          >
            {l.name}
          </div>
        </div>
      ))}
      {model.edges.map((e) => {
        const text = focusTop ? (e.road ? null : clip(e.data.short || e.data.label, 46)) : e.note;
        const color = e.road ? SCENE.label : `#${e.colorA.getHexString()}`;
        return (
          <Fragment key={e.key}>
            {text && (
              <div ref={reg(`n:${e.key}`)} className="absolute left-0 top-0" style={hidden}>
                <div
                  className="-translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-[7px] py-px text-[10.5px] font-medium leading-[16px]"
                  style={{ background: SCENE.notePill, color }}
                >
                  {text}
                </div>
              </div>
            )}
            {e.blocked && (
              <div ref={reg(`s:${e.key}`)} className="absolute left-0 top-0" style={hidden}>
                <svg width="16" height="16" viewBox="-8 -8 16 16" className="-translate-x-1/2 -translate-y-1/2" aria-hidden>
                  <circle r="6" fill={SCENE.notePill} stroke={SCENE.fence} strokeWidth="1.6" />
                  <path d="M-4 4 L4 -4" stroke={SCENE.fence} strokeWidth="1.6" />
                </svg>
              </div>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

/** Rings, the hover tip and the picked label for each comet, plus the "N finished" note. */
function CometMarks({ rtRef, set, picked, hover }: { rtRef: MutableRefObject<Runtime>; set: CometSet; picked: string | null; hover: string | null }) {
  const reg = (key: string) => (el: HTMLDivElement | null) => {
    const marks = rtRef.current.marks;
    if (el) marks.set(key, { root: el, label: null });
    else marks.delete(key);
  };
  const hidden = { display: 'none', willChange: 'transform' } as const;
  return (
    <>
      {set.list.map((c) => {
        const isSel = c.id === picked;
        const isHover = c.id === hover && !isSel;
        const flagged = c.blocked || !!c.ahead;
        return (
          <div key={c.id} ref={reg(`c:${c.id}`)} className="absolute left-0 top-0" style={hidden}>
            {c.blocked && <Ring gap={4} width={1.5} color={SCENE.cometPo} />}
            {c.ahead && <Ring gap={c.blocked ? 8 : 4} width={1.5} dashed color={SCENE.cometAhead} />}
            {isSel && (
              <>
                <Ring gap={flagged ? 12 : 6} width={1.4} color={SCENE.label} />
                <Ring gap={flagged ? 17 : 11} dashed soft spin={10} color={SCENE.label} />
              </>
            )}
            {isHover && <Ring gap={flagged ? 10 : 5} soft color={SCENE.label} />}
            {(isSel || isHover) && (
              <div
                className="absolute left-0 max-w-[280px] -translate-x-1/2 truncate whitespace-nowrap text-center text-[11px] font-medium"
                style={{ bottom: `calc(var(--r) + ${flagged ? 20 : 14}px)`, color: SCENE.label, textShadow: SCENE.labelShadow }}
              >
                <span className="font-mono">{c.id}</span>
                {isHover && c.ticket.title ? <span style={{ color: SCENE.labelSoft }}> · {c.ticket.title}</span> : null}
              </div>
            )}
          </div>
        );
      })}
      {set.dustNote && (
        <div ref={reg('c:dust')} className="absolute left-0 top-0" style={hidden}>
          <div className="-translate-y-1/2 whitespace-nowrap text-[10.5px]" style={{ color: SCENE.caption, textShadow: SCENE.labelShadow }}>
            {set.dustNote.count} finished
          </div>
        </div>
      )}
    </>
  );
}

/** The overlay's glow behind a file to modify. */
function Glow() {
  return (
    <span
      className="absolute rounded-full"
      style={{
        width: 'calc(2 * var(--r))',
        height: 'calc(2 * var(--r))',
        left: 'calc(-1 * var(--r))',
        top: 'calc(-1 * var(--r))',
        boxShadow: `0 0 calc(var(--r) * 2.6 + 6px) calc(var(--r) * 0.9 + 1px) ${SCENE.overlayGlow}`,
      }}
    />
  );
}

/** Ghost moons and the tour line's label: marks the director places each frame. */
function OverlayTourMarks({ rtRef, ghosts, tourLabel }: { rtRef: MutableRefObject<Runtime>; ghosts: GhostBody[]; tourLabel: string | null }) {
  const reg = (key: string) => (el: HTMLDivElement | null) => {
    const marks = rtRef.current.marks;
    if (el) marks.set(key, { root: el, label: null });
    else marks.delete(key);
  };
  const hidden = { display: 'none', willChange: 'transform' } as const;
  return (
    <>
      {ghosts.map((g) => (
        <div key={g.key} ref={reg(g.key)} className="absolute left-0 top-0" style={hidden}>
          {/* An SVG circle, because a CSS dashed border reads as solid on a ring this small. */}
          <svg className="absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden>
            <circle cx="0" cy="0" fill="none" stroke={SCENE.label} strokeWidth="1.2" strokeDasharray="2.5 2.5" style={{ r: 'calc(var(--r) * 1.6 + 2px)' } as CSSProperties} />
          </svg>
          <div
            className="absolute left-0 -translate-x-1/2 whitespace-nowrap text-center font-mono text-[10px] font-medium"
            style={{ top: 'calc(var(--r) * 1.6 + 6px)', color: SCENE.labelSoft, textShadow: SCENE.labelShadow }}
          >
            {g.name}
            <span style={{ color: SCENE.caption }}> · new</span>
          </div>
        </div>
      ))}
      {tourLabel && (
        <div ref={reg('tour:edge')} className="absolute left-0 top-0" style={hidden}>
          <div
            className="max-w-[320px] -translate-x-1/2 -translate-y-1/2 truncate whitespace-nowrap rounded-full px-2 py-px text-[11px] font-medium leading-[18px]"
            style={{ background: SCENE.notePill, color: SCENE.label }}
          >
            {tourLabel}
          </div>
        </div>
      )}
    </>
  );
}

function Marks({
  rtRef,
  model,
  selected,
  hover,
  focus,
  layer,
  comets,
  picked,
  cometHover,
  overlay,
  ghosts,
  tourLabel,
}: {
  rtRef: MutableRefObject<Runtime>;
  model: SceneModel;
  selected: string | null;
  hover: string | null;
  focus: { top: SNode | null; mid: SNode | null };
  layer: WorkflowLayer;
  comets: CometSet | null;
  picked: string | null;
  cometHover: string | null;
  overlay: OverlayState | null;
  ghosts: GhostBody[];
  tourLabel: string | null;
}) {
  const focusTop = focus.top;
  const wf = model.mode === 'workflow';
  const list: SNode[] = [];
  for (const t of model.tops) {
    list.push(t);
    for (const d of t.children) list.push(d);
  }
  if (focus.mid) for (const f of focus.mid.children) list.push(f);

  const register = (id: string, root: HTMLDivElement | null, label?: HTMLDivElement | null) => {
    const marks = rtRef.current.marks;
    if (root) marks.set(id, { root, label: label ?? marks.get(id)?.label ?? null });
    else marks.delete(id);
  };

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {wf && <WorkflowMarks rtRef={rtRef} model={model} focusTop={focusTop} />}
      {wf && comets && <CometMarks rtRef={rtRef} set={comets} picked={picked} hover={cometHover} />}
      <OverlayTourMarks rtRef={rtRef} ghosts={ghosts} tourLabel={tourLabel} />
      {list.map((n) => {
        const isSel = n.id === selected;
        const isHover = n.id === hover && !isSel;
        const plan = overlay && n.level === 2 ? overlay.fileKind.get(n.id) : undefined;
        const lit = !!overlay && n.level < 2 && overlay.lit.has(n.id);
        const above = n.level === 2 && n.idx % 2 === 1;
        const below = n.star ? 20 : n.level === 2 ? 9 : 14;
        let labelEl: HTMLDivElement | null = null;
        return (
          <div
            key={n.id}
            ref={(el) => register(n.id, el, labelEl)}
            className="absolute left-0 top-0"
            style={{ display: 'none', willChange: 'transform' }}
          >
            {plan === 'modify' && <Glow />}
            {plan === 'modify' && n.stale && <Ring gap={3} width={1.3} color="var(--amber)" />}
            {plan === 'leaveUnchanged' && <Ring gap={3} width={1} color={SCENE.label} />}
            {plan === 'create' && <Ring gap={3} width={1.2} dashed color={SCENE.label} />}
            {n.stale && <Ring gap={5} width={1.2} dashed color="var(--amber)" />}
            {lit && <Ring gap={9} width={1.2} color={SCENE.label} />}
            {wf && n.ship && !focusTop && <Ring gap={9} width={1.3} dashed spin={24} color={SCENE.gold} />}
            {wf && n.fence && layer === 'safety' && <Ring gap={13} width={1.3} dashed spin={30} color={SCENE.fence} />}
            {isSel && (
              <>
                <Ring gap={6} width={1.4} color={SCENE.label} />
                <Ring gap={11} dashed soft spin={10} color={SCENE.label} />
              </>
            )}
            {isHover && <Ring gap={5} soft color={SCENE.label} />}
            <div
              ref={(el) => {
                labelEl = el;
                const m = rtRef.current.marks.get(n.id);
                if (m) m.label = el;
              }}
              className="absolute left-0 whitespace-nowrap text-center"
              style={{
                transform: 'translateX(-50%)',
                top: above ? undefined : `calc(var(--r) + ${below - 10}px)`,
                bottom: above ? `calc(var(--r) + 5px)` : undefined,
                textShadow: SCENE.labelShadow,
                opacity: 0,
                transition: 'opacity .25s',
              }}
            >
              <div
                className={n.level === 0 ? (n.star ? 'text-[13.5px] font-semibold' : 'text-[12px] font-semibold') : n.level === 1 ? 'text-[11.5px] font-medium' : 'font-mono text-[10px] font-medium'}
                style={{ color: n.level === 0 ? SCENE.label : SCENE.labelSoft }}
              >
                {n.name}
              </div>
              {!wf && n.level === 0 && n.kind === 'repo' && !focusTop && (
                <div className="text-[10.5px]" style={{ color: SCENE.caption }}>
                  {n.children.length} domains
                </div>
              )}
              {wf && n.kind === 'stage' && !focusTop && (
                <>
                  {n.command && (
                    <div className="mt-[3px] font-mono text-[11px] font-medium" style={{ color: `#${n.color.getHexString()}` }}>
                      {n.command}
                    </div>
                  )}
                  {n.produces && (
                    <div className="mt-px text-[10.5px]" style={{ color: SCENE.caption }}>
                      {n.produces}
                    </div>
                  )}
                </>
              )}
              {wf && n.fence && layer === 'safety' && (
                <div className="mt-[3px] text-[10px] font-semibold uppercase tracking-[.04em]" style={{ color: SCENE.fenceText }}>
                  {n.fence.title}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

function World({ model, palette, h, comets, overlay }: { model: SceneModel; palette: Palette; h: PickHandlers; comets: CometSet | null; overlay: OverlayState | null }) {
  const rtRef = useRuntime();
  const { focusMid } = rtRef.current;
  return (
    <>
      <Director />
      <Backdrop palette={palette} />
      <Starfield />
      {model.lanes.length > 0 && <Lanes lanes={model.lanes} />}
      {model.tops.map((n) => n.rings.map((r, i) => <OrbitRing key={`${n.id}-ring-${i}`} n={n} radius={r} />))}
      {focusMid && focusMid.rings.map((r, i) => <OrbitRing key={`${focusMid.id}-ring-${i}`} n={focusMid} radius={r} inner />)}
      {model.edges.map((e) => (e.road ? <RoadLine key={e.key} e={e} /> : <FlowLine key={e.key} e={e} />))}
      <Sparks edges={model.edges} palette={palette} />
      {model.tops.map((t) => (
        <group key={t.id}>
          <Body n={t} h={h} />
          {t.children.map((d) => (
            <Body key={d.id} n={d} h={h} />
          ))}
        </group>
      ))}
      {focusMid && <Moons key={focusMid.id} domain={focusMid} h={h} overlay={overlay} />}
      {comets && <Comets set={comets} />}
      <Input />
    </>
  );
}

export default function Scene({
  model,
  palette,
  selected,
  onSelect,
  onHover,
  rightInset,
  controls,
  layer = 'journey',
  comets = null,
  showComets = true,
  pickedComet = null,
  onPickComet,
  tour = null,
  overlay = null,
}: SceneProps) {
  const [visible, setVisible] = useState(() => !document.hidden);
  const [hover, setHover] = useState<string | null>(null);
  const [cometHover, setCometHover] = useState<string | null>(null);
  const wfComets = model.mode === 'workflow' ? comets : null;
  const picked = wfComets && pickedComet && wfComets.byId.has(pickedComet) ? pickedComet : null;
  const cometRel = useMemo(() => {
    const c = picked ? wfComets!.byId.get(picked) : null;
    return c ? cometRelated(c.ticket, wfComets!.stageOrder, wfComets!.writers) : null;
  }, [picked, wfComets]);
  const stageAt = useMemo(() => new Map((wfComets?.stageOrder ?? []).map((s, i) => [s, i] as const)), [wfComets]);

  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  const adj = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const e of model.edges) {
      if (!m.has(e.from)) m.set(e.from, new Set());
      if (!m.has(e.to)) m.set(e.to, new Set());
      m.get(e.from)!.add(e.to);
      m.get(e.to)!.add(e.from);
    }
    return m;
  }, [model]);

  const rtRef = useRef<Runtime>(null as unknown as Runtime);
  if (!rtRef.current) {
    rtRef.current = {
      model,
      selected: null,
      hover: null,
      focusTop: null,
      focusMid: null,
      rightInset,
      adj,
      cam: { yaw: 0, pitch: 0.5, dist: 3000, target: new THREE.Vector3() },
      goal: { yaw: model.home.yaw, pitch: model.home.pitch, dist: 2000 },
      idle: 0,
      t: 0,
      wpp1: 0.001,
      H: 800,
      marks: new Map(),
      layer,
      laneA: 0,
      comets: null,
      showComets: true,
      cometA: 0,
      picked: null,
      cometRel: null,
      pickedAt: -1,
      stageAt: new Map(),
      cometHover: null,
      pickComet: () => {},
      hoverComet: () => {},
      tour: null,
      tourEdge: null,
      overlay: null,
      ghosts: [],
      lift: 0,
    };
  }
  // A tour stop that frames a line between two stars keeps the overview's levels, so both ends show.
  const focus = tour?.frame ? { top: null, mid: null } : focusOf(model, selected);
  const ov = model.mode === 'system' ? overlay : null;
  const tourEdge = useMemo(() => (tour?.edgeKey ? (model.edges.find((e) => e.key === tour.edgeKey) ?? null) : null), [model, tour?.edgeKey]);
  const ghostList = ov && focus.mid ? ov.ghostsByDomain.get(focus.mid.id) : undefined;
  const ghosts = useMemo<GhostBody[]>(
    () =>
      (ghostList ?? []).map((g, i, all) => ({
        key: `g:${g.path}`,
        path: g.path,
        name: fileName(g.path),
        kind: g.kind,
        phase: (i / all.length) * Math.PI * 2 + 0.4,
      })),
    [ghostList],
  );
  const rt = rtRef.current;
  rt.model = model;
  rt.adj = adj;
  rt.selected = selected;
  rt.hover = hover;
  rt.focusTop = focus.top;
  rt.focusMid = focus.mid;
  rt.rightInset = rightInset;
  rt.layer = layer;
  rt.comets = wfComets;
  rt.showComets = showComets;
  rt.picked = picked;
  rt.cometRel = cometRel;
  rt.stageAt = stageAt;
  const pickedBody = picked ? wfComets!.byId.get(picked)! : null;
  rt.pickedAt = pickedBody ? (stageAt.get(cometStage(pickedBody.ticket) ?? '') ?? -1) : -1;
  rt.pickComet = (id) => onPickComet?.(id);
  rt.hoverComet = setCometHover;
  if (!showComets || tour) rt.cometHover = null;
  rt.tour = tour;
  rt.tourEdge = tourEdge;
  rt.overlay = ov;
  rt.ghosts = ghosts;

  const h = useMemo<PickHandlers>(
    () => ({
      onPick: (id) => onSelect(id),
      onHoverId: (id) => {
        rtRef.current.hover = id;
        setHover(id);
        onHover?.(id);
      },
    }),
    [onSelect, onHover],
  );

  useEffect(() => {
    document.body.style.cursor = '';
  }, [hover]);

  return (
    <div className="absolute inset-0">
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={[1, 2]}
        camera={{ position: [0, 900, 1600], fov: FOV, near: 1, far: 30000 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        onCreated={({ gl, scene }) => {
          gl.setClearColor(SCENE.space, 1);
          scene.background = SCENE.space;
        }}
        style={{ cursor: hover ? 'pointer' : undefined }}
      >
        <RuntimeContext.Provider value={rtRef}>
          <AssetsProvider>
            <World model={model} palette={palette} h={h} comets={wfComets} overlay={ov} />
            <CameraGoals controls={controls} />
          </AssetsProvider>
        </RuntimeContext.Provider>
      </Canvas>
      <Marks
        rtRef={rtRef}
        model={model}
        selected={selected}
        hover={hover}
        focus={focus}
        layer={layer}
        comets={wfComets}
        picked={picked}
        cometHover={showComets && !tour ? cometHover : null}
        overlay={ov}
        ghosts={ghosts}
        tourLabel={tourEdge ? tourEdge.data.short || tourEdge.data.label : null}
      />
    </div>
  );
}
