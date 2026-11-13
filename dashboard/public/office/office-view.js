// Office tab (DASH-1): an isometric office of task rooms with the real Brommie.
// The scene is built the first time the tab opens, renders only while the tab is visible, and follows the
// dashboard's data-theme. Brommie rests in the Lounge; `?officeDemo=1` plays the scripted run from the
// approved mockup until live sessions drive it.

import { ROLES, CORRIDOR, buildRooms, routePoints } from './office-layout.js';
import { buildOfficeData } from './office-data.js';
import {
  OFFICE_TIERS, QUALITY_CHOICES, initialAutoState, autoStep, lowerTier, startTier, parseQualityChoice, tierPixelRatio, percentile,
} from './office-quality.js';

const panel = document.getElementById('view-office');
const PARAMS = new URLSearchParams(window.location.search);
const DEMO = PARAMS.has('officeDemo');
const BENCH = PARAMS.has('officeBench');
// ?bots=3 parks extra full-detail Brommies in the Lounge, for the frame budget check (bench only).
const EXTRA_BOTS = BENCH ? Math.max(0, Math.min(7, Number(PARAMS.get('bots') || 1) - 1)) : 0;
const QUALITY_KEY = 'brompton.office.quality.v1';
const qualityStore = {
  get() { try { return window.localStorage.getItem(QUALITY_KEY); } catch { return null; } },
  set(v) { try { window.localStorage.setItem(QUALITY_KEY, v); } catch { /* private window or blocked storage */ } },
};
const currentTheme = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

let office = null;
let booting = null;
let tabActive = false;
const visible = () => tabActive && !document.hidden;

function shell() {
  panel.innerHTML = `
    <div class="office-stage" id="officeStage"></div>
    <div class="office-loading" id="officeLoading">Loading the office…</div>
    <div class="office-topbar">
      <span class="office-title">Agent Office</span>
      <span class="office-crumb" id="officeCrumb">Overview</span>
      <button type="button" class="office-follow hidden" id="officeFollowChip" title="Stop following">Following Brommie <span aria-hidden="true">×</span></button>
      <span class="office-spacer"></span>
      <label class="office-quality" title="Render quality. Auto starts at Medium and steps down if frames slow.">
        <span class="office-sr">Quality</span>
        <select class="office-select" id="officeQuality">
          <option value="auto">Auto</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
        </select>
      </label>
      <button type="button" class="office-btn" id="officeTilt" aria-pressed="false" title="Tilt-shift depth of field (Medium and High)">Tilt-shift</button>
      <button type="button" class="office-btn" id="officeOverview">Overview</button>
      ${DEMO ? `
      <button type="button" class="office-btn" id="officePlay">Pause</button>
      <button type="button" class="office-btn" id="officeRestart">Restart</button>
      <button type="button" class="office-btn" id="officeSpeed">1×</button>` : ''}
      <button type="button" class="office-btn" id="officeAboutBtn" aria-expanded="false" aria-controls="officeAbout">About</button>
    </div>
    <div class="office-about hidden" id="officeAbout">
      <p><b>Rooms are tasks.</b> Each room is one kind of skill run, named on its floor. Click a room or press 1–8 to look closer; Esc goes back. Drag to pan, scroll to zoom, Q and E turn the view. Press <b>?</b> for every shortcut.</p>
      <p><b>The boards are real.</b> They show the workspace as of <span id="officeDataAt"></span>: tickets by stage and open PO questions from the manifests, wiki page status, rule budgets, security scan tiers and recent upgrades.</p>
      <p>${DEMO ? "Brommie's run is scripted." : 'Brommie rests in the Lounge until live sessions drive it. Add <code>?officeDemo=1</code> to the address to watch a scripted run.'}</p>
    </div>
    ${BENCH ? '<pre class="office-bench" id="officeBench"></pre>' : ''}
    <div class="office-caption" aria-live="polite">
      <div class="office-caption-row"><span class="office-chip" id="officeSkill">idle</span><span class="office-state" id="officeState">Resting in the Lounge</span></div>
      <div class="office-path" id="officePath"></div>
      <div class="office-approve hidden" id="officeApproveBox"><button type="button" class="office-btn primary" id="officeApprove">Approve</button><span id="officeApproveText"></span></div>
      ${DEMO ? '<div class="office-bar"><i id="officeProgress"></i></div>' : ''}
    </div>`;
  const about = panel.querySelector('#officeAbout');
  const aboutBtn = panel.querySelector('#officeAboutBtn');
  aboutBtn.onclick = () => {
    const open = about.classList.toggle('hidden') === false;
    aboutBtn.setAttribute('aria-expanded', String(open));
  };
}

