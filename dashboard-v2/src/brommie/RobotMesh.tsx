import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  ACTION_EXPRESSION, FOLDED_ARMS, FOLD_OMEGA, FOLD_STOW_AT, HOLSTER_SCALE, HOLSTER_SPOTS, PALETTE, RENDER_TIERS,
  RITUAL_ACTIONS, approach, holoFor, holsterSpot, isHolstered, lampForStatus, lampPulse, lerp, nextRitualStart,
  packetPointerOffset, poseFor, restingFold, ritualPhase, type Agent, type ArmPose, type Holo, type TierName,
} from './model';

export interface Pointer { x: number; y: number; near: number }

export interface RobotMeshProps {
  agent: Agent;
  prop: string;
  theme: 'dark' | 'light';
  tier: TierName;
  /** Resolved colours (from the dashboard tokens, with palette fallbacks). */
  colors: { accent: THREE.Color; amber: THREE.Color; red: THREE.Color; green: THREE.Color };
  quiet: boolean;
  /** Fold at mount. 1 starts folded and opens; 0 stands still. */
  startFold: number;
  leaving: boolean;
  wave: number;
  ack: number;
  /** -1, 0 or 1: where the nearest neighbour is, for the idle glance. */
  neighbourDir: number;
  pointer: MutableRefObject<Pointer>;
  onDraw: () => void;
}

const col = (hex: number) => new THREE.Color(hex);

/** Flared lathe lug used for the waist, upper arms and neck. */
function lugGeometry(len: number, rEnd: number, rMid: number, seg = 14) {
  const pts = [
    new THREE.Vector2(rEnd, 0), new THREE.Vector2(rMid * 1.15, len * 0.18), new THREE.Vector2(rMid, len * 0.5),
    new THREE.Vector2(rMid * 1.15, len * 0.82), new THREE.Vector2(rEnd, len),
  ];
  return new THREE.LatheGeometry(pts, seg);
}

function softTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------------ holograms (canvas textures) */

function drawHolo(ctx: CanvasRenderingContext2D, kind: Exclude<Holo, null>, accent: string, label: string, t: number) {
  const W = 256, H = 192;
  ctx.clearRect(0, 0, W, H);
  ctx.lineWidth = 3;
  ctx.font = '600 15px ui-monospace, monospace';
  if (kind === 'terminal') {
    ctx.fillStyle = 'rgba(8,12,20,0.88)';
    ctx.fillRect(6, 6, W - 12, H - 12);
    ctx.strokeStyle = accent;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = accent;
    ctx.fillText('> _', 20, 40);
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 4; i++) ctx.fillRect(20, 62 + i * 22, 70 + ((i * 53) % 110), 5);
    ctx.globalAlpha = 1;
    if (Math.floor(t * 2) % 2 === 0) ctx.fillRect(66, 28, 10, 14);
    return;
  }
  ctx.fillStyle = 'rgba(14,20,32,0.55)';
  ctx.strokeStyle = accent;
  if (kind === 'doc') {
    ctx.beginPath();
    ctx.moveTo(40, 8); ctx.lineTo(176, 8); ctx.lineTo(216, 48); ctx.lineTo(216, 184); ctx.lineTo(40, 184); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(176, 8); ctx.lineTo(176, 48); ctx.lineTo(216, 48); ctx.stroke();
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.65;
    for (let i = 0; i < 6; i++) ctx.fillRect(58, 70 + i * 17, 120 - ((i * 37) % 50), 5);
    ctx.globalAlpha = 1;
    ctx.fillText((label || 'file').slice(0, 14), 58, 38);
  } else if (kind === 'code') {
    ctx.fillRect(6, 6, W - 12, H - 12);
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = accent;
    ctx.font = '700 28px ui-monospace, monospace';
    ctx.fillText('</>', 18, 44);
    const lines = Math.min(6, Math.floor((t * 1.6) % 7));
    ctx.globalAlpha = 0.7;
    for (let i = 0; i < lines; i++) {
      const indent = (i % 3) * 16;
      const frac = i === lines - 1 ? Math.min(1, ((t * 1.6) % 1) * 1.4) : 1;
      ctx.fillRect(22 + indent, 66 + i * 18, (60 + ((i * 41) % 90)) * frac, 6);
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.fillRect(6, 6, W - 12, H - 12);
    ctx.strokeRect(6, 6, W - 12, H - 12);
    const running = Math.floor(t * 1.2) % 4;
    for (let i = 0; i < 4; i++) {
      const y = 36 + i * 36;
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(60, y - 4, 130 - ((i * 29) % 40), 7);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = i === running ? '#e5484d' : accent;
      ctx.beginPath();
      if (i === running) { ctx.moveTo(24, y - 8); ctx.lineTo(40, y + 8); ctx.moveTo(40, y - 8); ctx.lineTo(24, y + 8); }
      else { ctx.moveTo(24, y); ctx.lineTo(31, y + 8); ctx.lineTo(42, y - 8); }
      ctx.stroke();
    }
  }
}

