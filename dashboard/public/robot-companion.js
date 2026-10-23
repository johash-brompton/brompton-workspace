// Brompton Agent Robot — High-polish procedural 3D mech with exact filleted armor geometry,
// collision-free ZYX articulated arms, expressive LED visor eyes, spring-damper drag physics,
// task-specific choreography, and frameless transparent WebGL stage.
//
// Two exports:
//   1. createAgentRobotMesh(THREE, config)  - reusable 3D character factory (shared with Phase 2 Isometric World).
//   2. createRobotStage(canvas, options)    - frameless transparent WebGL stage for the on-page companion.

const THREE_CDN_FALLBACK = 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

const PALETTE = {
  dark: {
    shell: 0x3b4963,      // bright gunmetal blue-slate (catches studio highlights clearly)
    plate: 0x64748b,      // brushed titanium secondary armor plates
    trim: 0x94a3b8,       // machined silver trim
    shellEmissive: 0x0f172a,
  },
  light: {
    shell: 0xe2e8f0,      // pearl ceramic shell
    plate: 0xcbd5e1,      // satin silver secondary armor
    trim: 0x64748b,       // dark slate trim
    shellEmissive: 0x1e293b,
  },
  brass: 0xf59e0b,        // signature Brompton brazed gold-brass
  brassDark: 0xb45309,    // aged bronze inner joints
  obsidian: 0x050811,     // deep glossy visor glass
  amber: 0xf59e0b,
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

function makeSpring(value) {
  return { value, v: 0 };
}

function stepJoint(spring, target, dt, omega = 18) {
  const accel = omega * omega * (target - spring.value) - 2 * omega * spring.v;
  spring.v += accel * dt;
  spring.value += spring.v * dt;
  return spring.value;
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
    showProp: true,
    showKeyDeck: false,
    propX: 0.74,
    propY: 1,
    propZ: 0.52,
    ...partial,
  };
}

const STATE_POSES = {
  idle: (t, amp) =>
    armPose({
      lSX: -0.18 + Math.sin(t * 2) * 0.04 * amp,
      rSX: -0.58 + Math.sin(t * 2.2) * 0.04 * amp,
      propY: 1 + Math.sin(t * 2.6) * 0.045 * amp,
    }),
  celebrating: (t, amp) =>
    armPose({
      lSX: -1.05,
      lSZ: -0.68 - Math.sin(t * 8) * 0.12 * amp,
      lEX: -0.95,
      rSX: -1.05,
      rSZ: 0.68 + Math.sin(t * 8) * 0.12 * amp,
      rEX: -0.95,
      propX: 0,
      propY: 1.65 + Math.sin(t * 5) * 0.06 * amp,
      propZ: 0.68,
    }),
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
      gaze: { x: 0.46, y: 2.25, z: 0.7 },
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
      showProp: false,
    }),
};

let threePromise = null;

/** Loads Three.js once. Resolves to the module, or null when offline. */
export function loadThree() {
  if (!threePromise) {
    threePromise = import('three')
      .catch(() => import(THREE_CDN_FALLBACK))
      .catch(() => null);
  }
  return threePromise;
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
 * Generates a bright procedural studio environment map using PMREMGenerator so
 * metallic armor and brass joints shine brightly without external HDR textures.
 */
function createStudioEnvironment(THREE, renderer) {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x1e293b);

    const lightMat = (hex) => new THREE.MeshBasicMaterial({ color: hex });
    // Top softbox
    const topBox = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lightMat(0xffffff));
    topBox.position.set(0, 7, 0);
    topBox.rotation.x = Math.PI / 2;
    envScene.add(topBox);

    // Front-left warm key panel
    const keyPanel = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), lightMat(0xfffbeb));
    keyPanel.position.set(6, 2, 6);
    keyPanel.lookAt(0, 0, 0);
    envScene.add(keyPanel);

    // Front-right cool cyan fill panel
    const fillPanel = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), lightMat(0x7dd3fc));
    fillPanel.position.set(-6, 1, 5);
    fillPanel.lookAt(0, 0, 0);
    envScene.add(fillPanel);

    // Back rim highlight
    const rimPanel = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), lightMat(0x93c5fd));
    rimPanel.position.set(0, 4, -7);
    rimPanel.lookAt(0, 0, 0);
    envScene.add(rimPanel);

    // Bottom warm bounce
    const floorBox = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lightMat(0x334155));
    floorBox.position.set(0, -6, 0);
    floorBox.rotation.x = -Math.PI / 2;
    envScene.add(floorBox);

    const target = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return target.texture;
  } catch {
    return null;
  }
}

/**
 * Builds a radial soft-glow sprite texture in memory for eyes, chest core, and antenna.
 */