async function loadData() {
  const get = (url) => fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const [overview, security] = await Promise.all([get('/api/overview'), get('/api/security')]);
  return buildOfficeData({ overview, security });
}

const bootTimes = {};
async function boot() {
  const t0 = performance.now();
  shell();
  const [THREE, { RoundedBoxGeometry }, { RoomEnvironment }, { RectAreaLightUniformsLib }, { mergeGeometries }, { createAgentRobotMesh }, { createDisplays },
    { createOfficeScene, PAL }, { buildRoomContents }, { createOfficeControls }, { createMaterialLibrary }, { mergeStatic }, { createOfficePost }, data] = await Promise.all([
    import('three'),
    import('three/addons/geometries/RoundedBoxGeometry.js'),
    import('three/addons/environments/RoomEnvironment.js'),
    import('three/addons/lights/RectAreaLightUniformsLib.js'),
    import('three/addons/utils/BufferGeometryUtils.js'),
    import('/robot-companion.js'),
    import('./office-displays.js'),
    import('./office-scene.js'),
    import('./office-rooms.js'),
    import('./office-controls.js'),
    import('./office-materials.js'),
    import('./office-merge.js'),
    import('./office-post.js'),
    loadData(),
  ]);
  bootTimes.loadMs = Math.round(performance.now() - t0);
  RectAreaLightUniformsLib.init();
  const host = panel.querySelector('#officeStage');
  const rooms = buildRooms();
  const displays = createDisplays(THREE, 8);
  const lib = createMaterialLibrary(THREE, { size: 512, anisotropy: 8 });
  const ctx = createOfficeScene({ THREE, RoundedBoxGeometry, RoomEnvironment, host, rooms, displays, lib, theme: currentTheme() });
  ctx.displays = displays;
  const anim = buildRoomContents(ctx, data);
  ctx.collectWallMounts();
  lib.worldUV(ctx.world);
  // Bake everything that never moves into one mesh per room and material. Keep apart what animates,
  // is picked, turns with the camera quarter, or hides with an outer wall.
  const keep = [
    ...ctx.walls.flatMap((w) => [w.group, ...w.mounts]), ...ctx.roomFloors, ...anim.leds,
    ...Object.values(rooms).flatMap((r) => [r.strip, r.heat, r.plate?.pivot, r.ring, r.beam, r.pad, ...(r.slabs || [])]),
  ];
  ctx.mergeStats = mergeStatic(THREE, mergeGeometries, ctx.world, rooms, keep);
  panel.querySelector('#officeDataAt').textContent = new Date(data.generatedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const o = startOffice({ THREE, ctx, rooms, anim, displays, lib, PAL, createAgentRobotMesh, createOfficeControls, createOfficePost });
  // Compile every material's shader before the first frame, so the view never stutters on a new program.
  bootTimes.buildMs = Math.round(performance.now() - t0) - bootTimes.loadMs;
  ctx.placeCamera();
  const tc = performance.now();
  await ctx.renderer.compileAsync(ctx.scene, ctx.camera).catch(() => {});
  bootTimes.compileMs = Math.round(performance.now() - tc);
  bootTimes.readyMs = Math.round(performance.now() - t0);
  panel.querySelector('#officeLoading')?.remove();
  return o;
}

function startOffice({ THREE, ctx, rooms, anim, displays, lib, PAL, createAgentRobotMesh, createOfficeControls, createOfficePost }) {
  const { scene, camera, renderer, view } = ctx;
  const $ = (id) => panel.querySelector(`#${id}`);
  const V = (p) => new THREE.Vector3(p.x, 0, p.z);
  const R = Object.values(rooms);
  // Quality state (applied further down, once the post-processing exists).
  let qualityChoice = parseQualityChoice(PARAMS.get('officeQuality') || qualityStore.get());
  let tier = null, autoState = initialAutoState();

  // ---------- Brommie ----------
  const robots = [];
  function makeBrommie(role, scale, detail = 'full') {
    const rm = createAgentRobotMesh(THREE, { theme: ctx.theme, accent: ROLES[role].accent, prop: ROLES[role].prop, detail });
    const holder = new THREE.Group();
    holder.add(rm.group);
    holder.scale.setScalar(scale);
    holder.userData.bloomOccluder = true; // office-post.js: the body blocks its own eye glow
    const sun = tier ? OFFICE_TIERS[tier].botShadows : false;
    rm.group.traverse((m) => { if (m.isMesh) m.castShadow = sun; });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: displays.radial, color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02 / scale;
    holder.add(shadow);
    scene.add(holder);
    const bot = { rm, holder, role, path: [], speed: 2.4, yaw: 0, goalYaw: 0 };
    robots.push(bot);
    return bot;
  }
  const brommie = makeBrommie('analyst', 0.78);
  for (let i = 0; i < EXTRA_BOTS; i++) {
    const b = makeBrommie(['liaison', 'auditor', 'navigator', 'cartographer'][i % 4], 0.78);
    b.holder.position.set(19.8 + (i % 3) * 1.3, 0, 11.0 + Math.floor(i / 3) * 1.4);
    b.yaw = b.goalYaw = view.yaw; b.holder.rotation.y = view.yaw;
  }

  // ---------- Movement ----------
  function routeTo(bot, from, to, end, lane = 0) { bot.path = routePoints(from, to, end, lane).map(V); }
  function stepBot(bot, dt) {
    if (!bot.path.length) return false;
    const p = bot.holder.position, t = bot.path[0];
    const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
    const s = bot.speed * dt;
    if (d > 0.01) bot.goalYaw = Math.atan2(dx, dz);
    if (d <= s) { p.x = t.x; p.z = t.z; bot.path.shift(); return bot.path.length === 0; }
    p.x += (dx / d) * s; p.z += (dz / d) * s;
    return false;
  }
  function turnBot(bot, dt) {
    let diff = bot.goalYaw - bot.yaw;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    bot.yaw += diff * Math.min(1, dt * 7);
    bot.holder.rotation.y = bot.yaw;
  }

  const trailGeo = new THREE.CircleGeometry(0.06, 12);
  const trail = [];
  let trailAcc = 0;
  function dropTrail() {
    const m = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ color: 0x8ea6ff, transparent: true, opacity: 0.6, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(brommie.holder.position.x, 0.035, brommie.holder.position.z);
    scene.add(m); trail.push({ m, t: simT });
    if (trail.length > 140) { const o = trail.shift(); scene.remove(o.m); o.m.material.dispose(); }
  }

  // ---------- The scripted run (demo only; file paths are real) ----------
  const RUN = [
    { skill: '/refine-story BS-3800', role: 'analyst', room: 'library', state: 'refining', action: 'reading', label: 'INDEX.md', path: '.wiki/INDEX.md', text: 'Reading the wiki index', dur: 3.2 },
    { room: 'library', state: 'refining', action: 'reading', label: 'find-a-store.md', path: '.wiki/domain/find-a-store.md', text: 'Reading the find-a-store page', dur: 3.2 },
    { room: 'refine', state: 'refining', action: 'reading', label: 'helpers/index.ts', path: 'brompton-vsf · composables/useStoreFinder/helpers/index.ts', text: 'Reading the store filter helpers', dur: 3.4 },
    { room: 'refine', state: 'scanning', action: 'searching', label: 'getFilteredStores', path: 'grep getFilteredStores', text: 'Searching for every caller', dur: 3.4 },
    { room: 'workshop', at: 'door', state: 'blocked', action: null, label: '', path: 'brompton-vsf · pages/StoreFinder/StoreFinder.vue', text: 'Tried to edit product code. The guard closed the Workshop: this is a scout run', dur: 3.4, deny: true },
    { room: 'refine', state: 'refining', action: 'editing', label: 'brief.md', path: '.scratch/work/BS-3800/brief.md', text: 'Writing the brief', dur: 3.2 },
    { room: 'refine', state: 'refining', action: 'editing', label: 'po-questions.md', path: '.scratch/work/BS-3800/po-questions.md', text: 'Writing the PO questions', dur: 3.0 },
    { skill: '/technical-analysis BS-3800', role: 'liaison', room: 'spec', state: 'coding', action: 'editing', label: 'agent-tech-spec.md', path: '.scratch/work/BS-3800/agent-tech-spec.md', text: 'Drafting the agent tech spec', dur: 3.4 },
    { room: 'spec', state: 'coding', action: 'editing', label: 'implementation-plan.json', path: '.scratch/work/BS-3800/implementation-plan.json', text: 'Building the implementation blueprint', dur: 3.0 },
    { room: 'lounge', at: 'glass', state: 'blocked', action: 'waiting', label: '', path: 'Approve /implement-ticket for BS-3800', text: 'Waiting for you', approve: 'Start /implement-ticket BS-3800?' },
    { skill: '/implement-ticket BS-3800', role: 'auditor', room: 'workshop', state: 'coding', action: 'testing', label: 'Red: 1 failing', path: 'helpers.spec.ts · new test fails first', text: 'Red: the new test fails first', dur: 3.4, light: 0 },
    { room: 'workshop', state: 'coding', action: 'editing', label: 'helpers/index.ts', path: 'brompton-vsf · composables/useStoreFinder/helpers/index.ts', text: 'Making the minimal change', dur: 3.4, light: 1 },
    { room: 'workshop', state: 'coding', action: 'testing', label: 'Green: 14 passing', path: 'helpers.spec.ts · 14 passing', text: 'Green: all tests pass', dur: 3.2, light: 2 },
    { skill: '/senior-review BS-3800', role: 'auditor', room: 'review', state: 'reviewing', action: 'delegating', label: 'spec-reviewer + blast-radius', path: 'spec-reviewer · blast-radius-auditor', text: 'Sending two reviewers out', dur: 15, helpers: [['liaison', 'workshop'], ['auditor', 'library']] },
    { room: 'review', state: 'reviewing', action: 'reading', label: 'diff', path: 'local diff vs agent-tech-spec.md', text: 'Reading both review reports', dur: 3.2 },
    { skill: '/stow-knowledge BS-3800', role: 'cartographer', room: 'library', state: 'stowing', action: 'editing', label: 'find-a-store.md', path: '.wiki/domain/find-a-store.md', text: 'Filing what it learned into the wiki', dur: 3.4 },
    { room: 'lounge', state: 'celebrating', action: null, label: '', path: '', text: 'Done. Back on the charging pad', dur: Infinity, rest: true },
  ];

  let step = -1, simT = 0, speed = 1, playing = true, phase = 'idle', actT = 0, waiting = false;
  let currentRoom = null, helpers = [], denyT = -99, currentRole = 'analyst';
  const ui = { skill: $('officeSkill'), state: $('officeState'), path: $('officePath'), bar: $('officeProgress') };

  function setCaption(text, e) {
    ui.state.textContent = text;
    ui.path.textContent = e?.path || '';
    if (ui.bar) ui.bar.style.width = `${(Math.max(0, step + (phase === 'act' ? 1 : 0.5)) / RUN.length) * 100}%`;
  }
  function setRole(role) {
    if (role === currentRole) return;
    currentRole = role;
    brommie.rm.setRole(ROLES[role]);
  }

  function next() {
    step++;
    if (step >= RUN.length) return;
    const e = RUN[step];
    if (e.skill) ui.skill.textContent = e.skill;
    if (e.role) setRole(e.role);
    const room = rooms[e.room];
    const end = e.at === 'door' ? new THREE.Vector3(room.doorX, 0, room.doorZ - 0.9) : e.at === 'glass' ? V(room.glassSpot) : V(room.spot);
    if (currentRoom === room && brommie.holder.position.distanceTo(end) < 0.05) { arrive(); return; }
    if (currentRoom === room) brommie.path = [end];
    else if (e.at === 'door') { routeTo(brommie, currentRoom, null, { x: room.doorX, z: CORRIDOR.z }); brommie.path.push(end); }
    else routeTo(brommie, currentRoom, room, end);
    phase = 'walk';
    brommie.rm.setAction(null);
    brommie.rm.setState(e.state === 'celebrating' ? 'idle' : e.state);
    brommie.rm.setFold(0);
    setCaption(`Walking to the ${e.at === 'glass' ? 'front glass' : room.name}`, e);
  }

  function arrive() {
    const e = RUN[step];
    const room = rooms[e.room];
    phase = 'act'; actT = 0;
    if (e.at !== 'door') currentRoom = room;
    if (e.action === 'reading' || e.action === 'editing' || e.action === 'testing') room.visits++;
    brommie.rm.setState(e.state);
    brommie.rm.setAction(e.action, e.label);
    brommie.rm.setStatus(e.deny ? 'error' : e.approve ? 'waiting' : e.state === 'celebrating' ? 'done' : '');
    const f = e.at === 'glass' || e.rest ? null : e.at === 'door' ? { x: room.doorX, z: room.doorZ + 1 } : room.face;
    brommie.goalYaw = f ? Math.atan2(f.x - brommie.holder.position.x, f.z - brommie.holder.position.z) : view.yaw;
    if (e.deny) denyT = simT;
    if (e.light !== undefined) setStack(e.light);
    if (e.helpers) spawnHelpers(e.helpers);
    if (e.approve) {
      waiting = true;
      $('officeApproveText').textContent = e.approve;
      $('officeApproveBox').classList.remove('hidden');
      brommie.rm.wave();
    }
    setCaption(e.text, e);
  }
  function setStack(i) { rooms.workshop.lights.forEach((m, j) => { m.emissiveIntensity = j === i ? 2.2 : 0.05; }); }

  function spawnHelpers(list) {
    helpers = [];
    for (const [role, roomId] of list) {
      const h = makeBrommie(role, 0.38, 'simple');
      const side = helpers.length ? 1 : -1;
      h.holder.position.copy(brommie.holder.position).add(new THREE.Vector3(side * 0.7, 0, 0.6));
      h.rm.setState('scanning'); h.rm.setAction('reading', 'review');
      h.room = rooms[roomId]; h.lane = side * 0.45; h.speed = 3.2; h.stage = 'out'; h.hold = 0;
      h.home = brommie.holder.position.clone().add(new THREE.Vector3(side * 0.9, 0, 0.5));
      routeTo(h, rooms.review, h.room, { x: h.room.spot.x + 0.8, z: h.room.spot.z + 0.6 }, h.lane);
      helpers.push(h);
    }
  }
  function updateHelpers(dt) {
    for (const h of helpers) {
      if (h.stage === 'out' && stepBot(h, dt)) { h.stage = 'work'; h.hold = 0; h.goalYaw = Math.atan2(h.room.face.x - h.holder.position.x, h.room.face.z - h.holder.position.z); }
      else if (h.stage === 'work') { h.hold += dt; if (h.hold > 1.8) { h.stage = 'back'; routeTo(h, h.room, rooms.review, h.home, h.lane); } }
      else if (h.stage === 'back' && stepBot(h, dt)) { h.stage = 'done'; h.goalYaw = Math.atan2(brommie.holder.position.x - h.holder.position.x, brommie.holder.position.z - h.holder.position.z); h.rm.setAction(null); h.rm.setState('celebrating'); }
      turnBot(h, dt);
      h.rm.update(simT, dt);
    }
  }
  function clearHelpers() {
    for (const h of helpers) { scene.remove(h.holder); h.rm.dispose?.(); robots.splice(robots.indexOf(h), 1); }
    helpers = [];
  }

  function update(dt) {
    simT += dt;
    if (DEMO) {
      if (phase === 'walk') {
        trailAcc += brommie.speed * dt;
        if (trailAcc > 0.32) { trailAcc = 0; dropTrail(); }
        if (stepBot(brommie, dt)) arrive();
      } else if (phase === 'act' && !waiting) {
        actT += dt;
        const e = RUN[step];
        if (e && actT >= e.dur) {
          if (e.helpers) clearHelpers();
          if (e.deny) brommie.rm.setStatus('');
          if (!e.rest) next();
        }
        if (e?.rest && actT > 3 && brommie.rm.fold < 0.5) brommie.rm.setFold(0.85);
      }
    }
    turnBot(brommie, dt);
    updateHelpers(dt);
    for (const r of R) {
      const on = currentRoom === r && phase === 'act';
      r.active += ((on ? 1 : 0) - r.active) * Math.min(1, dt * 3);
      r.strip.material.emissiveIntensity = 0.35 + r.active * 2.4 + (controls.hovered === r ? 0.8 : 0);
      r.heat.material.opacity = Math.min(0.32, r.visits * 0.06) + r.active * 0.12;
      const pal = PAL[ctx.theme];
      r.panel.intensity = pal.panel + r.active * (pal.panelActive - pal.panel);
    }
    const w = rooms.workshop, da = simT - denyT;
    w.doorMat.opacity = da < 3.6 ? Math.min(1, da * 4) * Math.min(1, (3.6 - da) * 2) * (0.35 + 0.15 * Math.sin(simT * 10)) : 0;
    for (const l of anim.leds) l.material.emissiveIntensity = 0.4 + 1.6 * (Math.sin(simT * 3 + l.userData.phase) > 0.3 ? 1 : 0);
    rooms.security.beam.position.y = 0.05 + (Math.sin(simT * 1.2) * 0.5 + 0.5) * 0.05;
    rooms.workflow.ring.rotation.z += dt * 0.5;
    for (const s of rooms.workflow.slabs) {
      const { n, i } = s.userData;
      const a = view.yaw + (i - (n - 1) / 2) * 0.85; // a shallow arc facing the viewer, so the numbers stay readable
      s.position.set(21 + Math.sin(a) * 0.95, 1.25 + Math.sin(simT * 1.1 + i) * 0.04, 2.6 + Math.cos(a) * 0.95);
      s.rotation.y = a;
    }
    rooms.lounge.pad.material.emissiveIntensity = 0.6 + 0.4 * Math.sin(simT * 1.5);
    for (const t of trail) t.m.material.opacity = Math.max(0, 0.6 * (1 - (simT - t.t) / 30));
    for (const b of robots) if (!helpers.includes(b)) b.rm.update(simT, dt);
  }

  // ---------- Camera and navigation (office-controls.js) ----------
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  function cast(ev) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster;
  }
  const controls = createOfficeControls({
    ctx, rooms, panel, visible,
    pickRoom: (ev) => cast(ev).intersectObjects(ctx.roomFloors, false)[0]?.object.userData.room || null,
    pickBrommie: (ev) => cast(ev).intersectObject(brommie.holder, true).length > 0,
    followTarget: () => brommie.holder.position,
  });
  $('officeOverview').onclick = () => controls.overview();

  // ---------- Controls ----------
  $('officeApprove').onclick = () => { waiting = false; $('officeApproveBox').classList.add('hidden'); brommie.rm.setStatus(''); next(); };
  if (DEMO) {
    $('officePlay').onclick = (ev) => { playing = !playing; ev.target.textContent = playing ? 'Pause' : 'Play'; };
    $('officeSpeed').onclick = (ev) => { speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1; ev.target.textContent = `${speed}×`; };
    $('officeRestart').onclick = restart;
  }

  // ---------- Quality tiers (office-quality.js): smoothness first, decision D7 ----------
  const post = createOfficePost(renderer, scene, camera);
  ctx.onResize = () => post.setSize();
  const SHADOW_TYPES = { pcf: THREE.PCFShadowMap, vsm: THREE.VSMShadowMap };
  const qualitySel = $('officeQuality');
  function applyTier(next) {
    if (next === tier) return;
    tier = next;
    const t = OFFICE_TIERS[tier], key = ctx.key;
    renderer.setPixelRatio(tierPixelRatio(tier, window.devicePixelRatio));
    const type = SHADOW_TYPES[t.shadow];
    if (renderer.shadowMap.type !== type || key.shadow.mapSize.x !== t.shadowSize) {
      renderer.shadowMap.type = type;
      key.shadow.mapSize.set(t.shadowSize, t.shadowSize);
      // Free the old maps (VSM keeps a second blur target) so a lower tier holds nothing of a higher one.
      key.shadow.map?.dispose(); key.shadow.map = null;
      key.shadow.mapPass?.dispose(); key.shadow.mapPass = null;
      if (type === THREE.VSMShadowMap) { key.shadow.radius = 8; key.shadow.blurSamples = 16; key.shadow.bias = -0.0006; }
      else { key.shadow.radius = 4; key.shadow.bias = -0.0004; }
    }
    for (const b of robots) b.rm.group.traverse((m) => { if (m.isMesh) m.castShadow = t.botShadows; });
    post.setTier(tier);
    post.setVignette(PAL[ctx.theme].vignette);
    ctx.placeCamera();
    autoState = initialAutoState();
    qualitySel.options[0].textContent = qualityChoice === 'auto' ? `Auto (${tier})` : 'Auto';
    $('officeTilt').disabled = !t.post;
  }
  function setQuality(choice) {
    qualityChoice = parseQualityChoice(choice);
    qualityStore.set(qualityChoice);
    qualitySel.value = qualityChoice;
    tier = null;
    applyTier(startTier(qualityChoice));
  }
  qualitySel.value = qualityChoice;
  qualitySel.onchange = () => setQuality(qualitySel.value);
  $('officeTilt').onclick = (ev) => {
    post.setTilt(!post.state.tilt);
    ev.currentTarget.setAttribute('aria-pressed', String(post.state.tilt));
    ev.currentTarget.classList.toggle('on', post.state.tilt);
  };
  applyTier(startTier(qualityChoice));

  // Follow the dashboard theme toggle.
  new MutationObserver(() => {
    const t = currentTheme();
    if (t === ctx.theme) return;
    ctx.setTheme(t);
    post.setVignette(PAL[t].vignette);
    for (const b of robots) b.rm.setTheme(t);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  function rest() {
    currentRoom = rooms.lounge;
    brommie.holder.position.copy(V(rooms.lounge.spot));
    brommie.yaw = brommie.goalYaw = view.yaw;
    setRole('liaison');
    brommie.rm.setState('idle'); brommie.rm.setAction(null); brommie.rm.setStatus(''); brommie.rm.setFold(0.85);
    phase = 'idle';
  }
  function restart() {
    clearHelpers();
    for (const t of trail) { scene.remove(t.m); t.m.material.dispose(); }
    trail.length = 0;
    for (const r of R) { r.visits = 0; r.active = 0; }
    setStack(-1);
    step = -1; simT = 0; waiting = false; phase = 'idle'; denyT = -99;
    $('officeApproveBox').classList.add('hidden');
    currentRoom = rooms.lounge;
    brommie.holder.position.copy(V(rooms.lounge.spot));
    brommie.yaw = brommie.goalYaw = view.yaw;
    setRole('analyst');
    brommie.rm.setStatus(''); brommie.rm.setFold(0);
    ui.skill.textContent = RUN[0].skill;
    next();
  }
  for (const r of R) { r.visits = 0; r.active = 0; }

  // ---------- Loop ----------
  ctx.placeCamera();
  if (DEMO) restart(); else rest();
  let raf = 0, last = performance.now(), fresh = true, benchPaint = 0, mapsStarted = false, alive = true;
  const frameTimes = [];
  function frame(now) {
    raf = 0;
    const interval = now - last;
    const dt = Math.min(0.05, interval / 1000); last = now;
    if (playing) update(dt * speed);
    controls.update(dt);
    ctx.placeCamera();
    renderer.info.reset();
    post.render(dt);
    // The first frame after a start or a tab switch measures the pause, not the render: skip it.
    if (!fresh) {
      frameTimes.push(interval); if (frameTimes.length > 240) frameTimes.shift();
      if (qualityChoice === 'auto' && tier !== 'low') {
        autoState = autoStep(autoState, interval, now / 1000);
        if (autoState.drop) applyTier(lowerTier(tier));
      }
    }
    fresh = false;
    // Draw the real surface maps once the office is on screen, in idle slices.
    if (!mapsStarted) { mapsStarted = true; lib.build({ isAlive: () => alive }); }
    if (BENCH && now - benchPaint > 500) { benchPaint = now; $('officeBench').textContent = Object.entries(benchStats()).map(([k, v]) => `${k.padEnd(12)} ${v}`).join('\n'); }
    raf = requestAnimationFrame(frame);
  }
  function setActive(on) {
    if (on && !raf) { last = performance.now(); fresh = true; autoState = initialAutoState(); raf = requestAnimationFrame(frame); }
    else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  renderer.info.autoReset = false; // the composer renders several times a frame; count them all

  function benchStats() {
    const info = renderer.info;
    return {
      tier, choice: qualityChoice, dpr: renderer.getPixelRatio(),
      boot: `load ${bootTimes.loadMs} + build ${bootTimes.buildMs} + compile ${bootTimes.compileMs} ms`,
      p95Ms: +percentile(frameTimes, 0.95).toFixed(1), medianMs: +percentile(frameTimes, 0.5).toFixed(1),
      drawCalls: info.render.calls, triangles: info.render.triangles, programs: info.programs?.length ?? 0,
      textures: info.memory.textures, geometries: info.memory.geometries,
      meshes: `${ctx.mergeStats.before} -> ${ctx.mergeStats.after}`, bots: robots.length,
      maps: lib.stats.done ? `${lib.stats.mode} ${Math.round(lib.stats.builtMs)} ms, longest main-thread step ${lib.stats.longestSliceMs.toFixed(1)} ms` : `building (${lib.stats.mode || 'waiting'})`,
    };
  }

  // Resource cost of each tier at the current panel size. Each frame ends with a 1-pixel readPixels,
  // which waits for the GPU, so the time is real work rather than rAF pacing. Bench and debugging only.
  function measure(frames = 40) {
    const gl = renderer.getContext(), px = new Uint8Array(4);
    const savedChoice = qualityChoice, savedTier = tier;
    const bytesPer = (t) => {
      const ch = t.texture?.format === THREE.RGFormat ? 2 : t.texture?.format === THREE.RedFormat ? 1 : 4;
      const b = t.texture?.type === THREE.HalfFloatType ? 2 : t.texture?.type === THREE.FloatType ? 4 : 1;
      return ch * b + (t.depthBuffer || t.depthTexture ? 4 : 0);
    };
    const rtMB = (list) => Math.round(list.filter(Boolean).reduce((s, t) => s + t.width * t.height * bytesPer(t), 0) / 1048576);
    const rows = [];
    for (const t of ['low', 'medium', 'high']) {
      qualityChoice = t; tier = null; applyTier(t);
      const draw = () => { renderer.info.reset(); post.render(1 / 60); };
      for (let i = 0; i < 15; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
      const total = [];
      for (let i = 0; i < frames; i++) { const t0 = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); total.push(performance.now() - t0); }
      const W = renderer.domElement.width, H = renderer.domElement.height;
      const row = {
        tier: t, buffer: `${W}x${H}`, medianMs: +percentile(total, 0.5).toFixed(1), p95Ms: +percentile(total, 0.95).toFixed(1),
        drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
        canvasMB: Math.round((W * H * (4 * 4 + 4 * 4 + 4)) / 1048576), // 4x MSAA colour + depth, plus the resolved colour
        postMB: rtMB(post.targets()), shadowMB: rtMB([ctx.key.shadow.map, ctx.key.shadow.mapPass]),
        textureMB: Math.round((Object.keys(lib.kinds).length ? 7 * 3 * 512 * 512 * 4 * 1.33 : 0) / 1048576),
      };
      row.totalMB = row.canvasMB + row.postMB + row.shadowMB + row.textureMB;
      rows.push(row);
    }
    qualityChoice = savedChoice; tier = null; applyTier(savedTier);
    return rows;
  }

  // Debug hook: fast-forward the run and jump the camera without waiting on the clock.
  window.__office = {
    demo: DEMO,
    advance(sec) { for (let t = 0; t < sec; t += 0.05) update(0.05); },
    until(fn, max = 120) { let t = 0; while (!fn() && t < max) { update(0.05); t += 0.05; } return t; },
    get step() { return step; },
    get phase() { return phase; },
    get running() { return Boolean(raf); },
    get bots() { return robots.map((b) => [b.role, +b.holder.position.x.toFixed(1), +b.holder.position.z.toFixed(1), b.stage || '']); },
    approve: () => $('officeApprove').click(),
    focus: (id) => { controls.focusRoom(rooms[id]); controls.update(10); },
    overview: () => { controls.overview(); controls.update(10); },
    turn: (n = 1) => { controls.turn(n); controls.update(10); },
    get view() { return { x: +view.target.x.toFixed(2), z: +view.target.z.toFixed(2), zoom: +view.zoom.toFixed(2), quarter: view.quarter, pitch: +view.pitch.toFixed(3), following: controls.following }; },
    walls: () => ctx.walls.map((w) => +w.lift.toFixed(2)),
    info: () => renderer.info.render,
    bench: benchStats,
    measure,
    get tier() { return tier; },
    setQuality,
    maps: () => ({ ...lib.stats }),
    get scene() { return scene; },
  };

  return { setActive, stop() { alive = false; setActive(false); } };
}

function showError(err) {
  console.error('[office]', err);
  const el = panel.querySelector('#officeLoading');
  if (el) el.textContent = `The office could not start: ${err?.message || err}`;
}

function sync() {
  if (tabActive && !booting) {
    booting = boot().then((o) => { office = o; }).catch(showError).finally(sync);
    return;
  }
  office?.setActive(visible());
}

window.addEventListener('workspace-view', (e) => {
  tabActive = e.detail?.view === 'office';
  sync();
});
document.addEventListener('visibilitychange', sync);
