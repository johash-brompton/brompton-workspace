import { useEffect, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FACE_H, FACE_W, drawFace, faceKey, type FaceFrame } from './face';
import { DECK_H, DECK_W, HOLO_H, HOLO_W, drawDeck, drawScreen, type ScreenKind } from './holograms';
import {
  CHEER_ARMS, DOZE_AFTER, DRAG_ARMS, EXPRESSIONS, FOLDED_ARMS, FOLD_OMEGA, FOLD_STOW_AT, HOLSTER_SCALE, HOLSTER_SPOTS,
  PALETTE, RITUAL_ACTIONS, SCREEN_HOLOS, WAVE_ARM, approach, clamp, expressionFor, holoFor, holsterSpot, isHolstered,
  lampForStatus, lampPulse, lerp, nextRitualStart, packetPointerOffset, poseFor, restingFold, ritualPhase, showsKeyDeck,
  springStep, type Agent, type ArmPose, type Holo,
} from './model';

/**
 * Gesture state shared between the DOM (Stage, pod) and the frame loop. The DOM writes it and the mesh reads it
 * every frame, so a pointer move never re-renders React.
 */
export interface Control {
  /** Pointer offset from the robot, -1..1, and how near it is, 0..1. */
  x: number; y: number; near: number;
  hover: boolean;
  dragging: boolean;
  /** Drag velocity in CSS pixels per frame. */
  vx: number; vy: number;
  spinning: boolean;
  /** Radians of spin the mesh has not applied yet. */
  spin: number;
  /** Counters: each increment plays the gesture once. */
  wave: number; ack: number; trick: number; poke: number;
  /** performance.now() until which the robot is being petted. */
  petUntil: number;
}

export const newControl = (): Control => ({
  x: 0, y: 0, near: 0, hover: false, dragging: false, vx: 0, vy: 0, spinning: false, spin: 0,
  wave: 0, ack: 0, trick: 0, poke: 0, petUntil: 0,
});

export interface RobotColors { accent: THREE.Color; amber: THREE.Color; red: THREE.Color; green: THREE.Color }

export interface RobotMeshProps {
  agent: Agent;
  prop: string;
  theme: 'dark' | 'light';
  /** `simple` for helpers: fewer segments, no studio environment. */
  detail: 'full' | 'simple';
  colors: RobotColors;
  /** Reduced motion, a hidden tab or a frozen preview: hold one still pose. */
  quiet: boolean;
  /** Fold at mount. 1 starts folded and opens; 0 stands still. */
  startFold: number;
  leaving: boolean;
  /** -1, 0 or 1: where the nearest neighbour is, for the idle glance. */
  neighbourDir: number;
  control: MutableRefObject<Control>;
  /** Preview only: force a mood face (`asleep`, `pet`, `dizzy`). */
  mood?: string;
}

/* ------------------------------------------------------------------ small helpers */

/** Memoised three.js resource that is disposed when it is replaced or the robot unmounts. */
function useDisposable<T>(make: () => T, dispose: (value: T) => void, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(make, deps);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => dispose(value), [value]);
  return value;
}

const disposeAll = (o: Record<string, { dispose: () => void }>) => Object.values(o).forEach((x) => x.dispose());

/** Studio reflections for full robots; helpers (`simple`) get none. Shared by the code-built and the Blender body. */
export function useStudioEnvironment(simple: boolean) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (simple) { scene.environment = null; invalidate(); return; }
    let env: THREE.Texture | null = null;
    let pm: THREE.PMREMGenerator | null = null;
    let room: { dispose?: () => void } | null = null;
    let cancelled = false;
    import('three/examples/jsm/environments/RoomEnvironment.js')
      .then(({ RoomEnvironment }) => {
        if (cancelled) return;
        pm = new THREE.PMREMGenerator(gl);
        const r = new RoomEnvironment();
        room = r as unknown as { dispose?: () => void };
        env = pm.fromScene(r, 0.04).texture;
        scene.environment = env;
        scene.environmentIntensity = 0.5;
        invalidate();
      })
      .catch(() => undefined); // the lights alone still draw the robot
    return () => {
      cancelled = true;
      if (scene.environment === env) scene.environment = null;
      env?.dispose();
      pm?.dispose();
      room?.dispose?.();
    };
  }, [gl, scene, simple, invalidate]);
}

export function softTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.3)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.07)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function canvasTexture(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { canvas, ctx: canvas.getContext('2d')!, texture };
}

function roundedRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** A tiny folding bike in the XY plane, one merged geometry (one draw call). */
export function bikeGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const tube = (a: [number, number], b: [number, number], r: number) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const g = new THREE.CylinderGeometry(r, r, Math.hypot(dx, dy), 6);
    g.rotateZ(Math.atan2(-dx, dy));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
    parts.push(g);
  };
  const rear: [number, number] = [-0.075, -0.05];
  const front: [number, number] = [0.08, -0.05];
  const hinge: [number, number] = [-0.004, 0.012];
  const bottom: [number, number] = [-0.046, -0.018];
  const stem: [number, number] = [0.03, 0.108];
  const saddle: [number, number] = [-0.052, 0.1];
  for (const w of [rear, front]) parts.push(new THREE.TorusGeometry(0.046, 0.008, 6, 18).translate(w[0], w[1], 0));
  tube(rear, bottom, 0.008);
  tube(bottom, hinge, 0.008);
  tube(hinge, stem, 0.007);
  tube(front, [0.05, 0.03], 0.006);
  tube(bottom, saddle, 0.006);
  tube(rear, saddle, 0.005);
  tube([saddle[0] - 0.025, saddle[1] + 0.008], [saddle[0] + 0.025, saddle[1] + 0.008], 0.009);
  const bar = new THREE.CylinderGeometry(0.005, 0.005, 0.09, 6);
  bar.rotateX(Math.PI / 2);
  bar.translate(stem[0], stem[1], 0);
  parts.push(bar);
  const merged = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  return merged;
}

export function cubeEdgesGeometry() {
  const box = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  const edges = new THREE.EdgesGeometry(box);
  box.dispose();
  return edges;
}

export const easeInOut = (x: number) => x * x * (3 - 2 * x);
export const easeOut = (x: number) => 1 - (1 - x) * (1 - x);

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const BLACK = new THREE.Color(0x000000);

export const CONFETTI = 44;
export const CHEST_SLOT = new THREE.Vector3(0, 1.0, 0.36);
export const PACKET_FROM = new THREE.Vector3(-0.8, 2.25, 0.4);
export const CODE_SPOT = new THREE.Vector3(0, 1.0, 0.8);
export const ORB_SPOT = new THREE.Vector3(0, 1.24, 0.7);
export const VISOR_AT = new THREE.Vector3(0, 1.8, 0.4);
export const BODY_CENTRE = 1.1;

/* ------------------------------------------------------------------ role props */

export interface PropMats { glass: THREE.Material; glow: THREE.Material; trim: THREE.Material; shell: THREE.Material; line: THREE.Material }