function createGlowTexture(THREE, hexColor = '#38bdf8') {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, hexColor);
  grad.addColorStop(0.65, hexColor + '44');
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

  const p = PALETTE[theme];
  const shellMat = track(
    new THREE.MeshStandardMaterial({
      color: p.shell,
      emissive: p.shellEmissive,
      emissiveIntensity: 0.24,
      metalness: 0.52,
      roughness: 0.25,
    })
  );
  const plateMat = track(
    new THREE.MeshStandardMaterial({
      color: p.plate,
      emissive: p.shellEmissive,
      emissiveIntensity: 0.16,
      metalness: 0.58,
      roughness: 0.22,
    })
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: p.trim,
      metalness: 0.72,
      roughness: 0.2,
    })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: PALETTE.brass,
      emissive: 0x78350f,
      emissiveIntensity: 0.22,
      metalness: 0.82,
      roughness: 0.2,
    })
  );
  const bronzeMat = track(
    new THREE.MeshStandardMaterial({
      color: PALETTE.brassDark,
      metalness: 0.74,
      roughness: 0.3,
    })
  );
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: PALETTE.obsidian,
      metalness: 0.25,
      roughness: 0.05,
    })
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 2.1,
      metalness: 0.1,
      roughness: 0.2,
    })
  );
  const eyeHighlightMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
    })
  );
  const scanBeamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
    })
  );
  const holoMat = track(
    new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.88,
    })
  );
  const ringOuterMat = track(
    new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.48,
    })
  );
  const glowTex = track(createGlowTexture(THREE, accentHex));
  const spriteMat = track(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: accent,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent = group) => {
    track(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // --- Hover Repulsor Base & Concentric Energy Rings -----------------------
  const baseGroup = new THREE.Group();
  baseGroup.position.y = 0.05;
  group.add(baseGroup);

  // Pelvis / lower hip unit
  mesh(createRoundedBoxGeometry(THREE, 0.56, 0.18, 0.4, 0.055, 4), plateMat, 0, 0.28, 0, baseGroup);
  // Machined brass thruster collar
  mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.12, 20), brassMat, 0, 0.16, 0, baseGroup);
  // Thruster nozzle cone
  mesh(new THREE.CylinderGeometry(0.26, 0.16, 0.18, 20), shellMat, 0, 0.04, 0, baseGroup);
  // Glowing plasma thruster core
  const thrusterCore = mesh(new THREE.CylinderGeometry(0.15, 0.08, 0.08, 20), accentMat, 0, -0.04, 0, baseGroup);

  // Counter-rotating hover rings + orbital notches
  const ringInnerGroup = new THREE.Group();
  ringInnerGroup.position.y = -0.14;
  baseGroup.add(ringInnerGroup);
  mesh(new THREE.TorusGeometry(0.52, 0.022, 12, 64), ringMat, 0, 0, 0, ringInnerGroup).rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    mesh(
      new THREE.BoxGeometry(0.08, 0.025, 0.04),
      brassMat,
      Math.cos(a) * 0.52,
      0,
      Math.sin(a) * 0.52,
      ringInnerGroup
    ).rotation.y = -a;
  }

  const ringOuterGroup = new THREE.Group();
  ringOuterGroup.position.y = -0.22;
  baseGroup.add(ringOuterGroup);
  mesh(new THREE.TorusGeometry(0.78, 0.016, 10, 72), ringOuterMat, 0, 0, 0, ringOuterGroup).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    mesh(
      new THREE.SphereGeometry(0.032, 10, 10),
      accentMat,
      Math.cos(a) * 0.78,
      0,
      Math.sin(a) * 0.78,
      ringOuterGroup
    );
  }

  // Soft thruster glow sprite under nozzle
  const thrusterGlow = new THREE.Sprite(spriteMat);
  thrusterGlow.scale.set(1.55, 0.55, 1);
  thrusterGlow.position.set(0, -0.15, 0);
  baseGroup.add(thrusterGlow);

  // --- Torso & Chest Arc Core ----------------------------------------------
  const torso = new THREE.Group();
  torso.position.y = 0.8;
  group.add(torso);

  // Waist spine + hydraulic brass pistons
  mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.24, 16), bronzeMat, 0, -0.34, 0, torso);
  [-1, 1].forEach((s) => {
    mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), brassMat, s * 0.19, -0.33, 0.08, torso);
  });

  // Main sculpted torso block (exact outer dimensions: 0.80 x 0.64 x 0.50)
  mesh(createRoundedBoxGeometry(THREE, 0.8, 0.64, 0.5, 0.11, 5), shellMat, 0, 0, 0, torso);
  // Front layered chest armor breastplate
  mesh(createRoundedBoxGeometry(THREE, 0.66, 0.42, 0.08, 0.035, 4), plateMat, 0, 0.04, 0.24, torso);
  // Upper collar plate
  mesh(createRoundedBoxGeometry(THREE, 0.54, 0.1, 0.42, 0.035, 4), trimMat, 0, 0.33, 0, torso);

  // Central Brompton Arc-Reactor Core Gauge
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.04, 0.29);
  torso.add(coreGroup);
  mesh(new THREE.TorusGeometry(0.15, 0.026, 12, 28), brassMat, 0, 0, 0, coreGroup);
  const coreDisc = mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.03, 24), accentMat, 0, 0, -0.01, coreGroup);
  coreDisc.rotation.x = Math.PI / 2;
  const coreSpinner = new THREE.Group();
  coreGroup.add(coreSpinner);
  for (let i = 0; i < 3; i++) {
    const blade = mesh(new THREE.BoxGeometry(0.2, 0.02, 0.02), brassMat, 0, 0, 0.01, coreSpinner);
    blade.rotation.z = (i * Math.PI) / 3;
  }
  const coreHalo = new THREE.Sprite(spriteMat);
  coreHalo.scale.set(0.54, 0.54, 1);
  coreHalo.position.set(0, 0, 0.03);
  coreGroup.add(coreHalo);

  // Back fold-spine detail (Brompton hinge nod)
  [-1, 1].forEach((s) => {
    mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.48, 10), brassMat, s * 0.17, 0.02, -0.26, torso);
  });

  // Floating holographic keyboard deck in front of chest (visible during 'coding' state)
  const holoKeyDeck = new THREE.Group();
  holoKeyDeck.position.set(0, -0.14, 0.52);
  holoKeyDeck.rotation.x = 0.35;
  holoKeyDeck.visible = false;
  torso.add(holoKeyDeck);
  mesh(createRoundedBoxGeometry(THREE, 0.66, 0.02, 0.26, 0.008, 3), holoMat, 0, 0, 0, holoKeyDeck);
  for (let row = -1; row <= 1; row++) {
    for (let col = -3; col <= 3; col++) {
      mesh(
        new THREE.BoxGeometry(0.065, 0.012, 0.048),
        accentMat,
        col * 0.082,
        0.012,
        row * 0.068,
        holoKeyDeck
      );
    }
  }

  // Neck joint with machined brass folding clamp ring (cleanly visible between torso y=1.12 and head y=1.25)
  mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.18, 20), bronzeMat, 0, 1.19, 0);
  mesh(new THREE.TorusGeometry(0.155, 0.022, 10, 28), brassMat, 0, 1.19, 0).rotation.x = Math.PI / 2;

  // --- Sculpted Head, Recessed Glowing Visor & Expressive Eyes -------------
  const head = new THREE.Group();
  head.position.y = 1.6;
  group.add(head);

  // Main chamfered helmet (exact 1.00 x 0.68 x 0.78, smooth 0.16 corner fillets)
  mesh(createRoundedBoxGeometry(THREE, 1.0, 0.68, 0.78, 0.16, 5), shellMat, 0, 0, 0, head);
  // Top crown armor crest
  mesh(createRoundedBoxGeometry(THREE, 0.66, 0.09, 0.62, 0.035, 4), plateMat, 0, 0.35, -0.02, head);
  // Sculpted brow hood over the visor
  const brow = mesh(createRoundedBoxGeometry(THREE, 0.9, 0.085, 0.16, 0.03, 4), trimMat, 0, 0.23, 0.33, head);
  brow.rotation.x = 0.08;
  // Side cheek armor plates
  [-1, 1].forEach((s) => {
    mesh(createRoundedBoxGeometry(THREE, 0.06, 0.42, 0.5, 0.025, 3), plateMat, s * 0.5, -0.02, 0.02, head);
  });

  // Glowing accent bezel framing the visor
  mesh(createRoundedBoxGeometry(THREE, 0.84, 0.44, 0.05, 0.09, 4), accentMat, 0, -0.02, 0.375, head);
  // Deep glossy obsidian visor glass
  mesh(createRoundedBoxGeometry(THREE, 0.8, 0.4, 0.05, 0.08, 4), glassMat, 0, -0.02, 0.39, head);

  // Visor horizontal laser scan beam (visible during 'scanning' and 'reviewing')
  const visorScanBeam = mesh(new THREE.PlaneGeometry(0.72, 0.022), scanBeamMat, 0, -0.02, 0.426, head);
  visorScanBeam.visible = false;

  // Dual Expressive LED Eyes + Specular Glints + Crescent Arc + Articulated Brow Shutter
  const eyes = [-1, 1].map((side) => {
    const eye = new THREE.Group();
    eye.position.set(side * 0.19, -0.02, 0.42);
    head.add(eye);

    const bar = mesh(createRoundedBoxGeometry(THREE, 0.19, 0.155, 0.018, 0.042, 4), accentMat, 0, 0, 0, eye);
    // Primary + secondary white specular glints so the eyes look alive
    const glint = mesh(new THREE.PlaneGeometry(0.048, 0.034), eyeHighlightMat, side * 0.04, 0.036, 0.012, eye);
    const glintSub = mesh(new THREE.PlaneGeometry(0.02, 0.02), eyeHighlightMat, -side * 0.042, -0.035, 0.012, eye);
    // Happy crescent arc (^ ^)
    const arc = mesh(new THREE.TorusGeometry(0.078, 0.022, 10, 24, Math.PI), accentMat, 0, -0.025, 0.005, eye);
    arc.visible = false;

    // Articulated upper brow bar for sharp emotional expressions
    const browShutter = mesh(
      createRoundedBoxGeometry(THREE, 0.21, 0.032, 0.022, 0.01, 3),
      glassMat,
      0,
      0.092,
      0.008,
      eye
    );

    const eyeGlow = new THREE.Sprite(spriteMat);
    eyeGlow.scale.set(0.42, 0.34, 1);
    eyeGlow.position.set(0, 0, 0.01);
    eye.add(eyeGlow);

    return { group: eye, bar, glint, glintSub, arc, browShutter, eyeGlow, side };
  });

  // Machined Brass Ear-Hubs with Glowing Rings (positioned cleanly outside the 1.00-wide helmet)
  [-1, 1].forEach((s) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(s * 0.54, 0, -0.01);
    head.add(earGroup);

    const cyl = mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.1, 24), brassMat, 0, 0, 0, earGroup);
    cyl.rotation.z = Math.PI / 2;
    const cap = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 20), trimMat, 0, 0, 0, earGroup);
    cap.rotation.z = Math.PI / 2;
    const earRing = mesh(new THREE.TorusGeometry(0.115, 0.015, 10, 28), accentMat, s * 0.055, 0, 0, earGroup);
    earRing.rotation.y = Math.PI / 2;
  });

  // Forehead Sensor Pod & Top Brass Telemetry Antenna
  mesh(createRoundedBoxGeometry(THREE, 0.22, 0.08, 0.15, 0.025, 3), brassMat, 0, 0.37, 0.16, head);
  mesh(new THREE.SphereGeometry(0.034, 14, 14), accentMat, 0, 0.37, 0.24, head);

  mesh(new THREE.CylinderGeometry(0.058, 0.078, 0.08, 16), brassMat, 0, 0.41, -0.04, head);
  mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.24, 12), trimMat, 0, 0.55, -0.04, head);
  const beaconMat = track(
    new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2.4 })
  );
  mesh(new THREE.SphereGeometry(0.06, 16, 16), beaconMat, 0, 0.69, -0.04, head);
  const beaconHalo = new THREE.Sprite(spriteMat);
  beaconHalo.scale.set(0.38, 0.38, 1);
  beaconHalo.position.set(0, 0.69, -0.04);
  head.add(beaconHalo);

  // --- Articulated Multi-Joint Arms (Shoulder -> Elbow -> Forearm -> Hand) --
  // ZYX rotation order guarantees that rotation.z abducts the arm outward away from the helmet
  // before rotation.x lifts the arm forward/upward, eliminating any head/arm self-intersection.
  const makeArticulatedArm = (side) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.rotation.order = 'ZYX';
    shoulderPivot.position.set(side * 0.55, 1.0, 0);
    group.add(shoulderPivot);

    // Shoulder pauldron & brass ball joint
    mesh(createRoundedBoxGeometry(THREE, 0.2, 0.18, 0.24, 0.045, 4), plateMat, side * 0.05, 0.03, 0, shoulderPivot);
    mesh(new THREE.SphereGeometry(0.105, 16, 16), brassMat, 0, 0, 0, shoulderPivot);

    // Upper arm strut
    mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.26, 14), bronzeMat, side * 0.03, -0.17, 0, shoulderPivot);

    // Elbow pivot
    const elbowPivot = new THREE.Group();
    elbowPivot.rotation.order = 'ZYX';
    elbowPivot.position.set(side * 0.04, -0.32, 0);
    shoulderPivot.add(elbowPivot);

    const elbowJoint = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.13, 16), brassMat, 0, 0, 0, elbowPivot);
    elbowJoint.rotation.z = Math.PI / 2;

    // Forearm guard with glowing accent strip
    mesh(createRoundedBoxGeometry(THREE, 0.16, 0.26, 0.18, 0.04, 4), shellMat, 0, -0.16, 0.03, elbowPivot);
    mesh(new THREE.BoxGeometry(0.036, 0.16, 0.02), accentMat, side * 0.075, -0.16, 0.07, elbowPivot);
    // Brass wrist cuff
    mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.055, 14), brassMat, 0, -0.31, 0.03, elbowPivot);

    // Hand + 3 articulated fingers
    const handGroup = new THREE.Group();
    handGroup.rotation.order = 'XYZ';
    handGroup.position.set(0, -0.38, 0.04);
    elbowPivot.add(handGroup);
    mesh(createRoundedBoxGeometry(THREE, 0.13, 0.095, 0.13, 0.028, 3), trimMat, 0, 0, 0, handGroup);
    [-0.038, 0.038].forEach((fx) => {
      mesh(new THREE.BoxGeometry(0.03, 0.085, 0.032), brassMat, fx, -0.075, 0.028, handGroup);
    });
    mesh(new THREE.BoxGeometry(0.03, 0.075, 0.032), brassMat, -side * 0.05, -0.055, -0.02, handGroup);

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
        add(new THREE.TorusGeometry(0.15, 0.014, 8, 28), ringMat, 0, 0.22, 0).rotation.x = Math.PI / 2;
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
          for (let spoke = 0; spoke < 4; spoke += 1) {
            const bar = addBike(new THREE.BoxGeometry(0.004, 0.084, 0.004), brassMat, x, y, 0);
            bar.rotation.z = (spoke * Math.PI) / 4;
          }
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
  mesh(new THREE.PlaneGeometry(0.28, 0.06), labelMat, 0, 0.16, 0.02, docHolo);

  const codeHolo = makeHolo();
  mesh(new THREE.PlaneGeometry(0.42, 0.3), holoMatFor(), 0, 0, 0, codeHolo);
  panelEdges(codeHolo, 0.42, 0.3);
  const codeBars = scanBars(codeHolo, 0.28, 5, 0.2);

  const testsHolo = makeHolo();
  mesh(new THREE.PlaneGeometry(0.32, 0.4), holoMatFor(), 0, 0, 0, testsHolo);
  panelEdges(testsHolo, 0.32, 0.4);
  const testTicks = [-0.1, -0.02, 0.06, 0.14].map((y) =>
    mesh(new THREE.BoxGeometry(0.04, 0.04, 0.012), accentMat, -0.1, y, 0.02, testsHolo)
  );
  const testProgress = mesh(new THREE.BoxGeometry(0.22, 0.018, 0.012), accentMat, 0, -0.16, 0.02, testsHolo);

  const terminalHolo = makeHolo();
  mesh(new THREE.PlaneGeometry(0.4, 0.26), holoMatFor(), 0, 0, 0, terminalHolo);
  panelEdges(terminalHolo, 0.4, 0.26);
  const termBars = scanBars(terminalHolo, 0.26, 3, 0.14);
  const termCursor = mesh(new THREE.BoxGeometry(0.03, 0.04, 0.012), accentMat, 0.1, -0.06, 0.02, terminalHolo);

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
  const amberColor = new THREE.Color(PALETTE.amber);

  // Dedicated front face/chest point light so the robot is always bright
  const accentLight = new THREE.PointLight(accent, 2.2, 5);
  accentLight.position.set(0, 1.2, 1.3);
  group.add(accentLight);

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
  let holoShown = null;
  let holoShownAt = 0;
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
      if (role.accent) {
        accentHex = role.accent;
        accent = new THREE.Color(role.accent);
        [accentMat, holoMat, ringMat, ringOuterMat, beaconMat].forEach((m) => {
          m.color.copy(accent);
          if (m.emissive) m.emissive.copy(accent);
        });
        spriteMat.color.copy(accent);
        accentLight.color.copy(accent);
      }
      if (role.prop && role.prop !== propName) {
        propName = role.prop;
        buildProp(propName);
      } else if (role.accent) {
        buildProp(propName);
      }
    },
    setTheme(next) {
      theme = next === 'light' ? 'light' : 'dark';
      const tp = PALETTE[theme];
      shellMat.color.setHex(tp.shell);
      shellMat.emissive.setHex(tp.shellEmissive);
      plateMat.color.setHex(tp.plate);
      plateMat.emissive.setHex(tp.shellEmissive);
      trimMat.color.setHex(tp.trim);
      const remembered = paintedLabel;
      paintedLabel = '';
      paintDocLabel(remembered || actionLabel || 'Document');
    },
    setAction(name, label) {
      const resolved = ROBOT_ACTIONS.includes(name) ? name : null;
      if (resolved !== actionName) {
        actionName = resolved;
        holoShown = null;
        holoShownAt = now;
      }
      actionLabel = label || '';
      paintDocLabel(actionLabel || 'Document');
    },
    wave() {
      waveStart = now;
      waveUntil = now + 1.85;
    },
    lookAt(x, y) {
      look.x = clamp(x, -1, 1);
      look.y = clamp(y, -1, 1);
    },
    setDragMotion({ dragging = false, vx = 0, vy = 0 } = {}) {
      dragState.active = Boolean(dragging);
      dragState.vx = clamp(vx, -40, 40);
      dragState.vy = clamp(vy, -40, 40);
    },
    update(t, dt) {
      now = t;
      const stepDt = Math.max(0.001, Math.min(dt, 0.05));
      const k = 1 - Math.exp(-stepDt * 11);
      const age = t - stateStart;
      const waving = t < waveUntil;

      // --- 1. Spring-Damper Banking Physics (reacts when dragged across screen) ---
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

      // Hover bob, counter-rotating rings, thruster boost, and core turbine spin
      let jump = 0;
      const bobSpeed = state === 'coding' ? 3.4 : state === 'scanning' ? 2.8 : 2.2;
      const bobAmp = dragState.active ? 0.025 : 0.05;
      group.position.y = 0.06 + Math.sin(t * bobSpeed) * bobAmp;

      const ringSpeedMult = dragState.active ? 2.4 : state === 'idle' ? 1.0 : 1.75;
      ringInnerGroup.rotation.y += stepDt * 1.6 * ringSpeedMult;
      ringOuterGroup.rotation.y -= stepDt * 1.0 * ringSpeedMult;
      coreSpinner.rotation.z -= stepDt * (state === 'coding' ? 6.5 : state === 'idle' ? 1.8 : 3.8);
      coreDisc.material.emissiveIntensity = 1.85 + Math.sin(t * 3.8) * 0.45;

      const thrusterScale = dragState.active ? 2.1 : 1.55 + Math.sin(t * 6) * 0.12;
      thrusterGlow.scale.set(thrusterScale, dragState.active ? 0.78 : 0.55, 1);
      thrusterCore.scale.y = dragState.active ? 1.6 : 1.0;

      if (state === 'celebrating' && age < 1.5) {
        const pAge = age / 1.5;
        group.rotation.y = pAge * Math.PI * 2;
        jump = Math.sin(pAge * Math.PI) * 0.34;
      } else {
        group.rotation.y = lerp(group.rotation.y % (Math.PI * 2), 0, k);
      }
      group.position.y += jump;
      group.rotation.x = bankSpring.rx;
      group.rotation.z = bankSpring.rz;

      // --- Pose: action overrides the activity state. Drag and wave override both. ---
      const motionAmp = reduceMotion ? 0.5 : 1;
      const expression = dragState.active
        ? 'drag'
        : actionName && ACTION_EXPRESSION[actionName]
          ? ACTION_EXPRESSION[actionName]
          : state;
      let pose;
      if (dragState.active) {
        pose = armPose({
          lSX: -0.25,
          lSZ: -0.46 - Math.abs(dragState.vx) * 0.006,
          lEX: -0.55,
          rSX: -0.25,
          rSZ: 0.46 + Math.abs(dragState.vx) * 0.006,
          rEX: -0.55,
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
          showProp: false,
        });
      } else if (actionName && ACTION_POSES[actionName]) {
        pose = ACTION_POSES[actionName](t, motionAmp);
      } else {
        pose = (STATE_POSES[state] || STATE_POSES.idle)(t, motionAmp);
      }

      const jointDt = stepDt;
      leftArm.shoulderPivot.rotation.x = stepJoint(joints.lSX, pose.lSX, jointDt);
      leftArm.shoulderPivot.rotation.z = stepJoint(joints.lSZ, pose.lSZ, jointDt);
      leftArm.elbowPivot.rotation.x = stepJoint(joints.lEX, pose.lEX, jointDt);
      leftArm.handGroup.rotation.x = stepJoint(joints.lHX, pose.lHX, jointDt);
      leftArm.handGroup.rotation.y = stepJoint(joints.lHY, pose.lHY, jointDt);
      leftArm.handGroup.rotation.z = stepJoint(joints.lHZ, pose.lHZ, jointDt);
      rightArm.shoulderPivot.rotation.x = stepJoint(joints.rSX, pose.rSX, jointDt);
      rightArm.shoulderPivot.rotation.z = stepJoint(joints.rSZ, pose.rSZ, jointDt);
      rightArm.elbowPivot.rotation.x = stepJoint(joints.rEX, pose.rEX, jointDt);
      rightArm.elbowPivot.rotation.z = stepJoint(joints.rEZ, pose.rEZ, jointDt);
      rightArm.handGroup.rotation.x = stepJoint(joints.rHX, pose.rHX, jointDt);
      rightArm.handGroup.rotation.y = stepJoint(joints.rHY, pose.rHY, jointDt);
      rightArm.handGroup.rotation.z = stepJoint(joints.rHZ, pose.rHZ, jointDt);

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
      const holoGrow = !pose.hologram || reduceMotion ? 1 : Math.min(1, (t - holoShownAt) / 0.35);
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
        const passed = Math.floor(t * 1.25) % (testTicks.length + 1);
        testTicks.forEach((tick, index) => tick.scale.setScalar(index < passed ? 1 : 0.2));
        testProgress.scale.x = 0.15 + (passed / testTicks.length) * 0.85;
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

      let usingGaze = false;
      let gazeYaw = 0;
      let gazePitch = 0;
      if (!dragState.active && !waving && pose.gaze) {
        if (typeof pose.gaze === 'object') gazePoint.set(pose.gaze.x, pose.gaze.y, pose.gaze.z);
        else if (holos[pose.gaze]) gazePoint.copy(holos[pose.gaze].position);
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
            headPan = Math.sin(t * 1.6) * 0.22;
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

      visorScanBeam.visible = showScanBeam;
      if (showScanBeam) {
        visorScanBeam.position.y = -0.02 + Math.sin(t * 4.8) * 0.14;
        scanBeamMat.opacity = 0.45 + Math.abs(Math.cos(t * 4.8)) * 0.4;
      }

      if (t > blinkAt) {
        blinkUntil = t + 0.11;
        blinkAt = t + 2.7 + Math.random() * 2.6;
      }
      const blinking = t < blinkUntil && !happy && !dragState.active;

      eyes.forEach((eye) => {
        const isBlocked = expression === 'blocked' && !dragState.active && !waving;
        const asymSy = isBlocked ? (eye.side < 0 ? 1.18 : 0.46) : 1;
        const focused = expression === 'coding' || expression === 'terminal';
        const rz = focused && !dragState.active ? -eye.side * eyeRz : isBlocked ? eye.side * 0.14 : eyeRz;

        eye.bar.visible = !happy;
        eye.glint.visible = !happy && !blinking;
        eye.glintSub.visible = !happy && !blinking;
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

        eye.group.scale.x = lerp(eye.group.scale.x, eyeSx, k);
        eye.group.scale.y = lerp(
          eye.group.scale.y,
          blinking ? 0.07 : eyeSy * asymSy,
          Math.min(1, k * 2.4)
        );
        eye.group.rotation.z = lerp(eye.group.rotation.z, rz, k);
        eye.group.position.x = lerp(eye.group.position.x, eye.side * 0.19 + eyeOx, k);
        eye.group.position.y = lerp(eye.group.position.y, -0.02 + eyeOy, k);
      });

      // --- 3. Head Tracking & Torso Twist ----------------------------------
      const idleLook =
        !usingGaze && expression === 'idle' && !dragState.active ? Math.sin(t * 0.55) * 0.15 : usingGaze ? 0 : headPan;
      head.rotation.y = lerp(head.rotation.y, usingGaze ? gazeYaw : look.x * 0.42 + idleLook, k);
      head.rotation.x = lerp(head.rotation.x, usingGaze ? gazePitch : look.y * 0.24 + headNod, k);
      head.rotation.z = lerp(head.rotation.z, headTiltZ, k);
      torso.rotation.y = lerp(
        torso.rotation.y,
        usingGaze ? gazeYaw * 0.28 : expression === 'scanning' ? Math.sin(t * 1.6) * 0.12 : look.x * 0.12,
        k
      );

      // Antenna beacon pulse
      beaconMat.emissiveIntensity =
        state === 'idle' ? 1.8 + Math.sin(t * 2.2) * 0.5 : 2.6 + Math.sin(t * 8) * 1.1;
      const beaconColor = !dragState.active && (expression === 'waiting' || state === 'blocked') ? amberColor : accent;
      beaconMat.color.copy(beaconColor);
      beaconMat.emissive.copy(beaconColor);
      accentMat.emissiveIntensity = expression === 'replying' ? 2.1 + Math.sin(t * 6) * 0.7 : 2.1;

      // Role prop follows the pose. Arm joints were already sprung above.
      holoKeyDeck.visible = pose.showKeyDeck && !waving && !dragState.active;
      propHolder.visible = pose.showProp;
      propHolder.position.x = lerp(propHolder.position.x, pose.propX, k);
      propHolder.position.y = lerp(propHolder.position.y, pose.propY, k);
      propHolder.position.z = lerp(propHolder.position.z, pose.propZ, k);
      if (bikeSpinner) {
        propHolder.rotation.y = Math.sin(t * 0.45) * 0.35;
        bikeSpinner.rotation.y = Math.sin(t * 0.7) * 0.45;
      } else {
        const propSpin = state === 'idle' ? 0.85 : 2.1;
        propHolder.rotation.y += propSpin * stepDt;
      }
      propHolder.rotation.x = Math.sin(t * 1.6) * 0.14 * motionAmp;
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
    return createWebglStage(THREE, canvas, options);
  } catch {
    return createFallbackStage(canvas, options);
  }
}

