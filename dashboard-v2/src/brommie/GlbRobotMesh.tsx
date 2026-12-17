// DASH-9 steps 1-3: Brommie's body from the Blender export (brommie-source/README.md has the name contract).
// Blender owns the shape, finishes and all 22 clips: 17 loops (one per state and action; coding also plays for editing),
// the reading, searching and consulting rituals (3.2 s, timed by code's ritual clock), fold (scrubbed from the fold
// spring), shake, and the wave, cheer and dizzy one-shots. Code picks the clip like poseFor and cross-fades about 0.3 s.
// Code keeps what reacts live: the head and eye follow, the antenna spring, the user spin, drag bank, whole-body spins
// (backflip, twirl, party spin), the face canvas, the shell colour (theme), the chest light (role or status), the role
// prop, the holograms (doc, code, tests, terminal, key deck, orb, drone, radar), the packet and visor beam, and confetti.
// The Brompton hologram cube (the default role prop) is modelled in Blender too: holo-bike.glb, see HoloBike.
// Step 4: helpers (detail 'simple') load brommie-light.glb with standard materials and no studio environment.
// The default body for every robot (DASH-9); ?robotBody=code falls back to the code-built RobotMesh.

import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { FACE_H, FACE_W, drawFace, faceKey, type FaceFrame } from './face';
import { DECK_H, DECK_W, HOLO_H, HOLO_W, drawDeck, drawScreen, type ScreenKind } from './holograms';
import {
  DOZE_AFTER, EXPRESSIONS, FOLD_OMEGA, FOLD_STOW_AT, HOLSTER_SCALE, HOLSTER_SPOTS, PALETTE, RITUAL_ACTIONS, RITUAL_CYCLE, SCREEN_HOLOS,
  approach, clamp, expressionFor, holoFor, holsterSpot, isHolstered, lampForStatus, lampPulse, nextRitualStart, packetPointerOffset,
  restingFold, ritualPhase, showsKeyDeck, springStep, type Holo,
} from './model';
import {
  BODY_CENTRE, CODE_SPOT, CONFETTI, Lights, ORB_SPOT, PACKET_FROM, PropMesh, bikeGeometry, canvasTexture,
  cubeEdgesGeometry, easeInOut, easeOut, softTexture, useStudioEnvironment, type PropMats, type RobotMeshProps,
} from './RobotMesh';

export const BROMMIE_GLB = `${import.meta.env.BASE_URL}brommie/brommie-full.glb`;
/** Helpers (`detail: 'simple'`): the same design with fewer triangles and draw calls (DASH-9 step 4). */
export const BROMMIE_GLB_LIGHT = `${import.meta.env.BASE_URL}brommie/brommie-light.glb`;

/** The Brompton hologram cube, modelled in Blender by brommie-source/author_holo_bike.py. */
export const HOLO_BIKE_GLB = `${import.meta.env.BASE_URL}brommie/holo-bike.glb`;
/** Role props PropMesh builds itself; every other role (blueprint-cube, the default) holds the Blender hologram. */
const CODE_PROPS = new Set(['holo-clipboard', 'scanner-loupe', 'hex-shield', 'knowledge-tome', 'holo-pointer']);

/** Nodes code drives or reads (a subset of the README contract; the rest are checked at export). */
const NODES = ['brommie', 'head', 'antenna', 'face_screen', 'hand_l', 'hand_r'] as const;
/** Clips layered on top of the loops (see GlbRobotInner). */
const LAYER_CLIPS = new Set(['fold', 'shake']);
/** One-shots: code sets their time from the gesture clock and fades them in and out quickly. */
const GESTURES = new Set(['wave', 'cheer', 'dizzy']);
const ARM_TRACK = /^(shoulder|elbow)_[lr]\./;
const FADE = 0.3; // seconds to cross-fade between loops
const FADE_GESTURE = 0.12;
const DIZZY_LENGTH = 2.6;
/** Where filed packets land: the chest light strip of the Blender body (chest_core at z 1.20, front y -0.23 in Blender). */
const CHEST_SLOT = new THREE.Vector3(0, 1.2, 0.26);
/** Where the visor beam starts: the visor centre of the Blender body (head pivot 1.49, visor front 0.53). */
const VISOR_AT = new THREE.Vector3(0, 1.89, 0.55);

