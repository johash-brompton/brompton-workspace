// Brompton design-lab companion. Powder-coated shell, machined metal, brazed brass,
// and a smoked visor. createAgentRobotMesh() stays reusable for a later isometric world.
// createRobotStage() draws one frameless robot and degrades to a flat canvas when WebGL
// or the local Three.js build is unavailable.

import { MOTION, cappedPixelRatio, roleUpdatePlan, selectRenderTier, tierBudget } from './robot-render-policy.js';

const PALETTE = {
  dark: {
    shell: 0x3e4a5c,
    plate: 0x313c4e,
    trim: 0x9aa6b8,
    rubber: 0x1a1f29,
    gap: 0x070b12,
  },
  // A step darker than the page chrome, so the silhouette holds on a white dashboard.
  light: {
    shell: 0xbcc6d3,
    plate: 0x9eabbc,
    trim: 0x52627a,
    rubber: 0x3d4a5c,
    gap: 0x101722,
  },
  brass: 0xb8883a,
  brassDark: 0x8a6230,
  obsidian: 0x0b1220,
  amber: 0xc4842a,
  red: 0xe5484d,
  green: 0x2fb36d,
};

export const ROBOT_STATES = [
  'idle',
  'refining',
  'scanning',
  'coding',
  'reviewing',
  'stowing',
  'blocked',
  'celebrating',
];

export const ROBOT_ACTIONS = [
  'reading',
  'searching',
  'editing',
  'testing',
  'terminal',
  'consulting',
  'delegating',
  'thinking',
  'waiting',
  'replying',
];

export const HANDLED_EXPRESSIONS = [
  'idle',
  'drag',
  'reading',
  'refining',
  'scanning',
  'coding',
  'reviewing',
  'stowing',
  'terminal',
  'consulting',
  'delegating',
  'thinking',
  'waiting',
  'replying',
  'blocked',
  'celebrating',
];

const ACTION_EXPRESSION = {
  reading: 'reading',
  searching: 'scanning',
  editing: 'coding',
  testing: 'reviewing',
  terminal: 'terminal',
  consulting: 'consulting',
  delegating: 'delegating',
  thinking: 'thinking',
  waiting: 'waiting',
  replying: 'replying',
};

// The Agent Office speaks five poses (DASH-5 D15), each drawn by one of the arm poses below, so a Brommie in the
// Office and a robot pod share one model. `rest` is the hand-on-chin pose for a session that is alive between
// steps, waiting for the developer or delegating; the amber lamp, not the arm, says it needs the developer.
export const OFFICE_POSES = ['read', 'write', 'run', 'search', 'rest'];
export const OFFICE_POSE_ACTION = { read: 'reading', write: 'editing', run: 'terminal', search: 'searching', rest: 'thinking' };
const OFFICE_POSE_OF_ACTION = {
  reading: 'read',
  editing: 'write',
  terminal: 'run',
  testing: 'run',
  searching: 'search',
  consulting: 'search',
};

/** The Office pose for a tool action (`session-model.mjs` actionForTool). Anything else, or no action, rests. */
export function officePoseFor(action) {
  return OFFICE_POSE_OF_ACTION[action] || 'rest';
}

/** Actions that run the data ritual: a work packet arrives, is inspected, then filed into the chest. */
export const RITUAL_ACTIONS = ['reading', 'searching', 'consulting'];
export const RITUAL_PHASES = ['arrive', 'inspect', 'file', 'rest'];
export const RITUAL_TIMING = { arrive: 0.5, inspect: 1.8, file: 0.55, rest: 0.35 };
export const RITUAL_CYCLE = RITUAL_PHASES.reduce((sum, phase) => sum + RITUAL_TIMING[phase], 0);
export const PACKET_POINTER_REACH = 0.12;

const clampTo = (v, min, max) => Math.max(min, Math.min(max, v));

/** Where the role prop rides while the hands are busy, so the role still reads during work. */
export const HOLSTER_SPOTS = {
  shoulder: { x: -0.74, y: 1.3, z: 0.06 },
  back: { x: 0.72, y: 1.32, z: -0.2 },
};
export const HOLSTER_SCALE = { full: 0.45, simple: 0.6 };

/**
 * Chest lamp, beacon, and core ring colour for a run. Waiting breathes amber, an error
 * blinks red twice, and done holds green while the robot celebrates. Anything else uses
 * the role accent and leaves the ring brass.
 */
export function lampForStatus({ status = '', state = '', action = null } = {}) {
  if (status === 'error') return { color: 'red', pulse: 'double', ring: true };
  if (status === 'waiting' || action === 'waiting') return { color: 'amber', pulse: 'breathe', ring: true };
  if (status === 'done' && state === 'celebrating') return { color: 'green', pulse: 'none', ring: true };
  if (state === 'blocked') return { color: 'amber', pulse: 'none', ring: false };
  return { color: 'accent', pulse: 'none', ring: false };
}

/** Phase and 0..1 progress of the looping ritual. Quiet rendering holds the settled inspect pose. */
export function ritualPhase(elapsed, quiet = false) {
  if (quiet) return { phase: 'inspect', progress: 1 };
  const local = ((Math.max(0, elapsed) % RITUAL_CYCLE) + RITUAL_CYCLE) % RITUAL_CYCLE;
  let edge = 0;
  for (const phase of RITUAL_PHASES) {
    const span = RITUAL_TIMING[phase];
    if (local < edge + span) return { phase, progress: (local - edge) / span };
    edge += span;
  }
  return { phase: 'rest', progress: 1 };
}

/**
 * Ritual start time after a setAgent call. A repeated action keeps its start. A new action
 * starts a packet now. A new label on the same action files the current packet first, so the
 * next packet arrives on the following cycle instead of the hologram jumping.
 */
export function nextRitualStart({ action, label = '', nextAction, nextLabel = '', start, now }) {
  if (nextAction === action && nextLabel === label) return start;
  if (nextAction !== action || !RITUAL_ACTIONS.includes(nextAction)) return now;
  const { phase } = ritualPhase(now - start);
  if (phase === 'arrive' || phase === 'inspect') return now - (RITUAL_TIMING.arrive + RITUAL_TIMING.inspect);
  return start;
}

/** How far a nearby pointer pulls the inspected packet, in robot units. Never more than the reach. */
export function packetPointerOffset(lookX, lookY, near) {
  const pull = clampTo(Number(near) || 0, 0, 1) * PACKET_POINTER_REACH;
  return { x: clampTo(Number(lookX) || 0, -1, 1) * pull, y: -clampTo(Number(lookY) || 0, -1, 1) * pull };
}

/** 1 when the pointer is over the robot, fading to 0 about 1.5 canvas widths from its centre. */
export function pointerNearness(distancePx, canvasWidth = 204) {
  const inner = Math.max(1, canvasWidth) * 0.35;
  const outer = Math.max(1, canvasWidth) * 1.5;
  return clampTo(1 - (Math.max(0, distancePx) - inner) / (outer - inner), 0, 1);
}

function makeSpring(value) {
  return { value, v: 0 };
}

export function stepJoint(spring, target, dt, omega = MOTION.jointOmega) {
  const zeta = 0.72;
  const accel = omega * omega * (target - spring.value) - 2 * zeta * omega * spring.v;
  spring.v += accel * dt;
  spring.value += spring.v * dt;
  return spring.value;
}

function snapJoint(spring, target) {
  spring.value = target;
  spring.v = 0;
  return target;
}

/** Shared arm defaults. Callers override the joints a pose actually uses. */
function armPose(partial = {}) {
  return {
    lSX: -0.18,
    lSZ: -0.16,
    lEX: -0.52,
    lHX: 0,
    lHY: 0,
    lHZ: 0,
    rSX: -0.58,
    rSZ: 0.22,
    rEX: -0.82,
    rEZ: 0,
    rHX: 0,
    rHY: 0,
    rHZ: 0,
    hologram: null,
    gaze: null,
    holster: null,
    showProp: true,
    showKeyDeck: false,
    propX: 0.74,
    propY: 1,
    propZ: 0.52,
    ...partial,
  };
}

/** Arm targets for a fully folded robot: arms tucked in, forearms folded up against the chest. */
export const FOLDED_ARMS = {
  lSX: -0.1,
  lSZ: -0.05,
  lEX: -2.2,
  lHX: 0,
  lHY: 0,
  lHZ: 0,
  rSX: -0.1,
  rSZ: 0.05,
  rEX: -2.2,
  rEZ: 0,
  rHX: 0,
  rHY: 0,
  rHZ: 0,
};
/** Past this much fold, the prop, holograms, key deck, and gaze targets are put away. */
export const FOLD_STOW_AT = 0.35;
/** How far a parked robot folds: compact, but the visor still shows. */
export const PARKED_FOLD = 0.85;

/** Blends a pose toward the folded pose. Fold 0 returns the pose unchanged. */
export function foldPose(pose, fold) {
  const f = clampTo(Number(fold) || 0, 0, 1);
  if (f === 0) return pose;
  const next = { ...pose };
  for (const [joint, folded] of Object.entries(FOLDED_ARMS)) next[joint] = pose[joint] * (1 - f) + folded * f;
  if (f >= FOLD_STOW_AT) {
    next.hologram = null;
    next.gaze = null;
    next.holster = null;
    next.showProp = false;
    next.showKeyDeck = false;
  }
  return next;
}

/** How folded a robot should rest: parked after a finished or stopped run, otherwise standing. */
export function restingFold(agent = {}) {
  const parked = (agent.runStatus === 'done' || agent.runStatus === 'stopped') && agent.activityState === 'idle';
  return parked ? PARKED_FOLD : 0;
}

const STATE_POSES = {
  idle: (t, amp) =>
    armPose({
      lSX: -0.18 + Math.sin(t * 2) * 0.04 * amp,
      rSX: -0.58 + Math.sin(t * 2.2) * 0.04 * amp,
      propY: 1 + Math.sin(t * 2.6) * 0.045 * amp,
    }),
  celebrating: (t, amp, age = 0) => {
    const settle = age < 1.6 ? 1 : Math.max(0, 1 - (age - 1.6) / 0.45);
    const lift = Math.sin(t * 8) * 0.12 * amp * settle;
    return armPose({
      lSX: -1.05,
      lSZ: -0.68 - lift,
      lEX: -0.95,
      rSX: -1.05,
      rSZ: 0.68 + lift,
      rEX: -0.95,
      propX: 0,
      propY: 1.65 + Math.sin(t * 5) * 0.06 * amp * settle,
      propZ: 0.68,
    });
  },
  coding: (t, amp) =>
    armPose({
      lSX: -0.56,
      lSZ: -0.14,
      lEX: -0.88 + Math.sin(t * 15) * 0.14 * amp,
      lHZ: Math.cos(t * 15) * 0.12 * amp,
      rSX: -0.56,
      rSZ: 0.14,
      rEX: -0.88 + Math.sin(t * 15 + Math.PI) * 0.14 * amp,
      rHZ: Math.cos(t * 15 + Math.PI) * 0.12 * amp,
      showKeyDeck: true,
      propX: 0,
      propY: 1.18 + Math.sin(t * 3.2) * 0.04 * amp,
      propZ: 0.66,
    }),
  refining: (t, amp) =>
    armPose({
      lSX: -0.54,
      lSZ: -0.22,
      lEX: -0.82,
      rSX: -0.52 + Math.sin(t * 3.6) * 0.08 * amp,
      rSZ: 0.2,
      rEX: -0.86 + Math.cos(t * 7.2) * 0.12 * amp,
      rHZ: Math.sin(t * 7.2) * 0.15 * amp,
      propX: -0.46,
      propY: 1.02 + Math.sin(t * 2.4) * 0.03 * amp,
      propZ: 0.56,
    }),
  scanning: (t, amp) =>
    armPose({
      lSX: -0.28,
      lSZ: -0.22,
      lEX: -0.62,
      rSX: -0.68 - Math.sin(t * 4.4) * 0.1 * amp,
      rSZ: 0.28 + Math.sin(t * 2.2) * 0.22 * 0.6 * amp,
      rEX: -0.85,
      propX: 0.52 + Math.sin(t * 2.2) * 0.22 * amp,
      propY: 1.08 + Math.sin(t * 4.4) * 0.1 * amp,
      propZ: 0.58,
    }),
  reviewing: (t, amp) =>
    armPose({
      lSX: -0.52,
      lSZ: -0.24,
      lEX: -0.78,
      rSX: -0.62 + Math.sin(t * 2.6) * 0.1 * amp,
      rSZ: 0.26 + Math.cos(t * 2.6) * 0.12 * amp,
      rEX: -0.84,
      propX: 0.58 + Math.cos(t * 2.6) * 0.08 * amp,
      propY: 1.06 + Math.sin(t * 2.6) * 0.06 * amp,
      propZ: 0.56,
    }),
  stowing: (t, amp) => {
    const lift = Math.sin(t * 2.4) * 0.07 * amp;
    return armPose({
      lSX: -0.54 - lift,
      lSZ: -0.18,
      lEX: -0.84,
      rSX: -0.54 - lift,
      rSZ: 0.18,
      rEX: -0.84,
      propX: 0,
      propY: 1.04 + lift * 1.2,
      propZ: 0.62,
    });
  },
  blocked: (t, amp) =>
    armPose({
      lSX: -0.12,
      lSZ: -0.26,
      lEX: -0.68,
      rSX: -0.78,
      rSZ: 0.44,
      rEX: -1.18 + Math.sin(t * 5.5) * 0.08 * amp,
      rHZ: Math.sin(t * 5.5) * 0.14 * amp,
      propX: -0.68,
      propY: 0.96 + Math.sin(t * 2) * 0.04 * amp,
      propZ: 0.48,
    }),
};

