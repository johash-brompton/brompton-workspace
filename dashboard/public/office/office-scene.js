// Agent Office scene (DASH-1): renderer, iso camera, lights, theme materials and the building shell
// (floor plate, corridor, room floors, floor name plates, outer walls, glass partitions).

import { FLOOR, CORRIDOR, DOOR_HALF, ROLES } from './office-layout.js';
import { F, fit } from './office-displays.js';
import { PITCH_DEFAULT, TARGET_Y, frustumHalf, viewDir, yawForQuarter, wallStands, platePose } from './office-camera.js';

export const PAL = {
  dark: {
    slab: 0x14171c, slabSide: 0x0e1014, floor: 0x22262d, rug: 0x292e37, corridor: 0x1a1d23, wall: 0x262a31, wallTop: 0x30353e,
    metal: 0x59616e, glass: 0xb4c4ff, glassOpacity: 0.035, furniture: 0x2c3139, furniture2: 0x353b44, top: 0x3d434d,
    fabric: 0x353c4a, screen: 0x0d1014, paper: 0xdfe3ea, wood: 0x4a3f34, exposure: 1.3, env: 0.45, hemi: 0.8, key: 1.9,
    plateText: 'rgba(242,244,247,0.82)', plateMuted: 'rgba(180,186,196,0.55)',
  },
  light: {
    slab: 0xe4e7ec, slabSide: 0xcfd4dc, floor: 0xf7f8fa, rug: 0xeceff3, corridor: 0xeef0f3, wall: 0xf2f3f6, wallTop: 0xdfe3e9,
    metal: 0xb7bdc7, glass: 0x8ea6ff, glassOpacity: 0.04, furniture: 0xe9ecf0, furniture2: 0xdde1e7, top: 0xffffff,
    fabric: 0xd6dbe3, screen: 0x12161c, paper: 0xffffff, wood: 0xd9c4a5, exposure: 1.0, env: 0.55, hemi: 0.9, key: 1.25,
    plateText: 'rgba(18,22,28,0.78)', plateMuted: 'rgba(75,84,98,0.6)',
  },
};

export function createOfficeScene({ THREE, RoundedBoxGeometry, RoomEnvironment, host, rooms, displays, theme = 'dark' }) {
  const ctx = { THREE, RoundedBoxGeometry, rooms, displays, theme };

  // ---------- Renderer, scene, camera ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
  let lastW = 0, lastH = 0;
  function placeCamera() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    if (w !== lastW || h !== lastH) { renderer.setSize(w, h); lastW = w; lastH = h; }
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
  key.position.set(CENTER.x + 14, 26, CENTER.z - 6);
  key.target.position.set(FLOOR.w / 2, 0, FLOOR.d / 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 70 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  const rim = new THREE.DirectionalLight(0xf0c27a, 0.35);
  rim.position.set(CENTER.x - 10, 12, CENTER.z - 14);
  scene.add(hemi, key, key.target, rim);

  // ---------- Materials (one set, recoloured per theme) ----------
  const M = {};
  function applyTheme() {
    const p = PAL[ctx.theme];
    const std = (name, color, rough = 0.7, metal = 0) => {
      if (!M[name]) M[name] = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal });
      M[name].color.setHex(color);
      return M[name];
    };
    std('slab', p.slab, 0.85); std('slabSide', p.slabSide, 0.9); std('floor', p.floor, 0.62); std('rug', p.rug, 0.95); std('corridor', p.corridor, 0.7);
    std('wall', p.wall, 0.9); std('wallTop', p.wallTop, 0.8); std('metal', p.metal, 0.35, 0.6);
    std('furniture', p.furniture, 0.55); std('furniture2', p.furniture2, 0.6); std('top', p.top, 0.4); std('fabric', p.fabric, 0.95);
    std('wood', p.wood, 0.6); std('paper', p.paper, 0.8); std('screen', p.screen, 0.3, 0.2);
    std('brass', 0xb8883a, 0.35, 0.8); std('leaf', 0x3f8f63, 0.7); std('ceramic', ctx.theme === 'dark' ? 0xe9ecf1 : 0xffffff, 0.3);
    if (!M.glass) M.glass = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.15, metalness: 0, envMapIntensity: 0.15, depthWrite: false, side: THREE.DoubleSide });
    M.glass.color.setHex(p.glass); M.glass.opacity = p.glassOpacity;
    if (!M.window) M.window = new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.1, clearcoat: 1, depthWrite: false });
    M.window.color.setHex(ctx.theme === 'dark' ? 0x2a3a5c : 0xcfdcf0); M.window.opacity = ctx.theme === 'dark' ? 0.55 : 0.85;
    renderer.toneMappingExposure = p.exposure;
    scene.environmentIntensity = p.env;
    hemi.intensity = p.hemi; key.intensity = p.key;
    hemi.groundColor.setHex(ctx.theme === 'dark' ? 0x1b2330 : 0xcfd4dc);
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
    return add(new THREE.Mesh(g, mat), x, y + h / 2, z, opts);
  }
  const cyl = (rt, rb, h, mat, x, y, z, seg = 24, opts) => add(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat), x, y + h / 2, z, opts);
  function screenMesh(w, h, tex, x, y, z, rotY = 0, frame = M.screen, parent = world) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; parent.add(g);
    rbox(w + 0.08, h + 0.08, 0.06, frame, 0, -(h + 0.08) / 2, 0, 0.03, { parent: g });
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), 0, 0, 0.032, { parent: g, cast: false });
    return g;
  }

  Object.assign(ctx, {
    renderer, scene, camera, view, CENTER, CAMERA_YAW: yaw0,
    M, glow, world, add, rbox, cyl, screenMesh, placeCamera,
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
    r.lamp = new THREE.PointLight(0xfff1dc, 5, 9, 1.6);
    r.lamp.position.set(r.cx, 3.2, r.cz);
    world.add(r.lamp);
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
  const wallBack = outerWall({ x: 0, z: -1 }, (p) => p.z < 0.45);
  rbox(FW + 0.6, WH, T, M.wall, FW / 2, 0, -T / 2, 0.03, { parent: wallBack.group });
  for (let x = 1.2; x < FW - 1; x += 3) win(wallBack, x + 1.1, 0.005, 0);
  const wallLeft = outerWall({ x: -1, z: 0 }, (p) => p.x < 0.45);
  rbox(T, WH, FD + 0.6, M.wall, -T / 2, 0, FD / 2, 0.03, { parent: wallLeft.group });
  for (let z = 1.2; z < FD - 1; z += 3) win(wallLeft, 0.005, z + 1.1, Math.PI / 2);
  const wallFront = outerWall({ x: 0, z: 1 }, (p) => p.z > FD - 0.45);
  rbox(FW + 0.3, WH, T, M.wall, FW / 2 + 0.15, 0, FD + T / 2, 0.03, { parent: wallFront.group });
  for (let x = 1.2; x < FW - 1; x += 3) win(wallFront, x + 1.1, FD - 0.005, Math.PI);
  const wallRight = outerWall({ x: 1, z: 0 }, (p) => p.x > FW - 0.45);
  rbox(T, WH, FD + 0.3, M.wall, FW + T / 2, 0, FD / 2 + 0.15, 0.03, { parent: wallRight.group });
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
      add(new THREE.Mesh(new THREE.BoxGeometry(sx, 0.1, sz), M.metal), px, 0.05, pz);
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