const approachLinear = (v: number, target: number, maxStep: number) =>
  v < target ? Math.min(target, v + maxStep) : Math.max(target, v - maxStep);

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpColorA = new THREE.Color();
const tmpColorB = new THREE.Color();
const BLACK = new THREE.Color(0x000000);

function useBody(theme: 'dark' | 'light', simple: boolean) {
  // No Draco or Meshopt: the export is plain glTF, so nothing is fetched from a decoder CDN.
  const url = simple ? BROMMIE_GLB_LIGHT : BROMMIE_GLB;
  const gltf = useGLTF(url, false, false);
  const body = useMemo(() => {
    const root = gltf.scene.clone(true);
    const nodes = {} as Record<(typeof NODES)[number], THREE.Object3D>;
    for (const n of NODES) {
      const o = root.getObjectByName(n);
      if (!o) throw new Error(`${url} has no node "${n}" (see brommie-source/README.md)`);
      nodes[n] = o;
    }
    // Per-robot materials: the clone shares them with the cached glTF, and each robot colours its own.
    const shell = new Set<THREE.MeshStandardMaterial>();
    const light = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = FACE_W;
    faceCanvas.height = FACE_H;
    const faceTexture = new THREE.CanvasTexture(faceCanvas);
    faceTexture.colorSpace = THREE.SRGBColorSpace;
    faceTexture.flipY = false; // glTF UVs start at the top
    faceTexture.anisotropy = 4;
    const face = new THREE.MeshBasicMaterial({ map: faceTexture, transparent: true, toneMapped: false, depthWrite: false });
    const shellMat = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    const physicalToStandard = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      let mat = mesh.material as THREE.MeshStandardMaterial;
      if (simple && (mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
        // Helpers: standard materials, no clearcoat (like the code-built simple body). Keep the name for the checks below.
        let std = physicalToStandard.get(mat);
        if (!std) {
          std = new THREE.MeshStandardMaterial({ color: mat.color, roughness: mat.roughness, metalness: Math.min(mat.metalness, 0.4), map: mat.map });
          std.name = mat.name;
          physicalToStandard.set(mat, std);
        }
        mesh.material = std;
        mat = std;
      }
      if (mat.name === 'chest_light') mesh.material = light;
      else if (mat.name === 'face') { mesh.material = face; mesh.renderOrder = 1; }
      else if (mat.name === 'shell') {
        let mine = shellMat.get(mat);
        if (!mine) { mine = mat.clone(); shellMat.set(mat, mine); shell.add(mine); }
        mesh.material = mine;
      }
    });
    const clips = new Map(gltf.animations.map((a) => [a.name, a] as const));
    // fold: the arms are absolute (blended in by weight, like the code-built lerp toward FOLDED_ARMS); everything
    // else (head drop and pitch, body lowering, hover shrink) is additive, so code scrubs it with the clip time.
    const fold = clips.get('fold');
    const foldArms = fold ? new THREE.AnimationClip('fold-arms', fold.duration, fold.tracks.filter((t) => ARM_TRACK.test(t.name)).map((t) => t.clone())) : null;
    const foldBody = fold ? THREE.AnimationUtils.makeClipAdditive(new THREE.AnimationClip('fold-body', fold.duration, fold.tracks.filter((t) => !ARM_TRACK.test(t.name)).map((t) => t.clone())), 0) : null;
    const shake = clips.get('shake');
    const shakeAdd = shake ? THREE.AnimationUtils.makeClipAdditive(shake.clone(), 0) : null;
    return { root, nodes, shell, light, face, faceCanvas, faceCtx: faceCanvas.getContext('2d')!, faceTexture, clips, foldArms, foldBody, shakeAdd };
  }, [gltf, simple, url]);

  useEffect(() => () => {
    body.shell.forEach((m) => m.dispose());
    body.light.dispose();
    body.face.dispose();
    body.faceTexture.dispose();
  }, [body]);

  useEffect(() => { body.shell.forEach((m) => m.color.setHex(PALETTE[theme].shell)); }, [body, theme]);
  return body;
}