const ACTION_POSES = {
  reading: () =>
    armPose({
      lSX: -0.98,
      lSZ: -0.4,
      lEX: -0.38,
      lHX: -1.25,
      lHY: 0.15,
      lHZ: 0.12,
      rSX: -0.22,
      rSZ: 0.18,
      rEX: -0.5,
      hologram: 'doc',
      gaze: 'doc',
      holster: 'back',
      showProp: false,
    }),
  searching: (t, amp) =>
    armPose({
      lSX: -0.28,
      lSZ: -0.22,
      lEX: -0.58,
      rSX: -0.9 - Math.sin(t * 4.4) * 0.08 * amp,
      rSZ: 0.5 + Math.sin(t * 2.2) * 0.16 * amp,
      rEX: -0.62,
      rHX: -0.95,
      hologram: 'radar',
      gaze: 'radar',
      holster: 'shoulder',
      showProp: false,
    }),
  editing: (t, amp) =>
    armPose({
      lSX: -0.58,
      lSZ: -0.16,
      lEX: -0.9 + Math.sin(t * 14) * 0.12 * amp,
      lHZ: Math.cos(t * 14) * 0.1 * amp,
      rSX: -0.58,
      rSZ: 0.16,
      rEX: -0.9 + Math.sin(t * 14 + Math.PI) * 0.12 * amp,
      rHZ: Math.cos(t * 14 + Math.PI) * 0.1 * amp,
      hologram: 'code',
      gaze: 'code',
      holster: 'shoulder',
      showProp: false,
      showKeyDeck: true,
    }),
  testing: (t, amp) =>
    armPose({
      lSX: -0.72,
      lSZ: -0.34,
      lEX: -0.66,
      lHX: -1.05,
      rSX: -0.64 + Math.sin(t * 2.8) * 0.05 * amp,
      rSZ: 0.3,
      rEX: -0.92 + Math.cos(t * 2.8) * 0.1 * amp,
      rHZ: Math.sin(t * 2.8) * 0.12 * amp,
      hologram: 'tests',
      gaze: 'tests',
      holster: 'back',
      showProp: false,
    }),
  terminal: (t, amp) =>
    armPose({
      lSX: -0.24,
      lSZ: -0.18,
      lEX: -0.5,
      rSX: -0.72,
      rSZ: 0.32,
      rEX: -0.86 + Math.sin(t * 11) * 0.08 * amp,
      rHX: -0.45,
      rHZ: Math.cos(t * 11) * 0.1 * amp,
      hologram: 'terminal',
      gaze: 'terminal',
      holster: 'shoulder',
      showProp: false,
    }),
  consulting: () =>
    armPose({
      lSX: -0.72,
      lSZ: -0.38,
      lEX: -0.82,
      lHX: -0.55,
      rSX: -0.72,
      rSZ: 0.38,
      rEX: -0.82,
      rHX: -0.55,
      hologram: 'orb',
      gaze: 'orb',
      holster: 'shoulder',
      showProp: false,
    }),
  delegating: (t, amp) =>
    armPose({
      lSX: -0.22,
      lSZ: -0.2,
      lEX: -0.48,
      rSX: -1.15,
      rSZ: 0.32 + Math.sin(t * 3) * 0.12 * amp,
      rEX: -0.35,
      rHX: -0.25,
      hologram: 'drone',
      gaze: 'drone',
      holster: 'shoulder',
      showProp: false,
    }),
  thinking: (t, amp) =>
    armPose({
      lSX: -0.14,
      lSZ: -0.28,
      lEX: -0.72,
      rSX: -0.98,
      rSZ: 0.4,
      rEX: -1.28,
      rHX: 0.35,
      rHZ: 0.18 + Math.sin(t * 1.8) * 0.05 * amp,
      gaze: { x: 0.12, y: 0.98, z: 1.15 },
      holster: 'shoulder',
      showProp: false,
    }),
  waiting: () =>
    armPose({
      lSX: -0.32,
      lSZ: -0.22,
      lEX: -0.42,
      rSX: -0.5,
      rSZ: 0.5,
      rEX: -0.28,
      rHX: -1.2,
      rHY: -0.15,
      gaze: { x: 0, y: 1.52, z: 2.6 },
      holster: 'shoulder',
      showProp: false,
    }),
  replying: (t, amp) =>
    armPose({
      lSX: -0.26,
      lSZ: -0.2,
      lEX: -0.55,
      rSX: -0.48 + Math.sin(t * 2.4) * 0.08 * amp,
      rSZ: 0.42,
      rEX: -0.72,
      rHX: -0.5,
      rHZ: Math.sin(t * 2.4) * 0.16 * amp,
      holster: 'shoulder',
      showProp: false,
    }),
};

let threePromise = null;

/** Loads the local Three.js build once. Resolves to null when that module cannot be imported. */
export function loadThree() {
  if (!threePromise) threePromise = import('three').catch(() => null);
  return threePromise;
}

export function getRobotPoseContract() {
  return {
    states: [...ROBOT_STATES],
    actions: [...ROBOT_ACTIONS],
    statePoses: Object.keys(STATE_POSES),
    actionPoses: Object.keys(ACTION_POSES),
    actionExpressions: { ...ACTION_EXPRESSION },
    officePoses: [...OFFICE_POSES],
    officePoseActions: { ...OFFICE_POSE_ACTION },
    expressions: [...HANDLED_EXPRESSIONS],
    actionPoseDetails: poseDetails(ACTION_POSES),
    statePoseDetails: poseDetails(STATE_POSES),
  };
}

function poseDetails(poses) {
  return Object.fromEntries(
    Object.entries(poses).map(([name, pose]) => {
      const { holster, hologram, showProp } = pose(0, 1, 0);
      return [name, { holster, hologram, showProp }];
    })
  );
}

/**
 * Creates a mathematically exact 3D filleted box geometry whose outer bounds
 * match (width, height, depth) with smooth analytical corner and edge normals.
 * Avoids ExtrudeGeometry bevel inflation and degenerate duplicate-vertex notches.
 */
function createRoundedBoxGeometry(THREE, width, height, depth, radius = 0.08, segments = 4) {
  const r = Math.min(radius, width * 0.46, height * 0.46, depth * 0.46);
  const segs = Math.max(4, segments * 3);
  const geo = new THREE.BoxGeometry(width, height, depth, segs, segs, segs);

  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const hx = Math.max(0.0001, width / 2 - r);
  const hy = Math.max(0.0001, height / 2 - r);
  const hz = Math.max(0.0001, depth / 2 - r);

  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.set(
      Math.max(-hx, Math.min(hx, v.x)),
      Math.max(-hy, Math.min(hy, v.y)),
      Math.max(-hz, Math.min(hz, v.z))
    );
    n.subVectors(v, c);
    const len = n.length();
    if (len > 1e-5) {
      n.divideScalar(len);
    } else {
      n.fromBufferAttribute(norm, i).normalize();
    }
    pos.setXYZ(i, c.x + n.x * r, c.y + n.y * r, c.z + n.z * r);
    norm.setXYZ(i, n.x, n.y, n.z);
  }

  pos.needsUpdate = true;
  norm.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

/**
 * A tube that flares at both ends, like a brazed lug on a Brompton frame joint.
 * Open-ended: the ends sit inside the parts it joins.
 */
function createLugGeometry(THREE, waistRadius, endRadius, height, segments = 14) {
  const h = height / 2;
  const points = [
    [endRadius, -h],
    [endRadius * 0.9 + waistRadius * 0.1, -h * 0.8],
    [waistRadius * 1.04, -h * 0.45],
    [waistRadius, 0],
    [waistRadius * 1.04, h * 0.45],
    [endRadius * 0.9 + waistRadius * 0.1, h * 0.8],
    [endRadius, h],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(points, segments);
}

/**
 * Generates a bright procedural studio environment map using PMREMGenerator so
 * metallic armor and brass joints shine brightly without external HDR textures.
 */
function createStudioEnvironment(THREE, renderer) {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x1b2330);
    const lightMat = (hex) => new THREE.MeshBasicMaterial({ color: hex });
    const panel = (w, h, hex, x, y, z) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lightMat(hex));
      mesh.position.set(x, y, z);
      mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
    };
    const top = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), lightMat(0xf8fafc));
    top.position.set(0, 6, 0);
    top.rotation.x = Math.PI / 2;
    envScene.add(top);
    panel(6, 4, 0xfff7ed, 4.2, 2.4, 4);
    panel(5, 3, 0xdbe4ff, -4, 1.5, 3.4);
    panel(2.4, 1.6, 0xf0c27a, -0.8, 3.1, -4.6);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), lightMat(0x2a3344));
    floor.position.set(0, -4, 0);
    floor.rotation.x = -Math.PI / 2;
    envScene.add(floor);
    const target = pmrem.fromScene(envScene, 0.04);
    envScene.traverse((obj) => {
      obj.geometry?.dispose();
      obj.material?.dispose?.();
    });
    pmrem.dispose();
    return target;
  } catch {
    return null;
  }
}