export function PropMesh({ kind, m, bike, edges, spinner }: { kind: string; m: PropMats; bike: THREE.BufferGeometry; edges: THREE.BufferGeometry; spinner: MutableRefObject<THREE.Group | null> }) {
  switch (kind) {
    case 'holo-clipboard':
      return (
        <group>
          <mesh material={m.glass}><boxGeometry args={[0.26, 0.34, 0.02]} /></mesh>
          {[0.08, 0.02, -0.04, -0.1].map((y, i) => (
            <mesh key={y} position={[-0.01 * i, y, 0.014]} material={m.glow}><boxGeometry args={[0.17 - i * 0.02, 0.018, 0.006]} /></mesh>
          ))}
          <mesh position={[0, 0.165, 0.008]} material={m.trim}><boxGeometry args={[0.11, 0.04, 0.035]} /></mesh>
        </group>
      );
    case 'scanner-loupe':
      return (
        <group rotation={[0, 0, 0.5]}>
          <mesh material={m.trim}><torusGeometry args={[0.13, 0.02, 10, 28]} /></mesh>
          <mesh material={m.glass}><circleGeometry args={[0.122, 28]} /></mesh>
          <mesh position={[0.04, 0.04, 0.004]} material={m.glow}><circleGeometry args={[0.022, 14]} /></mesh>
          <mesh position={[0, -0.23, 0]} material={m.trim}><capsuleGeometry args={[0.02, 0.14, 4, 8]} /></mesh>
        </group>
      );
    case 'hex-shield':
      return (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={m.glass}><cylinderGeometry args={[0.17, 0.17, 0.024, 6]} /></mesh>
          <mesh rotation={[0, 0, Math.PI / 6]} material={m.glow}><torusGeometry args={[0.17, 0.014, 6, 6]} /></mesh>
          <mesh position={[0, 0, 0.016]} rotation={[0, 0, Math.PI / 6]} material={m.glow}><torusGeometry args={[0.07, 0.01, 6, 6]} /></mesh>
        </group>
      );
    case 'knowledge-tome':
      return (
        <group rotation={[0, -0.35, 0]}>
          <mesh material={m.shell}><boxGeometry args={[0.2, 0.27, 0.05]} /></mesh>
          <mesh position={[0.006, 0, 0]} material={m.trim}><boxGeometry args={[0.215, 0.285, 0.036]} /></mesh>
          <mesh position={[-0.106, 0, 0]} material={m.glow}><boxGeometry args={[0.02, 0.29, 0.06]} /></mesh>
          <mesh position={[0.01, 0.02, 0.027]} material={m.glow}><circleGeometry args={[0.04, 20]} /></mesh>
        </group>
      );
    case 'holo-pointer':
      return (
        <group rotation={[0, 0, -0.35]}>
          <mesh position={[0, -0.06, 0]} material={m.trim}><capsuleGeometry args={[0.016, 0.26, 4, 8]} /></mesh>
          <mesh position={[0, 0.16, 0]} material={m.glow}><octahedronGeometry args={[0.06]} /></mesh>
          <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.glow}><torusGeometry args={[0.1, 0.008, 6, 24]} /></mesh>
        </group>
      );
    default: // blueprint-cube: a glass cube with a folding bike turning inside it
      return (
        <group>
          <mesh material={m.glass}><boxGeometry args={[0.3, 0.3, 0.3]} /></mesh>
          <lineSegments geometry={edges} material={m.line} />
          <group ref={spinner} rotation={[0.3, 0, 0]}>
            <mesh geometry={bike} material={m.glow} scale={1.05} />
          </group>
        </group>
      );
  }
}

/* ------------------------------------------------------------------ the robot */