/* ------------------------------------------------------------------ role props */

let cubeEdgesGeo: THREE.EdgesGeometry | null = null;
function cubeEdges() {
  if (!cubeEdgesGeo) cubeEdgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.2, 0.2, 0.2));
  return cubeEdgesGeo;
}

function PropMesh({ kind, accent, trim, brass, glow }: { kind: string; accent: THREE.Color; trim: THREE.Material; brass: THREE.Material; glow: THREE.Material }) {
  switch (kind) {
    case 'holo-clipboard':
      return (
        <group>
          <mesh material={trim}><boxGeometry args={[0.2, 0.26, 0.025]} /></mesh>
          <mesh position={[0, 0.02, 0.015]} material={glow}><planeGeometry args={[0.15, 0.18]} /></mesh>
          <mesh position={[0, 0.14, 0.01]} material={brass}><boxGeometry args={[0.08, 0.03, 0.03]} /></mesh>
        </group>
      );
    case 'scanner-loupe':
      return (
        <group>
          <mesh material={brass}><torusGeometry args={[0.1, 0.018, 8, 20]} /></mesh>
          <mesh material={glow}><circleGeometry args={[0.092, 20]} /></mesh>
          <mesh position={[0, -0.18, 0]} material={trim}><cylinderGeometry args={[0.018, 0.018, 0.16, 8]} /></mesh>
        </group>
      );
    case 'hex-shield':
      return (
        <group rotation={[Math.PI / 2, 0, 0]}>
          <mesh material={trim}><cylinderGeometry args={[0.15, 0.15, 0.03, 6]} /></mesh>
          <mesh position={[0, 0.02, 0]} material={glow}><cylinderGeometry args={[0.1, 0.1, 0.01, 6]} /></mesh>
        </group>
      );
    case 'knowledge-tome':
      return (
        <group>
          <mesh material={trim}><boxGeometry args={[0.2, 0.26, 0.06]} /></mesh>
          <mesh position={[0, 0, 0.032]} material={glow}><planeGeometry args={[0.12, 0.16]} /></mesh>
          <mesh position={[-0.1, 0, 0]} material={brass}><boxGeometry args={[0.02, 0.27, 0.07]} /></mesh>
        </group>
      );
    case 'holo-pointer':
      return (
        <group>
          <mesh material={trim}><cylinderGeometry args={[0.018, 0.018, 0.3, 8]} /></mesh>
          <mesh position={[0, 0.17, 0]} material={glow}><coneGeometry args={[0.035, 0.08, 10]} /></mesh>
        </group>
      );
    default: // blueprint-cube
      return (
        <group>
          <mesh material={glow}><boxGeometry args={[0.2, 0.2, 0.2]} /></mesh>
          <lineSegments>
            <primitive object={cubeEdges()} attach="geometry" dispose={null} />
            <lineBasicMaterial color={accent} />
          </lineSegments>
        </group>
      );
  }
}

/* ------------------------------------------------------------------ the robot */

const HOLO_POS = new THREE.Vector3(-0.42, 1.28, 0.55);
const CHEST_SLOT = new THREE.Vector3(0, 1.0, 0.26);
const PACKET_FROM = new THREE.Vector3(0.95, 2.0, 0.45);

interface Joints { lf: number; lo: number; le: number; rf: number; ro: number; re: number; hp: number; hy: number }