/** Soft radial falloff. Sprite colours tint it, so a role change does not allocate a new texture. */
function createGlowTexture(THREE) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const mid = size / 2;
  const grad = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
  grad.addColorStop(0, 'rgba(255,255,255,0.42)');
  grad.addColorStop(0.22, 'rgba(255,255,255,0.16)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.04)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  if (THREE.LinearSRGBColorSpace) tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Joins flat geometries, each offset by (x, y), into one non-indexed geometry. Disposes the inputs. */
function mergeFlatGeometries(THREE, parts) {
  const attributes = { position: [], normal: [], uv: [] };
  for (const [geometry, x, y] of parts) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.translate(x, y, 0);
    for (const name of Object.keys(attributes)) attributes[name].push(...flat.attributes[name].array);
    if (flat !== geometry) flat.dispose();
    geometry.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(attributes.position, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(attributes.normal, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(attributes.uv, 2));
  return merged;
}

/** A white streak that fades at both ends and toward the bottom edge. */
function createVisorGlintTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 16;
  const ctx = c.getContext('2d');
  const across = ctx.createLinearGradient(0, 0, 128, 0);
  across.addColorStop(0, 'rgba(255,255,255,0)');
  across.addColorStop(0.2, 'rgba(255,255,255,0.22)');
  across.addColorStop(0.55, 'rgba(255,255,255,0.1)');
  across.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, 128, 16);
  ctx.globalCompositeOperation = 'destination-in';
  const down = ctx.createLinearGradient(0, 0, 0, 16);
  down.addColorStop(0, 'rgba(0,0,0,1)');
  down.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = down;
  ctx.fillRect(0, 0, 128, 16);
  const tex = new THREE.CanvasTexture(c);
  if ('SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactTexture(THREE) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0,0,0,0.42)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 1. Reusable 3D Robot Factory
// ---------------------------------------------------------------------------

export function createAgentRobotMesh(THREE, config = {}) {
  let theme = config.theme === 'light' ? 'light' : 'dark';
  let accentHex = config.accent || '#38bdf8';
  let accent = new THREE.Color(accentHex);
  let propName = config.prop || 'blueprint-cube';

  const group = new THREE.Group();
  const disposables = [];
  const track = (obj) => {
    if (obj) disposables.push(obj);
    return obj;
  };

  const detail = config.detail === 'simple' ? 'simple' : 'full';
  const p = PALETTE[theme];
  const propAccentMats = [];
  const accentMaterials = [];
  const rememberAccent = (mat) => {
    accentMaterials.push(mat);
    return mat;
  };
  const finish = (spec) => {
    if (detail === 'simple') {
      return track(
        new THREE.MeshStandardMaterial({
          color: spec.color,
          roughness: spec.roughness ?? 0.5,
          metalness: spec.metalness ?? 0,
          emissive: spec.emissive,
          emissiveIntensity: spec.emissiveIntensity,
        })
      );
    }
    return track(new THREE.MeshPhysicalMaterial(spec));
  };
  const shellMat = finish({
    color: p.shell,
    roughness: 0.48,
    metalness: 0.04,
    clearcoat: 0.28,
    clearcoatRoughness: 0.62,
  });
  const plateMat = finish({
    color: p.plate,
    roughness: 0.64,
    metalness: 0.05,
    clearcoat: 0.08,
    clearcoatRoughness: 0.72,
  });
  const trimMat = finish({
    color: p.trim,
    roughness: 0.34,
    metalness: 0.88,
    anisotropy: 0.6,
    anisotropyRotation: Math.PI / 2,
    clearcoat: 0.04,
    clearcoatRoughness: 0.4,
  });
  const brassMat = finish({
    color: PALETTE.brass,
    roughness: 0.4,
    metalness: 0.8,
    clearcoat: 0.16,
    clearcoatRoughness: 0.46,
  });
  const bronzeMat = finish({
    color: PALETTE.brassDark,
    roughness: 0.48,
    metalness: 0.72,
  });
  const glassMat = finish({
    color: PALETTE.obsidian,
    roughness: 0.06,
    metalness: 0.02,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
  const rubberMat = track(new THREE.MeshStandardMaterial({ color: p.rubber, roughness: 0.92, metalness: 0 }));
  const gapMat = track(new THREE.MeshStandardMaterial({ color: p.gap, roughness: 0.84, metalness: 0 }));
  const accentMat = rememberAccent(
    track(
      new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 1.15,
        metalness: 0,
        roughness: 0.38,
      })
    )
  );
  const statusMat = track(
    new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.15,
      metalness: 0,
      roughness: 0.32,
    })
  );
  const warnMat = track(
    new THREE.MeshStandardMaterial({
      color: PALETTE.red,
      emissive: PALETTE.red,
      emissiveIntensity: 1.05,
      metalness: 0,
      roughness: 0.38,
    })
  );
  const eyeHighlightMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const scanBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const holoMat = rememberAccent(
    track(
      new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 0.62,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    )
  );
  const glowTex = track(createGlowTexture(THREE));
  const spriteShared = {
    map: glowTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    alphaTest: 0.03,
  };
  const eyeSpriteMat = rememberAccent(
    track(new THREE.SpriteMaterial({ ...spriteShared, color: accent, opacity: 0.26 }))
  );
  const statusSpriteMat = track(new THREE.SpriteMaterial({ ...spriteShared, color: accent, opacity: 0.16 }));
  const thrusterSpriteMat = track(
    new THREE.SpriteMaterial({ ...spriteShared, color: 0xd6b48a, opacity: 0.1 })
  );

  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = group) => {
    track(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const instanceDummy = new THREE.Object3D();
  const instances = (geo, mat, parent, count) => {
    track(geo);
    const instanced = new THREE.InstancedMesh(geo, mat, count);
    disposables.push(instanced);
    parent.add(instanced);
    return instanced;
  };
  const writeInstance = (instanced, index, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    instanceDummy.position.set(x, y, z);
    instanceDummy.rotation.set(rx, ry, rz);
    instanceDummy.scale.set(sx, sy, sz);
    instanceDummy.updateMatrix();
    instanced.setMatrixAt(index, instanceDummy.matrix);
    instanceDummy.rotation.set(0, 0, 0);
    instanceDummy.scale.set(1, 1, 1);
  };

  // A flat bicycle wheel: rubber tyre, rim, brass hub, and spokes laced alternately above
  // and below the rim plane so they cross like a real wheel.
  const bikeWheel = (parent, radius, rimMat) => {
    mesh(new THREE.TorusGeometry(radius, 0.03, 12, 64), rubberMat, 0, 0, 0, parent).rotation.x = Math.PI / 2;
    const rimRadius = radius - 0.03;
    mesh(new THREE.TorusGeometry(rimRadius, 0.012, 8, 64), rimMat, 0, 0, 0, parent).rotation.x = Math.PI / 2;
    const hubRadius = 0.05;
    mesh(new THREE.CylinderGeometry(hubRadius, hubRadius, 0.06, 16), brassMat, 0, 0, 0, parent);
    const spokeCount = detail === 'full' ? 16 : 8;
    const spokeLength = rimRadius - hubRadius;
    const spokeMid = hubRadius + spokeLength / 2;
    const spokes = instances(new THREE.BoxGeometry(spokeLength, 0.006, 0.006), trimMat, parent, spokeCount);
    for (let i = 0; i < spokeCount; i += 1) {
      const a = (i * Math.PI * 2) / spokeCount;
      const side = i % 2 === 0 ? 1 : -1;
      writeInstance(spokes, i, Math.cos(a) * spokeMid, side * 0.012, Math.sin(a) * spokeMid, 0, -a, side * -0.04);
    }
    spokes.instanceMatrix.needsUpdate = true;
  };

  // --- Hover base, two flat Brompton wheels spinning opposite ways -----------
  const baseGroup = new THREE.Group();
  baseGroup.position.y = 0.05;
  group.add(baseGroup);

  mesh(createRoundedBoxGeometry(THREE, 0.56, 0.18, 0.4, 0.04, 4), plateMat, 0, 0.28, 0, baseGroup);
  mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.12, 20), brassMat, 0, 0.16, 0, baseGroup);
  mesh(new THREE.CylinderGeometry(0.26, 0.16, 0.18, 20), rubberMat, 0, 0.04, 0, baseGroup);
  const thrusterCore = mesh(new THREE.CylinderGeometry(0.15, 0.08, 0.08, 20), bronzeMat, 0, -0.04, 0, baseGroup);

  const ringInnerGroup = new THREE.Group();
  ringInnerGroup.position.y = -0.14;
  baseGroup.add(ringInnerGroup);
  bikeWheel(ringInnerGroup, 0.52, brassMat);

  const ringOuterGroup = new THREE.Group();
  ringOuterGroup.position.y = -0.22;
  baseGroup.add(ringOuterGroup);
  bikeWheel(ringOuterGroup, 0.78, trimMat);

  const thrusterGlow = new THREE.Sprite(thrusterSpriteMat);
  thrusterGlow.scale.set(0.72, 0.22, 1);
  thrusterGlow.position.set(0, -0.15, 0);
  baseGroup.add(thrusterGlow);

  // --- Torso & Chest Arc Core ----------------------------------------------
  const torso = new THREE.Group();
  torso.position.y = 0.8;
  group.add(torso);

  mesh(createLugGeometry(THREE, 0.165, 0.215, 0.24, 18), bronzeMat, 0, -0.34, 0, torso);
  const pistonGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10);
  const pistons = instances(pistonGeo, brassMat, torso, 2);
  [-1, 1].forEach((s, index) => writeInstance(pistons, index, s * 0.19, -0.33, 0.08));
  pistons.instanceMatrix.needsUpdate = true;

  mesh(createRoundedBoxGeometry(THREE, 0.8, 0.64, 0.5, 0.12, 5), shellMat, 0, 0, 0, torso);
  mesh(createRoundedBoxGeometry(THREE, 0.66, 0.42, 0.08, 0.04, 4), plateMat, 0, 0.04, 0.22, torso);
  mesh(createRoundedBoxGeometry(THREE, 0.54, 0.1, 0.42, 0.04, 4), trimMat, 0, 0.33, 0, torso);

  // Panel seams: thin dark joins on the torso's side and back faces and under the chest plate,
  // so the shell reads as fitted panels rather than one moulding.
  const seams = instances(new THREE.BoxGeometry(1, 1, 1), gapMat, torso, 5);
  writeInstance(seams, 0, -0.401, 0.0, 0.0, 0, 0, 0, 0.012, 0.38, 0.012);
  writeInstance(seams, 1, 0.401, 0.0, 0.0, 0, 0, 0, 0.012, 0.38, 0.012);
  writeInstance(seams, 2, 0, -0.205, 0.251, 0, 0, 0, 0.52, 0.012, 0.012);
  writeInstance(seams, 3, -0.18, 0.0, -0.251, 0, 0, 0, 0.012, 0.38, 0.012);
  writeInstance(seams, 4, 0.18, 0.0, -0.251, 0, 0, 0, 0.012, 0.38, 0.012);
  seams.instanceMatrix.needsUpdate = true;

  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.02, 0.28);
  torso.add(coreGroup);
  const hingePin = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 12), brassMat, 0, 0, 0, coreGroup);
  hingePin.rotation.z = Math.PI / 2;
  mesh(createRoundedBoxGeometry(THREE, 0.07, 0.12, 0.07, 0.02, 3), plateMat, -0.09, 0, 0, coreGroup);
  mesh(createRoundedBoxGeometry(THREE, 0.07, 0.12, 0.07, 0.02, 3), plateMat, 0.09, 0, 0, coreGroup);
  const coreSpinner = new THREE.Group();
  coreGroup.add(coreSpinner);
  const race = mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 20), brassMat, 0, 0, 0, coreSpinner);
  race.rotation.y = Math.PI / 2;
  const statusLamp = mesh(new THREE.SphereGeometry(0.034, 16, 12), statusMat, 0, 0, 0.07, coreGroup);
  const coreHalo = new THREE.Sprite(statusSpriteMat);
  coreHalo.scale.set(0.18, 0.18, 1);
  coreHalo.position.set(0, 0, 0.08);
  coreGroup.add(coreHalo);

  const spineGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.46, 8);
  const spines = instances(spineGeo, trimMat, torso, 4);
  [-1, 1].forEach((s, index) => {
    writeInstance(spines, index, s * 0.17, 0.02, -0.26);
    writeInstance(spines, index + 2, s * 0.3, 0.02, 0.16, 0, 0, s * 0.22);
  });
  spines.instanceMatrix.needsUpdate = true;

  const holoKeyDeck = new THREE.Group();
  holoKeyDeck.position.set(0, -0.14, 0.52);
  holoKeyDeck.rotation.x = 0.35;
  holoKeyDeck.visible = false;
  torso.add(holoKeyDeck);
  mesh(createRoundedBoxGeometry(THREE, 0.66, 0.02, 0.26, 0.008, 3), holoMat, 0, 0, 0, holoKeyDeck);
  if (detail === 'full') {
    const keyGeo = new THREE.BoxGeometry(0.065, 0.012, 0.048);
    const keys = instances(keyGeo, accentMat, holoKeyDeck, 21);
    let keyIndex = 0;
    for (let row = -1; row <= 1; row += 1) {
      for (let col = -3; col <= 3; col += 1) {
        writeInstance(keys, keyIndex, col * 0.082, 0.012, row * 0.068);
        keyIndex += 1;
      }
    }
    keys.instanceMatrix.needsUpdate = true;
  }

  // Neck hinge, after the Brompton frame hinge: clamp plates either side of a brass pin,
  // with the clamp lever across the front.
  mesh(createLugGeometry(THREE, 0.12, 0.15, 0.18, 20), bronzeMat, 0, 1.19, 0);
  const neckClamp = instances(new THREE.BoxGeometry(1, 1, 1), trimMat, group, 3);
  writeInstance(neckClamp, 0, -0.075, 1.2, 0.11, 0, 0, 0, 0.045, 0.14, 0.09);
  writeInstance(neckClamp, 1, 0.075, 1.2, 0.11, 0, 0, 0, 0.045, 0.14, 0.09);
  writeInstance(neckClamp, 2, 0.02, 1.155, 0.165, 0, 0, 0.22, 0.2, 0.032, 0.03);
  neckClamp.instanceMatrix.needsUpdate = true;
  mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.21, 14), brassMat, 0, 1.225, 0.11).rotation.z = Math.PI / 2;

  // Main tube: one curved frame tube from the hover base, behind the waist and torso, up to the neck hinge.
  const mainTubeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.4, -0.16),
    new THREE.Vector3(0, 0.54, -0.31),
    new THREE.Vector3(0, 0.82, -0.33),
    new THREE.Vector3(0, 1.06, -0.27),
    new THREE.Vector3(0, 1.18, -0.1),
  ]);
  mesh(new THREE.TubeGeometry(mainTubeCurve, 16, 0.032, 6, false), trimMat);

  const head = new THREE.Group();
  head.position.y = 1.6;
  group.add(head);

  mesh(createRoundedBoxGeometry(THREE, 0.92, 0.64, 0.78, 0.13, 5), shellMat, 0, 0, 0, head);
  mesh(createRoundedBoxGeometry(THREE, 0.58, 0.08, 0.56, 0.03, 4), plateMat, 0, 0.33, -0.02, head);
  const brow = mesh(createRoundedBoxGeometry(THREE, 0.8, 0.07, 0.14, 0.03, 4), trimMat, 0, 0.22, 0.33, head);
  brow.rotation.x = 0.08;
  [-1, 1].forEach((s) => {
    mesh(createRoundedBoxGeometry(THREE, 0.05, 0.38, 0.46, 0.02, 3), plateMat, s * 0.45, -0.02, 0.02, head);
  });

  mesh(createRoundedBoxGeometry(THREE, 0.74, 0.4, 0.04, 0.08, 4), gapMat, 0, -0.02, 0.36, head);
  mesh(createRoundedBoxGeometry(THREE, 0.68, 0.34, 0.045, 0.07, 4), glassMat, 0, -0.02, 0.39, head);

  // A soft streak across the top of the visor, above the eyes. Helpers have no environment map,
  // so without it their glass reads as a flat black slab. Full robots get real reflections instead.
  if (detail === 'simple') {
    const visorGlintMat = track(
      new THREE.MeshBasicMaterial({
        map: track(createVisorGlintTexture(THREE)),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
      })
    );
    mesh(new THREE.PlaneGeometry(0.58, 0.07), visorGlintMat, -0.03, 0.105, 0.414, head).rotation.z = 0.06;
  }

  const visorScanBeam = mesh(new THREE.PlaneGeometry(0.6, 0.018), scanBeamMat, 0, -0.02, 0.422, head);
  visorScanBeam.visible = false;

  const eyes = [-1, 1].map((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.16, -0.02, 0.42);
    head.add(eye);
    const bar = mesh(createRoundedBoxGeometry(THREE, 0.16, 0.13, 0.016, 0.04, 4), accentMat, 0, 0, 0, eye);
    // Both catch-lights in one mesh, so each eye costs one draw call for them, not two.
    const glintGeo = mergeFlatGeometries(THREE, [
      [new THREE.CircleGeometry(0.011, 12), side * 0.03, 0.03],
      [new THREE.CircleGeometry(0.005, 10), -side * 0.034, -0.028],
    ]);
    const glint = mesh(glintGeo, eyeHighlightMat, 0, 0, 0.012, eye);
    const arc = mesh(new THREE.TorusGeometry(0.066, 0.018, 8, 18, Math.PI), accentMat, 0, -0.02, 0.005, eye);
    arc.visible = false;
    const browShutter = mesh(
      createRoundedBoxGeometry(THREE, 0.18, 0.028, 0.02, 0.01, 3),
      glassMat,
      0,
      0.084,
      0.008,
      eye
    );
    const eyeGlow = new THREE.Sprite(eyeSpriteMat);
    eyeGlow.scale.set(0.2, 0.14, 1);
    eyeGlow.position.set(0, 0, 0.01);
    eye.add(eyeGlow);
    return { group: eye, bar, glint, arc, browShutter, eyeGlow, side };
  });

  [-1, 1].forEach((s) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(s * 0.5, 0, -0.01);
    head.add(earGroup);
    const cyl = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 20), brassMat, 0, 0, 0, earGroup);
    cyl.rotation.z = Math.PI / 2;
    const cap = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 16), trimMat, 0, 0, 0, earGroup);
    cap.rotation.z = Math.PI / 2;
    const earRing = mesh(new THREE.TorusGeometry(0.095, 0.012, 8, 24), brassMat, s * 0.045, 0, 0, earGroup);
    earRing.rotation.y = Math.PI / 2;
  });

  mesh(createRoundedBoxGeometry(THREE, 0.18, 0.06, 0.12, 0.02, 3), brassMat, 0, 0.35, 0.16, head);
  mesh(new THREE.SphereGeometry(0.026, 12, 12), brassMat, 0, 0.35, 0.22, head);
  mesh(new THREE.CylinderGeometry(0.05, 0.068, 0.06, 14), brassMat, 0, 0.38, -0.04, head);
  mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.14, 10), trimMat, 0, 0.48, -0.04, head);
  mesh(new THREE.SphereGeometry(0.045, 14, 14), statusMat, 0, 0.57, -0.04, head);
  const beaconHalo = new THREE.Sprite(statusSpriteMat);
  beaconHalo.scale.set(0.14, 0.14, 1);
  beaconHalo.position.set(0, 0.57, -0.04);
  head.add(beaconHalo);

  const fingerGeo = new THREE.BoxGeometry(0.03, 0.08, 0.032);
  track(fingerGeo);
  const clampGeo = new THREE.BoxGeometry(1, 1, 1);
  const makeArticulatedArm = (side) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.rotation.order = 'ZYX';
    shoulderPivot.position.set(side * 0.6, 1.02, 0);
    group.add(shoulderPivot);
    mesh(createRoundedBoxGeometry(THREE, 0.24, 0.16, 0.24, 0.04, 4), plateMat, side * 0.06, 0.03, 0, shoulderPivot);
    // Shoulder hinge: a brass drum whose end shows through clamp collars on the plate faces,
    // with a small lever on the front collar.
    mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.28, 18), brassMat, 0, 0, 0, shoulderPivot).rotation.x = Math.PI / 2;
    const shoulderClamp = instances(clampGeo, trimMat, shoulderPivot, 3);
    writeInstance(shoulderClamp, 0, 0, 0, 0.125, 0, 0, 0, 0.2, 0.2, 0.024);
    writeInstance(shoulderClamp, 1, 0, 0, -0.125, 0, 0, 0, 0.2, 0.2, 0.024);
    writeInstance(shoulderClamp, 2, side * 0.04, -0.055, 0.15, 0, 0, side * 0.4, 0.026, 0.11, 0.022);
    shoulderClamp.instanceMatrix.needsUpdate = true;
    mesh(createLugGeometry(THREE, 0.058, 0.08, 0.26), bronzeMat, side * 0.03, -0.17, 0, shoulderPivot);

    const elbowPivot = new THREE.Group();
    elbowPivot.rotation.order = 'ZYX';
    elbowPivot.position.set(side * 0.04, -0.32, 0);
    shoulderPivot.add(elbowPivot);
    const elbowJoint = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.13, 16), brassMat, 0, 0, 0, elbowPivot);
    elbowJoint.rotation.z = Math.PI / 2;
    mesh(createRoundedBoxGeometry(THREE, 0.16, 0.26, 0.18, 0.04, 4), shellMat, 0, -0.16, 0.03, elbowPivot);
    mesh(new THREE.BoxGeometry(0.028, 0.14, 0.016), brassMat, side * 0.07, -0.16, 0.07, elbowPivot);
    mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.055, 14), brassMat, 0, -0.31, 0.03, elbowPivot);

    const handGroup = new THREE.Group();
    handGroup.rotation.order = 'XYZ';
    handGroup.position.set(0, -0.38, 0.04);
    elbowPivot.add(handGroup);
    mesh(createRoundedBoxGeometry(THREE, 0.13, 0.095, 0.13, 0.02, 3), rubberMat, 0, 0, 0, handGroup);
    const fingers = new THREE.InstancedMesh(fingerGeo, brassMat, 3);
    disposables.push(fingers);
    handGroup.add(fingers);
    writeInstance(fingers, 0, -0.038, -0.07, 0.028);
    writeInstance(fingers, 1, 0.038, -0.07, 0.028);
    writeInstance(fingers, 2, -side * 0.05, -0.05, -0.02, 0, 0, 0, 1, 0.9, 1);
    fingers.instanceMatrix.needsUpdate = true;
    return { shoulderPivot, elbowPivot, handGroup, side };
  };

  const leftArm = makeArticulatedArm(-1);
  const rightArm = makeArticulatedArm(1);

  // --- Role-Specific 3D Holographic Prop -----------------------------------
  const propHolder = new THREE.Group();
  propHolder.position.set(0.76, 1.02, 0.54);
  group.add(propHolder);
  let propDisposables = [];
  let bikeSpinner = null;

  const buildProp = (name) => {
    propHolder.clear();
    propDisposables.forEach((d) => d.dispose && d.dispose());
    propDisposables = [];
    propAccentMats.length = 0;
    bikeSpinner = null;

    const add = (geo, mat, x = 0, y = 0, z = 0) => {
      propDisposables.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      propHolder.add(m);
      return m;
    };
    const edges = (geo) => {
      const e = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: accent })
      );
      propDisposables.push(e.geometry, e.material);
      propAccentMats.push(e.material);
      propHolder.add(e);
      return e;
    };

    switch (name) {
      case 'holo-clipboard': {
        add(createRoundedBoxGeometry(THREE, 0.36, 0.48, 0.024, 0.028, 3), holoMat);
        add(new THREE.BoxGeometry(0.15, 0.048, 0.038), brassMat, 0, 0.23, 0.01);
        [0.11, 0.01, -0.09, -0.19].forEach((y, i) =>
          add(new THREE.BoxGeometry(0.22 - i * 0.02, 0.022, 0.032), accentMat, 0, y, 0.018)
        );
        break;
      }
      case 'scanner-loupe': {
        add(new THREE.TorusGeometry(0.18, 0.028, 12, 32), brassMat);
        add(new THREE.CircleGeometry(0.17, 32), holoMat);
        const handle = add(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10), trimMat, -0.14, -0.2, 0);
        handle.rotation.z = -0.6;
        break;
      }
      case 'hex-shield': {
        const shield = add(new THREE.CylinderGeometry(0.25, 0.25, 0.032, 6), holoMat);
        shield.rotation.x = Math.PI / 2;
        const rim = add(new THREE.TorusGeometry(0.25, 0.022, 8, 6), accentMat);
        rim.rotation.z = Math.PI / 6;
        break;
      }
      case 'knowledge-tome': {
        add(createRoundedBoxGeometry(THREE, 0.34, 0.42, 0.055, 0.02, 3), brassMat);
        add(new THREE.BoxGeometry(0.3, 0.38, 0.075), accentMat);
        add(new THREE.BoxGeometry(0.038, 0.42, 0.085), trimMat, -0.16, 0, 0);
        break;
      }
      case 'holo-pointer': {
        add(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), brassMat, 0, -0.04, 0);
        add(new THREE.OctahedronGeometry(0.085), accentMat, 0, 0.22, 0);
        add(new THREE.TorusGeometry(0.15, 0.014, 8, 28), accentMat, 0, 0.22, 0).rotation.x = Math.PI / 2;
        break;
      }
      case 'blueprint-cube':
      default: {
        const cubeGeo = new THREE.BoxGeometry(0.34, 0.34, 0.34);
        add(cubeGeo, holoMat);
        edges(cubeGeo);
        bikeSpinner = new THREE.Group();
        bikeSpinner.rotation.x = 0.42;
        propHolder.add(bikeSpinner);
        const addBike = (geo, mat, x = 0, y = 0, z = 0) => {
          propDisposables.push(geo);
          const m = new THREE.Mesh(geo, mat);
          m.position.set(x, y, z);
          bikeSpinner.add(m);
          return m;
        };
        const link = (from, to, radius, mat) => {
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const dz = to.z - from.z;
          const len = Math.hypot(dx, dy, dz) || 0.001;
          const tube = addBike(
            new THREE.CylinderGeometry(radius, radius, len, 8),
            mat,
            (from.x + to.x) / 2,
            (from.y + to.y) / 2,
            (from.z + to.z) / 2
          );
          tube.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3(dx / len, dy / len, dz / len)
          );
          return tube;
        };
        const wheel = (x, y) => {
          addBike(new THREE.TorusGeometry(0.046, 0.008, 8, 18), accentMat, x, y, 0);
          if (detail !== 'full') return;
          const spokeGeo = new THREE.BoxGeometry(0.004, 0.084, 0.004);
          const spokes = new THREE.InstancedMesh(spokeGeo, brassMat, 4);
          propDisposables.push(spokeGeo, spokes);
          bikeSpinner.add(spokes);
          for (let spoke = 0; spoke < 4; spoke += 1) {
            writeInstance(spokes, spoke, x, y, 0, 0, 0, (spoke * Math.PI) / 4);
          }
          spokes.instanceMatrix.needsUpdate = true;
        };
        const rear = { x: -0.072, y: -0.05, z: 0 };
        const front = { x: 0.078, y: -0.05, z: 0 };
        const hinge = { x: -0.006, y: 0.012, z: 0 };
        const bottom = { x: -0.046, y: -0.018, z: 0 };
        const stemTop = { x: 0.028, y: 0.108, z: 0 };
        const saddle = { x: -0.052, y: 0.1, z: 0 };
        wheel(rear.x, rear.y);
        wheel(front.x, front.y);
        link(rear, bottom, 0.008, accentMat);
        link(bottom, hinge, 0.008, accentMat);
        link(hinge, stemTop, 0.007, accentMat);
        link(bottom, saddle, 0.006, brassMat);
        link(rear, saddle, 0.005, trimMat);
        addBike(new THREE.SphereGeometry(0.012, 10, 10), brassMat, hinge.x, hinge.y, hinge.z);
        addBike(new THREE.TorusGeometry(0.02, 0.004, 6, 14), accentMat, bottom.x, bottom.y, 0);
        const handlebar = addBike(
          new THREE.CylinderGeometry(0.005, 0.005, 0.09, 8),
          brassMat,
          stemTop.x,
          stemTop.y,
          0
        );
        handlebar.rotation.x = Math.PI / 2;
        addBike(new THREE.BoxGeometry(0.05, 0.012, 0.02), trimMat, saddle.x, saddle.y + 0.012, 0);
      }
    }
  };
  buildProp(propName);

  // Action holograms are built once and shown by the pose. Nothing here allocates per frame.
  const holoMatFor = () => {
    const mat = holoMat.clone();
    disposables.push(mat);
    return mat;
  };
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 48;
  const labelTex = track(new THREE.CanvasTexture(labelCanvas));
  if ('SRGBColorSpace' in THREE) labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelMat = track(
    new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  );
  let paintedLabel = '';
  const paintDocLabel = (text) => {
    const next = String(text || 'Document');
    if (next === paintedLabel && labelCanvas.dataset.theme === theme) return;
    paintedLabel = next;
    labelCanvas.dataset.theme = theme;
    const ctx = labelCanvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 48);
    ctx.fillStyle = theme === 'light' ? '#0f172a' : '#e0f2fe';
    ctx.font = '600 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shown = next.length > 18 ? `${next.slice(0, 17)}…` : next;
    ctx.fillText(shown, 128, 24);
    labelTex.needsUpdate = true;
  };
  paintDocLabel('Document');

  const makeHolo = () => {
    const holder = new THREE.Group();
    holder.visible = false;
    holder.scale.setScalar(0.001);
    group.add(holder);
    return holder;
  };
  // Glyphs are thin bars drawn from (x1, y1) to (x2, y2), one InstancedMesh per glyph set.
  const glyphGeo = track(new THREE.BoxGeometry(1, 0.011, 0.008));
  const glyphBar = (instanced, index, [x1, y1, x2, y2], show = true, z = 0.012) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const s = show ? 1 : 0;
    writeInstance(instanced, index, (x1 + x2) / 2, (y1 + y2) / 2, z, 0, 0, Math.atan2(dy, dx), Math.hypot(dx, dy) * s, s, s);
  };
  const glyphs = (holder, segments, mat = accentMat) => {
    const instanced = instances(glyphGeo, mat, holder, segments.length);
    instanced.frustumCulled = false;
    segments.forEach((segment, index) => glyphBar(instanced, index, segment));
    instanced.instanceMatrix.needsUpdate = true;
    return instanced;
  };
  const panelEdges = (holder, width, height) => {
    const geo = new THREE.PlaneGeometry(width, height);
    const lines = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color: accent })
    );
    disposables.push(geo, lines.geometry, lines.material);
    holder.add(lines);
    return lines;
  };
  const scanBars = (holder, width, count, span) => {
    const bars = [];
    for (let i = 0; i < count; i += 1) {
      bars.push(mesh(new THREE.BoxGeometry(width, 0.012, 0.01), accentMat, 0, span / 2 - i * (span / count), 0.012, holder));
    }
    return bars;
  };

  const docHolo = makeHolo();
  mesh(new THREE.PlaneGeometry(0.34, 0.46), holoMatFor(), 0, 0, 0, docHolo);
  panelEdges(docHolo, 0.34, 0.46);
  const docBars = scanBars(docHolo, 0.22, 4, 0.28);
  mesh(new THREE.PlaneGeometry(0.28, 0.06), labelMat, 0, 0.14, 0.02, docHolo);
  // Folded top-right corner, so the doc reads as a page rather than a panel.
  const dogEarGeo = new THREE.BufferGeometry();
  dogEarGeo.setAttribute('position', new THREE.Float32BufferAttribute([0.11, 0.23, 0, 0.11, 0.17, 0, 0.17, 0.17, 0], 3));
  dogEarGeo.computeVertexNormals();
  mesh(dogEarGeo, accentMat, 0, 0, 0.014, docHolo);

  // Code: a "</>" mark over indented lines that type in from the left.
  const codeHolo = makeHolo();
  mesh(new THREE.PlaneGeometry(0.42, 0.3), holoMatFor(), 0, 0, 0, codeHolo);
  panelEdges(codeHolo, 0.42, 0.3);
  glyphs(codeHolo, [
    [-0.145, 0.125, -0.185, 0.105],
    [-0.185, 0.105, -0.145, 0.085],
    [-0.135, 0.085, -0.105, 0.125],
    [-0.095, 0.125, -0.055, 0.105],
    [-0.055, 0.105, -0.095, 0.085],
  ]);
  const CODE_INDENTS = [0, 0.04, 0.08, 0.02];
  const codeBars = scanBars(codeHolo, 0.22, CODE_INDENTS.length, 0.16);
  codeBars.forEach((bar, index) => {
    bar.geometry.translate(0.11, 0, 0);
    bar.position.x = -0.13 + CODE_INDENTS[index];
    bar.position.y -= 0.03;
  });

  // Tests: a checklist. Rows pass top to bottom, and the running row shows a cross.
  const testsHolo = makeHolo();
  mesh(new THREE.PlaneGeometry(0.32, 0.4), holoMatFor(), 0, 0, 0, testsHolo);
  panelEdges(testsHolo, 0.32, 0.4);
  const TEST_ROWS = [0.14, 0.06, -0.02, -0.1];
  glyphs(testsHolo, TEST_ROWS.map((y, index) => [-0.045, y, 0.095 - index * 0.015, y]));
  const tickSegments = (y) => [
    [-0.125, y, -0.11, y - 0.015],
    [-0.11, y - 0.015, -0.08, y + 0.02],
  ];
  const crossSegments = (y) => [
    [-0.12, y + 0.018, -0.084, y - 0.018],
    [-0.12, y - 0.018, -0.084, y + 0.018],
  ];
  const testChecks = glyphs(testsHolo, TEST_ROWS.flatMap(tickSegments));
  const testCross = glyphs(testsHolo, crossSegments(TEST_ROWS[0]), warnMat);
  let testsPainted = -1;
  const paintTests = (passed) => {
    if (passed === testsPainted) return;
    testsPainted = passed;
    TEST_ROWS.forEach((y, row) => {
      tickSegments(y).forEach((segment, i) => glyphBar(testChecks, row * 2 + i, segment, row < passed));
    });
    const running = passed < TEST_ROWS.length;
    crossSegments(TEST_ROWS[Math.min(passed, TEST_ROWS.length - 1)]).forEach((segment, i) =>
      glyphBar(testCross, i, segment, running)
    );
    testChecks.instanceMatrix.needsUpdate = true;
    testCross.instanceMatrix.needsUpdate = true;
  };
  const testProgress = mesh(new THREE.BoxGeometry(0.22, 0.018, 0.012), accentMat, 0, -0.16, 0.02, testsHolo);

  // Terminal: a dark screen with a "> _" prompt line.
  const terminalHolo = makeHolo();
  mesh(new THREE.PlaneGeometry(0.38, 0.24), glassMat, 0, 0, -0.006, terminalHolo);
  mesh(new THREE.PlaneGeometry(0.4, 0.26), holoMatFor(), 0, 0, 0, terminalHolo);
  panelEdges(terminalHolo, 0.4, 0.26);
  const termBars = scanBars(terminalHolo, 0.26, 3, 0.14);
  glyphs(terminalHolo, [
    [-0.175, -0.045, -0.15, -0.06],
    [-0.15, -0.06, -0.175, -0.075],
  ]);
  const termCursor = mesh(new THREE.BoxGeometry(0.03, 0.04, 0.012), accentMat, -0.12, -0.06, 0.02, terminalHolo);

  const orbHolo = makeHolo();
  mesh(new THREE.SphereGeometry(0.11, 20, 16), holoMatFor(), 0, 0, 0, orbHolo);
  const orbRing = mesh(new THREE.TorusGeometry(0.15, 0.012, 8, 28), accentMat, 0, 0, 0, orbHolo);
  orbRing.rotation.x = Math.PI / 2;

  const droneMat = holoMatFor();
  const droneHolo = makeHolo();
  mesh(new THREE.SphereGeometry(0.07, 16, 12), droneMat, 0, 0, 0, droneHolo);
  mesh(new THREE.TorusGeometry(0.1, 0.01, 8, 20), accentMat, 0, 0, 0, droneHolo).rotation.x = Math.PI / 2;

  const radarHolo = makeHolo();
  const radarCone = mesh(new THREE.ConeGeometry(0.1, 0.28, 16, 1, true), holoMatFor(), 0, 0, 0.14, radarHolo);
  radarCone.rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.1, 0.01, 8, 20), accentMat, 0, 0, 0, radarHolo);

  const packet = new THREE.Group();
  packet.visible = false;
  group.add(packet);
  mesh(new THREE.PlaneGeometry(0.16, 0.2), holoMatFor(), 0, 0, 0, packet);
  panelEdges(packet, 0.16, 0.2);
  [0.04, -0.01, -0.06].forEach((y, index) =>
    mesh(new THREE.BoxGeometry(0.1 - index * 0.02, 0.012, 0.01), accentMat, 0, y, 0.008, packet)
  );
  const BUBBLE_DOOR = new THREE.Vector3(-0.78, 2.5, 0.4);
  const CHEST_SLOT = new THREE.Vector3(0, 0.82, 0.34);
  const inspectSpot = new THREE.Vector3();
  const ritualGaze = new THREE.Vector3();
  const pointerGaze = new THREE.Vector3();

  const holos = {
    doc: docHolo,
    code: codeHolo,
    tests: testsHolo,
    terminal: terminalHolo,
    orb: orbHolo,
    drone: droneHolo,
    radar: radarHolo,
  };
  const leftPalm = new THREE.Vector3();
  const rightPalm = new THREE.Vector3();
  const palmWorld = new THREE.Vector3();
  const gazePoint = new THREE.Vector3();
  const lampColors = {
    amber: new THREE.Color(PALETTE.amber),
    red: new THREE.Color(PALETTE.red),
    green: new THREE.Color(PALETTE.green),
  };
  const ACCENT_LAMP = lampForStatus();
  const eyeBoost = detail === 'simple' ? 1.15 : 1;
  const holsterScale = detail === 'simple' ? HOLSTER_SCALE.simple : HOLSTER_SCALE.full;

  // --- Animation & Physics State Machine -----------------------------------
  let state = 'idle';
  let now = 0;
  let stateStart = 0;
  let waveUntil = 0;
  let waveStart = 0;
  let blinkAt = 2.4;
  let blinkUntil = 0;
  const look = { x: 0, y: 0 };
  const dragState = { active: false, vx: 0, vy: 0 };
  const bankSpring = { rx: 0, rz: 0, vx: 0, vz: 0 };
  const joints = {
    lSX: makeSpring(-0.18),
    lSZ: makeSpring(-0.16),
    lEX: makeSpring(-0.52),
    lHX: makeSpring(0),
    lHY: makeSpring(0),
    lHZ: makeSpring(0),
    rSX: makeSpring(-0.58),
    rSZ: makeSpring(0.22),
    rEX: makeSpring(-0.82),
    rEZ: makeSpring(0),
    rHX: makeSpring(0),
    rHY: makeSpring(0),
    rHZ: makeSpring(0),
  };
  let actionName = null;
  let actionLabel = '';
  let runStatus = '';
  let lastPoseKey = '';
  let poseStarted = 0;
  let holoShown = null;
  let holoShownAt = 0;
  let ritualStart = 0;
  let ritualPhaseShown = '';
  let pulseAt = -10;
  let pointerNear = 0;
  const foldSpring = makeSpring(0);
  let foldTarget = 0;
  let neighbour = 0;
  let glanceAt = 6 + Math.random() * 6;
  let glanceUntil = 0;
  const motionQuery =
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduceMotion = Boolean(motionQuery && motionQuery.matches);
  const onMotionChange = (event) => {
    reduceMotion = Boolean(event.matches);
  };
  motionQuery?.addEventListener?.('change', onMotionChange);

  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  return {
    group,
    get state() {
      return state;
    },
    setState(next) {
      const resolved = ROBOT_STATES.includes(next) ? next : 'idle';
      if (resolved === state) return;
      state = resolved;
      stateStart = now;
    },
    setRole(role = {}) {
      const plan = roleUpdatePlan({ accent: accentHex, prop: propName }, role);
      if (plan.recolor) {
        accentHex = role.accent;
        accent = new THREE.Color(role.accent);
        accentMaterials.forEach((material) => {
          material.color.copy(accent);
          if (material.emissive) material.emissive.copy(accent);
        });
        propAccentMats.forEach((material) => material.color.copy(accent));
        statusMat.color.copy(accent);
        statusMat.emissive.copy(accent);
        statusSpriteMat.color.copy(accent);
      }
      if (plan.rebuildProp) {
        propName = role.prop;
        buildProp(propName);
      }
    },
    setTheme(next) {
      theme = next === 'light' ? 'light' : 'dark';
      const tp = PALETTE[theme];
      shellMat.color.setHex(tp.shell);
      plateMat.color.setHex(tp.plate);
      trimMat.color.setHex(tp.trim);
      rubberMat.color.setHex(tp.rubber);
      gapMat.color.setHex(tp.gap);
      const remembered = paintedLabel;
      paintedLabel = '';
      paintDocLabel(remembered || actionLabel || 'Document');
    },
    setAction(name, label) {
      const resolved = ROBOT_ACTIONS.includes(name) ? name : null;
      const nextLabel = label || '';
      ritualStart = nextRitualStart({
        action: actionName,
        label: actionLabel,
        nextAction: resolved,
        nextLabel,
        start: ritualStart,
        now,
      });
      if (resolved !== actionName) {
        actionName = resolved;
        holoShown = null;
        holoShownAt = now;
      }
      actionLabel = nextLabel;
      // A ritual repaints the label when the next packet arrives, not while one is being filed.
      if (!RITUAL_ACTIONS.includes(actionName)) paintDocLabel(actionLabel || 'Document');
    },
    setStatus(next) {
      runStatus = String(next || '');
    },
    /** 0 stands, 1 folds fully. instant skips the spring, for a robot that arrives folded. */
    setFold(target, { instant = false } = {}) {
      foldTarget = clamp(Number(target) || 0, 0, 1);
      if (instant) snapJoint(foldSpring, foldTarget);
    },
    get fold() {
      return foldSpring.value;
    },
    /** Which side the nearest other robot is on (-1 left, 1 right, 0 none), for the idle glance. */
    setNeighbour(direction) {
      neighbour = Math.sign(Number(direction) || 0);
    },
    get ritual() {
      return RITUAL_ACTIONS.includes(actionName) ? ritualPhase(now - ritualStart, reduceMotion) : null;
    },
    wave() {
      waveStart = now;
      waveUntil = now + 1.85;
    },
    /** Chest pulse that acknowledges a click while a packet ritual runs. */
    stamp() {
      pulseAt = now;
    },
    lookAt(x, y, near = 0) {
      if (reduceMotion) {
        look.x = 0;
        look.y = 0;
        pointerNear = 0;
        return;
      }
      look.x = clamp(x, -1, 1);
      look.y = clamp(y, -1, 1);
      pointerNear = clamp(near, 0, 1);
    },
    setDragMotion({ dragging = false, vx = 0, vy = 0 } = {}) {
      dragState.active = Boolean(dragging);
      dragState.vx = clamp(vx, -40, 40);
      dragState.vy = clamp(vy, -40, 40);
    },
    update(t, dt, flags = {}) {
      now = t;
      const quiet = reduceMotion || Boolean(flags.frozen);
      const stepDt = Math.max(0.001, Math.min(dt || 0.016, 0.05));
      const k = quiet ? 1 : 1 - Math.exp(-stepDt * 8);
      const age = t - stateStart;
      const waving = t < waveUntil;
      // The fold spring overshoots a little on unfolding, which reads as the robot springing open.
      const fold = clamp(
        quiet ? snapJoint(foldSpring, foldTarget) : stepJoint(foldSpring, foldTarget, stepDt, 7),
        -0.05,
        1
      );
      const folded = Math.max(0, fold);
      torso.position.y = 0.8 - 0.1 * fold;
      leftArm.shoulderPivot.position.y = 1.02 - 0.1 * fold;
      rightArm.shoulderPivot.position.y = 1.02 - 0.1 * fold;
      head.position.y = 1.6 - 0.26 * fold;
      ringInnerGroup.scale.setScalar(1 - 0.45 * folded);
      ringOuterGroup.scale.setScalar(1 - 0.45 * folded);

      if (quiet && !dragState.active) {
        bankSpring.rx = 0;
        bankSpring.rz = 0;
        bankSpring.vx = 0;
        bankSpring.vz = 0;
      } else {
        const targetBankZ = dragState.active ? clamp(-dragState.vx * 0.016, -0.36, 0.36) : 0;
        const targetPitchX = dragState.active ? clamp(dragState.vy * 0.012, -0.26, 0.26) : 0;
        const stiffness = 150;
        const damping = 16;
        bankSpring.vx += (targetPitchX - bankSpring.rx) * stiffness * stepDt;
        bankSpring.vz += (targetBankZ - bankSpring.rz) * stiffness * stepDt;
        bankSpring.vx *= Math.exp(-damping * stepDt);
        bankSpring.vz *= Math.exp(-damping * stepDt);
        bankSpring.rx += bankSpring.vx * stepDt;
        bankSpring.rz += bankSpring.vz * stepDt;
      }

      let jump = 0;
      if (quiet) {
        group.position.y = state === 'blocked' ? -0.02 : 0.04;
      } else {
        const bobSpeed = state === 'coding' ? 2.4 : state === 'scanning' ? 2.1 : 1.6;
        const bobAmp = (dragState.active ? 0.012 : state === 'idle' ? 0.016 : 0.028) * (1 - 0.8 * folded);
        group.position.y = 0.04 + Math.sin(t * bobSpeed) * bobAmp;
        if (state === 'blocked') group.position.y -= 0.05;
        ringInnerGroup.rotation.y += stepDt * 0.45 * (dragState.active ? 1.5 : 1);
        ringOuterGroup.rotation.y -= stepDt * 0.28;
        coreSpinner.rotation.x += stepDt * (state === 'coding' ? 1.8 : 0.55);
      }
      statusLamp.material.emissiveIntensity = quiet ? 1.05 : 1.12;

      const thrusterScale = (dragState.active ? 1.35 : 1.05) * (1 - 0.5 * folded);
      thrusterGlow.scale.set(thrusterScale, (dragState.active ? 0.42 : 0.32) * (1 - 0.5 * folded), 1);
      thrusterCore.scale.y = dragState.active ? 1.25 : 1;

      if (!quiet && state === 'celebrating' && age < 1.5) {
        const pAge = age / 1.5;
        group.rotation.y = pAge * Math.PI * 2;
        jump = Math.sin(pAge * Math.PI) * 0.22;
      } else {
        group.rotation.y = lerp(group.rotation.y % (Math.PI * 2), 0, k);
      }
      group.position.y += jump;
      group.rotation.x = bankSpring.rx;
      group.rotation.z = bankSpring.rz;

      const motionAmp = quiet
        ? 0
        : !actionName && state === 'idle' && !dragState.active && !waving
          ? MOTION.idleAmplitude
          : MOTION.expressiveAmplitude;
      const expression = dragState.active
        ? 'drag'
        : actionName && ACTION_EXPRESSION[actionName]
          ? ACTION_EXPRESSION[actionName]
          : state;
      const poseKey = `${dragState.active}|${waving}|${actionName || ''}|${state}`;
      if (poseKey !== lastPoseKey) {
        lastPoseKey = poseKey;
        poseStarted = t;
      }
      const poseAge = Math.max(0, t - poseStarted);
      const omega = poseAge < MOTION.anticipationSeconds ? 7 : MOTION.jointOmega;
      const applyJoint = (spring, target) =>
        quiet ? snapJoint(spring, target) : stepJoint(spring, target, stepDt, omega);
      let pose;
      if (dragState.active) {
        pose = armPose({
          lSX: -0.25,
          lSZ: -0.46 - Math.abs(dragState.vx) * 0.006,
          lEX: -0.55,
          rSX: -0.25,
          rSZ: 0.46 + Math.abs(dragState.vx) * 0.006,
          rEX: -0.55,
          holster: 'shoulder',
          showProp: false,
        });
      } else if (waving) {
        const waveAge = t - waveStart;
        const waveLeft = waveUntil - t;
        const envelope = Math.min(1, waveAge / 0.25, Math.max(0, waveLeft) / 0.3);
        const amp = Math.max(0, envelope) * motionAmp;
        const swing = Math.sin(t * 11);
        pose = armPose({
          lSX: -0.16,
          lSZ: -0.18,
          lEX: -0.45,
          rSX: -0.25,
          rSZ: 1.25,
          rEX: -0.15,
          rEZ: 1.6 + swing * 0.45 * amp,
          rHZ: Math.sin(t * 11 - 0.6) * 0.25 * amp,
          holster: 'shoulder',
          showProp: false,
        });
      } else if (actionName && ACTION_POSES[actionName]) {
        pose = ACTION_POSES[actionName](t, motionAmp, poseAge);
      } else {
        pose = (STATE_POSES[state] || STATE_POSES.idle)(t, motionAmp, poseAge);
      }
      pose = foldPose(pose, folded);

      leftArm.shoulderPivot.rotation.x = applyJoint(joints.lSX, pose.lSX);
      leftArm.shoulderPivot.rotation.z = applyJoint(joints.lSZ, pose.lSZ);
      leftArm.elbowPivot.rotation.x = applyJoint(joints.lEX, pose.lEX);
      leftArm.handGroup.rotation.x = applyJoint(joints.lHX, pose.lHX);
      leftArm.handGroup.rotation.y = applyJoint(joints.lHY, pose.lHY);
      leftArm.handGroup.rotation.z = applyJoint(joints.lHZ, pose.lHZ);
      rightArm.shoulderPivot.rotation.x = applyJoint(joints.rSX, pose.rSX);
      rightArm.shoulderPivot.rotation.z = applyJoint(joints.rSZ, pose.rSZ);
      rightArm.elbowPivot.rotation.x = applyJoint(joints.rEX, pose.rEX);
      rightArm.elbowPivot.rotation.z = applyJoint(joints.rEZ, pose.rEZ);
      rightArm.handGroup.rotation.x = applyJoint(joints.rHX, pose.rHX);
      rightArm.handGroup.rotation.y = applyJoint(joints.rHY, pose.rHY);
      rightArm.handGroup.rotation.z = applyJoint(joints.rHZ, pose.rHZ);

      group.updateMatrixWorld(true);
      leftArm.handGroup.getWorldPosition(palmWorld);
      leftPalm.copy(palmWorld);
      group.worldToLocal(leftPalm);
      rightArm.handGroup.getWorldPosition(palmWorld);
      rightPalm.copy(palmWorld);
      group.worldToLocal(rightPalm);

      if (pose.hologram !== holoShown) {
        holoShown = pose.hologram;
        holoShownAt = t;
      }
      const holoGrow = !pose.hologram || quiet ? 1 : Math.min(1, (t - holoShownAt) / 0.35);
      Object.entries(holos).forEach(([key, holo]) => {
        const on = key === pose.hologram;
        holo.visible = on;
        if (on) holo.scale.setScalar(0.08 + holoGrow * 0.92);
      });
      if (pose.hologram === 'doc') {
        docHolo.position.set(leftPalm.x, leftPalm.y + 0.28, leftPalm.z + 0.1);
        docHolo.rotation.set(-0.55, 0, 0.08);
        docBars.forEach((bar, index) => {
          const phase = (t * 0.22 + index * 0.18) % 1;
          bar.position.y = 0.05 - phase * 0.2;
        });
      } else if (pose.hologram === 'code') {
        codeHolo.position.set(0, 0.96, 0.95);
        codeHolo.rotation.set(-0.15, 0, 0);
        codeBars.forEach((bar, index) => {
          const appear = Math.min(1, Math.max(0, (t - holoShownAt) * 2.4 - index * 0.28));
          bar.scale.x = reduceMotion ? 1 : 0.12 + appear * 0.88;
        });
      } else if (pose.hologram === 'tests') {
        testsHolo.position.set(leftPalm.x + 0.02, leftPalm.y + 0.3, leftPalm.z + 0.08);
        testsHolo.rotation.set(-0.45, 0, 0);
        const passed = Math.floor(t * 1.25) % (TEST_ROWS.length + 1);
        paintTests(passed);
        testProgress.scale.x = 0.15 + (passed / TEST_ROWS.length) * 0.85;
      } else if (pose.hologram === 'terminal') {
        terminalHolo.position.set(rightPalm.x - 0.02, rightPalm.y + 0.24, rightPalm.z + 0.14);
        terminalHolo.rotation.set(-0.3, -0.2, 0);
        termBars.forEach((bar, index) => {
          bar.position.x = Math.sin(t * 1.4 + index) * 0.02;
        });
        termCursor.visible = reduceMotion ? true : Math.sin(t * 8) > 0;
      } else if (pose.hologram === 'orb') {
        orbHolo.position.set(0, 1.16, 0.74);
        orbRing.rotation.z += stepDt * (reduceMotion ? 0.2 : 0.9);
      } else if (pose.hologram === 'radar') {
        radarHolo.position.set(rightPalm.x, rightPalm.y + 0.06, rightPalm.z + 0.18);
        radarHolo.rotation.y = Math.sin(t * 2.2) * 0.55 * motionAmp;
        radarHolo.rotation.x = -0.4;
      } else if (pose.hologram === 'drone') {
        if (reduceMotion) {
          droneHolo.position.set(rightPalm.x + 0.1, rightPalm.y + 0.22, rightPalm.z + 0.12);
          droneMat.opacity = 0.85;
        } else {
          const flight = ((t - holoShownAt) % 1.8) / 1.8;
          droneHolo.position.set(
            rightPalm.x + flight * 0.95,
            rightPalm.y + 0.12 + Math.sin(flight * Math.PI) * 0.55,
            rightPalm.z + 0.1
          );
          droneMat.opacity = flight < 0.7 ? 0.9 : Math.max(0.08, (1 - flight) / 0.3);
        }
      }

      // --- Data ritual: a packet arrives from the speech bubble, is inspected, then filed ----
      const ritualOn =
        !dragState.active && !waving && RITUAL_ACTIONS.includes(actionName) && Boolean(pose.hologram);
      const ritual = ritualOn ? ritualPhase(t - ritualStart, quiet) : null;
      packet.visible = false;
      if (ritual) {
        const holo = holos[pose.hologram];
        // The radar stays in hand as the tool; reading and consulting unfold the packet into their hologram.
        const unfolds = pose.hologram !== 'radar';
        inspectSpot.copy(holo.position);
        if (!unfolds) inspectSpot.set(holo.position.x - 0.04, holo.position.y + 0.1, holo.position.z + 0.34);
        const pull = packetPointerOffset(look.x, look.y, quiet ? 0 : pointerNear);
        inspectSpot.x += pull.x;
        inspectSpot.y += pull.y;
        if (unfolds) holo.position.copy(inspectSpot);
        const ease = (p) => p * p * (3 - 2 * p);
        const p = ritual.progress;
        if ((ritual.phase === 'arrive' || quiet) && paintedLabel !== (actionLabel || 'Document')) {
          paintDocLabel(actionLabel || 'Document');
        }
        if (ritual.phase === 'arrive') {
          const travel = ease(Math.min(1, p / 0.75));
          packet.position.lerpVectors(BUBBLE_DOOR, inspectSpot, travel);
          packet.position.y += Math.sin(travel * Math.PI) * 0.18;
          packet.rotation.set(-0.3, (1 - travel) * Math.PI, (1 - travel) * 0.6);
          const unfold = unfolds ? Math.max(0, (p - 0.75) / 0.25) : 0;
          packet.scale.setScalar(1 - unfold * 0.9);
          packet.visible = true;
          if (unfolds) {
            holo.visible = unfold > 0;
            holo.scale.setScalar(0.08 + ease(unfold) * 0.92);
          }
        } else if (ritual.phase === 'inspect') {
          if (unfolds) {
            holo.visible = true;
            holo.scale.setScalar(1);
          } else {
            packet.visible = true;
            packet.scale.setScalar(1);
            packet.position.copy(inspectSpot);
            packet.rotation.set(-0.3, quiet ? 0 : Math.sin(t * 1.8) * 0.35, 0);
          }
        } else if (ritual.phase === 'file') {
          const fold = Math.min(1, p / 0.35);
          if (unfolds) {
            holo.visible = fold < 1;
            holo.scale.setScalar(Math.max(0.08, 1 - ease(fold) * 0.92));
          }
          const travel = ease(unfolds ? Math.max(0, (p - 0.25) / 0.75) : p);
          packet.position.lerpVectors(inspectSpot, CHEST_SLOT, travel);
          packet.rotation.set(-0.3 + travel * 0.3, 0, 0);
          packet.scale.setScalar(unfolds ? (0.1 + fold * 0.9) * (1 - travel * 0.65) : 1 - travel * 0.65);
          packet.visible = !unfolds || fold > 0.2;
        } else if (unfolds) {
          holo.visible = false;
        }
        if (ritual.phase === 'rest' && ritualPhaseShown === 'file' && !quiet) pulseAt = t;
        ritualPhaseShown = ritual.phase;

        if (ritual.phase === 'inspect') ritualGaze.copy(unfolds ? holo.position : packet.position);
        else if (ritual.phase === 'rest') ritualGaze.copy(CHEST_SLOT);
        else ritualGaze.copy(packet.position);
      } else {
        ritualPhaseShown = '';
      }

      let usingGaze = false;
      let gazeYaw = 0;
      let gazePitch = 0;
      if (!dragState.active && !waving && (ritual || pose.gaze)) {
        if (ritual) gazePoint.copy(ritualGaze);
        else if (typeof pose.gaze === 'object') gazePoint.set(pose.gaze.x, pose.gaze.y, pose.gaze.z);
        else if (holos[pose.gaze]) gazePoint.copy(holos[pose.gaze].position);
        if (!quiet && pointerNear > 0 && (ritual?.phase === 'inspect' || actionName === 'thinking')) {
          // A nearby pointer earns a glance, but the work stays the main subject.
          pointerGaze.set(look.x * 1.4, 1.6 - look.y * 0.9, 1.6);
          gazePoint.lerp(pointerGaze, 0.28 * pointerNear);
        }
        const dx = gazePoint.x;
        const dy = gazePoint.y - 1.6;
        const dz = Math.max(0.15, gazePoint.z);
        const dist = Math.hypot(dx, dz);
        // rotation.y = θ faces (sin θ, cos θ), so positive atan2 turns the head toward +x.
        gazeYaw = clamp(Math.atan2(dx, dz), -0.6, 0.6);
        gazePitch = clamp(Math.atan2(-dy, dist), -0.42, 0.5);
        usingGaze = true;
      }

      // --- 2. Task-Driven Visor Eye Expressions & Brow Shutters ------------
      let eyeSx = 1;
      let eyeSy = 1;
      let eyeRz = 0;
      let eyeOx = look.x * 0.032;
      let eyeOy = -look.y * 0.022;
      let browY = 0.095;
      let browRz = 0;
      let browVisible = false;
      let headTiltZ = 0;
      let headNod = 0;
      let headPan = 0;
      let happy = waving;
      let showScanBeam = false;

      if (dragState.active) {
        // Wide surprised/excited eyes tracking the drag vector
        eyeSx = 1.16;
        eyeSy = 1.24;
        eyeOx = clamp(dragState.vx * 0.0025, -0.055, 0.055);
        eyeOy = clamp(-dragState.vy * 0.0025, -0.04, 0.04);
        browVisible = true;
        browY = 0.105;
        browRz = -0.14;
      } else {
        switch (expression) {
          case 'reading': {
            const line = Math.floor((t * 1.5) % 4);
            eyeOy = [0.02, 0.006, -0.01, -0.026][line];
            eyeSy = 0.88;
            browVisible = true;
            browY = 0.078;
            headTiltZ = -0.04;
            break;
          }
          case 'refining': {
            // Analytical checklist reading saccades + inquisitive raised brow
            const saccadeStep = Math.floor((t * 2.4) % 4);
            eyeOx = [-0.045, -0.015, 0.018, 0.045][saccadeStep] || 0;
            eyeOy = Math.sin(t * 1.2) * 0.018;
            eyeSy = 0.84;
            browVisible = true;
            browY = 0.072;
            headNod = 0.06 + Math.sin(t * 2.4) * 0.045;
            headTiltZ = -0.05;
            break;
          }
          case 'scanning': {
            // Wide radar-focus eyes + active laser scan beam sweeping visor
            eyeSx = 1.08;
            eyeSy = 1.06;
            eyeOx = Math.sin(t * 2.8) * 0.065;
            headPan = Math.sin(t * 1.6) * 0.1;
            showScanBeam = true;
            break;
          }
          case 'coding': {
            // Determined inward-angled focus brows (\ /) + rapid compilation micro-saccades
            eyeSy = 0.76;
            eyeRz = 0.22;
            eyeOx = Math.sin(t * 11) * 0.018;
            browVisible = true;
            browY = 0.065;
            browRz = 0.24;
            headNod = 0.08 + Math.sin(t * 6) * 0.025;
            break;
          }
          case 'reviewing': {
            // Precision caliper-slit inspection eyes + verification nods
            eyeSx = 1.08;
            eyeSy = 0.58;
            eyeOx = Math.sin(t * 2.0) * 0.055;
            browVisible = true;
            browY = 0.058;
            browRz = 0.08;
            headNod = 0.08 + Math.sin(t * 2.6) * 0.075;
            showScanBeam = true;
            break;
          }
          case 'stowing': {
            // Warm arch pulse synced with rising knowledge archive
            eyeSx = 1.05;
            eyeSy = 0.92 + Math.sin(t * 3.2) * 0.1;
            eyeOy = Math.sin(t * 1.8) * 0.02;
            headNod = Math.sin(t * 1.8) * 0.06;
            break;
          }
          case 'terminal': {
            eyeSy = 0.82;
            eyeOx = Math.sin(t * 9) * 0.012;
            browVisible = true;
            browY = 0.07;
            headNod = 0.06;
            break;
          }
          case 'consulting': {
            eyeSx = 1.06;
            eyeSy = 1.02;
            browVisible = true;
            browY = 0.09;
            break;
          }
          case 'delegating': {
            eyeSx = 1.04;
            eyeSy = 1.02;
            headPan = 0.12;
            break;
          }
          case 'thinking': {
            eyeSy = 0.9;
            browVisible = true;
            browY = 0.1;
            browRz = -0.12;
            headTiltZ = 0.14;
            break;
          }
          case 'waiting': {
            eyeSx = 1.08;
            eyeSy = 1.06;
            browVisible = true;
            browY = 0.098;
            browRz = -0.1;
            break;
          }
          case 'replying': {
            eyeSx = 1.04;
            eyeSy = 0.96 + Math.sin(t * 3) * 0.04;
            break;
          }
          case 'blocked': {
            // Quizzical head tilt + asymmetric questioning eyes
            headTiltZ = 0.2;
            headPan = Math.sin(t * 0.9) * 0.08;
            browVisible = true;
            browY = 0.07;
            break;
          }
          case 'celebrating': {
            happy = true;
            headNod = Math.sin(t * 6) * 0.08;
            break;
          }
          default: {
            // Calm idle gaze with subtle breathing drift
            eyeOx += Math.sin(t * 0.8) * 0.018;
          }
        }
      }

      if (usingGaze) {
        const microX = expression === 'coding' || expression === 'terminal' ? Math.sin(t * 11) * 0.01 : 0;
        const readingDy = expression === 'reading' ? eyeOy : 0;
        eyeOx = gazeYaw * 0.07 + microX;
        eyeOy = -gazePitch * 0.04 + readingDy;
      }

      if (ritual?.phase === 'inspect') {
        showScanBeam = true;
        browVisible = true;
        browY = 0.082;
      }

      if (quiet) {
        showScanBeam = false;
        if (waving) {
          happy = true;
          eyeOx = 0;
          eyeOy = 0;
        } else {
          happy = false;
          eyeSx = 1;
          eyeSy = 1;
          eyeRz = 0;
          eyeOx = 0;
          eyeOy = 0;
          headPan = 0;
          headNod = expression === 'blocked' ? 0.08 : 0;
          headTiltZ = expression === 'blocked' ? 0.16 : expression === 'thinking' ? 0.12 : 0;
          browVisible = expression === 'blocked' || expression === 'thinking';
        }
      }

      // Now and then an idle robot glances at its nearest neighbour.
      if (!quiet && neighbour && expression === 'idle' && folded < 0.5 && pointerNear === 0 && t > glanceAt) {
        glanceUntil = t + 1.3;
        glanceAt = t + 7 + Math.random() * 7;
      }
      const glancing = !quiet && t < glanceUntil && expression === 'idle' && !dragState.active;
      if (glancing) eyeOx += neighbour * 0.035;

      visorScanBeam.visible = showScanBeam && !quiet;
      if (showScanBeam) {
        visorScanBeam.position.y = -0.02 + Math.sin(t * 4.8) * 0.14;
        scanBeamMat.opacity = 0.12 + Math.abs(Math.cos(t * 4.8)) * 0.1;
      }

      if (t > blinkAt) {
        blinkUntil = t + 0.11;
        blinkAt = t + 2.7 + Math.random() * 2.6;
      }
      const blinking = !quiet && t < blinkUntil && !happy && !dragState.active;

      eyes.forEach((eye) => {
        const isBlocked = expression === 'blocked' && !dragState.active && !waving;
        const asymSy = isBlocked ? (eye.side < 0 ? 1.18 : 0.46) : 1;
        const focused = expression === 'coding' || expression === 'terminal';
        const rz = focused && !dragState.active ? -eye.side * eyeRz : isBlocked ? eye.side * 0.14 : eyeRz;

        eye.bar.visible = !happy;
        eye.glint.visible = !happy && !blinking;
        eye.arc.visible = happy;

        eye.browShutter.visible = browVisible && !happy;
        if (eye.browShutter.visible) {
          const bTargetY = isBlocked ? (eye.side < 0 ? 0.105 : 0.052) : browY;
          const bTargetRz =
            expression === 'refining' || expression === 'reading'
              ? eye.side < 0
                ? -0.18
                : 0.08
              : isBlocked
              ? eye.side * 0.18
              : -eye.side * browRz;
          eye.browShutter.position.y = lerp(eye.browShutter.position.y, bTargetY, k);
          eye.browShutter.rotation.z = lerp(eye.browShutter.rotation.z, bTargetRz, k);
        }

        eye.group.scale.x = lerp(eye.group.scale.x, eyeSx * eyeBoost, k);
        eye.group.scale.y = lerp(
          eye.group.scale.y,
          (blinking ? 0.07 : eyeSy * asymSy * (1 - 0.8 * folded)) * eyeBoost,
          Math.min(1, k * 2.4)
        );
        eye.group.rotation.z = lerp(eye.group.rotation.z, rz, k);
        eye.group.position.x = lerp(eye.group.position.x, eye.side * 0.16 + eyeOx, k);
        eye.group.position.y = lerp(eye.group.position.y, -0.02 + eyeOy, k);
      });

      // --- 3. Head Tracking & Torso Twist ----------------------------------
      const idleLook =
        !quiet && !usingGaze && expression === 'idle' && !dragState.active ? Math.sin(t * 0.45) * 0.08 : usingGaze ? 0 : headPan;
      const glanceYaw = glancing ? neighbour * 0.38 : 0;
      head.rotation.y = lerp(head.rotation.y, usingGaze ? gazeYaw : look.x * 0.42 + idleLook + glanceYaw, k);
      head.rotation.x = lerp(head.rotation.x, (usingGaze ? gazePitch : look.y * 0.24 + headNod) + folded * 0.35, k);
      head.rotation.z = lerp(head.rotation.z, headTiltZ, k);
      torso.rotation.y = lerp(
        torso.rotation.y,
        usingGaze ? gazeYaw * 0.28 : expression === 'scanning' ? Math.sin(t * 1.6) * 0.05 : look.x * 0.12,
        k
      );

      const lamp = dragState.active ? ACCENT_LAMP : lampForStatus({ status: runStatus, state, action: actionName });
      const statusColor = lamp.color === 'accent' ? accent : lampColors[lamp.color];
      statusMat.color.copy(statusColor);
      statusMat.emissive.copy(statusColor);
      statusSpriteMat.color.copy(statusColor);
      race.material = lamp.ring ? statusMat : brassMat;
      statusMat.emissiveIntensity = quiet || lamp.color !== 'accent' ? 1.08 : 1.16;
      let signal = 0;
      if (!quiet && lamp.pulse === 'breathe') signal = (Math.sin(t * 2.4) * 0.5 + 0.5) * 0.7;
      else if (!quiet && lamp.pulse === 'double') {
        const beat = t % 1.4;
        signal = beat < 0.12 || (beat > 0.26 && beat < 0.38) ? 1.2 : 0;
      }
      const pulse = quiet ? 0 : Math.max(0, 1 - (t - pulseAt) / 0.6);
      statusMat.emissiveIntensity += pulse * 1.6 + signal;
      coreHalo.scale.setScalar(0.18 * (1 + pulse * 1.4 + signal * 0.5));
      statusSpriteMat.opacity = 0.16 + pulse * 0.4 + signal * 0.2;
      accentMat.emissiveIntensity = !quiet && expression === 'replying' ? 1.15 + Math.sin(t * 4) * 0.12 : 1.15;

      // Role prop follows the pose. Arm joints were already sprung above.
      holoKeyDeck.visible = pose.showKeyDeck && !waving && !dragState.active;
      // A busy pose holsters the prop at a smaller size instead of hiding the role.
      const holster = pose.showProp ? null : HOLSTER_SPOTS[pose.holster];
      propHolder.visible = pose.showProp || Boolean(holster);
      propHolder.position.x = lerp(propHolder.position.x, holster ? holster.x : pose.propX, k);
      propHolder.position.y = lerp(propHolder.position.y, holster ? holster.y : pose.propY, k);
      propHolder.position.z = lerp(propHolder.position.z, holster ? holster.z : pose.propZ, k);
      propHolder.scale.setScalar(lerp(propHolder.scale.x, holster ? holsterScale : 1, k));
      // The bike inside the cube is unreadable at holster size and costs about a dozen draw calls.
      if (bikeSpinner) bikeSpinner.visible = !holster;
      if (quiet) {
        propHolder.rotation.x = 0;
        if (bikeSpinner) bikeSpinner.rotation.y = 0.35;
      } else if (bikeSpinner) {
        propHolder.rotation.y = Math.sin(t * 0.45) * 0.2;
        bikeSpinner.rotation.y = Math.sin(t * 0.7) * 0.28;
      } else {
        const propSpin = state === 'idle' ? 0.35 : 0.9;
        propHolder.rotation.y += propSpin * stepDt;
      }
      if (!quiet) propHolder.rotation.x = Math.sin(t * 1.2) * 0.06 * motionAmp;
    },
    dispose() {
      motionQuery?.removeEventListener?.('change', onMotionChange);
      disposables.forEach((d) => d.dispose && d.dispose());
      propDisposables.forEach((d) => d.dispose && d.dispose());
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Frameless Transparent WebGL Stage (Directly on the Page)
// ---------------------------------------------------------------------------

export async function createRobotStage(canvas, options = {}) {
  const THREE = await loadThree();
  if (!THREE) return createFallbackStage(canvas, options);
  try {
    return await createWebglStage(THREE, canvas, options);
  } catch {
    return createFallbackStage(canvas, options);
  }
}

async function createWebglStage(THREE, canvas, options) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  camera.position.set(0, 1.06, 5.35);
  camera.lookAt(0, 1.04, 0);

  const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.42);
  const key = new THREE.DirectionalLight(0xfff8ef, 2.25);
  key.position.set(3.2, 5.4, 4);
  const fill = new THREE.DirectionalLight(0xdbe4ff, 0.4);
  fill.position.set(-3.6, 2.1, 3.4);
  const rim = new THREE.DirectionalLight(0xf0c27a, 0.7);
  rim.position.set(-0.8, 3.4, -4.2);
  scene.add(hemi, key, fill, rim);

  const contactTex = createContactTexture(THREE);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.7),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.4 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.24;

  let theme = options.theme === 'light' ? 'light' : 'dark';
  let accent = options.accent;
  let prop = options.prop;
  let activityState = 'idle';
  let action = null;
  let actionLabel = '';
  let status = '';
  let foldTarget = 0;
  let neighbour = 0;
  const frozen = Boolean(options.frozen);
  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduceMotion = Boolean(motionQuery && motionQuery.matches);
  let presentation = {
    selected: options.presentation?.selected !== false,
    helper: Boolean(options.presentation?.helper || options.detail === 'simple'),
    quality: options.presentation?.quality,
  };
  let envTarget = null;
  let robot = null;
  let builtDetail = '';
  const pivot = new THREE.Group();
  pivot.add(shadow);
  scene.add(pivot);

  const applyExposure = () => {
    const lightTheme = theme === 'light';
    renderer.toneMappingExposure = lightTheme ? 0.96 : 1.12;
    hemi.intensity = lightTheme ? 0.55 : 0.38;
    key.intensity = lightTheme ? 1.75 : 2.2;
    fill.intensity = lightTheme ? 0.32 : 0.4;
    rim.intensity = lightTheme ? 0.45 : 0.68;
  };

  // The back rim light leans toward the role accent, so each robot carries a faint edge of its colour.
  const rimBase = new THREE.Color(0xf0c27a);
  const rimAccent = new THREE.Color();
  const tintRim = () => {
    rimAccent.set(accent || '#3b82f6');
    rim.color.copy(rimBase).lerp(rimAccent, 0.35);
  };
  tintRim();

  const restingTier = () =>
    selectRenderTier({ ...presentation, visible: true, documentHidden: false, reduceMotion: false, frozen: false });
  const activeTier = () =>
    selectRenderTier({ ...presentation, visible, documentHidden: document.hidden, reduceMotion, frozen });

  function mountRobot(detail) {
    const previousState = robot?.state;
    if (robot) {
      pivot.remove(robot.group);
      robot.dispose();
    }
    robot = createAgentRobotMesh(THREE, { theme, accent, prop, detail });
    if (previousState) robot.setState(previousState);
    robot.setAction(action, actionLabel);
    robot.setStatus(status);
    robot.setFold(foldTarget, { instant: true });
    robot.setNeighbour(neighbour);
    builtDetail = detail;
    pivot.add(robot.group);
  }

  function syncEnvironment(want) {
    if (want && !envTarget) {
      envTarget = createStudioEnvironment(THREE, renderer);
      scene.environment = envTarget?.texture || null;
    } else if (!want && envTarget) {
      scene.environment = null;
      envTarget.dispose();
      envTarget = null;
    }
  }

  let visible = true;
  let looping = false;
  let dirty = true;
  let lastRender = 0;
  const frameSamples = [];
  const timer = new THREE.Timer();
  timer.connect(document);
  let yaw = -0.18;
  let yawVelocity = 0;
  let spinning = false;

  const resize = () => {
    const w = canvas.clientWidth || 204;
    const h = canvas.clientHeight || 216;
    renderer.setPixelRatio(cappedPixelRatio(window.devicePixelRatio, restingTier()));
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
  };

  function renderScene(ts) {
    const started = performance.now();
    if (typeof ts === 'number') timer.update(ts);
    else timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    const elapsed = frozen ? 1.25 : timer.getElapsed();
    if (!spinning) {
      yaw += yawVelocity;
      yawVelocity *= 0.9;
      yaw += (-0.18 - yaw) * 0.03;
    }
    pivot.rotation.y = yaw;
    robot.update(elapsed, frozen || reduceMotion ? 0 : dt, { frozen });
    const lift = Math.max(0, robot.group.position.y - 0.04);
    shadow.scale.setScalar(1 + lift * 1.1);
    shadow.material.opacity = Math.max(0.16, 0.42 - lift * 0.35);
    renderer.render(scene, camera);
    dirty = false;
    frameSamples.push(performance.now() - started);
    if (frameSamples.length > 180) frameSamples.shift();
  }

  const frame = (ts) => {
    const budget = tierBudget(activeTier());
    if (!budget.continuous) {
      renderer.setAnimationLoop(null);
      looping = false;
      return;
    }
    if (budget.fps > 0 && lastRender && ts - lastRender < 1000 / budget.fps - 0.75) return;
    lastRender = ts;
    renderScene(ts);
  };

  function syncLoop() {
    const budget = tierBudget(activeTier());
    if (budget.continuous && visible && !document.hidden) {
      if (!looping) {
        looping = true;
        renderer.setAnimationLoop(frame);
      }
    } else if (looping) {
      looping = false;
      renderer.setAnimationLoop(null);
    }
    if (!budget.continuous && dirty) renderScene();
  }

  function applyTier() {
    applyExposure();
    resize();
    const resting = tierBudget(restingTier());
    const detail = resting.detail === 'simple' ? 'simple' : 'full';
    syncEnvironment(resting.pmrem);
    if (detail !== builtDetail) mountRobot(detail);
    dirty = true;
    syncLoop();
  }

  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { resize(); dirty = true; syncLoop(); }) : null;
  resizeObserver?.observe(canvas);
  const onWindowMove = (event) => {
    if (reduceMotion || frozen || !robot) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    robot.lookAt(
      Math.max(-1, Math.min(1, dx / 420)),
      Math.max(-1, Math.min(1, dy / 420)),
      pointerNearness(Math.hypot(dx, dy), rect.width)
    );
  };
  const onMotion = (event) => {
    reduceMotion = Boolean(event.matches);
    dirty = true;
    applyTier();
  };
  const onVisibility = () => {
    dirty = true;
    syncLoop();
  };
  window.addEventListener('pointermove', onWindowMove, { passive: true });
  motionQuery?.addEventListener?.('change', onMotion);
  document.addEventListener('visibilitychange', onVisibility);
  applyTier();
  if (renderer.compileAsync) {
    try { await renderer.compileAsync(scene, camera); } catch { /* the first frame compiles whatever is left */ }
  }

  const mark = () => {
    dirty = true;
    if (!tierBudget(activeTier()).continuous) renderScene();
  };

  return {
    mode: 'webgl',
    setAgent({
      accent: nextAccent,
      prop: nextProp,
      activityState: nextState,
      action: nextAction,
      actionLabel: nextLabel,
      status: nextStatus,
    } = {}) {
      if (nextStatus !== undefined) {
        status = String(nextStatus || '');
        robot.setStatus(status);
      }
      if (nextAccent && nextAccent !== accent) {
        accent = nextAccent;
        tintRim();
      }
      if (nextProp) prop = nextProp;
      if (nextAccent || nextProp) robot.setRole({ accent: nextAccent, prop: nextProp });
      if (nextState) {
        activityState = nextState;
        robot.setState(nextState);
      }
      action = nextAction;
      actionLabel = nextLabel || '';
      robot.setAction(action, actionLabel);
      mark();
    },
    setTheme(next) {
      theme = next === 'light' ? 'light' : 'dark';
      robot.setTheme(theme);
      applyExposure();
      mark();
    },
    setPresentation(next = {}) {
      const resolved = {
        selected: Boolean(next.selected),
        helper: Boolean(next.helper),
        quality: next.quality,
      };
      if (resolved.selected === presentation.selected && resolved.helper === presentation.helper && resolved.quality === presentation.quality) return;
      presentation = resolved;
      applyTier();
    },
    wave() {
      robot.wave();
      mark();
    },
    setFold(target, { instant = false } = {}) {
      const next = Math.max(0, Math.min(1, Number(target) || 0));
      if (next === foldTarget && !instant) return;
      foldTarget = next;
      robot.setFold(foldTarget, { instant });
      mark();
    },
    setNeighbour(direction) {
      neighbour = Math.sign(Number(direction) || 0);
      robot.setNeighbour(neighbour);
    },
    /** Click response: stamps the packet during a ritual so the work is not interrupted, otherwise waves. */
    acknowledge() {
      if (robot.ritual) robot.stamp();
      else robot.wave();
      mark();
    },
    spinBy(dx) {
      spinning = true;
      yaw += dx * 0.015;
      yawVelocity = dx * 0.015;
      mark();
    },
    endSpin() {
      spinning = false;
      mark();
    },
    setDragMotion(motion) {
      robot.setDragMotion(motion);
      mark();
    },
    resize,
    setVisible(next) {
      visible = Boolean(next);
      dirty = true;
      if (visible) resize();
      syncLoop();
    },
    getStats() {
      const sorted = frameSamples.slice().sort((a, b) => a - b);
      const index = sorted.length ? Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1) : 0;
      return {
        mode: 'webgl',
        tier: activeTier(),
        restingTier: restingTier(),
        bloom: false,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        programs: renderer.info.programs?.length || 0,
        frameMsP95: sorted[index] || 0,
        frames: sorted.length,
        fold: Number(robot.fold.toFixed(2)),
      };
    },
    dispose() {
      visible = false;
      renderer.setAnimationLoop(null);
      timer.dispose?.();
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onWindowMove);
      motionQuery?.removeEventListener?.('change', onMotion);
      if (envTarget) {
        scene.environment = null;
        envTarget.dispose();
      }
      shadow.geometry.dispose();
      shadow.material.dispose();
      contactTex.dispose();
      robot?.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Offline 2D Canvas Fallback
