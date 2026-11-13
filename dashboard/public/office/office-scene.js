// Agent Office scene (DASH-1): renderer, iso camera, lights, theme materials and the building shell
// (floor plate, corridor, room floors, floor name plates, outer walls, glass partitions).
// Phase 3: textured PBR surfaces (office-materials.js), a ceiling light panel per room, a low sun through
// the back-left windows, contact shadows, window light and screen spill on the floor.

import { FLOOR, CORRIDOR, DOOR_HALF, ROLES } from './office-layout.js';
import { F, fit } from './office-displays.js';
import { PITCH_DEFAULT, TARGET_Y, frustumHalf, viewDir, yawForQuarter, wallStands, platePose } from './office-camera.js';
import { frostedBandTexture, softRectTexture } from './office-materials.js';
import { OFFICE_RENDER, tuneLightsChunk } from './office-quality.js';

// Textured surfaces read darker than flat ones, so these bases are tuned for the Phase 3 maps.
export const PAL = {
  dark: {
    slab: 0x111317, slabSide: 0x0e1014, floor: 0x1e2127, rug: 0x292e37, corridor: 0x17191e, wall: 0x262a31, wallTop: 0x30353e,
    metal: 0x8a929e, glass: 0xb4c4ff, glassOpacity: 0.22, furniture: 0x2c3139, furniture2: 0x353b44, top: 0x5d4b3a,
    fabric: 0x353c4a, screen: 0x0d1014, paper: 0xdfe3ea, wood: 0x5a4636, anodised: 0x2b3038, rubber: 0x1a1d22, leather: 0x4a3328,
    exposure: 1.2, env: 0.45, hemi: 0.5, key: 2.0, panel: 2.4, panelActive: 6, bg: 0x0f1216,
    window: 0x2a3a5c, windowOpacity: 0.55, windowGlow: 0x24324f, pool: 0.16, spill: 0.22, contact: 0.5, contactSoft: 0.28,
    plateText: 'rgba(242,244,247,0.82)', plateMuted: 'rgba(180,186,196,0.55)',
  },
  light: {
    slab: 0xe4e7ec, slabSide: 0xcfd4dc, floor: 0xe2e4e8, rug: 0xeceff3, corridor: 0xd8dbe0, wall: 0xe9ebef, wallTop: 0xdfe3e9,
    metal: 0xc0c6cf, glass: 0x8ea6ff, glassOpacity: 0.28, furniture: 0xe9ecf0, furniture2: 0xdde1e7, top: 0xd9c6aa,
    fabric: 0xd6dbe3, screen: 0x12161c, paper: 0xffffff, wood: 0xc4a47c, anodised: 0x454c57, rubber: 0x2a2e35, leather: 0x8c6a52,
    exposure: 0.82, env: 0.45, hemi: 0.55, key: 1.5, panel: 0.9, panelActive: 2.6, bg: 0xeef0f3,
    window: 0xcfdcf0, windowOpacity: 0.85, windowGlow: 0x9fb6dc, pool: 0.28, spill: 0.1, contact: 0.3, contactSoft: 0.16,
    plateText: 'rgba(18,22,28,0.78)', plateMuted: 'rgba(75,84,98,0.6)',
  },
};

// The sun comes in low through the back-left windows, so shadows run long toward the default view.
export const SUN = { pos: { x: -4, y: 20, z: -6 }, target: { x: 12, y: 0, z: 8 } };

/**
 * The Office's light culling (office-quality.js `tuneLightsChunk`), applied per material through
 * onBeforeCompile so three's shared shader chunks, and the other dashboard views, stay untouched.
 * `tune(root)` walks an object tree once; call it again for anything added later (a new Brommie or
 * prop). A material it misses renders exactly as before, only slower. Glass is marked
 * `userData.noPanelLight` and skips the room panels. Returns a no-op when the chunk is not recognised.
 */