export function RobotMesh(p: RobotMeshProps) {
  const { agent, theme, tier, colors, quiet } = p;
  const simple = RENDER_TIERS[tier].detail !== 'full';
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);

  const state = agent.activityState || 'idle';
  const action = agent.action || null;
  const status = agent.reconnecting ? 'waiting' : agent.runStatus || '';
  const label = agent.actionLabel || agent.filePath || '';

  /* ---- disposal bag ---- */
  const bag = useRef<Array<{ dispose: () => void }>>([]);
  const track = <T extends { dispose: () => void }>(o: T): T => { bag.current.push(o); return o; };
  useEffect(() => {
    const b = bag.current;
    return () => { b.forEach((o) => o.dispose()); b.length = 0; };
  }, []);

  /* ---- environment (studio reflections) for full tiers ---- */
  useEffect(() => {
    if (!RENDER_TIERS[tier].pmrem) { scene.environment = null; invalidate(); return; }
    let env: THREE.Texture | null = null;
    let pm: THREE.PMREMGenerator | null = null;
    let room: { dispose: () => void } | null = null;
    let cancelled = false;
    import('three/examples/jsm/environments/RoomEnvironment.js').then(({ RoomEnvironment }) => {
      if (cancelled) return;
      pm = new THREE.PMREMGenerator(gl);
      const r = new RoomEnvironment();
      room = r as unknown as { dispose: () => void };
      env = pm.fromScene(r, 0.04).texture;
      scene.environment = env;
      scene.environmentIntensity = 0.6;
      invalidate();
    });
    return () => {
      cancelled = true;
      if (scene.environment === env) scene.environment = null;
      env?.dispose();
      pm?.dispose();
      room?.dispose?.();
    };
  }, [gl, scene, tier, invalidate]);

  /* ---- materials ---- */
  const pal = PALETTE[theme];
  const m = useMemo(() => {
    const metal = (v: number) => (simple ? Math.min(v, 0.45) : v);
    const shell = track(new THREE.MeshPhysicalMaterial({ color: pal.shell, metalness: 0.12, roughness: 0.46, clearcoat: simple ? 0 : 0.35, clearcoatRoughness: 0.3 }));
    const plate = track(new THREE.MeshPhysicalMaterial({ color: pal.plate, metalness: 0.15, roughness: 0.5 }));
    const trim = track(new THREE.MeshStandardMaterial({ color: pal.trim, metalness: metal(0.85), roughness: 0.38 }));
    const brass = track(new THREE.MeshStandardMaterial({ color: PALETTE.brass, metalness: metal(0.9), roughness: 0.32 }));
    const brassDark = track(new THREE.MeshStandardMaterial({ color: PALETTE.brassDark, metalness: metal(0.85), roughness: 0.4 }));
    const rubber = track(new THREE.MeshStandardMaterial({ color: pal.rubber, metalness: 0, roughness: 0.9 }));
    const gap = track(new THREE.MeshBasicMaterial({ color: pal.gap }));
    // Smoked glass without transmission.
    const visor = track(new THREE.MeshPhysicalMaterial({ color: PALETTE.obsidian, metalness: 0.2, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.93 }));
    const eye = track(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    const catchlight = track(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.9 }));
    const lamp = track(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    const ring = track(new THREE.MeshStandardMaterial({ color: PALETTE.brass, metalness: metal(0.9), roughness: 0.3, emissive: new THREE.Color(0x000000) }));
    const glow = track(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    const beam = track(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    return { shell, plate, trim, brass, brassDark, rubber, gap, visor, eye, catchlight, lamp, ring, glow, beam };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, simple]);

  const soft = useMemo(() => track(softTexture()), []); // eslint-disable-line react-hooks/exhaustive-deps
  const softMat = useMemo(
    () => track(new THREE.SpriteMaterial({ map: soft, color: 0xffffff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })),
    [soft], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const lampSpriteMat = useMemo(() => track(softMat.clone()), [softMat]); // eslint-disable-line react-hooks/exhaustive-deps
  const floorMat = useMemo(
    () => track(new THREE.MeshBasicMaterial({ map: soft, color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })),
    [soft], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /* ---- geometry ---- */
  const geo = useMemo(() => {
    const torsoLug = track(lugGeometry(0.22, 0.13, 0.17));
    const armLug = track(lugGeometry(0.3, 0.05, 0.075, 10));
    const foreLug = track(lugGeometry(0.28, 0.045, 0.06, 10));
    const tube = track(new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0, 0.5, -0.3), new THREE.Vector3(0, 1.0, -0.33), new THREE.Vector3(0, 1.42, -0.07)]),
      24, 0.035, 8, false));
    const catchlights = track(mergeGeometries([-0.12, 0.12].flatMap((x) => [
      new THREE.PlaneGeometry(0.022, 0.022).translate(x - 0.025, 0.02, 0.001),
      new THREE.PlaneGeometry(0.012, 0.012).translate(x + 0.02, -0.015, 0.001),
    ]))!);
    const tyre = track(new THREE.TorusGeometry(1, 0.1, 8, simple ? 28 : 44));
    const rim = track(new THREE.TorusGeometry(0.9, 0.04, 6, simple ? 28 : 44));
    const hub = track(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 12));
    const spokeN = simple ? 8 : 16;
    const spokes = track(mergeGeometries(Array.from({ length: spokeN }, (_, i) => {
      const g = new THREE.BoxGeometry(0.85, 0.012, 0.012);
      g.translate(0.5, 0, 0);
      g.rotateZ((i / spokeN) * Math.PI * 2 + (i % 2 ? 0.12 : -0.12));
      return g;
    }))!);
    return { torsoLug, armLug, foreLug, tube, catchlights, tyre, rim, hub, spokes };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simple]);

  /* ---- hologram texture ---- */
  const holoCanvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 192;
    return c;
  }, []);
  const holoTex = useMemo(() => track(new THREE.CanvasTexture(holoCanvas)), [holoCanvas]); // eslint-disable-line react-hooks/exhaustive-deps
  const holoMat = useMemo(
    () => track(new THREE.MeshBasicMaterial({ map: holoTex, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false })),
    [holoTex], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /* ---- refs ---- */
  const root = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const eyes = useRef<THREE.Group>(null!);
  const lShoulder = useRef<THREE.Group>(null!);
  const lElbow = useRef<THREE.Group>(null!);
  const rShoulder = useRef<THREE.Group>(null!);
  const rElbow = useRef<THREE.Group>(null!);
  const inner = useRef<THREE.Group>(null!);
  const outer = useRef<THREE.Group>(null!);
  const wheels = useRef<THREE.Group>(null!);
  const holoG = useRef<THREE.Group>(null!);
  const handProp = useRef<THREE.Group>(null!);
  const holster = useRef<THREE.Group>(null!);
  const radar = useRef<THREE.Mesh>(null!);
  const packet = useRef<THREE.Mesh>(null!);
  const beam = useRef<THREE.Mesh>(null!);
  const lampSprite = useRef<THREE.Sprite>(null!);
  const lampMesh = useRef<THREE.Mesh>(null!);
  const ringMesh = useRef<THREE.Mesh>(null!);

  const rt = useRef({
    fold: p.startFold,
    j: { lf: 0.08, lo: 0.14, le: 0.2, rf: 0.08, ro: 0.14, re: 0.2, hp: 0, hy: 0 } as Joints,
    holo: null as Holo,
    holoScale: 0,
    holoDrawn: -1,
    holoKey: '',
    ritualStart: 0,
    prevAction: null as string | null,
    prevLabel: '',
    waveUntil: 0,
    waveSeen: p.wave,
    ackUntil: 0,
    ackSeen: p.ack,
    nextBlink: 2.5,
    blinkUntil: 0,
    glanceAt: 8,
    glanceUntil: 0,
    glanceDir: 0,
    gaze: { x: 0, y: 0 },
    init: false,
  });

  const accentCss = '#' + colors.accent.getHexString();
  const lampStyle = lampForStatus({ status, state, action });
  const holoKind = holoFor(action, state);
  const holstered = isHolstered(action);
  const spot = holsterSpot(action);
  const isRitual = !!action && RITUAL_ACTIONS.includes(action);
  const expression = action ? ACTION_EXPRESSION[action] : state;
  void expression;

  // Redraw once when the stage mounts and whenever a prop that the frame reads changes.
  useEffect(() => { invalidate(); }, [agent, theme, tier, quiet, p.wave, p.ack, p.leaving, colors, invalidate]);

  const tmpColor = useMemo(() => new THREE.Color(), []);
  const lampColor = (c: 'accent' | 'amber' | 'red' | 'green') => colors[c === 'accent' ? 'accent' : c];

  useFrame((frame, delta) => {
    const r = rt.current;
    const t = frame.clock.elapsedTime;
    const dt = quiet ? 1 : delta;
    const omegaJ = quiet ? 1000 : 12;
    if (!r.init) { r.init = true; r.ritualStart = t; r.glanceAt = t + 7 + Math.random() * 7; }

    // Ritual bookkeeping.
    if (action !== r.prevAction || label !== r.prevLabel) {
      r.ritualStart = nextRitualStart({ action: r.prevAction, label: r.prevLabel, nextAction: action, nextLabel: label, start: r.ritualStart, now: t });
      r.prevAction = action; r.prevLabel = label;
    }
    if (p.wave !== r.waveSeen) { r.waveSeen = p.wave; r.waveUntil = t + 1.6; }
    if (p.ack !== r.ackSeen) { r.ackSeen = p.ack; r.ackUntil = t + 0.9; }

    // Fold spring.
    const foldTarget = p.leaving ? 1 : restingFold(status, state);
    r.fold = quiet ? foldTarget : approach(r.fold, foldTarget, FOLD_OMEGA, delta);
    const f = r.fold;
    const stowed = f > FOLD_STOW_AT;

    // Pose targets.
    const pose = poseFor(action, state);
    const waving = t < r.waveUntil && !stowed;
    const target = (a: ArmPose, fa: ArmPose): ArmPose => ({
      fwd: lerp(a.fwd, fa.fwd, f), out: lerp(a.out, fa.out, f), elbow: lerp(a.elbow, fa.elbow, f),
    });
    const L = target(pose.left, FOLDED_ARMS.left);
    let R = target(pose.right, FOLDED_ARMS.right);
    if (waving) R = { fwd: 2.4, out: 0.55, elbow: 0.5 + 0.5 * Math.sin(t * 12) };
    const tapL = quiet ? 0 : pose.tap * 0.12 * Math.sin(t * 14) * (1 - f);
    const tapR = quiet ? 0 : pose.tap * 0.12 * Math.sin(t * 14 + 1.7) * (1 - f);

    // Gaze.
    const ptr = p.pointer.current;
    const rit = isRitual && !stowed ? ritualPhase(t - r.ritualStart, quiet) : null;
    let hy = pose.headYaw + (quiet ? 0 : pose.pan * Math.sin(t * 1.3));
    let hp = pose.headPitch + lerp(0, 0.5, f);
    let ritNear = 0;
    if (rit) {
      ritNear = ptr.near * 0.28;
      if (rit.phase === 'arrive') { hy = 0.35; hp = -0.22; }
      else if (rit.phase === 'inspect') { hy = action === 'searching' ? 0.25 : -0.22; hp = 0.08; }
      else if (rit.phase === 'file') { hy = 0; hp = 0.3; }
    } else if (action === 'thinking') { hy = 0.1; hp = 0.28; }
    const follow = quiet ? 0 : 0.35 * ptr.near;
    const wantYaw = hy + ptr.x * follow;
    const wantPitch = hp + ptr.y * follow * 0.6 - ritNear * ptr.y * 0.3;
    // Idle glance at the nearest neighbour.
    let glance = 0;
    if (!quiet && state === 'idle' && !action && p.neighbourDir !== 0 && ptr.near < 0.15) {
      if (t > r.glanceAt) { r.glanceUntil = t + 1.4; r.glanceDir = p.neighbourDir; r.glanceAt = t + 7 + Math.random() * 7; }
      if (t < r.glanceUntil) glance = r.glanceDir * 0.5;
    }
    r.j.hy = approach(r.j.hy, wantYaw + glance, omegaJ, dt);
    r.j.hp = approach(r.j.hp, wantPitch, omegaJ, dt);

    r.j.lf = approach(r.j.lf, L.fwd, omegaJ, dt);
    r.j.lo = approach(r.j.lo, L.out, omegaJ, dt);
    r.j.le = approach(r.j.le, L.elbow, omegaJ, dt);
    r.j.rf = approach(r.j.rf, R.fwd, omegaJ, dt);
    r.j.ro = approach(r.j.ro, R.out, omegaJ, dt);
    r.j.re = approach(r.j.re, R.elbow, omegaJ, dt);

    // Apply joints. Positive `fwd` raises forward (negative x rotation); the left arm is at -x.
    lShoulder.current.rotation.set(-r.j.lf, 0, -r.j.lo);
    lElbow.current.rotation.set(-(r.j.le + tapL), 0, 0);
    rShoulder.current.rotation.set(-r.j.rf, 0, r.j.ro);
    rElbow.current.rotation.set(-(r.j.re + tapR), 0, 0);
    head.current.rotation.set(r.j.hp, r.j.hy, 0);

    // Body: hover bob, fold lowering, lean.
    const amp = quiet ? 0 : state === 'idle' && !action ? 0.35 : 1;
    const bob = Math.sin(t * 1.6) * 0.03 * amp * (1 - f * 0.7);
    root.current.position.y = bob;
    body.current.position.y = -0.1 * f;
    body.current.rotation.x = pose.lean;
    head.current.position.y = 1.62 - 0.26 * f;
    wheels.current.scale.setScalar(1 - 0.5 * f);
    if (!quiet) {
      inner.current.rotation.y += delta * 1.5 * (1 - f * 0.6);
      outer.current.rotation.y -= delta * 1.1 * (1 - f * 0.6);
    }

    // Eyes: blink and narrow.
    if (!quiet && t > r.nextBlink) { r.blinkUntil = t + 0.12; r.nextBlink = t + 3 + Math.random() * 3; }
    const blink = t < r.blinkUntil ? 0.1 : 1;
    eyes.current.scale.y = Math.max(0.08, pose.eye * blink * (1 - 0.7 * f));

    // Colours. The shell stays neutral; the role colour lives on eyes, lamp, prop and hologram.
    const lampBase = lampColor(lampStyle.color);
    const ackBoost = t < r.ackUntil ? 1 + 1.5 * Math.sin(((r.ackUntil - t) / 0.9) * Math.PI) : 1;
    const pulse = (quiet ? 1 : lampPulse(lampStyle.pulse, t)) * ackBoost;
    m.lamp.color.copy(lampBase).multiplyScalar(Math.max(0.1, pulse));
    m.eye.color.copy(colors.accent);
    m.glow.color.copy(colors.accent);
    m.beam.color.copy(colors.accent);
    if (lampSprite.current) {
      lampSprite.current.material.color.copy(lampBase);
      lampSprite.current.material.opacity = 0.5 * Math.min(1, pulse);
    }
    m.ring.color.set(lampStyle.ring ? 0x8a6230 : PALETTE.brass);
    m.ring.emissive.copy(lampStyle.ring ? lampBase : tmpColor.setRGB(0, 0, 0)).multiplyScalar(lampStyle.ring ? 0.5 * pulse : 0);
    void lampMesh; void ringMesh;

    // Hologram and ritual.
    const wantHolo: Holo = stowed ? null : action === 'searching' ? null : holoKind;
    if (wantHolo !== r.holo) { r.holo = wantHolo; r.holoDrawn = -1; }
    let holoTarget = wantHolo ? 1 : 0;
    if (rit && wantHolo) holoTarget = rit.phase === 'inspect' ? 1 : rit.phase === 'file' ? 1 - rit.progress : 0;
    r.holoScale = quiet ? holoTarget : approach(r.holoScale, holoTarget, 14, delta);
    holoG.current.visible = r.holoScale > 0.02 && !!r.holo;
    holoG.current.scale.set(Math.max(0.01, r.holoScale), Math.max(0.01, r.holoScale), 1);
    holoG.current.position.copy(HOLO_POS);
    if (holoG.current.visible && r.holo) {
      const animated = r.holo === 'code' || r.holo === 'tests' || r.holo === 'terminal';
      const stamp = animated && !quiet ? Math.floor(t * 8) : 0;
      const key = `${r.holo}|${accentCss}|${label}`;
      if (key !== r.holoKey || stamp !== r.holoDrawn) {
        r.holoKey = key; r.holoDrawn = stamp;
        drawHolo(holoCanvas.getContext('2d')!, r.holo, accentCss, label, quiet ? 4 : t);
        holoTex.needsUpdate = true;
      }
    }

    // Prop: in hand for state poses, holstered for actions.
    const showHolster = holstered && !stowed;
    const showHand = !holstered && !stowed;
    handProp.current.visible = showHand;
    holster.current.visible = showHolster;
    if (showHolster) {
      const s = HOLSTER_SPOTS[spot];
      holster.current.position.set(s.x, s.y - 0.1 * f, s.z);
      holster.current.scale.setScalar(simple ? HOLSTER_SCALE.simple : HOLSTER_SCALE.full);
      if (!quiet) holster.current.rotation.y = Math.sin(t * 0.8) * 0.4;
    }

    // Search radar: stays in hand while searching.
    radar.current.visible = action === 'searching' && !stowed;
    if (radar.current.visible) {
      const sweep = quiet ? 0 : Math.sin(t * 2.4) * 0.25;
      radar.current.rotation.set(Math.PI / 2, 0, sweep);
    }

    // Data packet.
    const pk = packet.current;
    pk.visible = false;
    beam.current.visible = false;
    if (rit) {
      const dest = action === 'searching' ? tmpV.set(0.62, 1.1, 0.95) : HOLO_POS;
      const pos = pk.position;
      let scale = 1;
      if (rit.phase === 'arrive') { pos.lerpVectors(PACKET_FROM, dest, easeOut(rit.progress)); pk.visible = true; scale = 0.6 + 0.4 * rit.progress; }
      else if (rit.phase === 'inspect') {
        pos.copy(dest);
        const off = packetPointerOffset(ptr.x, ptr.y, ptr.near);
        pos.x += off.x; pos.y += off.y;
        pk.visible = action === 'searching'; // reading/consulting unfold into the hologram instead
        beam.current.visible = true;
        placeBeam(beam.current, tmpV2.set(0, 1.62 - 0.26 * f, 0.22), dest, 0.4 + 0.3 * Math.sin(t * 9) ** 2);
      } else if (rit.phase === 'file') {
        pos.lerpVectors(dest, CHEST_SLOT, easeOut(rit.progress)); pk.visible = true; scale = 1 - 0.5 * rit.progress;
      } else if (rit.progress < 0.01) { /* lamp pulse handled below */ }
      pk.scale.setScalar(0.09 * scale);
      (pk.material as THREE.MeshBasicMaterial).color.copy(colors.accent);
    }

    // Draw-call budget: hide hand-held prop bits when not needed (visibility only).
    void tmpColor;
  });

  const bodyZ = 0;
  const eyeY = 0.02;

  return (
    <group ref={root} scale={1.0} position={[0, 0, 0]} rotation={[0, 0, 0]}>
      {/* hover wheels, ground shadow and thruster */}
      <group ref={wheels} position={[0, 0.1, 0]}>
        <group ref={inner} scale={[0.42, 0.42, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
          <Wheel g={geo} m={m} />
        </group>
        <group ref={outer} scale={[0.6, 0.6, 0.6]} position={[0, -0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <Wheel g={geo} m={m} />
        </group>
      </group>
      <mesh position={[0, -0.18, 0]} rotation={[-Math.PI / 2, 0, 0]} material={floorMat}><planeGeometry args={[1.5, 1.5]} /></mesh>

      <group ref={body}>
        {/* main tube from the hover base to the neck hinge */}
        <mesh geometry={geo.tube} material={m.trim} />
        {/* waist lug and torso */}
        <mesh geometry={geo.torsoLug} material={m.trim} position={[0, 0.3, bodyZ]} />
        <mesh position={[0, 0.98, 0]} material={m.shell}>
          <boxGeometry args={[0.66, 0.72, 0.42]} />
        </mesh>
        <mesh position={[0, 0.98, 0.215]} material={m.plate}><boxGeometry args={[0.5, 0.5, 0.03]} /></mesh>
        <mesh position={[0, 0.7, 0.215]} material={m.gap}><boxGeometry args={[0.52, 0.012, 0.032]} /></mesh>
        <mesh position={[0.335, 0.98, 0]} material={m.gap}><boxGeometry args={[0.012, 0.6, 0.3]} /></mesh>
        <mesh position={[-0.335, 0.98, 0]} material={m.gap}><boxGeometry args={[0.012, 0.6, 0.3]} /></mesh>
        <mesh position={[0, 0.98, -0.215]} material={m.gap}><boxGeometry args={[0.4, 0.5, 0.012]} /></mesh>
        {/* core ring */}
        <mesh ref={ringMesh} position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.ring}><torusGeometry args={[0.27, 0.025, 8, 28]} /></mesh>
        {/* chest status lamp and the filing slot */}
        <mesh ref={lampMesh} position={[0, 1.1, 0.24]} material={m.lamp}><circleGeometry args={[0.06, 20]} /></mesh>
        <sprite ref={lampSprite} position={[0, 1.1, 0.27]} scale={[0.4, 0.4, 1]} material={lampSpriteMat} />
        <mesh position={[0, 0.92, 0.235]} material={m.gap}><boxGeometry args={[0.2, 0.025, 0.012]} /></mesh>

        {/* neck hinge: two clamp plates, a brass pin, a lever */}
        <group position={[0, 1.42, -0.02]}>
          <mesh position={[-0.07, 0, 0]} material={m.trim}><boxGeometry args={[0.025, 0.12, 0.16]} /></mesh>
          <mesh position={[0.07, 0, 0]} material={m.trim}><boxGeometry args={[0.025, 0.12, 0.16]} /></mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} material={m.brass}><cylinderGeometry args={[0.022, 0.022, 0.2, 10]} /></mesh>
          <mesh position={[0, 0, 0.09]} material={m.brassDark}><boxGeometry args={[0.16, 0.025, 0.03]} /></mesh>
        </group>

        {/* shoulders and arms */}
        <Arm side={-1} g={geo} m={m} shoulder={lShoulder} elbow={lElbow} simple={simple}>
          <group />
        </Arm>
        <Arm side={1} g={geo} m={m} shoulder={rShoulder} elbow={rElbow} simple={simple}>
          <group ref={handProp} position={[0, -0.12, 0.08]}>
            <PropMesh kind={p.prop} accent={colors.accent} trim={m.trim} brass={m.brass} glow={m.glow} />
          </group>
          <mesh ref={radar} position={[0, -0.2, 0.34]} material={m.beam} visible={false}>
            <coneGeometry args={[0.28, 0.55, 18, 1, true]} />
          </mesh>
        </Arm>
      </group>

      {/* head */}
      <group ref={head} position={[0, 1.62, 0]}>
        <mesh material={m.shell}><boxGeometry args={[0.58, 0.42, 0.46]} /></mesh>
        <mesh position={[0, 0, 0.232]} material={m.visor}><boxGeometry args={[0.5, 0.3, 0.02]} /></mesh>
        {simple && (
          <mesh position={[0, 0.12, 0.245]} material={m.catchlight}><planeGeometry args={[0.44, 0.015]} /></mesh>
        )}
        <group ref={eyes} position={[0, eyeY, 0.245]}>
          <mesh position={[-0.12, 0, 0]} material={m.eye}><planeGeometry args={[0.12, 0.08]} /></mesh>
          <mesh position={[0.12, 0, 0]} material={m.eye}><planeGeometry args={[0.12, 0.08]} /></mesh>
          <mesh geometry={geo.catchlights} position={[0, 0, 0.002]} material={m.catchlight} />
        </group>
        {/* beacon */}
        <mesh position={[0.18, 0.25, -0.05]} material={m.brass}><cylinderGeometry args={[0.012, 0.012, 0.1, 6]} /></mesh>
        <mesh position={[0.18, 0.31, -0.05]} material={m.lamp}><sphereGeometry args={[0.022, 8, 8]} /></mesh>
        {/* ear caps */}
        <mesh position={[0.3, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={m.brassDark}><cylinderGeometry args={[0.07, 0.07, 0.04, 12]} /></mesh>
        <mesh position={[-0.3, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={m.brassDark}><cylinderGeometry args={[0.07, 0.07, 0.04, 12]} /></mesh>
      </group>

      {/* hologram and packet, tied to the root so they ignore the fold lowering */}
      <group ref={holoG} visible={false}>
        <mesh material={holoMat}><planeGeometry args={[0.5, 0.375]} /></mesh>
      </group>
      <mesh ref={packet} visible={false}>
        <boxGeometry args={[1, 0.7, 0.12]} />
        <meshBasicMaterial toneMapped={false} />
      </mesh>
      <mesh ref={beam} visible={false} material={m.beam}><cylinderGeometry args={[0.012, 0.012, 1, 6, 1, true]} /></mesh>
      <group ref={holster} visible={false}>
        <PropMesh kind={p.prop} accent={colors.accent} trim={m.trim} brass={m.brass} glow={m.glow} />
      </group>

      {/* rim light: the shell stays neutral, a 35% tint of the role colour sits on the back light */}
      <RimLight accent={colors.accent} />
    </group>
  );
}

const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);

function placeBeam(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, opacity: number) {
  const d = tmpV.copy(b).sub(a);
  const len = d.length();
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  (mesh.material as THREE.MeshBasicMaterial).opacity = opacity;
}

function RimLight({ accent }: { accent: THREE.Color }) {
  const tint = useMemo(() => new THREE.Color(0xffffff).lerp(accent, 0.35), [accent]);
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[1.5, 3, 3]} intensity={1.6} />
      <directionalLight position={[-2, 1.5, 2]} intensity={0.5} />
      <directionalLight position={[0, 2.5, -3]} intensity={1.4} color={tint} />
    </>
  );
}

function Wheel({ g, m }: { g: { tyre: THREE.BufferGeometry; rim: THREE.BufferGeometry; hub: THREE.BufferGeometry; spokes: THREE.BufferGeometry }; m: { rubber: THREE.Material; trim: THREE.Material; brass: THREE.Material } }) {
  return (
    <group>
      <mesh geometry={g.tyre} material={m.rubber} />
      <mesh geometry={g.rim} material={m.trim} />
      <mesh geometry={g.hub} material={m.brass} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={g.spokes} material={m.trim} />
    </group>
  );
}

interface ArmProps {
  side: -1 | 1;
  g: { armLug: THREE.BufferGeometry; foreLug: THREE.BufferGeometry };
  m: { brass: THREE.Material; brassDark: THREE.Material; trim: THREE.Material; shell: THREE.Material };
  shoulder: MutableRefObject<THREE.Group>;
  elbow: MutableRefObject<THREE.Group>;
  simple: boolean;
  children?: React.ReactNode;
}

function Arm({ side, g, m, shoulder, elbow, simple, children }: ArmProps) {
  return (
    <group position={[side * 0.43, 1.2, 0]}>
      {/* brass shoulder drum with clamp collars and a small lever */}
      <mesh rotation={[0, 0, Math.PI / 2]} material={m.brass}><cylinderGeometry args={[0.07, 0.07, 0.12, 12]} /></mesh>
      {!simple && <mesh position={[side * 0.07, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={m.trim}><cylinderGeometry args={[0.085, 0.085, 0.015, 12]} /></mesh>}
      <mesh position={[side * 0.04, 0.03, 0.08]} material={m.brassDark}><boxGeometry args={[0.02, 0.02, 0.06]} /></mesh>
      <group ref={shoulder} position={[side * 0.06, 0, 0]}>
        {/* the lathe lug is built along +y, so flip it to hang down */}
        <mesh geometry={g.armLug} material={m.shell} rotation={[Math.PI, 0, 0]} />
        <group ref={elbow} position={[0, -0.3, 0]}>
          <mesh material={m.brass}><sphereGeometry args={[0.055, 10, 10]} /></mesh>
          <mesh geometry={g.foreLug} material={m.shell} rotation={[Math.PI, 0, 0]} />
          <group position={[0, -0.28, 0]}>
            <mesh material={m.trim}><sphereGeometry args={[0.055, 10, 10]} /></mesh>
            {children}
          </group>
        </group>
      </group>
    </group>
  );
}