function createWebglStage(THREE, canvas, options) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0); // 100% transparent background so robot floats on the page
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  const scene = new THREE.Scene();
  const envMap = createStudioEnvironment(THREE, renderer);
  if (envMap) scene.environment = envMap;

  // Framed with generous headroom above the antenna (y=2.29) and below the hover rings (y=-0.17)
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
  camera.position.set(0, 1.06, 5.35);
  camera.lookAt(0, 1.04, 0);

  // Bright studio lighting rig
  scene.add(new THREE.AmbientLight(0xdbeafe, 1.15));
  scene.add(new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.25));

  const key = new THREE.DirectionalLight(0xfff7ed, 2.8);
  key.position.set(3.5, 4.5, 4.5);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x7dd3fc, 1.85);
  fill.position.set(-3.5, 2.0, 3.5);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xfbbf24, 2.0);
  rim.position.set(0, 3.5, -4.0);
  scene.add(rim);

  let theme = options.theme === 'light' ? 'light' : 'dark';
  const robot = createAgentRobotMesh(THREE, {
    theme,
    accent: options.accent,
    prop: options.prop,
  });
  const pivot = new THREE.Group();
  pivot.rotation.y = -0.18; // slight heroic 3/4 angle toward the page content
  pivot.add(robot.group);
  scene.add(pivot);

  let visible = true;
  let rafId = 0;
  let last = performance.now();
  let clock = 0;
  let yaw = -0.18;
  let yawVelocity = 0;
  let spinning = false;

  const resize = () => {
    const w = canvas.clientWidth || 204;
    const h = canvas.clientHeight || 216;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const resizeObserver =
    typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(canvas);
  resize();

  // Track mouse movement across the whole window subtly so the robot feels alive on the page
  const onWindowMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / 420));
    const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / 420));
    robot.lookAt(nx, ny);
  };
  window.addEventListener('pointermove', onWindowMove, { passive: true });

  const frame = (ts) => {
    rafId = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min((ts - last) / 1000, 0.05);
    last = ts;
    clock += dt;
    if (!spinning) {
      yaw += yawVelocity;
      yawVelocity *= 0.9;
      yaw += (-0.18 - yaw) * 0.03; // gently ease back to heroic 3/4 stance
    }
    pivot.rotation.y = yaw;
    robot.update(clock, dt);
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(frame);
  };

  const start = () => {
    if (rafId || !visible) return;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  };
  const onVisibility = () => {
    if (!document.hidden) start();
  };
  document.addEventListener('visibilitychange', onVisibility);

  return {
    mode: 'webgl',
    setAgent({ accent, prop, activityState, action, actionLabel } = {}) {
      if (accent || prop) robot.setRole({ accent, prop });
      if (activityState) robot.setState(activityState);
      robot.setAction(action, actionLabel);
    },
    setTheme(next) {
      theme = next === 'light' ? 'light' : 'dark';
      robot.setTheme(theme);
    },
    wave: () => robot.wave(),
    spinBy(dx) {
      spinning = true;
      yaw += dx * 0.015;
      yawVelocity = dx * 0.015;
    },
    endSpin() {
      spinning = false;
    },
    setDragMotion(motion) {
      robot.setDragMotion(motion);
    },
    resize,
    setVisible(next) {
      visible = Boolean(next);
      if (visible) {
        resize();
        start();
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    dispose() {
      visible = false;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onWindowMove);
      envMap?.dispose?.();
      robot.dispose();
      renderer.dispose();
      // dispose() keeps the WebGL context; browsers cap live contexts at about 16.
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

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = (canvas.clientWidth || 204) * dpr;
    canvas.height = (canvas.clientHeight || 216) * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  const draw = (ts) => {
    rafId = 0;
    if (!visible || document.hidden) return;
    const t = ts / 1000;
    const w = canvas.clientWidth || 204;
    const h = canvas.clientHeight || 216;
    const shell = theme === 'light' ? '#cbd5e1' : '#475569';
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h * 0.62 + Math.sin(t * 2) * 4);
    if (dragMotion.dragging) {
      ctx.rotate(Math.max(-0.25, Math.min(0.25, -dragMotion.vx * 0.01)));
    }
    const s = Math.min(w, h) / 228;
    ctx.scale(s, s);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 56, 48, 11, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.roundRect(-34, -8, 68, 54, 10);
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 18, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shell;
    ctx.beginPath();
    ctx.roundRect(-44, -74, 88, 58, 14);
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-52, -52, 8, 20);
    ctx.fillRect(44, -52, 8, 20);
    ctx.fillStyle = '#050811';
    ctx.beginPath();
    ctx.roundRect(-34, -62, 68, 36, 8);
    ctx.fill();

    ctx.fillStyle = accent;
    const sweep = state === 'refining' || state === 'scanning' ? Math.sin(t * 3) * 6 : 0;
    ctx.fillRect(-22 + sweep, -50, 14, 13);
    ctx.fillRect(8 + sweep, -50, 14, 13);

    const waving = t * 1000 < waveUntil;
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-56, 12, 14, 18);
    if (waving) {
      ctx.save();
      ctx.translate(61, -28);
      ctx.rotate(Math.sin(t * 11) * 0.55);
      ctx.fillRect(-7, -18, 14, 18);
      ctx.restore();
    } else {
      ctx.fillRect(44, 12 + Math.sin(t * 2) * 3, 14, 18);
    }
    ctx.restore();
    rafId = requestAnimationFrame(draw);
  };
  const start = () => {
    if (!rafId && visible) rafId = requestAnimationFrame(draw);
  };
  start();

  return {
    mode: '2d',
    setAgent({ accent: nextAccent, activityState, action } = {}) {
      if (nextAccent) accent = nextAccent;
      if (action && actionState[action]) state = actionState[action];
      else if (activityState) state = activityState;
    },
    setTheme(next) {
      theme = next === 'light' ? 'light' : 'dark';
    },
    wave() {
      waveUntil = performance.now() + 1600;
    },
    spinBy() {},
    endSpin() {},
    setDragMotion(motion = {}) {
      dragMotion = motion;
    },
    resize,
    setVisible(next) {
      visible = Boolean(next);
      if (visible) {
        resize();
        start();
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    dispose() {
      visible = false;
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}