export function createLightTuning(THREE) {
  const lit = tuneLightsChunk(THREE.ShaderChunk.lights_fragment_begin);
  const glass = tuneLightsChunk(THREE.ShaderChunk.lights_fragment_begin, { panels: false });
  if (!lit || !glass) { console.warn('[office] light culling off: unrecognised three lights chunk'); return () => {}; }
  const stock = THREE.Material.prototype.onBeforeCompile;
  const tuneMaterial = (m) => {
    const lighted = m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial);
    if (!lighted || m.userData.officeLights) return;
    if (m.onBeforeCompile !== stock) return; // someone else's hook: leave it alone
    const body = m.userData.noPanelLight ? glass : lit, key = m.userData.noPanelLight ? 'office-lights-glass' : 'office-lights';
    m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', body); };
    m.customProgramCacheKey = () => key;
    m.userData.officeLights = true;
    m.needsUpdate = true;
  };
  return (root) => root.traverse((o) => {
    if (!o.material) return;
    if (Array.isArray(o.material)) o.material.forEach(tuneMaterial); else tuneMaterial(o.material);
  });
}

export function createOfficeScene({ THREE, RoundedBoxGeometry, RoomEnvironment, host, rooms, displays, lib, theme = 'dark' }) {
  const ctx = { THREE, RoundedBoxGeometry, rooms, displays, theme };

  // ---------- Renderer, scene, camera ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(OFFICE_RENDER.pixelRatio); // 1x with the canvas's own MSAA: smoothness first (D7)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // r186 removed PCFSoftShadowMap; PCF is soft via radius
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  // The camera orbits `view.target` at `view.yaw` / `view.pitch`; office-controls.js moves the goals and eases.
  const CENTER = new THREE.Vector3(FLOOR.w / 2, TARGET_Y, FLOOR.d / 2);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const yaw0 = yawForQuarter(0);
  const view = {
    target: CENTER.clone(), zoom: 1, yaw: yaw0, pitch: PITCH_DEFAULT, quarter: 0,
    goalTarget: CENTER.clone(), goalZoom: 1, goalYaw: yaw0, goalPitch: PITCH_DEFAULT,
    width: 1, height: 1,
  };
  let lastW = 0, lastH = 0, lastDpr = 0;
  function placeCamera() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight), dpr = renderer.getPixelRatio();
    if (w !== lastW || h !== lastH || dpr !== lastDpr) { renderer.setSize(w, h); lastW = w; lastH = h; lastDpr = dpr; ctx.onResize?.(w, h); }
    view.width = w; view.height = h;
    const { halfW, halfH } = frustumHalf(w, h);
    camera.left = -halfW; camera.right = halfW; camera.top = halfH; camera.bottom = -halfH;
    camera.zoom = view.zoom;
    const d = viewDir(view.yaw, view.pitch);
    camera.position.set(view.target.x + d.x * 60, view.target.y + d.y * 60, view.target.z + d.z * 60);
    camera.lookAt(view.target);
    camera.updateProjectionMatrix();
  }

  const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1b2330, 0.55);
  const key = new THREE.DirectionalLight(0xfff8ef, 1.6);
  key.position.set(SUN.pos.x, SUN.pos.y, SUN.pos.z);
  key.target.position.set(SUN.target.x, SUN.target.y, SUN.target.z);
  key.castShadow = true;
  key.shadow.mapSize.set(OFFICE_RENDER.shadowSize, OFFICE_RENDER.shadowSize);
  Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 70 });
  key.shadow.bias = OFFICE_RENDER.shadowBias; key.shadow.normalBias = 0.02; key.shadow.radius = OFFICE_RENDER.shadowRadius;
  const rim = new THREE.DirectionalLight(0xf0c27a, 0.15);
  rim.position.set(CENTER.x - 10, 12, CENTER.z - 14);
  scene.add(hemi, key, key.target, rim);

  // ---------- Floor decals: contact shadows, window light, screen spill ----------
  const SOFT_RECT = softRectTexture(THREE, 0.45), SOFT_WIDE = softRectTexture(THREE, 0.2), SOFT_WINDOW = softRectTexture(THREE, 0.72);
  const FROSTED = frostedBandTexture(THREE);
  const decals = { pool: [], spill: [] };
  // Contact shadows share two materials and are marked mergeable, so they bake into a few meshes.
  const contactMat = new THREE.MeshBasicMaterial({ map: SOFT_RECT, color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false });
  const contactSoft = new THREE.MeshBasicMaterial({ map: SOFT_WIDE, color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
  contactMat.userData.mergeable = contactSoft.userData.mergeable = true;

  // ---------- Materials (one set, recoloured per theme; maps shared by both themes) ----------
  const M = {};
  function applyTheme() {
    const p = PAL[ctx.theme];
    const std = (name, color, rough = 0.7, metal = 0) => {
      if (!M[name]) { M[name] = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal }); if (lib?.kinds[name]) lib.apply(M[name], name); }
      M[name].color.setHex(color);
      return M[name];
    };
    std('slab', p.slab, 0.85); std('slabSide', p.slabSide, 0.9); std('floor', p.floor, 0.62); std('rug', p.rug, 0.95); std('corridor', p.corridor, 0.7);
    std('wall', p.wall, 0.9); std('wallTop', p.wallTop, 0.8); std('metal', p.metal, 0.35, 0.6);
    std('furniture', p.furniture, 0.55); std('furniture2', p.furniture2, 0.6); std('top', p.top, 0.4); std('fabric', p.fabric, 0.95);
    std('wood', p.wood, 0.6); std('paper', p.paper, 0.8); std('screen', p.screen, 0.3, 0.2);
    std('anodised', p.anodised, 0.4, 0.6); std('rubber', p.rubber, 0.9); std('leather', p.leather, 0.6);
    std('brass', 0xb8883a, 0.35, 0.8); std('leaf', 0x3f8f63, 0.7); std('ceramic', ctx.theme === 'dark' ? 0xe9ecf1 : 0xffffff, 0.3);
    // Glass partitions: clear, with a frosted band at eye height.
    if (!M.glass) {
      M.glass = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.4, metalness: 0, envMapIntensity: 0.15, depthWrite: false, side: THREE.DoubleSide, alphaMap: FROSTED });
      M.glass.userData.mergeable = true; // faint, depth-write off: merged panes look the same as separate ones
      M.glass.userData.noPanelLight = true; // createLightTuning: the faint panes skip the room panels
    }
    M.glass.color.setHex(p.glass); M.glass.opacity = p.glassOpacity;
    // Windows glow faintly with daylight.
    if (!M.window) M.window = new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.1, clearcoat: 1, depthWrite: false, emissiveIntensity: 0.25 });
    M.window.color.setHex(p.window); M.window.opacity = p.windowOpacity; M.window.emissive.setHex(p.windowGlow);
    renderer.toneMappingExposure = p.exposure;
    scene.environmentIntensity = p.env;
    hemi.intensity = p.hemi; key.intensity = p.key;
    hemi.groundColor.setHex(ctx.theme === 'dark' ? 0x1b2330 : 0xcfd4dc);
    // An opaque background in the theme's stage colour.
    scene.background = new THREE.Color(p.bg);
    contactMat.opacity = p.contact; contactSoft.opacity = p.contactSoft;
    for (const m of decals.pool) m.material.opacity = p.pool;
    for (const m of decals.spill) m.material.opacity = p.spill * m.userData.strength;
  }
  applyTheme();
  const glow = (hex, intensity = 1.4) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: intensity, roughness: 0.4 });

  // ---------- Geometry helpers ----------
  const world = new THREE.Group();
  scene.add(world);
  function add(mesh, x, y, z, { cast = true, receive = true, parent = world } = {}) {
    mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = receive; parent.add(mesh); return mesh;
  }
  function rbox(w, h, d, mat, x, y, z, r = 0.04, opts) {
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
    const m = add(new THREE.Mesh(g, mat), x, y + h / 2, z, opts);
    // Anything standing on the floor gets a soft contact shadow, except the long walls and the rugs.
    if (y === 0 && h > 0.05 && w < 3 && d < 3 && opts?.cast !== false) contact(w, d, x, z, opts?.parent || world);
    return m;
  }
  function contact(w, d, x, z, parent = world, soft = false) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.28, d + 0.28), soft ? contactSoft : contactMat);
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.036, z); m.renderOrder = 1;
    parent.add(m);
    return m;
  }
  // A screen's light on the floor in front of it.
  function spill(color, w, d, x, z, strength = 1) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: displays.radial, color, transparent: true, opacity: PAL[ctx.theme].spill * strength, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.038, z); m.userData.strength = strength;
    world.add(m); decals.spill.push(m);
    return m;
  }
  // A window's light on the floor: its four corners projected along the sun direction.
  const sunDir = new THREE.Vector3(SUN.target.x - SUN.pos.x, SUN.target.y - SUN.pos.y, SUN.target.z - SUN.pos.z);
  function windowPool(corners) {
    const pts = corners.map(([x, y, z]) => { const t = (y - 0.034) / -sunDir.y; return [x + sunDir.x * t, 0.034, z + sunDir.z * t]; });
    if (pts.some(([x, , z]) => x > FLOOR.w - 0.2 || z > FLOOR.d - 0.2)) return; // light that would land outside the floor
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    const m = new THREE.Mesh(g, poolMat);
    world.add(m); decals.pool.push(m);
  }
  const poolMat = new THREE.MeshBasicMaterial({ map: SOFT_WINDOW, color: 0xfff0d8, transparent: true, opacity: PAL[ctx.theme].pool, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  poolMat.userData.mergeable = true; // every pool shares it, so they bake into one draw
  const cyl = (rt, rb, h, mat, x, y, z, seg = 24, opts) => add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat), x, y + h / 2, z, opts);
  function screenMesh(w, h, tex, x, y, z, rotY = 0, frame = M.screen, parent = world) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; parent.add(g);
    rbox(w + 0.08, h + 0.08, 0.06, frame, 0, -(h + 0.08) / 2, 0, 0.03, { parent: g });
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), 0, 0, 0.032, { parent: g, cast: false });
    return g;
  }

  Object.assign(ctx, {
    renderer, scene, camera, view, CENTER, CAMERA_YAW: yaw0, key,
    M, glow, world, add, rbox, cyl, screenMesh, placeCamera, contact, spill, windowPool, decals,
    setTheme(t) { ctx.theme = t === 'light' ? 'light' : 'dark'; applyTheme(); displays.redrawAll(); },
    // Turn the floor name plates so they read upright from this quarter.
    setQuarter(q) {
      for (const r of Object.values(rooms)) {
        if (!r.plate) continue;
        const p = platePose(r, r.plate.base, r.plate.W, r.plate.H, q);
        r.plate.pivot.position.set(p.x, 0.026, p.z);
        r.plate.pivot.rotation.y = p.rotY;
      }
    },
    // Lower the outer walls that face the camera (and anything hung on them), raise the others.
    updateWalls(dt, reduced = false) {
      for (const wall of ctx.walls) {
        const goal = wallStands(wall.normal, view.yaw) ? 1 : 0;
        wall.lift = reduced ? goal : wall.lift + (goal - wall.lift) * (1 - Math.exp(-8 * dt));
        wall.group.scale.y = 0.05 + 0.95 * wall.lift;
        const shown = wall.lift > 0.4;
        for (const m of wall.windows) m.visible = shown;
        for (const m of wall.mounts) m.visible = shown;
      }
    },
    // After the rooms are built: anything hung high on an outer wall hides with that wall.
    collectWallMounts() {
      for (const obj of world.children) {
        if (obj.position.y < 1.4 || ctx.walls.some((w) => w.group === obj)) continue;
        for (const wall of ctx.walls) if (wall.near(obj.position)) { wall.mounts.push(obj); break; }
      }
    },
  });

  buildShell(ctx);
  return ctx;
}