/** What the robot works with, built once per robot: hologram screens, key deck, props, packet, beam, confetti. */
function useKit(theme: 'dark' | 'light') {
  const kit = useMemo(() => {
    const basic = (o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, ...o });
    const screenCanvas = canvasTexture(HOLO_W, HOLO_H);
    const deckCanvas = canvasTexture(DECK_W, DECK_H);
    const canvasMat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });
    const confetti = new THREE.BufferGeometry();
    confetti.setAttribute('position', new THREE.BufferAttribute(new Float32Array(CONFETTI * 3), 3));
    confetti.setAttribute('color', new THREE.BufferAttribute(new Float32Array(CONFETTI * 3), 3));
    const m = {
      accent: basic(),
      accentSoft: basic({ transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false }),
      accentLine: new THREE.LineBasicMaterial({ color: 0xffffff, toneMapped: false }),
      beam: basic({ transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
      packet: basic({ transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
      confetti: new THREE.PointsMaterial({ size: 0.1, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, sizeAttenuation: true }),
      trim: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.92 }),
      shell: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.02 }),
      screen: canvasMat(screenCanvas.texture),
      deck: canvasMat(deckCanvas.texture),
    };
    const geo = { ball: new THREE.SphereGeometry(1, 20, 16), bike: bikeGeometry(), cubeEdges: cubeEdgesGeometry(), confetti };
    const propMats: PropMats = { glass: m.accentSoft, glow: m.accent, trim: m.trim, shell: m.shell, line: m.accentLine };
    return { m, geo, propMats, screenCanvas, deckCanvas };
  }, []);
  useEffect(() => () => {
    Object.values(kit.m).forEach((x) => x.dispose());
    Object.values(kit.geo).forEach((x) => x.dispose());
    kit.screenCanvas.texture.dispose();
    kit.deckCanvas.texture.dispose();
  }, [kit]);
  useEffect(() => {
    kit.m.trim.color.setHex(PALETTE[theme].trim);
    kit.m.shell.color.setHex(PALETTE[theme].shell);
  }, [kit, theme]);
  return kit;
}

/**
 * The Brompton hologram: a glass cube with a Brompton turning inside, from holo-bike.glb. Blender owns the shape;
 * code recolours it with the role accent (holo_glow solid, holo_glass see-through, holo_line the cube edges),
 * spins `holo_bike` and sweeps `holo_scan` up and down.
 */
function HoloBike({ m, spinner, scan }: { m: PropMats; spinner: MutableRefObject<THREE.Group | null>; scan: MutableRefObject<THREE.Object3D | null> }) {
  const gltf = useGLTF(HOLO_BIKE_GLB, false, false);
  const root = useMemo(() => {
    const r = gltf.scene.clone(true);
    r.traverse((o) => {
      if ((o as THREE.LineSegments).isLineSegments || (o as THREE.Line).isLine) { (o as THREE.Line).material = m.line; return; }
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = (mesh.material as THREE.Material).name === 'holo_glass' ? m.glass : m.glow;
    });
    return r;
  }, [gltf, m]);
  useEffect(() => {
    spinner.current = (root.getObjectByName('holo_bike') as THREE.Group) ?? null;
    scan.current = root.getObjectByName('holo_scan') ?? null;
    return () => { spinner.current = null; scan.current = null; };
  }, [root, spinner, scan]);
  // A third larger than the code-built cube so the Brompton reads at dashboard size; lifted so it clears the palm.
  return <primitive object={root} scale={1.35} position={[0, 0.05, 0]} />;
}