// ---------------------------------------------------------------------------

function createFallbackStage(canvas, options) {
  const ctx = canvas.getContext('2d');
  let accent = options.accent || '#38bdf8';
  let state = 'idle';
  let theme = options.theme === 'light' ? 'light' : 'dark';
  let visible = true;
  let rafId = 0;
  let waveUntil = 0;
  let dragMotion = { dragging: false, vx: 0, vy: 0 };
  let activity = 'idle';
  let actionName = null;
  let runStatus = '';
  let fold = 0;
  const hex = (value) => `#${value.toString(16).padStart(6, '0')}`;
  const actionState = {
    reading: 'refining',
    searching: 'scanning',
    editing: 'coding',
    testing: 'reviewing',
    terminal: 'coding',
    consulting: 'scanning',
    delegating: 'scanning',
    thinking: 'refining',
    waiting: 'blocked',
    replying: 'idle',
  };

  const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduceMotion = Boolean(motionQuery && motionQuery.matches);
  const onMotionChange = (event) => {
    reduceMotion = Boolean(event.matches);
  };
  motionQuery?.addEventListener?.('change', onMotionChange);

  const resize = () => {
    const dpr = reduceMotion ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = (canvas.clientWidth || 204) * dpr;
    canvas.height = (canvas.clientHeight || 216) * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const draw = (ts) => {
    rafId = 0;
    if (!visible || document.hidden) return;
    const t = reduceMotion ? 0 : ts / 1000;
    const w = canvas.clientWidth || 204;
    const h = canvas.clientHeight || 216;
    const shell = theme === 'light' ? '#d5dce6' : '#3e4a5c';
    const plate = theme === 'light' ? '#b7c2d0' : '#313c4e';
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h * 0.62);
    if (dragMotion.dragging) ctx.rotate(Math.max(-0.25, Math.min(0.25, -dragMotion.vx * 0.01)));
    const s = Math.min(w, h) / 228;
    ctx.scale(s, s);

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 62, 46, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Same status lamp and fold as the 3D robot: the head sinks, the eyes narrow, the arms tuck.
    const lamp = lampForStatus({ status: runStatus, state: activity, action: actionName });
    const drop = 16 * fold;
    const eyeH = 8 * (1 - 0.8 * fold);

    ctx.fillStyle = plate;
    ctx.beginPath();
    ctx.roundRect(-34, -8, 68, 54, 10);
    ctx.fill();
    ctx.fillStyle = lamp.ring ? hex(PALETTE[lamp.color]) : '#b8883a';
    ctx.beginPath();
    ctx.arc(0, 16, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.roundRect(-40, -74 + drop, 80, 56, 14);
    ctx.fill();
    ctx.fillStyle = '#b8883a';
    ctx.fillRect(-46, -50 + drop, 7, 16);
    ctx.fillRect(39, -50 + drop, 7, 16);
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.roundRect(-28, -60 + drop, 56, 30, 8);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-16, -46 + drop - eyeH / 2, 10, eyeH);
    ctx.fillRect(6, -46 + drop - eyeH / 2, 10, eyeH);

    const waving = performance.now() < waveUntil && fold < FOLD_STOW_AT;
    const tuck = 8 * fold;
    ctx.fillStyle = '#b8883a';
    ctx.fillRect(-50 + tuck, 12 - tuck, 12, 16);
    if (waving) {
      ctx.save();
      ctx.translate(54, -24);
      if (!reduceMotion) ctx.rotate(Math.sin(t * 8) * 0.4);
      ctx.fillRect(-6, -16, 12, 16);
      ctx.restore();
    } else {
      ctx.fillRect(38 - tuck, 12 - tuck, 12, 16);
    }
    ctx.restore();
    if (!reduceMotion && visible && !document.hidden) rafId = requestAnimationFrame(draw);
    else rafId = 0;
  };
  const start = () => {
    if (rafId || !visible) return;
    rafId = requestAnimationFrame(draw);
  };
  if (reduceMotion) draw(0);
  else start();

  return {
    mode: '2d',
    setAgent({ accent: nextAccent, activityState, action, status } = {}) {
      if (nextAccent) accent = nextAccent;
      if (action && actionState[action]) state = actionState[action];
      else if (activityState) state = activityState;
      if (activityState) activity = activityState;
      actionName = action || null;
      if (status !== undefined) runStatus = String(status || '');
      if (reduceMotion) draw(0);
    },
    setTheme(next) {
      theme = next === 'light' ? 'light' : 'dark';
      if (reduceMotion) draw(0);
    },
    setPresentation() {},
    wave() {
      waveUntil = performance.now() + 1600;
      if (reduceMotion) draw(0);
    },
    acknowledge() {
      this.wave();
    },
    setFold(target) {
      fold = Math.max(0, Math.min(1, Number(target) || 0));
      if (reduceMotion) draw(0);
    },
    setNeighbour() {},
    spinBy() {},
    endSpin() {},
    setDragMotion(motion = {}) {
      dragMotion = motion;
      if (reduceMotion) draw(0);
    },
    resize,
    setVisible(next) {
      visible = Boolean(next);
      if (visible) {
        resize();
        if (reduceMotion) draw(0);
        else start();
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    getStats() {
      return { mode: '2d', tier: 'static', bloom: false, calls: 0, triangles: 0, geometries: 0, textures: 0, programs: 0, frameMsP95: 0, frames: 0 };
    },
    dispose() {
      visible = false;
      if (rafId) cancelAnimationFrame(rafId);
      motionQuery?.removeEventListener?.('change', onMotionChange);
    },
  };
}