export function RobotMesh(p: RobotMeshProps) {
  const { agent, theme, detail, colors, quiet } = p;
  const simple = detail === 'simple';
  const invalidate = useThree((s) => s.invalidate);

  const state = agent.activityState || 'idle';
  const action = agent.action || null;
  const status = agent.reconnecting ? 'waiting' : agent.runStatus || '';
  const label = agent.actionLabel || agent.filePath || '';

  /* ---- materials ---- */
  const m = useDisposable(() => {
    const physical = (o: THREE.MeshPhysicalMaterialParameters) =>
      simple
        ? new THREE.MeshStandardMaterial({ color: o.color, roughness: o.roughness, metalness: Math.min(o.metalness ?? 0, 0.4) })
        : new THREE.MeshPhysicalMaterial(o);
    const basic = (o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, ...o });
    return {
      // Glossy ceramic shell, satin second tone, brushed aluminium, soft rubber, piano-black glass.
      shell: physical({ color: 0xffffff, roughness: 0.3, metalness: 0.02, clearcoat: 0.75, clearcoatRoughness: 0.18 }),
      plate: physical({ color: 0xffffff, roughness: 0.42, metalness: 0.1, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
      trim: physical({ color: 0xffffff, roughness: 0.28, metalness: 0.92 }),
      rubber: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 }),
      gap: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.1 }),
      // Phong on purpose: it ignores the studio environment, so the visor stays black at every head angle
      // instead of mirroring the ceiling light. Its sheen is painted on the face canvas.
      // The specular is kept dark: on a flat pane a directional light glares across the whole face at once.
      glass: new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x1e232c, shininess: 90 }),
      // Role colour, self-lit.
      accent: basic(),
      accentSoft: basic({ transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false }),
      accentLine: new THREE.LineBasicMaterial({ color: 0xffffff, toneMapped: false }),
      // Status colour, self-lit.
      lamp: basic(),
      spinner: basic({ transparent: true, opacity: 0.95 }),
      beam: basic({ transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
      packet: basic({ transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
      confetti: new THREE.PointsMaterial({ size: 0.1, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, sizeAttenuation: true }),
    };
  }, disposeAll, [simple]);

  useStudioEnvironment(simple);

  const pal = PALETTE[theme];
  useEffect(() => {
    m.shell.color.setHex(pal.shell);
    m.plate.color.setHex(pal.plate);
    m.trim.color.setHex(pal.trim);
    m.rubber.color.setHex(pal.rubber);
    m.gap.color.setHex(pal.gap);
    m.glass.color.setHex(pal.glass);
    invalidate();
  }, [m, pal, invalidate]);

  const tex = useDisposable(() => {
    const soft = softTexture();
    const sprite = (opacity: number) =>
      new THREE.SpriteMaterial({ map: soft, color: 0xffffff, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    return {
      soft,
      lampHalo: sprite(0.5),
      beadHalo: sprite(0.45),
      thruster: sprite(0.5),
      floor: new THREE.MeshBasicMaterial({ map: soft, color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }),
    };
  }, disposeAll, []);

  /* ---- canvases: face, hologram screen, key deck ---- */
  const faceCanvas = useDisposable(() => canvasTexture(FACE_W, FACE_H), (c) => c.texture.dispose(), []);
  const screenCanvas = useDisposable(() => canvasTexture(HOLO_W, HOLO_H), (c) => c.texture.dispose(), []);
  const deckCanvas = useDisposable(() => canvasTexture(DECK_W, DECK_H), (c) => c.texture.dispose(), []);
  const canvasMats = useDisposable(() => {
    const screen = (map: THREE.Texture) =>
      new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });
    return { face: screen(faceCanvas.texture), screen: screen(screenCanvas.texture), deck: screen(deckCanvas.texture) };
  }, disposeAll, [faceCanvas, screenCanvas, deckCanvas]);

  /* ---- geometry ---- */
  const geo = useDisposable(() => {
    const radial = simple ? 20 : 40;
    const profile = new THREE.SplineCurve([
      [0.001, 0.34], [0.12, 0.34], [0.17, 0.37], [0.215, 0.46], [0.27, 0.62], [0.335, 0.82], [0.375, 1.0],
      [0.385, 1.12], [0.365, 1.24], [0.3, 1.33], [0.19, 1.385], [0.001, 1.4],
    ].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(simple ? 18 : 30);
    profile.forEach((pt) => { pt.x = Math.max(0.001, pt.x); });
    const spokeN = simple ? 8 : 16;
    const spokeParts = Array.from({ length: spokeN }, (_, i) => {
      const g = new THREE.BoxGeometry(0.5, 0.008, 0.008);
      g.translate(0.31, 0, i % 2 ? 0.012 : -0.012);
      g.rotateZ((i / spokeN) * Math.PI * 2 + (i % 2 ? 0.1 : -0.1));
      return g;
    });
    const spokes = mergeGeometries(spokeParts)!;
    spokeParts.forEach((g) => g.dispose());
    const confetti = new THREE.BufferGeometry();
    confetti.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CONFETTI * 3), 3));
    confetti.setAttribute('color', new THREE.BufferAttribute(new Float32Array(CONFETTI * 3), 3));
    return {
      torso: new THREE.LatheGeometry(profile, radial),
      head: new RoundedBoxGeometry(0.94, 0.68, 0.72, simple ? 4 : 7, 0.18),
      visor: new THREE.ExtrudeGeometry(roundedRectShape(0.74, 0.44, 0.13), {
        depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: simple ? 1 : 3, curveSegments: simple ? 6 : 12,
      }),
      capsuleUpper: new THREE.CapsuleGeometry(0.058, 0.19, 4, simple ? 8 : 14),
      capsuleFore: new THREE.CapsuleGeometry(0.066, 0.17, 4, simple ? 8 : 14),
      ball: new THREE.SphereGeometry(1, simple ? 12 : 20, simple ? 10 : 16),
      tyre: new THREE.TorusGeometry(0.62, 0.036, 8, simple ? 32 : 56),
      rim: new THREE.TorusGeometry(0.575, 0.013, 6, simple ? 32 : 56),
      glowRing: new THREE.TorusGeometry(0.44, 0.011, 6, simple ? 28 : 48),
      arc: new THREE.TorusGeometry(0.3, 0.014, 6, 24, Math.PI * 1.1),
      spokes,
      bike: bikeGeometry(),
      cubeEdges: cubeEdgesGeometry(),
      confetti,
    };
  }, disposeAll, [simple]);

  const propMats = useMemo<PropMats>(
    () => ({ glass: m.accentSoft, glow: m.accent, trim: m.trim, shell: m.shell, line: m.accentLine }),
    [m],
  );

  /* ---- refs ---- */
  const rig = useRef<THREE.Group>(null!);
  const flip = useRef<THREE.Group>(null!);
  const inner = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const antenna = useRef<THREE.Group>(null!);
  const lShoulder = useRef<THREE.Group>(null!);
  const lElbow = useRef<THREE.Group>(null!);
  const lHand = useRef<THREE.Group>(null!);
  const rShoulder = useRef<THREE.Group>(null!);
  const rElbow = useRef<THREE.Group>(null!);
  const rHand = useRef<THREE.Group>(null!);
  const wheel = useRef<THREE.Group>(null!);
  const ringArc = useRef<THREE.Group>(null!);
  const hover = useRef<THREE.Group>(null!);
  const thruster = useRef<THREE.Sprite>(null!);
  const floor = useRef<THREE.Mesh>(null!);
  const coreSpin = useRef<THREE.Group>(null!);
  const lampHalo = useRef<THREE.Sprite>(null!);
  const beadHalo = useRef<THREE.Sprite>(null!);
  const screen = useRef<THREE.Group>(null!);
  const deck = useRef<THREE.Mesh>(null!);
  const orb = useRef<THREE.Group>(null!);
  const orbRing = useRef<THREE.Mesh>(null!);
  const drone = useRef<THREE.Group>(null!);
  const radar = useRef<THREE.Group>(null!);
  const packet = useRef<THREE.Mesh>(null!);
  const beam = useRef<THREE.Mesh>(null!);
  const propG = useRef<THREE.Group>(null!);
  const bikeSpin = useRef<THREE.Group | null>(null);
  const confetti = useRef<THREE.Points>(null!);

  const rt = useRef({
    init: false,
    fold: { x: p.startFold, v: 0 },
    j: { lf: 0.1, lo: 0.16, le: 0.25, lr: 0, rf: 0.55, ro: 0.22, re: 0.95, rr: 0 },
    hy: 0, hp: 0, hz: 0,
    antX: { x: 0, v: 0 }, antZ: { x: 0, v: 0 },
    bankX: { x: 0, v: 0 }, bankZ: { x: 0, v: 0 },
    yaw: 0, spinTravel: 0, dizzyUntil: 0,
    waveSeen: p.control.current.wave, waveAt: 0, waveUntil: 0,
    ackSeen: p.control.current.ack, ackUntil: 0,
    trickSeen: p.control.current.trick, trickAt: -10, trickKind: 0,
    pokeSeen: p.control.current.poke, surpriseUntil: 0,
    nextBlink: 2.5, blinkUntil: 0, blinkAgain: 0,
    glanceAt: 8, glanceUntil: 0, glanceDir: 0,
    idleSince: -1,
    prevState: '', stateAt: 0,
    prevStatus: '', shakeUntil: 0,
    ritualStart: 0, prevAction: null as string | null, prevLabel: '', prevPhase: '', pulseAt: -10,
    holo: null as Holo, holoScale: 0, screenKey: '', deckStamp: -1,
    eye: { open: 1, wide: 1, tilt: 0, gx: 0, gy: 0, blush: 0 },
    faceKey: '',
    prop: new THREE.Vector3(0.6, 1.2, 0.5), propScale: 1,
    confettiAt: -10,
    vel: new Float32Array(CONFETTI * 3),
  });

  const accentCss = '#' + colors.accent.getHexString();
  const amberCss = '#' + colors.amber.getHexString();
  const redCss = '#' + colors.red.getHexString();
  const lampStyle = lampForStatus({ status, state, action });
  const holoKind = holoFor(action, state);
  const isRitual = !!action && RITUAL_ACTIONS.includes(action);
  const parkedFold = restingFold(status, state);

  // Draw again when anything the frame reads has changed (the static tier draws only then).
  useEffect(() => { invalidate(); }, [agent, theme, detail, quiet, p.leaving, p.mood, p.prop, colors, invalidate]);

  useFrame((frame, delta) => {
    const r = rt.current;
    const c = p.control.current;
    const t = frame.clock.elapsedTime;
    const step = Math.min(delta, 0.05);
    const dt = quiet ? 1 : step;
    const om = (o: number) => (quiet ? 1000 : o);
    const paintT = quiet ? 4 : t;

    if (!r.init) {
      r.init = true;
      r.ritualStart = t;
      r.glanceAt = t + 7 + Math.random() * 7;
      r.nextBlink = t + 1.5 + Math.random() * 3;
      r.prevState = state;
      r.prevStatus = status;
      r.stateAt = state === 'celebrating' ? t : t - 10;
      if (state === 'celebrating') r.confettiAt = t;
    }

    /* ---- bookkeeping: state, status, gestures ---- */
    if (state !== r.prevState) {
      r.prevState = state;
      r.stateAt = t;
      if (state === 'celebrating') r.confettiAt = t;
    }
    if (status !== r.prevStatus) {
      if (status === 'error') r.shakeUntil = t + 0.7;
      r.prevStatus = status;
    }
    if (action !== r.prevAction || label !== r.prevLabel) {
      r.ritualStart = nextRitualStart({ action: r.prevAction, label: r.prevLabel, nextAction: action, nextLabel: label, start: r.ritualStart, now: t });
      r.prevAction = action;
      r.prevLabel = label;
    }
    let woke = false;
    if (c.wave !== r.waveSeen) { r.waveSeen = c.wave; r.waveAt = t; r.waveUntil = t + 1.9; woke = true; }
    if (c.ack !== r.ackSeen) { r.ackSeen = c.ack; r.ackUntil = t + 0.9; woke = true; }
    if (c.poke !== r.pokeSeen) { r.pokeSeen = c.poke; r.surpriseUntil = t + 0.4; woke = true; }

    /* ---- fold ---- */
    const foldTarget = p.leaving ? 1 : parkedFold;
    if (quiet) { r.fold.x = foldTarget; r.fold.v = 0; } else springStep(r.fold, foldTarget, FOLD_OMEGA, 0.7, step);
    const f = clamp(r.fold.x, -0.08, 1.05);
    const fp = clamp(f, 0, 1);
    const stowed = f > FOLD_STOW_AT;

    if (c.trick !== r.trickSeen) {
      r.trickSeen = c.trick;
      woke = true;
      if (!stowed && !quiet) { r.trickAt = t; r.trickKind = c.trick % 2; }
    }

    /* ---- moods ---- */
    const dragging = c.dragging;
    // A held-still drag settles upright: the velocity the pod reported fades between pointer moves.
    if (dragging) { const fade = Math.exp(-7 * step); c.vx *= fade; c.vy *= fade; }
    const petted = !quiet && performance.now() < c.petUntil;
    const waving = t < r.waveUntil && !stowed && !dragging;
    const trickAge = (t - r.trickAt) / 0.95;
    const tricking = trickAge >= 0 && trickAge < 1;
    const celebrateAge = t - r.stateAt;
    const partySpin = !quiet && state === 'celebrating' && celebrateAge < 1.5;
    const dizzy = !quiet && t < r.dizzyUntil;
    const calm = state === 'idle' && !action && status !== 'waiting' && status !== 'error' && parkedFold === 0 && !p.leaving;
    if (!calm) r.idleSince = -1;
    else if (r.idleSince < 0 || woke || dragging || c.hover || c.spinning || petted || c.near > 0.55) r.idleSince = t;
    const asleep = p.mood === 'asleep' || (!quiet && calm && t - r.idleSince > DOZE_AFTER);

    /* ---- arms ---- */
    const pose = poseFor(action, state);
    let L: ArmPose = pose.left;
    let R: ArmPose = pose.right;
    if (dragging) { L = DRAG_ARMS.left; R = DRAG_ARMS.right; }
    else if (tricking || petted) { L = CHEER_ARMS.left; R = CHEER_ARMS.right; }
    else if (waving) R = WAVE_ARM;
    else if (asleep) { L = FOLDED_ARMS.left; R = { ...FOLDED_ARMS.right, elbow: 1.2 }; }
    const live = quiet ? 0 : 1 - fp;
    const waveEnv = waving ? Math.min(1, (t - r.waveAt) / 0.25, (r.waveUntil - t) / 0.3) : 0;
    const typing = dragging || waving || tricking || petted || asleep ? 0 : pose.tap;
    const swing = dragging || waving || tricking || petted || asleep ? 0 : pose.swing;
    const breathe = Math.sin(t * 1.6) * 0.025 * live;
    const armTarget = (a: ArmPose, fa: ArmPose) => ({
      fwd: lerp(a.fwd, fa.fwd, fp), out: lerp(a.out, fa.out, fp), elbow: lerp(a.elbow, fa.elbow, fp), roll: lerp(a.roll || 0, 0, fp),
    });
    const tl = armTarget(L, FOLDED_ARMS.left);
    const tr = armTarget(R, FOLDED_ARMS.right);
    const jo = om(tricking || dragging ? 16 : 11);
    r.j.lf = approach(r.j.lf, tl.fwd, jo, dt);
    r.j.lo = approach(r.j.lo, tl.out, jo, dt);
    r.j.le = approach(r.j.le, tl.elbow, jo, dt);
    r.j.lr = approach(r.j.lr, tl.roll, jo, dt);
    r.j.rf = approach(r.j.rf, tr.fwd, jo, dt);
    r.j.ro = approach(r.j.ro, tr.out, jo, dt);
    r.j.re = approach(r.j.re, tr.elbow, jo, dt);
    r.j.rr = approach(r.j.rr, tr.roll, jo, dt);
    const tapL = typing * 0.13 * Math.sin(t * 14) * live;
    const tapR = typing * 0.13 * Math.sin(t * 14 + 1.9) * live;
    const sweep = swing * Math.sin(t * 2.2) * live;
    const cheer = (tricking || petted || (state === 'celebrating' && !action)) ? Math.sin(t * 9) * 0.12 * live : 0;
    lShoulder.current.rotation.set(-(r.j.lf + breathe), 0, -(r.j.lo + cheer));
    lElbow.current.rotation.set(-(r.j.le + tapL), 0, -r.j.lr);
    rShoulder.current.rotation.set(-(r.j.rf - breathe + sweep * 0.6), 0, r.j.ro + sweep + cheer);
    rElbow.current.rotation.set(-(r.j.re + tapR), 0, r.j.rr + Math.sin(t * 11) * 0.45 * waveEnv * live);

    /* ---- gaze ---- */
    const rit = isRitual && !stowed && !dragging ? ritualPhase(t - r.ritualStart, quiet) : null;
    let hy = pose.headYaw + (quiet ? 0 : pose.pan * Math.sin(t * 1.3));
    let hp = pose.headPitch + (quiet ? 0 : pose.nod * Math.sin(t * 2.6)) + 0.4 * fp;
    let hz = pose.headTilt * (1 - fp);
    if (rit) {
      if (rit.phase === 'arrive') { hy = -0.3; hp = -0.2; }
      else if (rit.phase === 'inspect') { hy = action === 'reading' ? -0.24 : action === 'searching' ? 0.22 : 0; hp = 0.1; }
      else if (rit.phase === 'file') { hy = 0; hp = 0.3; }
    }
    if (dragging) { hy = clamp(c.vx * 0.02, -0.4, 0.4); hp = clamp(c.vy * 0.015, -0.25, 0.25); hz = 0; }
    if (waving || tricking || petted) { hy = 0; hp = -0.08; hz = waving ? -0.12 : 0; }
    if (asleep) { hy = 0; hp = 0.26; hz = 0.1; }
    if (!quiet && !asleep && !dragging && !stowed) {
      const follow = (rit || action === 'thinking' ? 0.14 : 0.45) * c.near;
      hy += c.x * follow;
      hp += c.y * follow * 0.6;
      if (calm && c.near < 0.15) {
        // Idle life: now and then glance at a neighbour, or just look around.
        if (t > r.glanceAt) {
          r.glanceUntil = t + 1.4;
          r.glanceDir = p.neighbourDir !== 0 ? p.neighbourDir * 0.5 : (Math.random() < 0.5 ? -1 : 1) * 0.32;
          r.glanceAt = t + 7 + Math.random() * 8;
        }
        if (t < r.glanceUntil) hy += r.glanceDir;
      }
      if (dizzy) { hz += Math.sin(t * 5) * 0.16; hy += Math.cos(t * 5) * 0.12; }
      if (t < r.shakeUntil) hy += Math.sin(t * 28) * 0.2 * ((r.shakeUntil - t) / 0.7);
    }
    const prevHy = r.hy;
    const prevHp = r.hp;
    r.hy = approach(r.hy, hy, om(10), dt);
    r.hp = approach(r.hp, hp, om(10), dt);
    r.hz = approach(r.hz, hz, om(8), dt);
    head.current.rotation.set(r.hp, r.hy, r.hz);
    head.current.position.y = 1.44 - 0.22 * fp;
    body.current.position.y = -0.08 * fp;

    // The antenna is a soft spring: it lags behind every head turn and drag.
    if (quiet) { r.antX.x = r.antX.v = r.antZ.x = r.antZ.v = 0; } else {
      const perSecond = step > 1e-4 ? 1 / step : 0; // two draws in one millisecond have no measurable speed
      const ax = clamp(-(r.hp - prevHp) * perSecond * 0.09 + (dragging ? c.vy * 0.02 : 0), -0.7, 0.7);
      const az = clamp((r.hy - prevHy) * perSecond * 0.09 + (dragging ? c.vx * 0.02 : 0), -0.7, 0.7);
      springStep(r.antX, ax, 17, 0.16, step);
      springStep(r.antZ, az, 17, 0.16, step);
    }
    antenna.current.rotation.set(clamp(r.antX.x, -0.9, 0.9), 0, clamp(r.antZ.x, -0.9, 0.9));

    /* ---- body: hover, bank, spin, tricks ---- */
    const busy = state !== 'idle' || !!action;
    const bobAmp = quiet ? 0 : (dragging ? 0.01 : asleep ? 0.012 : busy ? 0.03 : 0.02) * (1 - 0.7 * fp);
    let y = Math.sin(t * (state === 'coding' ? 2.3 : asleep ? 1.0 : 1.6)) * bobAmp + (state === 'blocked' && !quiet ? -0.03 : 0);
    if (quiet) { r.bankX.x = r.bankX.v = r.bankZ.x = r.bankZ.v = 0; } else {
      springStep(r.bankX, dragging ? clamp(c.vy * 0.014, -0.28, 0.28) : 0, 12, 0.45, step);
      springStep(r.bankZ, dragging ? clamp(-c.vx * 0.018, -0.38, 0.38) : 0, 12, 0.45, step);
    }
    if (c.spin !== 0) {
      if (!quiet) { r.yaw += c.spin; r.spinTravel += Math.abs(c.spin); }
      c.spin = 0;
    }
    if (!c.spinning) {
      if (r.spinTravel > 9) r.dizzyUntil = t + 2.6;
      r.spinTravel = 0;
      r.yaw = approach(r.yaw, Math.round(r.yaw / (Math.PI * 2)) * Math.PI * 2, om(5), dt);
    }
    let yaw = r.yaw;
    let flipX = 0;
    if (partySpin) {
      const a = celebrateAge / 1.5;
      yaw += easeInOut(a) * Math.PI * 2;
      y += Math.sin(a * Math.PI) * 0.14;
    }
    if (tricking) {
      const a = easeInOut(trickAge);
      if (r.trickKind === 1) flipX = -a * Math.PI * 2; // backflip
      else yaw += a * Math.PI * 4; // double twirl
      y += Math.sin(trickAge * Math.PI) * 0.1;
    }
    if (dizzy) yaw += Math.sin(t * 6) * 0.1;
    rig.current.position.y = y;
    rig.current.rotation.set(r.bankX.x, yaw, r.bankZ.x);
    flip.current.rotation.x = flipX;

    const running = status === 'running' || busy;
    if (!quiet) {
      const rate = (1.3 + (dragging ? 2.4 : 0) + (running ? 0.9 : 0)) * (1 - 0.6 * fp) * (asleep ? 0.25 : 1);
      wheel.current.rotation.y += step * rate;
      ringArc.current.rotation.y -= step * rate * 1.7;
      coreSpin.current.rotation.z -= step * (running ? 3.2 : 0.6);
      if (bikeSpin.current) bikeSpin.current.rotation.y += step * 1.1;
    }
    hover.current.scale.setScalar(1 - 0.38 * fp);
    hover.current.position.y = 0.05 * fp;

    /* ---- face ---- */
    const exprName = p.mood && EXPRESSIONS[p.mood]
      ? p.mood
      : expressionFor({
        action, state, status, dragging, petted, dizzy, asleep,
        happy: waving || tricking || partySpin,
        surprised: t < r.surpriseUntil,
        parked: fp > 0.5,
      });
    const e = EXPRESSIONS[exprName] || EXPRESSIONS.idle;
    if (!quiet && t > r.nextBlink) {
      r.blinkUntil = t + 0.12;
      r.blinkAgain = Math.random() < 0.25 ? t + 0.26 : 0;
      r.nextBlink = t + 2.6 + Math.random() * 3.6;
    }
    if (r.blinkAgain && t > r.blinkAgain) { r.blinkUntil = t + 0.11; r.blinkAgain = 0; }
    const blink = t < r.blinkUntil ? 0.1 : 1;
    let gx = e.gx;
    let gy = e.gy;
    if (!quiet) {
      if (e.saccade === 'read') { gx = ((t * 0.9) % 1) * 1.3 - 0.65; gy = 0.25; }
      else if (e.saccade === 'steps') { gx = [-0.7, -0.25, 0.25, 0.7][Math.floor(t * 2.4) % 4]; gy = Math.sin(t * 1.2) * 0.25; }
      else if (e.saccade === 'sweep') gx = Math.sin(t * 2.8) * 0.8;
      else if (e.saccade === 'type') { gx = Math.sin(t * 11) * 0.16; gy = 0.3; }
      if (dragging) { gx = clamp(c.vx * 0.06, -1, 1); gy = clamp(c.vy * 0.06, -1, 1); }
      else if (!asleep && e.shape === 'pill') {
        const pull = c.near * (e.saccade === 'none' ? 1 : 0.35);
        gx += clamp(c.x * 2.2, -1, 1) * pull;
        gy += clamp(c.y * 2.2, -1, 1) * pull;
        if (t < r.glanceUntil) gx += Math.sign(r.glanceDir) * 0.6;
      }
    }
    const eo = om(18);
    r.eye.open = approach(r.eye.open, e.open, eo, dt);
    r.eye.wide = approach(r.eye.wide, e.wide, eo, dt);
    r.eye.tilt = approach(r.eye.tilt, e.tilt, eo, dt);
    r.eye.gx = approach(r.eye.gx, clamp(gx, -1, 1), om(e.saccade === 'steps' ? 40 : 16), dt);
    r.eye.gy = approach(r.eye.gy, clamp(gy, -1, 1), om(16), dt);
    r.eye.blush = approach(r.eye.blush, petted || p.mood === 'pet' ? 1 : 0, om(6), dt);
    const frameFace: FaceFrame = {
      shape: e.shape,
      open: r.eye.open * blink,
      wide: r.eye.wide,
      tilt: r.eye.tilt,
      gx: r.eye.gx,
      gy: r.eye.gy,
      mouth: e.mouth,
      glyph: e.glyph,
      beam: e.beam ? (quiet ? 0.5 : Math.sin(t * 2.2) * 0.5 + 0.5) : -1,
      t: paintT,
      color: status === 'error' ? redCss : accentCss,
      alert: status === 'error' ? redCss : amberCss,
      blush: r.eye.blush,
    };
    const fk = faceKey(frameFace);
    if (fk !== r.faceKey) {
      r.faceKey = fk;
      drawFace(faceCanvas.ctx, frameFace);
      faceCanvas.texture.needsUpdate = true;
    }

    /* ---- colours: the shell stays neutral; role colour on the face, rings and prop; status on the lamps ---- */
    const lampBase = lampStyle.color === 'accent' ? colors.accent : colors[lampStyle.color];
    const ackBoost = t < r.ackUntil ? 1 + 1.4 * Math.sin(((r.ackUntil - t) / 0.9) * Math.PI) : 1;
    const filed = t - r.pulseAt < 0.35 ? 1 + 1.2 * (1 - (t - r.pulseAt) / 0.35) : 1;
    const sleepDim = asleep ? 0.45 + 0.2 * Math.sin(t * 1.2) : 1;
    const pulse = (quiet ? 1 : lampPulse(lampStyle.pulse, t)) * ackBoost * filed * sleepDim * (1 - 0.5 * fp);
    m.lamp.color.copy(lampBase).multiplyScalar(clamp(pulse, 0.12, 1.6));
    m.spinner.color.copy(lampBase);
    m.spinner.opacity = running && !stowed ? 0.95 : 0.25;
    m.accent.color.copy(colors.accent);
    m.accentSoft.color.copy(colors.accent);
    m.accentLine.color.copy(colors.accent);
    m.beam.color.copy(colors.accent);
    m.packet.color.copy(colors.accent);
    lampHalo.current.material.color.copy(lampBase);
    lampHalo.current.material.opacity = 0.42 * Math.min(1.3, pulse);
    beadHalo.current.material.color.copy(lampBase);
    beadHalo.current.material.opacity = 0.5 * Math.min(1.3, pulse);
    thruster.current.material.color.copy(colors.accent);
    thruster.current.material.opacity = (0.4 + (quiet ? 0 : 0.08 * Math.sin(t * 7))) * (1 - 0.6 * fp) * (dragging ? 1.5 : 1);
    thruster.current.scale.set(dragging ? 1.0 : 0.8, dragging ? 0.42 : 0.3, 1);
    // The pool under the robot: light on the dark dashboard, a soft shadow on the light one.
    const floorMat = floor.current.material as THREE.MeshBasicMaterial;
    if (theme === 'dark') {
      floorMat.blending = THREE.AdditiveBlending;
      floorMat.color.copy(lampStyle.ring ? lampBase : colors.accent);
      floorMat.opacity = 0.34 * clamp(pulse, 0.5, 1.2);
    } else {
      floorMat.blending = THREE.NormalBlending;
      floorMat.color.copy(BLACK).lerp(lampStyle.ring ? lampBase : colors.accent, 0.35);
      floorMat.opacity = 0.3;
    }
    floor.current.scale.setScalar(1 - 0.3 * fp - y * 0.8);

    /* ---- hands in rig space, for everything they hold ---- */
    lHand.current.getWorldPosition(tmpA);
    inner.current.worldToLocal(tmpA);
    rHand.current.getWorldPosition(tmpB);
    inner.current.worldToLocal(tmpB);

    /* ---- holograms and the data ritual ---- */
    const busyHands = dragging || waving || tricking || petted;
    const wantHolo: Holo = stowed || busyHands ? null : holoKind;
    if (wantHolo !== r.holo && r.holoScale < 0.05) r.holo = wantHolo;
    let holoTarget = wantHolo && wantHolo === r.holo ? 1 : 0;
    const unfolds = r.holo === 'doc' || r.holo === 'orb';
    if (rit && unfolds && holoTarget) holoTarget = rit.phase === 'inspect' ? 1 : rit.phase === 'file' ? 1 - Math.min(1, rit.progress / 0.4) : rit.phase === 'arrive' ? Math.max(0, (rit.progress - 0.75) / 0.25) : 0;
    r.holoScale = approach(r.holoScale, holoTarget, om(13), dt);
    const hs = Math.max(0.001, r.holoScale);
    const pull = packetPointerOffset(c.x, c.y, quiet || !rit ? 0 : c.near);

    const isScreen = !!r.holo && SCREEN_HOLOS.includes(r.holo);
    screen.current.visible = isScreen && r.holoScale > 0.02;
    if (isScreen) {
      // Placed even while hidden: the arriving packet flies to this spot.
      const g = screen.current;
      if (r.holo === 'code') { g.position.copy(CODE_SPOT); g.rotation.set(-0.14, 0, 0); }
      else if (r.holo === 'terminal') { g.position.set(tmpB.x + 0.06, tmpB.y + 0.3, tmpB.z + 0.1); g.rotation.set(-0.2, -0.32, 0); }
      else { g.position.set(tmpA.x - 0.06 + pull.x, tmpA.y + 0.3 + pull.y, tmpA.z + 0.1); g.rotation.set(-0.25, 0.3, 0.04); }
      if (!quiet) g.position.y += Math.sin(t * 2.1) * 0.012;
      g.scale.set(hs, hs, 1);
    }
    if (screen.current.visible) {
      const key = `${r.holo}|${accentCss}|${label}|${quiet ? 0 : Math.floor(t * 12)}`;
      if (key !== r.screenKey) {
        r.screenKey = key;
        drawScreen(screenCanvas.ctx, r.holo as ScreenKind, accentCss, label, paintT);
        screenCanvas.texture.needsUpdate = true;
      }
    }

    const deckOn = showsKeyDeck(action, state) && !stowed && !busyHands;
    deck.current.visible = deckOn;
    if (deckOn) {
      const stamp = quiet ? 0 : Math.floor(t * 10);
      if (stamp !== r.deckStamp) {
        r.deckStamp = stamp;
        drawDeck(deckCanvas.ctx, accentCss, paintT);
        deckCanvas.texture.needsUpdate = true;
      }
    }

    orb.current.visible = r.holo === 'orb' && r.holoScale > 0.02;
    if (r.holo === 'orb') {
      orb.current.position.set(ORB_SPOT.x + pull.x, ORB_SPOT.y + pull.y + (quiet ? 0 : Math.sin(t * 2) * 0.02), ORB_SPOT.z);
      orb.current.scale.setScalar(hs);
      if (!quiet) { orbRing.current.rotation.z += step * 1.6; orbRing.current.rotation.x = 1.2 + Math.sin(t * 0.9) * 0.3; }
    }

    drone.current.visible = r.holo === 'drone' && r.holoScale > 0.02;
    if (drone.current.visible) {
      const flight = quiet ? 0.35 : ((t - r.ritualStart) % 1.9) / 1.9;
      // A messenger lifts off the palm, climbs away and fades; then the next one leaves.
      drone.current.position.set(tmpB.x + Math.sin(flight * Math.PI) * 0.16, tmpB.y + 0.16 + easeOut(flight) * 0.95, tmpB.z + 0.1 - flight * 0.3);
      drone.current.scale.setScalar(hs * Math.min(1, flight / 0.12) * (flight > 0.7 ? Math.max(0.05, (1 - flight) / 0.3) : 1));
      if (!quiet) drone.current.rotation.y += step * 6;
    }

    radar.current.visible = r.holo === 'radar' && r.holoScale > 0.02;
    if (radar.current.visible) {
      radar.current.position.set(tmpB.x, tmpB.y + 0.02, tmpB.z + 0.06);
      radar.current.rotation.set(-0.2, 0.1 + (quiet ? 0 : Math.sin(t * 2.2) * 0.45), 0);
      radar.current.scale.setScalar(hs);
    }

    const pk = packet.current;
    pk.visible = false;
    beam.current.visible = false;
    if (rit && r.holo && wantHolo) {
      const dest = tmpDir;
      if (r.holo === 'radar') dest.set(tmpB.x + 0.04 + pull.x, tmpB.y + 0.1 + pull.y, tmpB.z + 0.42);
      else if (r.holo === 'orb') dest.copy(orb.current.position);
      else dest.copy(screen.current.position);
      if (rit.phase === 'arrive') {
        const a = easeOut(Math.min(1, rit.progress / 0.75));
        pk.position.lerpVectors(PACKET_FROM, dest, a);
        pk.position.y += Math.sin(a * Math.PI) * 0.16;
        pk.rotation.set(-0.3, (1 - a) * Math.PI, (1 - a) * 0.6);
        pk.scale.setScalar(unfolds ? 1 - Math.max(0, (rit.progress - 0.75) / 0.25) * 0.9 : 1);
        pk.visible = true;
      } else if (rit.phase === 'inspect') {
        if (!unfolds) {
          pk.position.copy(dest);
          pk.rotation.set(-0.3, quiet ? 0 : Math.sin(t * 1.8) * 0.35, 0);
          pk.scale.setScalar(1);
          pk.visible = true;
        }
        // The visor beam reads the thing being inspected.
        const from = tmpA.set(0, VISOR_AT.y - 0.22 * fp, VISOR_AT.z);
        const d = tmpB.copy(dest).sub(from);
        const len = d.length();
        if (len > 0.05) {
          beam.current.visible = true;
          beam.current.position.copy(from).addScaledVector(d, 0.5);
          beam.current.scale.set(1, len, 1);
          beam.current.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / len));
          m.beam.opacity = quiet ? 0.3 : 0.22 + 0.22 * Math.sin(t * 9) ** 2;
        }
      } else if (rit.phase === 'file') {
        const a = easeOut(unfolds ? Math.max(0, (rit.progress - 0.25) / 0.75) : rit.progress);
        pk.position.lerpVectors(dest, CHEST_SLOT, a);
        pk.rotation.set(-0.3 + a * 0.3, 0, 0);
        pk.scale.setScalar(1 - a * 0.65);
        pk.visible = !unfolds || rit.progress > 0.2;
      }
      if (rit.phase === 'rest' && r.prevPhase === 'file' && !quiet) r.pulseAt = t;
      r.prevPhase = rit.phase;
    } else r.prevPhase = '';

    /* ---- role prop: above the right palm, or holstered beside the head while the hands work ---- */
    rHand.current.getWorldPosition(tmpB);
    inner.current.worldToLocal(tmpB);
    const holstered = isHolstered(action, state) || busyHands || asleep;
    const showProp = !stowed;
    let propTarget = 1;
    if (holstered) {
      const s = HOLSTER_SPOTS[holsterSpot(action)];
      tmpA.set(s.x, s.y + (quiet ? 0 : Math.sin(t * 1.4) * 0.03), s.z);
      propTarget = simple ? HOLSTER_SCALE.simple : HOLSTER_SCALE.full;
    } else {
      tmpA.set(tmpB.x + 0.02, tmpB.y + 0.26 + (quiet ? 0 : Math.sin(t * 2.4) * 0.025), tmpB.z + 0.1);
    }
    if (!showProp) propTarget = 0.001;
    r.prop.x = approach(r.prop.x, tmpA.x, om(9), dt);
    r.prop.y = approach(r.prop.y, tmpA.y, om(9), dt);
    r.prop.z = approach(r.prop.z, tmpA.z, om(9), dt);
    r.propScale = approach(r.propScale, propTarget, om(10), dt);
    propG.current.visible = r.propScale > 0.02;
    propG.current.position.copy(r.prop);
    propG.current.scale.setScalar(r.propScale);
    if (!quiet) propG.current.rotation.y = holstered ? t * 0.9 : Math.sin(t * 0.8) * 0.5;

    /* ---- confetti ---- */
    const partyAge = t - r.confettiAt;
    const pts = confetti.current;
    if (!quiet && partyAge >= 0 && partyAge < 2.2) {
      const pos = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
      const colAttr = pts.geometry.getAttribute('color') as THREE.BufferAttribute;
      if (!pts.visible || partyAge < step * 1.5) {
        const shades = [colors.accent, colors.green, colors.amber, tmpColorA.set(0xffffff), tmpColorB.set(0xbf5af2)];
        for (let i = 0; i < CONFETTI; i += 1) {
          const a = Math.random() * Math.PI * 2;
          const sp = 0.9 + Math.random() * 1.5;
          pos.setXYZ(i, 0, 1.75, 0.2);
          r.vel[i * 3] = Math.cos(a) * sp * 0.75;
          r.vel[i * 3 + 1] = 1.3 + Math.random() * 1.9;
          r.vel[i * 3 + 2] = Math.sin(a) * sp * 0.4;
          const shade = shades[i % shades.length];
          colAttr.setXYZ(i, shade.r, shade.g, shade.b);
        }
        colAttr.needsUpdate = true;
      }
      for (let i = 0; i < CONFETTI; i += 1) {
        r.vel[i * 3 + 1] -= 4.2 * step;
        pos.setXYZ(i, pos.getX(i) + r.vel[i * 3] * step, pos.getY(i) + r.vel[i * 3 + 1] * step, pos.getZ(i) + r.vel[i * 3 + 2] * step);
      }
      pos.needsUpdate = true;
      pts.visible = true;
      m.confetti.opacity = clamp((2.2 - partyAge) / 0.6, 0, 1);
    } else pts.visible = false;
  });

  return (
    <group>
      {/* light pool (dark theme) or contact shadow (light theme) */}
      <mesh ref={floor} position={[0, -0.16, 0]} rotation={[-Math.PI / 2, 0, 0]} material={tex.floor}>
        <planeGeometry args={[2.3, 2.3]} />
      </mesh>

      <group ref={rig}>
        <group ref={flip} position={[0, BODY_CENTRE, 0]}>
          <group ref={inner} position={[0, -BODY_CENTRE, 0]}>
            {/* hover base: one flat Brompton wheel, a light ring and a progress arc */}
            <group ref={hover}>
              <group ref={wheel} position={[0, -0.02, 0]}>
                <group rotation={[Math.PI / 2, 0, 0]}>
                  <mesh geometry={geo.tyre} material={m.rubber} />
                  <mesh geometry={geo.rim} material={m.trim} />
                  <mesh geometry={geo.spokes} material={m.trim} />
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={m.trim}><cylinderGeometry args={[0.07, 0.07, 0.07, 16]} /></mesh>
                </group>
              </group>
              <mesh geometry={geo.glowRing} material={m.accent} position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} />
              <group ref={ringArc} position={[0, 0.07, 0]}>
                <mesh geometry={geo.arc} material={m.spinner} rotation={[Math.PI / 2, 0, 0]} />
              </group>
              <mesh position={[0, 0.2, 0]} material={m.rubber}><cylinderGeometry args={[0.15, 0.085, 0.16, 20]} /></mesh>
              <mesh position={[0, 0.115, 0]} material={m.accent}><cylinderGeometry args={[0.07, 0.07, 0.012, 16]} /></mesh>
              <sprite ref={thruster} position={[0, 0.06, 0]} scale={[0.8, 0.3, 1]} material={tex.thruster} />
            </group>

            <group ref={body}>
              {/* torso: one smooth ceramic shell, slightly flattened front to back */}
              <group scale={[1, 1, 0.84]}>
                <mesh geometry={geo.torso} material={m.shell} />
                <mesh position={[0, 0.3, 0]} material={m.trim}><cylinderGeometry args={[0.135, 0.11, 0.07, 20]} /></mesh>
                <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.gap}><torusGeometry args={[0.249, 0.007, 6, 40]} /></mesh>
              </group>
              {/* chest core: dark glass, a status ring and an activity spinner */}
              <group position={[0, 1.0, 0.318]} rotation={[-0.04, 0, 0]}>
                <mesh position={[0, 0, -0.024]} rotation={[Math.PI / 2, 0, 0]} material={m.trim}><cylinderGeometry args={[0.15, 0.15, 0.045, 32]} /></mesh>
                <mesh material={m.trim}><torusGeometry args={[0.138, 0.014, 8, 32]} /></mesh>
                <mesh material={m.glass}><circleGeometry args={[0.136, 32]} /></mesh>
                <mesh position={[0, 0, 0.004]} material={m.lamp}><torusGeometry args={[0.062, 0.013, 8, 28]} /></mesh>
                <mesh position={[0, 0, 0.004]} material={m.lamp}><circleGeometry args={[0.026, 20]} /></mesh>
                <group ref={coreSpin} position={[0, 0, 0.005]}>
                  <mesh material={m.spinner}><torusGeometry args={[0.103, 0.008, 6, 20, Math.PI * 0.6]} /></mesh>
                  <mesh rotation={[0, 0, Math.PI]} material={m.spinner}><torusGeometry args={[0.103, 0.008, 6, 20, Math.PI * 0.6]} /></mesh>
                </group>
                <sprite ref={lampHalo} position={[0, 0, 0.03]} scale={[0.5, 0.5, 1]} material={tex.lampHalo} />
              </group>
              {/* neck */}
              <mesh position={[0, 1.41, 0]} material={m.gap}><cylinderGeometry args={[0.11, 0.13, 0.1, 20]} /></mesh>

              <Arm side={-1} geo={geo} m={m} shoulder={lShoulder} elbow={lElbow} hand={lHand} />
              <Arm side={1} geo={geo} m={m} shoulder={rShoulder} elbow={rElbow} hand={rHand} />
            </group>

            {/* head: pivots at the neck */}
            <group ref={head} position={[0, 1.44, 0]}>
              <mesh geometry={geo.head} material={m.shell} position={[0, 0.36, 0]} />
              <mesh geometry={geo.visor} material={m.glass} position={[0, 0.36, 0.345]} />
              <mesh position={[0, 0.36, 0.3895]} material={canvasMats.face}><planeGeometry args={[0.7, 0.4375]} /></mesh>
              {[-1, 1].map((s) => (
                <group key={s} position={[s * 0.475, 0.36, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <mesh material={m.trim}><cylinderGeometry args={[0.115, 0.115, 0.05, 24]} /></mesh>
                  <mesh position={[0, -s * 0.027, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.accent}><torusGeometry args={[0.078, 0.01, 6, 24]} /></mesh>
                  <mesh position={[0, -s * 0.026, 0]} material={m.gap}><cylinderGeometry args={[0.05, 0.05, 0.01, 18]} /></mesh>
                </group>
              ))}
              <mesh position={[0, 0.705, -0.04]} material={m.trim}><cylinderGeometry args={[0.05, 0.065, 0.03, 16]} /></mesh>
              <group ref={antenna} position={[0, 0.715, -0.04]}>
                <mesh position={[0, 0.1, 0]} material={m.trim}><cylinderGeometry args={[0.009, 0.013, 0.2, 8]} /></mesh>
                <mesh position={[0, 0.225, 0]} scale={0.042} geometry={geo.ball} material={m.lamp} />
                <sprite ref={beadHalo} position={[0, 0.225, 0]} scale={[0.3, 0.3, 1]} material={tex.beadHalo} />
              </group>
            </group>

            {/* things the robot works with; tied to the rig so they ignore the fold lowering */}
            <group ref={screen} visible={false}>
              <mesh material={canvasMats.screen}><planeGeometry args={[0.52, 0.39]} /></mesh>
            </group>
            <mesh ref={deck} visible={false} position={[0, 0.76, 0.6]} rotation={[-1.05, 0, 0]} material={canvasMats.deck}>
              <planeGeometry args={[0.62, 0.2325]} />
            </mesh>
            <group ref={orb} visible={false}>
              <mesh scale={0.13} geometry={geo.ball} material={m.accentSoft} />
              <mesh scale={0.055} geometry={geo.ball} material={m.accent} />
              <mesh ref={orbRing} rotation={[1.2, 0, 0]} material={m.accent}><torusGeometry args={[0.19, 0.008, 6, 32]} /></mesh>
            </group>
            <group ref={drone} visible={false}>
              <mesh scale={0.075} geometry={geo.ball} material={m.accent} />
              <mesh rotation={[Math.PI / 2, 0, 0]} material={m.accent}><torusGeometry args={[0.13, 0.01, 6, 24]} /></mesh>
            </group>
            <group ref={radar} visible={false}>
              <mesh position={[0, 0, 0.18]} rotation={[-Math.PI / 2, 0, 0]} material={m.accentSoft}><coneGeometry args={[0.16, 0.36, 20, 1, true]} /></mesh>
              <mesh position={[0, 0, 0.36]} material={m.accent}><torusGeometry args={[0.16, 0.007, 6, 28]} /></mesh>
            </group>
            <mesh ref={packet} visible={false} material={m.packet}><planeGeometry args={[0.15, 0.19]} /></mesh>
            <mesh ref={beam} visible={false} material={m.beam}><cylinderGeometry args={[0.012, 0.03, 1, 8, 1, true]} /></mesh>
            <group ref={propG}>
              <PropMesh kind={p.prop} m={propMats} bike={geo.bike} edges={geo.cubeEdges} spinner={bikeSpin} />
            </group>
            <points ref={confetti} visible={false} geometry={geo.confetti} material={m.confetti} frustumCulled={false} />
          </group>
        </group>
      </group>

      <Lights accent={colors.accent} theme={theme} />
    </group>
  );
}

const tmpColorA = new THREE.Color();
const tmpColorB = new THREE.Color();

/** Key, fill, and a back rim light carrying a tint of the role colour. */
export function Lights({ accent, theme }: { accent: THREE.Color; theme: 'dark' | 'light' }) {
  const tint = useMemo(() => new THREE.Color(0xffffff).lerp(accent, 0.45), [accent]);
  return (
    <>
      <ambientLight intensity={theme === 'dark' ? 0.38 : 0.5} />
      <directionalLight position={[2, 3.5, 4]} intensity={1.25} />
      <directionalLight position={[-3, 1.5, 2.5]} intensity={0.4} />
      <directionalLight position={[0, 2.5, -3.5]} intensity={1.7} color={tint} />
    </>
  );
}

interface ArmProps {
  side: -1 | 1;
  geo: { capsuleUpper: THREE.BufferGeometry; capsuleFore: THREE.BufferGeometry; ball: THREE.BufferGeometry };
  m: { shell: THREE.Material; trim: THREE.Material; rubber: THREE.Material; accent: THREE.Material };
  shoulder: MutableRefObject<THREE.Group>;
  elbow: MutableRefObject<THREE.Group>;
  hand: MutableRefObject<THREE.Group>;
  children?: ReactNode;
}

/** Shoulder ball, upper capsule, elbow ball, forearm capsule with a light cuff, and a mitten hand. */
function Arm({ side, geo, m, shoulder, elbow, hand, children }: ArmProps) {
  return (
    <group position={[side * 0.43, 1.19, 0]}>
      <mesh scale={0.092} geometry={geo.ball} material={m.trim} />
      <group ref={shoulder}>
        <mesh geometry={geo.capsuleUpper} material={m.shell} position={[side * 0.02, -0.17, 0]} />
        <group ref={elbow} position={[side * 0.02, -0.32, 0]}>
          <mesh scale={0.064} geometry={geo.ball} material={m.trim} />
          <mesh geometry={geo.capsuleFore} material={m.shell} position={[0, -0.16, 0]} />
          <mesh position={[0, -0.262, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.accent}><torusGeometry args={[0.063, 0.008, 6, 20]} /></mesh>
          <group ref={hand} position={[0, -0.335, 0]}>
            <mesh scale={[0.082, 0.09, 0.07]} geometry={geo.ball} material={m.rubber} />
            <mesh scale={0.034} position={[-side * 0.062, 0.01, 0.03]} geometry={geo.ball} material={m.rubber} />
            {children}
          </group>
        </group>
      </group>
    </group>
  );
}