function GlbRobotInner(p: RobotMeshProps) {
  const { agent, theme, colors, quiet } = p;
  const invalidate = useThree((s) => s.invalidate);
  const simple = p.detail === 'simple';
  useStudioEnvironment(simple);
  const b = useBody(theme, simple);
  const kit = useKit(theme);
  const m = kit.m;

  // Every loop, ritual and one-shot clip plays at weight 0 from the start; code sets the weights each frame (cross-fade).
  const anim = useMemo(() => {
    const mixer = new THREE.AnimationMixer(b.root);
    const loops = new Map<string, { action: THREE.AnimationAction; w: number; driven: boolean; duration: number }>();
    b.clips.forEach((clip, name) => {
      if (LAYER_CLIPS.has(name)) return;
      const action = mixer.clipAction(clip);
      const driven = RITUAL_ACTIONS.includes(name) || GESTURES.has(name); // code's clocks set its time
      if (driven) action.timeScale = 0;
      action.weight = 0;
      action.play();
      loops.set(name, { action, w: 0, driven, duration: clip.duration });
    });
    const foldArms = b.foldArms ? mixer.clipAction(b.foldArms) : null;
    if (foldArms) { foldArms.timeScale = 0; foldArms.time = b.foldArms!.duration; foldArms.weight = 0; foldArms.play(); }
    const foldBody = b.foldBody ? mixer.clipAction(b.foldBody, undefined, THREE.AdditiveAnimationBlendMode) : null;
    if (foldBody) { foldBody.timeScale = 0; foldBody.play(); }
    const shake = b.shakeAdd ? mixer.clipAction(b.shakeAdd, undefined, THREE.AdditiveAnimationBlendMode) : null;
    if (shake) { shake.setLoop(THREE.LoopOnce, 1); shake.clampWhenFinished = false; }
    return { mixer, loops, foldArms, foldBody, shake, foldDuration: b.foldBody?.duration || 1, cur: '' };
  }, [b]);
  useEffect(() => () => { anim.mixer.stopAllAction(); anim.mixer.uncacheRoot(b.root); }, [anim, b]);

  const floorMat = useMemo(() => new THREE.MeshBasicMaterial({ map: softTexture(), transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }), []);
  useEffect(() => () => { floorMat.map?.dispose(); floorMat.dispose(); }, [floorMat]);

  const rig = useRef<THREE.Group>(null!);
  const flip = useRef<THREE.Group>(null!);
  const inner = useRef<THREE.Group>(null!);
  const floor = useRef<THREE.Mesh>(null!);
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
  const holoScan = useRef<THREE.Object3D | null>(null);
  const confetti = useRef<THREE.Points>(null!);

  const rt = useRef({
    hy: 0, hp: 0,
    antX: { x: 0, v: 0 }, antZ: { x: 0, v: 0 },
    bankX: { x: 0, v: 0 }, bankZ: { x: 0, v: 0 },
    yaw: 0, spinTravel: 0, dizzyUntil: 0,
    waveSeen: p.control.current.wave, waveAt: 0, waveUntil: 0,
    ackSeen: p.control.current.ack, ackUntil: 0,
    trickSeen: p.control.current.trick, trickAt: -10, trickKind: 0,
    pokeSeen: p.control.current.poke, surpriseUntil: 0,
    nextBlink: 2, blinkUntil: 0,
    idleSince: -1,
    eye: { open: 1, wide: 1, tilt: 0, gx: 0, gy: 0, blush: 0 },
    faceKey: '',
    fold: { x: p.startFold, v: 0 },
    prevState: '', stateAt: 0,
    prevStatus: '', prevAction: null as string | null, prevLabel: '', ritualStart: 0, prevPhase: '', pulseAt: -10, init: false,
    holo: null as Holo, holoScale: 0, screenKey: '', deckStamp: -1,
    prop: new THREE.Vector3(0.6, 1.2, 0.5), propScale: 1,
    confettiAt: -10,
    vel: new Float32Array(CONFETTI * 3),
  });

  const state = agent.activityState || 'idle';
  const action = agent.action || null;
  const status = agent.reconnecting ? 'waiting' : agent.runStatus || '';
  const label = agent.actionLabel || agent.filePath || '';
  const lamp = lampForStatus({ status, state, action });
  const holoKind = holoFor(action, state);
  const isRitual = !!action && RITUAL_ACTIONS.includes(action);
  const accentCss = '#' + colors.accent.getHexString();
  const amberCss = '#' + colors.amber.getHexString();
  const redCss = '#' + colors.red.getHexString();

  useEffect(() => { invalidate(); }, [agent, theme, quiet, colors, p.mood, p.prop, p.leaving, invalidate]);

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
      r.prevState = state;
      r.prevStatus = status;
      r.prevAction = action;
      r.prevLabel = label;
      r.stateAt = state === 'celebrating' ? t : t - 10;
      if (state === 'celebrating') r.confettiAt = t;
    }

    /* ---- bookkeeping: state, ritual clock, error shake, gestures ---- */
    if (state !== r.prevState) {
      r.prevState = state;
      r.stateAt = t;
      if (state === 'celebrating') r.confettiAt = t;
    }
    if (action !== r.prevAction || label !== r.prevLabel) {
      r.ritualStart = nextRitualStart({ action: r.prevAction, label: r.prevLabel, nextAction: action, nextLabel: label, start: r.ritualStart, now: t });
      r.prevAction = action;
      r.prevLabel = label;
    }
    if (status !== r.prevStatus) {
      if (status === 'error' && !quiet) anim.shake?.reset().play();
      r.prevStatus = status;
    }
    let woke = false;
    if (c.wave !== r.waveSeen) { r.waveSeen = c.wave; r.waveAt = t; r.waveUntil = t + 1.9; woke = true; }
    if (c.ack !== r.ackSeen) { r.ackSeen = c.ack; r.ackUntil = t + 0.9; woke = true; }
    if (c.poke !== r.pokeSeen) { r.pokeSeen = c.poke; r.surpriseUntil = t + 0.4; woke = true; }

    /* ---- fold: the same spring as the code-built body, scrubbed into the fold clip ---- */
    const foldTarget = p.leaving ? 1 : restingFold(status, state);
    if (quiet) { r.fold.x = foldTarget; r.fold.v = 0; } else springStep(r.fold, foldTarget, FOLD_OMEGA, 0.7, step);
    const f = clamp(r.fold.x, -0.08, 1.05);
    const fp = clamp(f, 0, 1);
    const stowed = f > FOLD_STOW_AT;
    const dragging = c.dragging;

    if (c.trick !== r.trickSeen) {
      r.trickSeen = c.trick;
      woke = true;
      if (!stowed && !quiet) { r.trickAt = t; r.trickKind = c.trick % 2; }
    }

    /* ---- moods ---- */
    const petted = !quiet && performance.now() < c.petUntil;
    const waving = !quiet && t < r.waveUntil && !stowed && !dragging;
    const trickAge = (t - r.trickAt) / 0.95;
    const tricking = trickAge >= 0 && trickAge < 1;
    const celebrateAge = t - r.stateAt;
    const partySpin = !quiet && state === 'celebrating' && celebrateAge < 1.5;
    const dizzy = !quiet && t < r.dizzyUntil;
    const calm = state === 'idle' && !action && status !== 'waiting' && status !== 'error' && restingFold(status, state) === 0 && !p.leaving;
    if (!calm) r.idleSince = -1;
    else if (r.idleSince < 0 || woke || dragging || c.hover || c.spinning || petted || c.near > 0.55) r.idleSince = t;
    const asleep = p.mood === 'asleep' || (!quiet && calm && t - r.idleSince > DOZE_AFTER);

    /* ---- Blender's clips: pick like poseFor (action, then state, then idle) unless a gesture plays; cross-fade ---- */
    let want: string;
    // Preview moods (?robotPreview=pet or dizzy) hold their gesture clip so it can be looked at.
    const moodClip = p.mood === 'dizzy' ? 'dizzy' : p.mood === 'pet' ? 'cheer' : '';
    if (moodClip && anim.loops.has(moodClip)) want = moodClip;
    else if (!dragging && (tricking || petted) && anim.loops.has('cheer')) want = 'cheer';
    else if (waving && anim.loops.has('wave')) want = 'wave';
    else if (dizzy && !dragging && anim.loops.has('dizzy')) want = 'dizzy';
    else {
      const clipAction = action === 'editing' ? 'coding' : action; // coding and editing share one clip
      want = clipAction && anim.loops.has(clipAction) ? clipAction : anim.loops.has(state) ? state : 'idle';
    }
    if (want !== anim.cur) {
      const next = anim.loops.get(want);
      if (next && !next.driven && next.w < 0.001) next.action.time = 0; // a loop starts from its first frame when it fades in
      anim.cur = want;
    }
    const gestureTime = (name: string, d: number) => {
      if (p.mood && name === (p.mood === 'dizzy' ? 'dizzy' : 'cheer')) return t % d;
      if (name === 'wave') return clamp(t - r.waveAt, 0, d);
      if (name === 'cheer') return (((tricking ? t - r.trickAt : t) % d) + d) % d;
      return clamp(t - (r.dizzyUntil - DIZZY_LENGTH), 0, d);
    };
    let total = 0;
    anim.loops.forEach((l, name) => {
      const target = name === anim.cur ? 1 : 0;
      l.w = quiet ? target : approachLinear(l.w, target, step / (GESTURES.has(name) ? FADE_GESTURE : FADE));
      total += l.w;
    });
    anim.loops.forEach((l, name) => {
      l.action.weight = total > 0 ? l.w / total : name === 'idle' ? 1 : 0;
      if (GESTURES.has(name)) {
        if (l.w > 0.001) l.action.time = gestureTime(name, l.duration);
      } else if (l.driven) {
        // ritual clip: its time is the ritual clock (arrive 0.5, inspect 1.8, file 0.55, rest 0.35 s)
        const elapsed = quiet ? 0 : t - r.ritualStart;
        const local = ((Math.max(0, elapsed) % RITUAL_CYCLE) + RITUAL_CYCLE) % RITUAL_CYCLE;
        l.action.time = quiet ? 2.3 : clamp(local, 0, l.duration);
      } else if (quiet) l.action.time = 1;
    });
    if (anim.foldBody) anim.foldBody.time = fp * anim.foldDuration;
    if (anim.foldArms) anim.foldArms.weight = fp < 0.001 ? 0 : fp / (1 - Math.min(fp, 0.995));
    if (quiet) { anim.shake?.stop(); anim.mixer.update(0); } else anim.mixer.update(step);

    /* ---- head: the mouse follow rides on top of the clip ---- */
    const head = b.nodes.head;
    const prevHy = r.hy;
    const prevHp = r.hp;
    let hy = 0;
    let hp = 0;
    if (dragging) { hy = clamp(c.vx * 0.02, -0.4, 0.4); hp = clamp(c.vy * 0.015, -0.25, 0.25); }
    else if (!quiet && !stowed && !asleep) {
      const follow = (action === 'thinking' || RITUAL_ACTIONS.includes(anim.cur) ? 0.14 : 0.45) * c.near;
      hy = c.x * follow;
      hp = c.y * follow * 0.6;
    }
    r.hy = approach(r.hy, hy, om(10), dt);
    r.hp = approach(r.hp, hp, om(10), dt);
    head.rotation.x += r.hp;
    head.rotation.y += r.hy;

    if (quiet) { r.antX.x = r.antX.v = r.antZ.x = r.antZ.v = 0; } else {
      const perSecond = step > 1e-4 ? 1 / step : 0;
      const ax = clamp(-(r.hp - prevHp) * perSecond * 0.09 + (dragging ? c.vy * 0.02 : 0), -0.7, 0.7);
      const az = clamp((r.hy - prevHy) * perSecond * 0.09 + (dragging ? c.vx * 0.02 : 0), -0.7, 0.7);
      springStep(r.antX, ax, 17, 0.16, step);
      springStep(r.antZ, az, 17, 0.16, step);
    }
    b.nodes.antenna.rotation.set(clamp(r.antX.x, -0.9, 0.9), 0, clamp(r.antZ.x, -0.9, 0.9));

    /* ---- whole robot: user spin, drag bank, party spin, backflip, twirl (code-owned) ---- */
    if (dragging) { const fade = Math.exp(-7 * step); c.vx *= fade; c.vy *= fade; }
    if (quiet) { r.bankX.x = r.bankX.v = r.bankZ.x = r.bankZ.v = 0; } else {
      springStep(r.bankX, dragging ? clamp(c.vy * 0.014, -0.28, 0.28) : 0, 12, 0.45, step);
      springStep(r.bankZ, dragging ? clamp(-c.vx * 0.018, -0.38, 0.38) : 0, 12, 0.45, step);
    }
    if (c.spin !== 0) {
      if (!quiet) { r.yaw += c.spin; r.spinTravel += Math.abs(c.spin); }
      c.spin = 0;
    }
    if (!c.spinning) {
      if (r.spinTravel > 9) r.dizzyUntil = t + DIZZY_LENGTH;
      r.spinTravel = 0;
      r.yaw = approach(r.yaw, Math.round(r.yaw / (Math.PI * 2)) * Math.PI * 2, om(5), dt);
    }
    let yaw = r.yaw;
    let flipX = 0;
    let hop = 0;
    if (partySpin) {
      const a = celebrateAge / 1.5;
      yaw += easeInOut(a) * Math.PI * 2;
      hop += Math.sin(a * Math.PI) * 0.14;
    }
    if (tricking) {
      const a = easeInOut(trickAge);
      if (r.trickKind === 1) flipX = -a * Math.PI * 2; // backflip
      else yaw += a * Math.PI * 4; // double twirl
      hop += Math.sin(trickAge * Math.PI) * 0.1;
    }
    if (dizzy) yaw += Math.sin(t * 6) * 0.1;
    rig.current.position.y = hop;
    rig.current.rotation.set(r.bankX.x, yaw, r.bankZ.x);
    flip.current.rotation.x = flipX;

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
    if (!quiet && t > r.nextBlink) { r.blinkUntil = t + 0.12; r.nextBlink = t + 2.6 + Math.random() * 3.6; }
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
      }
    }
    r.eye.open = approach(r.eye.open, e.open, om(18), dt);
    r.eye.wide = approach(r.eye.wide, e.wide, om(18), dt);
    r.eye.tilt = approach(r.eye.tilt, e.tilt, om(18), dt);
    r.eye.gx = approach(r.eye.gx, clamp(gx, -1, 1), om(e.saccade === 'steps' ? 40 : 16), dt);
    r.eye.gy = approach(r.eye.gy, clamp(gy, -1, 1), om(16), dt);
    r.eye.blush = approach(r.eye.blush, petted || p.mood === 'pet' ? 1 : 0, om(6), dt);
    const ff: FaceFrame = {
      shape: e.shape, open: r.eye.open * (t < r.blinkUntil ? 0.1 : 1), wide: r.eye.wide, tilt: r.eye.tilt, gx: r.eye.gx, gy: r.eye.gy,
      mouth: e.mouth, glyph: e.glyph, beam: e.beam ? (quiet ? 0.5 : Math.sin(t * 2.2) * 0.5 + 0.5) : -1, t: paintT,
      color: status === 'error' ? redCss : accentCss, alert: status === 'error' ? redCss : amberCss, blush: r.eye.blush,
    };
    const fk = faceKey(ff);
    if (fk !== r.faceKey) { r.faceKey = fk; drawFace(b.faceCtx, ff); b.faceTexture.needsUpdate = true; }

    /* ---- colour: chest light by role or status ---- */
    const lampBase = lamp.color === 'accent' ? colors.accent : colors[lamp.color];
    const ackBoost = t < r.ackUntil ? 1 + 1.4 * Math.sin(((r.ackUntil - t) / 0.9) * Math.PI) : 1;
    const filed = t - r.pulseAt < 0.35 ? 1 + 1.2 * (1 - (t - r.pulseAt) / 0.35) : 1;
    const pulse = (quiet ? 1 : lampPulse(lamp.pulse, t)) * ackBoost * filed * (1 - 0.5 * fp);
    b.light.color.copy(lampBase).multiplyScalar(clamp(pulse, 0.12, 1.6));
    m.accent.color.copy(colors.accent);
    m.accentSoft.color.copy(colors.accent);
    m.accentLine.color.copy(colors.accent);
    m.beam.color.copy(colors.accent);
    m.packet.color.copy(colors.accent);

    const fm = floor.current.material as THREE.MeshBasicMaterial;
    if (theme === 'dark') { fm.blending = THREE.AdditiveBlending; fm.color.copy(lamp.ring ? lampBase : colors.accent); fm.opacity = 0.34 * clamp(pulse, 0.5, 1.2); }
    else { fm.blending = THREE.NormalBlending; fm.color.setHex(0x000000).lerp(lamp.ring ? lampBase : colors.accent, 0.35); fm.opacity = 0.3; }
    floor.current.scale.setScalar(1 - 0.3 * fp - hop * 0.8);

    /* ---- hands in rig space, for everything they hold ---- */
    b.nodes.hand_l.getWorldPosition(tmpA);
    inner.current.worldToLocal(tmpA);
    b.nodes.hand_r.getWorldPosition(tmpB);
    inner.current.worldToLocal(tmpB);

    /* ---- holograms and the data ritual (the same rules as the code-built robot) ---- */
    const busyHands = dragging || waving || tricking || petted;
    const rit = isRitual && !stowed && !dragging ? ritualPhase(t - r.ritualStart, quiet) : null;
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
        drawScreen(kit.screenCanvas.ctx, r.holo as ScreenKind, accentCss, label, paintT);
        kit.screenCanvas.texture.needsUpdate = true;
      }
    }

    const deckOn = showsKeyDeck(action, state) && !stowed && !busyHands;
    deck.current.visible = deckOn;
    if (deckOn) {
      const stamp = quiet ? 0 : Math.floor(t * 10);
      if (stamp !== r.deckStamp) {
        r.deckStamp = stamp;
        drawDeck(kit.deckCanvas.ctx, accentCss, paintT);
        kit.deckCanvas.texture.needsUpdate = true;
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
    b.nodes.hand_r.getWorldPosition(tmpB);
    inner.current.worldToLocal(tmpB);
    const holstered = isHolstered(action, state) || busyHands || asleep;
    let propTarget = 1;
    if (holstered) {
      const s = HOLSTER_SPOTS[holsterSpot(action)];
      tmpA.set(s.x, s.y + (quiet ? 0 : Math.sin(t * 1.4) * 0.03), s.z);
      propTarget = HOLSTER_SCALE.full;
    } else {
      tmpA.set(tmpB.x + 0.02, tmpB.y + 0.26 + (quiet ? 0 : Math.sin(t * 2.4) * 0.025), tmpB.z + 0.1);
    }
    if (stowed) propTarget = 0.001;
    r.prop.x = approach(r.prop.x, tmpA.x, om(9), dt);
    r.prop.y = approach(r.prop.y, tmpA.y, om(9), dt);
    r.prop.z = approach(r.prop.z, tmpA.z, om(9), dt);
    r.propScale = approach(r.propScale, propTarget, om(10), dt);
    propG.current.visible = r.propScale > 0.02;
    propG.current.position.copy(r.prop);
    propG.current.scale.setScalar(r.propScale);
    if (!quiet) {
      propG.current.rotation.y = holstered ? t * 0.9 : Math.sin(t * 0.8) * 0.5;
      if (bikeSpin.current) bikeSpin.current.rotation.y += step * 1.1;
      if (holoScan.current) holoScan.current.position.y = Math.sin(t * 1.7) * 0.13;
    }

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
      <mesh ref={floor} position={[0, -0.16, 0]} rotation={[-Math.PI / 2, 0, 0]} material={floorMat}>
        <planeGeometry args={[2.3, 2.3]} />
      </mesh>
      <group ref={rig}>
        <group ref={flip} position={[0, BODY_CENTRE, 0]}>
          <group ref={inner} position={[0, -BODY_CENTRE, 0]}>
            <primitive object={b.root} />
            {/* things the robot works with; tied to the rig so they ignore the fold lowering */}
            <group ref={screen} visible={false}>
              <mesh material={m.screen}><planeGeometry args={[0.52, 0.39]} /></mesh>
            </group>
            <mesh ref={deck} visible={false} position={[0, 0.76, 0.6]} rotation={[-1.05, 0, 0]} material={m.deck}>
              <planeGeometry args={[0.62, 0.2325]} />
            </mesh>
            <group ref={orb} visible={false}>
              <mesh scale={0.13} geometry={kit.geo.ball} material={m.accentSoft} />
              <mesh scale={0.055} geometry={kit.geo.ball} material={m.accent} />
              <mesh ref={orbRing} rotation={[1.2, 0, 0]} material={m.accent}><torusGeometry args={[0.19, 0.008, 6, 32]} /></mesh>
            </group>
            <group ref={drone} visible={false}>
              <mesh scale={0.075} geometry={kit.geo.ball} material={m.accent} />
              <mesh rotation={[Math.PI / 2, 0, 0]} material={m.accent}><torusGeometry args={[0.13, 0.01, 6, 24]} /></mesh>
            </group>
            <group ref={radar} visible={false}>
              <mesh position={[0, 0, 0.18]} rotation={[-Math.PI / 2, 0, 0]} material={m.accentSoft}><coneGeometry args={[0.16, 0.36, 20, 1, true]} /></mesh>
              <mesh position={[0, 0, 0.36]} material={m.accent}><torusGeometry args={[0.16, 0.007, 6, 28]} /></mesh>
            </group>
            <mesh ref={packet} visible={false} material={m.packet}><planeGeometry args={[0.15, 0.19]} /></mesh>
            <mesh ref={beam} visible={false} material={m.beam}><cylinderGeometry args={[0.012, 0.03, 1, 8, 1, true]} /></mesh>
            <group ref={propG}>
              {CODE_PROPS.has(p.prop)
                ? <PropMesh kind={p.prop} m={kit.propMats} bike={kit.geo.bike} edges={kit.geo.cubeEdges} spinner={bikeSpin} />
                : <Suspense fallback={null}><HoloBike m={kit.propMats} spinner={bikeSpin} scan={holoScan} /></Suspense>}
            </group>
            <points ref={confetti} visible={false} geometry={kit.geo.confetti} material={m.confetti} frustumCulled={false} />
          </group>
        </group>
      </group>
      <Lights accent={colors.accent} theme={theme} />
    </group>
  );
}

/** The Blender body. Shows nothing for the moment the file loads; a load error reaches the Stage's flat-robot boundary. */
export function GlbRobotMesh(p: RobotMeshProps) {
  return (
    <Suspense fallback={null}>
      <GlbRobotInner {...p} />
    </Suspense>
  );
}