function buildShell(ctx) {
  const { THREE, M, add, rbox, glow, world, rooms, displays } = ctx;
  const { w: FW, d: FD } = FLOOR;

  // Slab, corridor, room floors
  add(new THREE.Mesh(new ctx.RoundedBoxGeometry(FW + 0.8, 0.6, FD + 0.8, 2, 0.12), M.slab), FW / 2, -0.3, FD / 2, { cast: false });
  add(new THREE.Mesh(new THREE.BoxGeometry(FW, 0.02, CORRIDOR.z1 - CORRIDOR.z0), M.corridor), FW / 2, 0.005, CORRIDOR.z, { cast: false });
  ctx.roomFloors = [];
  for (const r of Object.values(rooms)) {
    r.floorMesh = add(new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0 - 0.12, 0.02, r.z1 - r.z0 - 0.12), M.floor), r.cx, 0.01, r.cz, { cast: false });
    r.floorMesh.userData.room = r;
    ctx.roomFloors.push(r.floorMesh);
    r.strip = add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.02, 0.06), glow(ROLES[r.role].accent, 0.4)), r.doorX, 0.03, r.doorZ + (r.door === 'back' ? -0.12 : 0.12), { cast: false });
    r.heat = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: displays.radial, color: ROLES[r.role].accent, transparent: true, opacity: 0, depthWrite: false }));
    r.heat.rotation.x = -Math.PI / 2;
    add(r.heat, r.cx, 0.03, r.cz, { cast: false, receive: false });
    // A ceiling light panel over each room. It brightens while an agent works there (office-view.js).
    r.panel = new THREE.RectAreaLight(0xfff3e4, PAL[ctx.theme].panel, (r.x1 - r.x0) * 0.55, (r.z1 - r.z0) * 0.55);
    r.panel.position.set(r.cx, 3.35, r.cz);
    r.panel.lookAt(r.cx, 0, r.cz);
    world.add(r.panel);
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(FW - 1, 0.012, 0.04), glow(0x2f5bd8, 0.5)), FW / 2, 0.02, CORRIDOR.z, { cast: false });

  // Floor name plates: the room's name set into its floor, just inside the door, so nothing floats over the view.
  for (const r of Object.values(rooms)) {
    const W = r.id === 'lounge' ? 3.2 : 3.6, H = r.id === 'lounge' ? 0.8 : 0.9;
    const tex = displays.display(W, H, 300, (g, w, h) => {
      const p = PAL[ctx.theme];
      g.fillStyle = ROLES[r.role].accent; g.beginPath(); g.arc(h * 0.17, h * 0.36, h * 0.07, 0, Math.PI * 2); g.fill();
      let size = Math.round(h * 0.34);
      g.letterSpacing = `${Math.round(h * 0.04)}px`; g.font = F(600, size);
      while (g.measureText(r.name.toUpperCase()).width > w - h * 0.45 && size > 10) { size -= 2; g.font = F(600, size); }
      g.fillStyle = p.plateText;
      g.fillText(r.name.toUpperCase(), h * 0.32, h * 0.5);
      g.letterSpacing = '0px'; g.font = F(400, h * 0.17, true); g.fillStyle = p.plateMuted;
      g.fillText(fit(g, r.skills, w - h * 0.45), h * 0.33, h * 0.84);
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    plate.rotation.x = -Math.PI / 2;
    const pivot = new THREE.Group();
    pivot.add(plate);
    let z = r.door === 'back' ? r.z1 - 0.62 : r.z0 + 0.62;
    let x = Math.min(r.x1 - W / 2 - 0.15, Math.max(r.x0 + W / 2 + 0.15, r.door === 'back' ? r.cx : r.x0 + W / 2 + 0.25));
    if (r.id === 'lounge') { x = 21.9; z = r.z1 - 0.5; } // the lounge's corridor side holds the TV, so its name sits by the front glass
    pivot.position.set(x, 0.026, z);
    world.add(pivot);
    r.plate = { pivot, base: { x, z }, W, H };
  }

  // Four outer walls with windows. Each sits in its own group so it can lower when it faces the camera
  // (ctx.updateWalls); from the approved quarter only the back and left walls stand, as in the mockup.
  const WH = 3.4, T = 0.3;
  ctx.walls = [];
  function outerWall(normal, near) {
    const group = new THREE.Group();
    world.add(group);
    const wall = { group, normal, lift: 1, windows: [], mounts: [], near };
    ctx.walls.push(wall);
    return wall;
  }
  const win = (wall, x, z, rotY) => {
    const w = add(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.2), M.window), x, 2.35, z, { cast: false, parent: wall.group });
    w.rotation.y = rotY;
    wall.windows.push(w);
  };
  // The outer walls cast no shadow: the sun comes in through the windows, shown as light on the floor.
  const wallOpts = (wall) => ({ parent: wall.group, cast: false });
  const wallBack = outerWall({ x: 0, z: -1 }, (p) => p.z < 0.45);
  rbox(FW + 0.6, WH, T, M.wall, FW / 2, 0, -T / 2, 0.03, wallOpts(wallBack));
  for (let x = 1.2; x < FW - 1; x += 3) {
    win(wallBack, x + 1.1, 0.005, 0);
    ctx.windowPool([[x, 1.75, 0], [x + 2.2, 1.75, 0], [x + 2.2, 2.95, 0], [x, 2.95, 0]]);
  }
  const wallLeft = outerWall({ x: -1, z: 0 }, (p) => p.x < 0.45);
  rbox(T, WH, FD + 0.6, M.wall, -T / 2, 0, FD / 2, 0.03, wallOpts(wallLeft));
  for (let z = 1.2; z < FD - 1; z += 3) {
    win(wallLeft, 0.005, z + 1.1, Math.PI / 2);
    ctx.windowPool([[0, 1.75, z], [0, 1.75, z + 2.2], [0, 2.95, z + 2.2], [0, 2.95, z]]);
  }
  const wallFront = outerWall({ x: 0, z: 1 }, (p) => p.z > FD - 0.45);
  rbox(FW + 0.3, WH, T, M.wall, FW / 2 + 0.15, 0, FD + T / 2, 0.03, wallOpts(wallFront));
  for (let x = 1.2; x < FW - 1; x += 3) win(wallFront, x + 1.1, FD - 0.005, Math.PI);
  const wallRight = outerWall({ x: 1, z: 0 }, (p) => p.x > FW - 0.45);
  rbox(T, WH, FD + 0.3, M.wall, FW + T / 2, 0, FD / 2 + 0.15, 0.03, wallOpts(wallRight));
  for (let z = 1.2; z < FD - 1; z += 3) win(wallRight, FW - 0.005, z + 1.1, -Math.PI / 2);
  ctx.updateWalls(1, true);

  function partition(x0, z0, x1, z1, door = null, h = 1.35) {
    const alongX = z0 === z1;
    const len = alongX ? x1 - x0 : z1 - z0;
    const segs = door ? [[0, door[0]], [door[1], len]] : [[0, len]];
    for (const [a, b] of segs) {
      if (b - a < 0.05) continue;
      const L = b - a, mid = a + L / 2;
      const px = alongX ? x0 + mid : x0, pz = alongX ? z0 : z0 + mid;
      const sx = alongX ? L : 0.06, sz = alongX ? 0.06 : L;
      add(new THREE.Mesh(new THREE.BoxGeometry(sx, 0.1, sz), M.rubber), px, 0.05, pz); // rubber kick rail
      const g = add(new THREE.Mesh(new THREE.BoxGeometry(sx * (alongX ? 1 : 0.4), h - 0.14, sz * (alongX ? 0.4 : 1)), M.glass), px, 0.1 + (h - 0.14) / 2, pz, { cast: false, receive: false });
      g.renderOrder = 2;
      add(new THREE.Mesh(new THREE.BoxGeometry(sx, 0.035, sz), M.metal), px, h, pz, { cast: false });
      for (const e of [a, b]) add(new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.07), M.metal), alongX ? x0 + e : x0, h / 2, alongX ? z0 : z0 + e);
    }
  }
  const back = Object.values(rooms).filter((r) => r.door === 'back');
  const front = Object.values(rooms).filter((r) => r.door === 'front');
  for (const r of back.slice(1)) partition(r.x0, 0, r.x0, CORRIDOR.z0);
  partition(FW, 0, FW, CORRIDOR.z0, null, 0.55);
  for (const r of back) partition(r.x0, CORRIDOR.z0, r.x1, CORRIDOR.z0, [r.doorX - DOOR_HALF - r.x0, r.doorX + DOOR_HALF - r.x0]);
  for (const r of front) partition(r.x0, CORRIDOR.z1, r.x1, CORRIDOR.z1, [r.doorX - DOOR_HALF - r.x0, r.doorX + DOOR_HALF - r.x0]);
  for (const r of front.slice(1)) partition(r.x0, CORRIDOR.z1, r.x0, FD);
  partition(0, FD, FW, FD, null, 0.55);
  partition(FW, CORRIDOR.z1, FW, FD, null, 0.55);
}
