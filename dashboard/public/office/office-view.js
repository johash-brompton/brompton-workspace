// Office tab (DASH-1): an isometric office of task rooms with the real Brommie.
// The scene is built the first time the tab opens, renders only while the tab is visible, and follows the
// dashboard's data-theme. Each live chat or bot run is a Brommie that walks to its skill's room, and each
// subagent a small helper (Phase 6, office-agents.js). With no live session the office is empty.
// `?officeDemo=1` plays the scripted run from the approved mockup instead, for screenshots and tests.

import { OFFICE_ACCENT, officeRole, ROLES, CORRIDOR, entrancePoint, buildRooms, routePoints } from './office-layout.js';
import { castAgents, castChanged, standPoint, stationOf, regionAt, laneFor, separation, agentCard, highlightFor, handoverFor, handoverSpot } from './office-agents.js';
import { createHandovers } from './office-handover.js';
import { createHandoverItems } from './office-handover-items.js';
import { reactionsFor, focusFor } from './office-stations.js';
import { createStationFx } from './office-station-fx.js';
import { OFFICE_POSE_ACTION } from '../robot-companion.js';
import { OFFICE_RENDER, FRAME_BUDGET_MS, percentile } from './office-quality.js';
import { createRoomHolograms } from './office-hologram.js';
import { setLocator, coverRects, freeCentreX } from './office-anchors.js';
import { THREE_D_KEY, readThreeD, bootWithRetry, watchContextLoss, disposeScene } from './office-lifecycle.js';

const panel = document.getElementById('view-office');
const PARAMS = new URLSearchParams(window.location.search);
const DEMO = PARAMS.has('officeDemo');
const BENCH = PARAMS.has('officeBench');
// ?bots=3 parks extra full-detail Brommies in the General room, for the frame budget check (bench only).
const EXTRA_BOTS = BENCH ? Math.max(0, Math.min(7, Number(PARAMS.get('bots') || 1) - 1)) : 0;
const currentTheme = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

let office = null;
let booting = null;
let bootFailed = false; // every retry failed: wait for the next tab visit or the 3D button before trying again
let live = null; // the scene context a boot or a running office owns, so a failure can free it
let tabActive = false;
let shelled = false;
// The 3D view is on by default (DASH-5 D5). The Off button turns it off: the Office tab is then just the
// chat panels, and no scene is built or drawn. An explicit choice is kept in the browser (office-lifecycle.js).
// ?officeDemo=1 and ?officeBench=1 always turn it on.
let threeD = true;
try { threeD = readThreeD(window.localStorage, { forced: DEMO || BENCH }); } catch { /* storage blocked: stays on */ }
const visible = () => tabActive && threeD && !document.hidden;

// The floating robot pods stop while this scene is on screen (robot-pod.js listens), so one WebGL renderer
// runs on the Office tab. window.__officeSceneActive lets a pod that starts later read the current state.
let sceneAnnounced = false;
window.__officeSceneActive = false;
function announceScene() {
  const on = tabActive && threeD && !bootFailed;
  if (on === sceneAnnounced) return;
  sceneAnnounced = on;
  window.__officeSceneActive = on;
  window.dispatchEvent(new CustomEvent('office-scene-state', { detail: { active: on } }));
}

// The loading line doubles as the status line while the office retries or restores a lost WebGL context.
function setLoading(text) {
  const existing = panel.querySelector('#officeLoading');
  if (text == null) { existing?.remove(); return; }
  if (existing) { existing.textContent = text; return; }
  const el = document.createElement('div');
  el.className = 'office-loading'; el.id = 'officeLoading'; el.textContent = text;
  panel.insertBefore(el, panel.querySelector('.office-offnote'));
}
// Free the GPU side of a failed boot, and take its canvas out of the page, before the next try.
function discardLive() {
  if (live) { disposeScene({ renderer: live.renderer, scene: live.scene }); live = null; }
  panel.querySelector('#officeStage')?.replaceChildren();
}

function shell() {
  if (shelled) return;
  shelled = true;
  panel.innerHTML = `
    <div class="office-stage" id="officeStage"></div>
    <div class="office-loading" id="officeLoading">Loading the office…</div>
    <div class="office-offnote" id="officeOffNote">
      <b>The 3D office is off.</b>
      <span>Your chat panels work as usual. Turn the 3D view on to watch every Brommie walk between rooms.</span>
    </div>
    <div class="office-topbar">
      <span class="office-title">Agent Office</span>
      <span class="office-crumb" id="officeCrumb">Overview</span>
      <button type="button" class="office-follow hidden" id="officeFollowChip" title="Stop following">Following Brommie <span aria-hidden="true">×</span></button>
      <span class="office-spacer"></span>
      <button type="button" class="office-btn office-3d-btn" id="officeThreeD" aria-pressed="false" title="Turn the 3D office on or off">3D view: Off</button>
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
      <p>${DEMO ? "Brommie's run is scripted." : 'Every live chat and bot run is a Brommie in the room of its skill; subagents are small helpers. A Brommie waiting for you stays at its desk with an amber lamp. Brommies come in and go out by the entrance at the left end of the corridor. Hover one for its session, click it to follow it and open its robot menu. Add <code>?officeDemo=1</code> to the address to watch a scripted run.'}</p>
    </div>
    ${BENCH ? '<pre class="office-bench" id="officeBench"></pre>' : ''}
    <div class="office-agent-card hidden" id="officeAgentCard" role="tooltip"></div>
    <div class="office-caption" aria-live="polite">
      <div class="office-caption-row"><span class="office-chip" id="officeSkill">idle</span><span class="office-state" id="officeState">Nobody at work</span></div>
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
  panel.querySelector('#officeThreeD').onclick = () => setThreeD(!threeD);
  paintThreeD();
}

function paintThreeD() {
  panel.classList.toggle('office-off', !threeD);
  const btn = panel.querySelector('#officeThreeD');
  if (!btn) return;
  btn.textContent = threeD ? '3D view: On' : '3D view: Off';
  btn.setAttribute('aria-pressed', String(threeD));
}
function setThreeD(on) {
  threeD = on;
  if (on) bootFailed = false;
  try { localStorage.setItem(THREE_D_KEY, on ? '1' : '0'); } catch { /* storage blocked */ }
  paintThreeD();
  sync(); // boots the scene the first time it is turned on; turning it off stops the render loop
}

// Board data from GET /api/office (office-data.js shapes it on the server). Throws on failure, so a boot
// shows the error and a live refresh keeps the boards it has.
async function loadData() {
  const res = await fetch('/api/office', { cache: 'no-store' });
  if (!res.ok) throw new Error(`GET /api/office answered ${res.status}`);
  return res.json();
}
const stampData = (data) => {
  const el = panel.querySelector('#officeDataAt');
  if (el) el.textContent = new Date(data.generatedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

const bootTimes = {};
async function boot() {
  const t0 = performance.now();
  const [THREE, { RoundedBoxGeometry }, { RoomEnvironment }, { RectAreaLightUniformsLib }, { mergeGeometries }, { createAgentRobotMesh }, { createDisplays },
    { createOfficeScene, createLightTuning, PAL }, { buildRoomContents }, { createOfficeControls }, { createMaterialLibrary }, { mergeStatic }, data] = await Promise.all([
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
  live = ctx;
  const anim = buildRoomContents(ctx, data);
  ctx.collectWallMounts();
  lib.worldUV(ctx.world);
  // Bake everything that never moves into one mesh per room and material. Keep apart what animates,
  // is picked, turns with the camera quarter, or hides with an outer wall.
  const keep = [
    ...ctx.walls.flatMap((w) => [w.group, ...w.mounts]), ...ctx.roomFloors, ...ctx.boards,
    ...Object.values(rooms).flatMap((r) => [r.strip, r.heat, r.ring, r.pad, ...(r.slabs || [])]),
  ];
  ctx.mergeStats = mergeStatic(THREE, mergeGeometries, ctx.world, rooms, keep);
  // Room name holograms on hover (office-hologram.js), added after the merge so they stay apart.
  ctx.updateHolograms = createRoomHolograms(THREE, { rooms, displays, parent: ctx.scene });
  ctx.tuneLights = createLightTuning(THREE);
  ctx.tuneLights(ctx.scene);
  stampData(data);
  const o = startOffice({ THREE, ctx, rooms, anim, displays, lib, PAL, createAgentRobotMesh, createOfficeControls });
  // Compile every material's shader before the first frame, so the view never stutters on a new program.
  bootTimes.buildMs = Math.round(performance.now() - t0) - bootTimes.loadMs;
  ctx.placeCamera();
  const tc = performance.now();
  await ctx.renderer.compileAsync(ctx.scene, ctx.camera).catch(() => {});
  bootTimes.compileMs = Math.round(performance.now() - tc);
  bootTimes.readyMs = Math.round(performance.now() - t0);
  setLoading(null);
  return o;
}

function startOffice({ THREE, ctx, rooms, anim, displays, lib, PAL, createAgentRobotMesh, createOfficeControls }) {
  const { scene, camera, renderer, view } = ctx;
  const $ = (id) => panel.querySelector(`#${id}`);
  const V = (p) => new THREE.Vector3(p.x, 0, p.z);
  const R = Object.values(rooms);
  // ---------- Brommie ----------
  const robots = [];
  // The patches a station shows while a Brommie uses it (office-station-fx.js), added after the static merge.
  const fx = createStationFx(THREE, { rooms, parent: scene });
  const ringGeo = new THREE.RingGeometry(0.62, 0.78, 40);
  function makeBrommie(role, scale, detail = 'full') {
    const rm = createAgentRobotMesh(THREE, { theme: ctx.theme, ...officeRole(role), detail });
    const holder = new THREE.Group();
    holder.add(rm.group);
    holder.scale.setScalar(scale);
    rm.group.traverse((m) => { if (m.isMesh) m.castShadow = OFFICE_RENDER.botShadows; });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: displays.radial, color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02 / scale;
    shadow.userData.noPick = true;
    holder.add(shadow);
    // Focus ring (DASH-2 Phase 5): shown under the Brommie and helpers of the focused chat panel.
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: OFFICE_ACCENT, transparent: true, opacity: 0.85, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03 / scale;
    ring.userData.noPick = true;
    ring.visible = false;
    holder.add(ring);
    scene.add(holder);
    ctx.tuneLights(holder);
    const bot = { rm, holder, shadow, ring, role, path: [], speed: 2.4, yaw: 0, goalYaw: 0 };
    holder.userData.bot = bot;
    robots.push(bot);
    return bot;
  }
  const brommie = makeBrommie('analyst', 0.78);
  for (let i = 0; i < EXTRA_BOTS; i++) {
    const b = makeBrommie(['liaison', 'auditor', 'navigator', 'cartographer'][i % 4], 0.78);
    b.holder.position.set(19.8 + (i % 3) * 1.3, 0, 11.0 + Math.floor(i / 3) * 1.4); // the General room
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
    { room: 'spec', state: 'blocked', action: 'waiting', label: '', path: 'Approve /implement-ticket for BS-3800', text: 'Waiting for you', approve: 'Start /implement-ticket BS-3800?' },
    { skill: '/implement-ticket BS-3800', role: 'auditor', room: 'workshop', state: 'coding', action: 'testing', label: 'Red: 1 failing', path: 'helpers.spec.ts · new test fails first', text: 'Red: the new test fails first', dur: 3.4, light: 0 },
    { room: 'workshop', state: 'coding', action: 'editing', label: 'helpers/index.ts', path: 'brompton-vsf · composables/useStoreFinder/helpers/index.ts', text: 'Making the minimal change', dur: 3.4, light: 1 },
    { room: 'workshop', state: 'coding', action: 'testing', label: 'Green: 14 passing', path: 'helpers.spec.ts · 14 passing', text: 'Green: all tests pass', dur: 3.2, light: 2 },
    { skill: '/senior-review BS-3800', role: 'auditor', room: 'review', state: 'reviewing', action: 'delegating', label: 'spec-reviewer + blast-radius', path: 'spec-reviewer · blast-radius-auditor', text: 'Sending two reviewers out', dur: 15, helpers: [['liaison', 'workshop'], ['auditor', 'library']] },
    { room: 'review', state: 'reviewing', action: 'reading', label: 'diff', path: 'local diff vs agent-tech-spec.md', text: 'Reading both review reports', dur: 3.2 },
    { skill: '/stow-knowledge BS-3800', role: 'cartographer', room: 'library', state: 'stowing', action: 'editing', label: 'find-a-store.md', path: '.wiki/domain/find-a-store.md', text: 'Filing what it learned into the wiki', dur: 3.4 },
    { at: 'exit', state: 'celebrating', action: null, label: '', path: '', text: 'Done. Leaving through the entrance', dur: Infinity, rest: true },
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
    brommie.rm.setRole(officeRole(role));
    ctx.tuneLights(brommie.holder); // a new role can build a new prop with new materials
  }

  function next() {
    step++;
    if (step >= RUN.length) return;
    const e = RUN[step];
    if (e.skill) ui.skill.textContent = e.skill;
    if (e.role) setRole(e.role);
    if (e.at === 'exit') { // the run is over: walk back to the entrance and leave
      routeTo(brommie, currentRoom, null, entrancePoint());
      currentRoom = null; phase = 'walk';
      brommie.rm.setAction(null); brommie.rm.setStatus(''); brommie.rm.setState('idle'); brommie.rm.setFold(0);
      setCaption('Walking to the entrance', e);
      return;
    }
    const room = rooms[e.room];
    const end = e.at === 'door' ? new THREE.Vector3(room.doorX, 0, room.doorZ - 0.9) : V(room.spot);
    if (currentRoom === room && brommie.holder.position.distanceTo(end) < 0.05) { arrive(); return; }
    if (currentRoom === room) brommie.path = [end];
    else if (e.at === 'door') { routeTo(brommie, currentRoom, null, { x: room.doorX, z: CORRIDOR.z }); brommie.path.push(end); }
    else routeTo(brommie, currentRoom, room, end);
    phase = 'walk';
    brommie.rm.setAction(null);
    brommie.rm.setState(e.state === 'celebrating' ? 'idle' : e.state);
    brommie.rm.setFold(0);
    setCaption(`Walking to the ${room.name}`, e);
  }

  function arrive() {
    const e = RUN[step];
    if (e.at === 'exit') { // out through the entrance: the office is empty again
      phase = 'act'; actT = 0;
      brommie.holder.visible = false;
      setCaption(e.text, e);
      return;
    }
    const room = rooms[e.room];
    phase = 'act'; actT = 0;
    if (e.at !== 'door') currentRoom = room;
    if (e.action === 'reading' || e.action === 'editing' || e.action === 'testing') room.visits++;
    brommie.rm.setState(e.state);
    brommie.rm.setAction(e.action, e.label);
    brommie.rm.setStatus(e.deny ? 'error' : e.approve ? 'waiting' : '');
    const f = e.at === 'door' ? { x: room.doorX, z: room.doorZ + 1 } : room.face;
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

  // ---------- Live agents (Phase 6): one Brommie per session, one helper per subagent ----------
  const LIVE = !DEMO;
  const crew = new Map(); // agent id -> bot
  const leaving = new Set(); // bots walking out through the entrance after their session left the list
  let followed = null, laneSeq = 0, liveAgents = [];
  // Helper handover (DASH-5 Phase 6 step 4): a finished helper walks to its lead, hands over a typed item, is thanked and
  // leaves by the entrance (office-handover.js decides the order; the helper bot lives in `leaving` meanwhile).
  const handovers = createHandovers();
  const items = createHandoverItems(THREE);
  const hand = new Map(); // helper id -> { bot, lead, item, mesh, carrier }
  const thanks = new Map(); // lead id -> the thank-you bubble element
  const reducedQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let reducedForce = null; // debug hook: pretend reduced motion is on or off
  const reduced = () => (reducedForce ?? Boolean(reducedQuery?.matches));
  const roomOf = (p) => { const id = regionAt(rooms, p); return id && id !== 'corridor' ? rooms[id] : null; };
  const ROUTE_ROOM = (pose) => rooms[pose.room] || rooms.general;
  function setBotRole(bot, role) {
    if (bot.role === role || !ROLES[role]) return;
    bot.role = role;
    bot.rm.setRole(officeRole(role));
    ctx.tuneLights(bot.holder); // a new role can build a new prop with new materials
  }
  function disposeBot(bot) {
    scene.remove(bot.holder);
    bot.rm.dispose?.();
    bot.shadow.geometry.dispose(); bot.shadow.material.dispose(); bot.ring.material.dispose();
    const i = robots.indexOf(bot); if (i >= 0) robots.splice(i, 1);
    leaving.delete(bot);
    if (followed === bot) followed = null;
    syncReactions();
  }
  /** Walks a bot to `end` in `toRoom`: straight there inside one room, otherwise by door and corridor lane. */
  function sendTo(bot, end, toRoom) {
    const p = bot.holder.position;
    const from = roomOf(p);
    if (from && from === toRoom) bot.path = [V(end)];
    else bot.path = routePoints(from, toRoom, end, laneFor(laneSeq++ % 8)).map(V);
  }
  function retarget(bot, entry) {
    const prev = bot.entry;
    bot.entry = entry;
    const pose = entry.pose, room = ROUTE_ROOM(pose);
    const end = standPoint(rooms, pose, entry.slot);
    setBotRole(bot, pose.role);
    bot.rm.setStatus(statusOf(bot, pose));
    // Same destination: a walker keeps its route (it takes up the new action on arrival); a worker only
    // changes what it is doing. Each tool call sends an update, so this is the common case.
    const samePlace = prev && prev.pose.room === pose.room && prev.pose.at === pose.at && prev.slot === entry.slot;
    if (samePlace && bot.phase === 'walk') return;
    if (samePlace && bot.phase !== 'leave') { arriveBot(bot, prev); return; }
    const p = bot.holder.position;
    // Same room: keep working and glide over to the next station, so a new tool never flickers through a walk pose
    // and never leaves the room (DASH-5 D15).
    const near = roomOf(p) === room;
    if (near) { bot.path = [V(end)]; arriveBot(bot, prev); return; }
    sendTo(bot, end, room);
    bot.phase = 'walk';
    bot.rm.setFold(0);
    bot.rm.setAction(null);
    bot.rm.setState(pose.state === 'celebrating' ? 'idle' : pose.state);
  }
  function arriveBot(bot, prev = null) {
    const pose = bot.entry.pose, room = ROUTE_ROOM(pose);
    bot.phase = 'act';
    bot.rm.setFold(0);
    bot.rm.setState(pose.state);
    bot.rm.setAction(OFFICE_POSE_ACTION[bot.handing ? 'read' : pose.officePose], pose.label); // one of the five Office poses; a lead reading a handed-over item keeps the read pose
    bot.rm.setStatus(statusOf(bot, pose));
    const f = stationOf(room, pose.at).face;
    const p = bot.holder.position;
    bot.goalYaw = f ? Math.atan2(f.x - p.x, f.z - p.z) : view.yaw;
    if (pose.status === 'waiting' && prev?.pose.status !== 'waiting') bot.rm.wave(); // asks for the developer from its own desk
    if (['reading', 'editing', 'testing'].includes(pose.action) && prev?.pose.room !== pose.room) room.visits++;
    syncReactions();
  }
  // A new lead appears at the entrance (a lane offset keeps two arrivals apart) and walks to its room; a helper
  // appears beside its lead.
  function spawnBot(entry) {
    const bot = makeBrommie(entry.pose.role, entry.helper ? 0.38 : 0.78, entry.helper ? 'simple' : 'full');
    const parent = entry.parentId ? crew.get(entry.parentId) : null;
    if (parent) {
      bot.holder.position.copy(parent.holder.position).add(new THREE.Vector3(0.6, 0, 0.5));
      bot.speed = 3.2;
    } else {
      const at = entrancePoint(laneFor(laneSeq++ % 8));
      bot.holder.position.set(at.x, 0, at.z);
    }
    bot.yaw = bot.goalYaw = view.yaw; bot.holder.rotation.y = view.yaw;
    bot.phase = 'walk';
    return bot;
  }
  // A lead walks back to the entrance and leaves. A helper that finished while its lead is still at work hands over
  // first; a helper whose lead ended before it (or that was stopped) leaves by the entrance with nothing to hand over.
  function exitBot(bot) {
    bot.path = routePoints(roomOf(bot.holder.position), null, entrancePoint(laneFor(laneSeq++ % 8)), laneFor(laneSeq % 8)).map(V);
    bot.phase = 'leave';
    leaving.add(bot);
    syncReactions();
    bot.rm.setAction(null); bot.rm.setStatus(''); bot.rm.setState('idle');
  }
  function leave(bot) {
    const leadIds = new Set([...crew].filter(([, b]) => !b.entry?.helper).map(([id]) => id));
    const plan = bot.entry?.helper ? handoverFor(bot.agent, liveAgents, leadIds) : null;
    const lead = plan && crew.get(plan.leadId);
    if (!lead || leaving.has(lead)) { exitBot(bot); return; }
    const given = handovers.add(bot.id, plan.leadId, plan.item, { reduced: reduced() });
    if (!given) { exitBot(bot); return; }
    if (given.mode === 'bubble') { disposeBot(bot); return; } // reduced motion: no walk, only the lead's thank-you bubble
    const mesh = items.make(plan.item);
    scene.add(mesh);
    hand.set(bot.id, { bot, lead, item: plan.item, mesh, carrier: bot });
    bot.phase = 'hand'; bot.slot = given.slot;
    leaving.add(bot);
    bot.rm.setAction(null); bot.rm.setStatus(''); bot.rm.setState('idle');
    walkToLead(bot, lead);
  }
  const spotBeside = (bot, lead) => handoverSpot(roomOf(lead.holder.position), lead.holder.position, bot.slot);
  function walkToLead(bot, lead) { sendTo(bot, spotBeside(bot, lead), roomOf(lead.holder.position)); }
  function handArrive(bot) {
    const e = hand.get(bot.id);
    if (!e) return;
    const spot = spotBeside(bot, e.lead), p = bot.holder.position;
    if (Math.hypot(spot.x - p.x, spot.z - p.z) > 0.5) { walkToLead(bot, e.lead); return; } // the lead moved on: follow
    handovers.arrive(bot.id);
    bot.goalYaw = Math.atan2(e.lead.holder.position.x - p.x, e.lead.holder.position.z - p.z);
  }
  const canServe = (leadId) => { const b = crew.get(leadId); return Boolean(b && b.phase === 'act' && !b.path.length && !leaving.has(b)); };
  function endHandover(helperId) {
    const e = hand.get(helperId);
    if (!e) return;
    scene.remove(e.mesh);
    hand.delete(helperId);
  }
  function onBeat(ev) {
    const e = hand.get(ev.helperId);
    if (!e) return;
    const lead = e.lead, h = e.bot;
    if (ev.type === 'take') {
      lead.goalYaw = Math.atan2(h.holder.position.x - lead.holder.position.x, h.holder.position.z - lead.holder.position.z);
      lead.rm.wave();
    } else if (ev.type === 'thank') {
      e.carrier = lead; // the lead holds it now
    } else if (ev.type === 'release') {
      if (h.phase === 'hand') exitBot(h);
    } else if (ev.type === 'read') {
      lead.handing = true;
      lead.rm.setAction(OFFICE_POSE_ACTION.read, '');
    } else if (ev.type === 'done') {
      lead.handing = false;
      endHandover(ev.helperId);
      if (lead.entry && lead.phase === 'act') arriveBot(lead, lead.entry); // carries on at its station
    }
  }
  // Each frame: serve the queue, carry the item with whoever holds it, and keep the thank-you bubble over the lead.
  function updateHandovers(dt) {
    for (const ev of handovers.tick(dt, canServe)) onBeat(ev);
    for (const e of hand.values()) {
      const c = e.carrier, p = c.holder.position, big = c === e.lead;
      const d = big ? 0.42 : 0.2;
      e.mesh.position.set(p.x + Math.sin(c.yaw) * d, big ? 0.95 : 0.5, p.z + Math.cos(c.yaw) * d);
      e.mesh.rotation.y = c.yaw;
      e.mesh.scale.setScalar(big ? 1.35 : 1);
    }
    let rect = null, panelRect = null;
    for (const [id, bot] of crew) {
      const text = handovers.bubbleFor(id);
      let el = thanks.get(id);
      if (!text) { if (el) { el.remove(); thanks.delete(id); } continue; }
      if (!el) {
        el = document.createElement('div');
        el.className = 'office-thanks'; el.setAttribute('role', 'status'); el.textContent = text;
        panel.appendChild(el); thanks.set(id, el);
      }
      rect = rect || renderer.domElement.getBoundingClientRect();
      panelRect = panelRect || panel.getBoundingClientRect();
      headAt.copy(bot.holder.position); headAt.y += 1.5 * bot.holder.scale.y; headAt.project(camera);
      el.style.display = headAt.z > -1 && headAt.z < 1 ? '' : 'none';
      el.style.left = `${rect.left - panelRect.left + ((headAt.x + 1) / 2) * rect.width}px`;
      el.style.top = `${rect.top - panelRect.top + ((1 - headAt.y) / 2) * rect.height}px`;
    }
    for (const [id, el] of thanks) if (!crew.has(id)) { el.remove(); thanks.delete(id); }
  }
  // What the rooms show now: every Brommie that stands at its station makes that station glow or shows a draft, and the
  // boards pick out the ticket or case file it works on (office-stations.js). A walker or a leaver shows nothing.
  function syncReactions() {
    const working = [...crew.values()].filter((b) => b.phase === 'act' && b.entry && !leaving.has(b));
    const list = reactionsFor(working.map((b) => b.entry), (ctx.officeData?.security || []).map((r) => r.repo));
    fx.apply(list);
    anim.setFocus(focusFor(list));
  }
  function applyAgents(agentState) {
    if (!LIVE || !agentState) return;
    liveAgents = Array.isArray(agentState.agents) ? agentState.agents : [];
    const entries = castAgents(liveAgents, agentState.maxAgents || 8);
    const ids = new Set(entries.map((e) => e.id));
    for (const [id, bot] of crew) {
      if (ids.has(id)) continue;
      crew.delete(id);
      // A lead that ends drops every handover it was part of: its helpers leave by the entrance without one.
      for (const d of handovers.cancelLead(id)) {
        const e = hand.get(d.helperId);
        if (e?.bot.phase === 'hand') exitBot(e.bot);
        endHandover(d.helperId);
      }
      leave(bot);
    }
    for (const e of entries) {
      let bot = crew.get(e.id);
      if (!bot) { bot = spawnBot(e); bot.entry = null; crew.set(e.id, bot); }
      bot.id = e.id;
      bot.agent = e.agent;
      if (castChanged(bot.entry, e)) retarget(bot, e);
      else bot.entry = e;
    }
    if (followed && !crew.has(followed.id)) {
      followed = null;
      if (controls.following) controls.setFollow(true); // the camera moves to the first lead; rename the chip
    }
    if (cardBot && !crew.has(cardBot.id)) { $('officeAgentCard').classList.add('hidden'); cardBot = null; }
    applyChatFocus();
    paintCaption();
    syncReactions();
  }
  // The focused chat panel's Brommie and its helpers stand on a ring in their role colour (DASH-2 Phase 5).
  // A leaving Brommie loses its ring. The ring pulses gently on the lead so it reads from the overview.
  function applyChatFocus() {
    const { lead, helpers } = highlightFor(liveAgents, chatFocus);
    for (const bot of robots) {
      const on = Boolean(bot.id) && crew.get(bot.id) === bot && (lead.has(bot.id) || helpers.has(bot.id));
      bot.ring.visible = on;
      bot.ringLead = on && lead.has(bot.id);
    }
  }
  // A chat panel with a parked approval lights the amber lamp on its Brommie where it stands, even when
  // the panel is hidden (DASH-2 Phase 4). Telemetry alone does not see a permission request.
  const statusOf = (bot, pose) => (chatWaiting.has(bot.id) ? 'waiting' : pose.status);
  function applyChatWaiting() {
    for (const bot of crew.values()) if (bot.entry && bot.phase !== 'leave') bot.rm.setStatus(statusOf(bot, bot.entry.pose));
  }
  // The approval bubble asks where a Brommie's head is on screen (office-anchors.js).
  const headAt = new THREE.Vector3();
  setLocator((id) => {
    const bot = LIVE ? crew.get(id) : null;
    if (!bot || !alive) return null;
    headAt.copy(bot.holder.position);
    headAt.y += 1.45 * bot.holder.scale.y;
    headAt.project(camera);
    if (headAt.z > 1 || headAt.z < -1) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width) return null;
    return { x: rect.left + ((headAt.x + 1) / 2) * rect.width, y: rect.top + ((1 - headAt.y) / 2) * rect.height };
  });
  const leadBot = () => followed || [...crew.values()].find((b) => !b.entry?.helper) || null;
  function paintCaption() {
    if (!LIVE) return;
    const a = leadBot()?.agent;
    const live = liveAgents.filter((x) => !x.parentId && !x.primary && (x.runStatus === 'running' || x.runStatus === 'waiting')).length;
    ui.skill.textContent = a?.slashCommand || (live ? `${live} live` : 'idle');
    ui.state.textContent = a ? a.message || a.name || 'Working' : 'Nobody at work';
    ui.path.textContent = a?.filePath || '';
  }
  function updateLive(dt) {
    const bots = [...crew.values(), ...leaving];
    for (const bot of bots) {
      if (bot.path.length && stepBot(bot, dt)) {
        if (bot.phase === 'walk') arriveBot(bot);
        else if (bot.phase === 'hand') handArrive(bot);
        else if (bot.phase === 'leave') { disposeBot(bot); continue; }
      }
      // Standing Brommies step apart; walkers keep their lanes. The push never crosses a wall.
      if (!bot.path.length) {
        const p = bot.holder.position;
        const r = bot.entry?.helper ? 0.55 : 0.9;
        const push = separation(p, bots.filter((o) => o !== bot).map((o) => o.holder.position), r);
        if (push.x || push.z) {
          const next = { x: p.x + push.x * dt, z: p.z + push.z * dt };
          if (regionAt(rooms, next) === regionAt(rooms, p)) { p.x = next.x; p.z = next.z; }
        }
      }
      turnBot(bot, dt);
      if (bot.ringLead) bot.ring.material.opacity = 0.6 + 0.3 * Math.sin(simT * 3);
    }
  }
  const activeRooms = () => {
    const set = new Set();
    for (const b of crew.values()) if (b.phase === 'act') set.add(ROUTE_ROOM(b.entry.pose));
    return set;
  };
  // The Brommie under the pointer: the nearest robot mesh hit, ignoring the soft ground shadow.
  function pickBot(ev) {
    const holders = LIVE ? [...crew.values()].map((b) => b.holder) : [brommie.holder];
    const hit = cast(ev).intersectObjects(holders, true).find((h) => !h.object.userData.noPick && shown(h.object));
    for (let o = hit?.object; o; o = o.parent) if (o.userData.bot) return o.userData.bot;
    return null;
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
      }
    }
    if (LIVE) { updateLive(dt); updateHandovers(dt); }
    else turnBot(brommie, dt);
    updateHelpers(dt);
    const busy = LIVE ? activeRooms() : null;
    for (const r of R) {
      const on = LIVE ? busy.has(r) : currentRoom === r && phase === 'act';
      r.active += ((on ? 1 : 0) - r.active) * Math.min(1, dt * 3);
      r.strip.material.emissiveIntensity = 0.35 + r.active * 2.4 + (controls.hovered === r ? 0.8 : 0);
      r.heat.material.opacity = Math.min(0.32, r.visits * 0.06) + r.active * 0.12;
      const pal = PAL[ctx.theme];
      r.panel.intensity = pal.panel + r.active * (pal.panelActive - pal.panel);
    }
    const w = rooms.workshop, da = simT - denyT;
    w.doorMat.opacity = da < 3.6 ? Math.min(1, da * 4) * Math.min(1, (3.6 - da) * 2) * (0.35 + 0.15 * Math.sin(simT * 10)) : 0;
    fx.update(simT);
    rooms.workflow.ring.rotation.z += dt * 0.5;
    for (const s of rooms.workflow.slabs) {
      const { n, i } = s.userData;
      const a = view.yaw + (i - (n - 1) / 2) * 0.85; // a shallow arc facing the viewer, so the numbers stay readable
      s.position.set(21 + Math.sin(a) * 0.95, 1.25 + Math.sin(simT * 1.1 + i) * 0.04, 2.6 + Math.cos(a) * 0.95);
      s.rotation.y = a;
    }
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
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  // The link under the pointer on a board (a ticket chip, or the board itself), if a board is the
  // nearest thing there. A floor in front of the board wins, so a click on a room still focuses it.
  function boardLink(ev) {
    const rc = cast(ev);
    const hit = rc.intersectObjects(ctx.boards, false).find((h) => h.uv && shown(h.object));
    if (!hit) return null;
    const floor = rc.intersectObjects(ctx.roomFloors, false)[0];
    if (floor && floor.distance < hit.distance) return null;
    return displays.linkAt(hit.object.userData.board, hit.uv.x, hit.uv.y);
  }
  // Hands the link to app.js through the same window events the PRs and Galaxy tabs use.
  function openLink(link) {
    if (link.ticket) window.dispatchEvent(new CustomEvent('workspace-open-ticket', { detail: { ticketId: link.ticket } }));
    else if (link.wiki) window.dispatchEvent(new CustomEvent('open-wiki', { detail: { path: link.wiki } }));
    else if (link.view) window.dispatchEvent(new CustomEvent('workspace-open-view', { detail: { view: link.view } }));
  }
  const controls = createOfficeControls({
    ctx, rooms, panel, visible,
    pickRoom: (ev) => cast(ev).intersectObjects(ctx.roomFloors, false)[0]?.object.userData.room || null,
    pickBot,
    followTarget: () => (LIVE ? leadBot() : brommie)?.holder.position,
    followName: () => (LIVE && leadBot()?.agent?.name) || 'Brommie',
    // Open chat panels cover part of the floor: a followed Brommie stands in the widest strip they leave.
    followShift: () => {
      const rect = renderer.domElement.getBoundingClientRect();
      const cx = freeCentreX(rect.width, coverRects().map((r) => ({ x: r.left - rect.left, w: r.width })));
      return cx == null ? null : { x: cx - rect.width / 2, y: 0 };
    },
    // Every other Brommie for the mini map; the followed (or first) one is the map's main dot.
    mapBots: () => {
      if (!LIVE) return [];
      const lead = leadBot();
      return [...crew.values()].filter((b) => b !== lead).map((b) => ({ x: b.holder.position.x, z: b.holder.position.z, accent: OFFICE_ACCENT, helper: Boolean(b.entry?.helper) }));
    },
    // A click on a live Brommie follows it and opens the same robot menu as its pod (app.js, robot-pod.js).
    // A Brommie whose chat has a panel opens that panel instead (DASH-2 Phase 5, chat-panels.js).
    onBot: LIVE ? (bot) => {
      followed = bot;
      controls.setFollow(true);
      paintCaption();
      if (!bot.id) return;
      const ask = { agentId: bot.id, parentId: bot.entry?.parentId || null, handled: null };
      window.dispatchEvent(new CustomEvent('office-agent-click', { detail: ask }));
      if (!ask.handled) window.dispatchEvent(new CustomEvent('workspace-open-agent', { detail: { agentId: bot.id } }));
    } : null,
    boardLink,
    openLink,
  });
  $('officeOverview').onclick = () => controls.overview();

  // Hover card: who this Brommie is, what it is doing, and on which file. Structural summaries only.
  const card = $('officeAgentCard');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let cardBot = null;
  renderer.domElement.addEventListener('pointermove', (ev) => {
    const bot = LIVE && !ev.buttons ? pickBot(ev) : null;
    if (!bot?.agent) { if (cardBot) { card.classList.add('hidden'); cardBot = null; } return; }
    if (bot !== cardBot || card.dataset.sig !== bot.agent.updatedAt) {
      const c = agentCard(bot.agent);
      card.dataset.sig = bot.agent.updatedAt || '';
      card.style.setProperty('--card-accent', OFFICE_ACCENT);
      card.innerHTML = `<b>${esc(c.title)}</b><div class="meta">${esc(c.meta)}</div><div class="status">${esc(c.status)}</div><div>${esc(c.message)}</div><div class="file">${esc(c.file)}</div><div class="hint">Click to follow and open its menu</div>`;
      cardBot = bot;
    }
    const rect = panel.getBoundingClientRect();
    const x = Math.min(ev.clientX - rect.left + 16, rect.width - 310), y = Math.max(8, ev.clientY - rect.top - 12);
    card.style.left = `${Math.max(8, x)}px`; card.style.top = `${y}px`;
    card.classList.remove('hidden');
  });
  renderer.domElement.addEventListener('pointerleave', () => { card.classList.add('hidden'); cardBot = null; });

  // ---------- Controls ----------
  $('officeApprove').onclick = () => { waiting = false; $('officeApproveBox').classList.add('hidden'); brommie.rm.setStatus(''); next(); };
  if (DEMO) {
    $('officePlay').onclick = (ev) => { playing = !playing; ev.target.textContent = playing ? 'Pause' : 'Play'; };
    $('officeSpeed').onclick = (ev) => { speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1; ev.target.textContent = `${speed}×`; };
    $('officeRestart').onclick = restart;
  }

  // Follow the dashboard theme toggle.
  new MutationObserver(() => {
    const t = currentTheme();
    if (t === ctx.theme) return;
    ctx.setTheme(t);
    for (const b of robots) b.rm.setTheme(t);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  function restart() {
    clearHelpers();
    for (const t of trail) { scene.remove(t.m); t.m.material.dispose(); }
    trail.length = 0;
    for (const r of R) { r.visits = 0; r.active = 0; }
    setStack(-1);
    step = -1; simT = 0; waiting = false; phase = 'idle'; denyT = -99;
    $('officeApproveBox').classList.add('hidden');
    currentRoom = null; // the run starts at the entrance
    const at = entrancePoint();
    brommie.holder.position.set(at.x, 0, at.z);
    brommie.holder.visible = true;
    brommie.yaw = brommie.goalYaw = view.yaw;
    setRole('analyst');
    brommie.rm.setStatus(''); brommie.rm.setFold(0);
    ui.skill.textContent = RUN[0].skill;
    next();
  }
  for (const r of R) { r.visits = 0; r.active = 0; }

  // ---------- Loop ----------
  ctx.placeCamera();
  if (DEMO) restart();
  else {
    // No idle Brommie: the one made above is only the template for the demo and the bench. A live office starts
    // empty, and each session's Brommie appears at the entrance. The bench keeps it, parked in the General room.
    if (BENCH) {
      const at = rooms.general.spot;
      brommie.holder.position.set(at.x, 0, at.z);
      brommie.yaw = brommie.goalYaw = view.yaw; brommie.holder.rotation.y = view.yaw;
      brommie.rm.setState('idle');
    } else disposeBot(brommie);
    paintCaption();
  }
  let raf = 0, last = performance.now(), fresh = true, benchPaint = 0, mapsStarted = false, alive = true;
  renderer.shadowMap.autoUpdate = false;
  let shadowSig = '';
  const shadowSignature = () => `${view.quarter}|${ctx.walls.map((w) => w.lift.toFixed(3)).join(',')}`;
  const frameTimes = [];
  let contextLost = false;
  function frame(now) {
    raf = 0;
    if (contextLost) { last = now; fresh = true; raf = requestAnimationFrame(frame); return; } // nothing to draw until the context returns
    const interval = now - last;
    const dt = Math.min(0.05, interval / 1000); last = now;
    if (playing) update(dt * speed);
    controls.update(dt);
    ctx.placeCamera();
    ctx.updateHolograms(dt, controls.hovered === controls.focused ? null : controls.hovered, camera, now / 1000);
    // The sun never moves and nothing that casts a sun shadow animates (Brommies, LEDs, slabs and rings
    // cast none), so its shadow map renders only while an outer wall lowers or rises (its wall mounts
    // hide with it) or the view turns to a new quarter.
    const sig = shadowSignature();
    if (sig !== shadowSig) { shadowSig = sig; renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);
    // The first frame after a start or a tab switch measures the pause, not the render: skip it.
    if (!fresh) {
      frameTimes.push(interval); if (frameTimes.length > 240) frameTimes.shift();
    }
    fresh = false;
    // Draw the real surface maps once the office is on screen, in idle slices.
    if (!mapsStarted) { mapsStarted = true; lib.build({ isAlive: () => alive }); }
    if (BENCH && now - benchPaint > 500) { benchPaint = now; $('officeBench').textContent = Object.entries(benchStats()).map(([k, v]) => `${k.padEnd(12)} ${v}`).join('\n'); }
    raf = requestAnimationFrame(frame);
  }
  function setActive(on) {
    if (on && !raf) { last = performance.now(); fresh = true; raf = requestAnimationFrame(frame); }
    else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function benchStats() {
    const info = renderer.info;
    return {
      dpr: renderer.getPixelRatio(), budgetMs: +FRAME_BUDGET_MS.toFixed(1),
      boot: `load ${bootTimes.loadMs} + build ${bootTimes.buildMs} + compile ${bootTimes.compileMs} ms`,
      p95Ms: +percentile(frameTimes, 0.95).toFixed(1), medianMs: +percentile(frameTimes, 0.5).toFixed(1),
      drawCalls: info.render.calls, triangles: info.render.triangles, programs: info.programs?.length ?? 0,
      textures: info.memory.textures, geometries: info.memory.geometries,
      meshes: `${ctx.mergeStats.before} -> ${ctx.mergeStats.after}`, bots: robots.length,
      maps: lib.stats.done ? `${lib.stats.mode} ${Math.round(lib.stats.builtMs)} ms, longest main-thread step ${lib.stats.longestSliceMs.toFixed(1)} ms` : `building (${lib.stats.mode || 'waiting'})`,
    };
  }

  // GPU-synced cost at the current panel size, without vsync. A readPixels after every frame would wait
  // for the display's refresh (a 16.7 ms floor on a 60 Hz screen), so frames are drawn in batches of
  // `batch` and one 1-pixel readPixels ends each batch; each sample is the batch time over its frames.
  // The time is real CPU + GPU work rather than rAF pacing. Bench and debugging only.
  function measure(samples = 30, batch = 8) {
    const gl = renderer.getContext(), px = new Uint8Array(4);
    const run = () => { for (let i = 0; i < batch; i++) renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    for (let i = 0; i < 3; i++) run();
    const total = [];
    for (let i = 0; i < samples; i++) { const t0 = performance.now(); run(); total.push((performance.now() - t0) / batch); }
    const W = renderer.domElement.width, H = renderer.domElement.height;
    const sm = ctx.key.shadow.map;
    const row = {
      buffer: `${W}x${H}`, medianMs: +percentile(total, 0.5).toFixed(1), p95Ms: +percentile(total, 0.95).toFixed(1),
      drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      canvasMB: Math.round((W * H * (4 * 4 + 4 * 4 + 4)) / 1048576), // 4x MSAA colour + depth, plus the resolved colour
      shadowMB: sm ? Math.round((sm.width * sm.height * 8) / 1048576) : 0,
      textureMB: Math.round((Object.keys(lib.kinds).length ? 7 * 3 * 512 * 512 * 4 * 1.33 : 0) / 1048576),
    };
    row.totalMB = row.canvasMB + row.shadowMB + row.textureMB;
    return row;
  }

  // Debug hook: fast-forward the run and jump the camera without waiting on the clock.
  window.__office = {
    demo: DEMO,
    advance(sec) { for (let t = 0; t < sec; t += 0.05) update(0.05); },
    until(fn, max = 120) { let t = 0; while (!fn() && t < max) { update(0.05); t += 0.05; } return t; },
    get step() { return step; },
    get phase() { return phase; },
    get running() { return Boolean(raf); },
    get rings() { return [...crew].filter(([, b]) => b.ring.visible).map(([id, b]) => [id, b.ringLead ? 'lead' : 'helper']); },
    get followedId() { return followed?.id || null; },
    get bots() { return robots.map((b) => [b.role, +b.holder.position.x.toFixed(1), +b.holder.position.z.toFixed(1), b.stage || b.phase || '']); },
    // Live cast: [agent id, room, at, phase, x, z] per Brommie, and a way to feed a made-up agent list.
    get fx() { return fx.active; },
    get crew() { return [...crew.values()].map((b) => [b.id, b.entry?.pose.room, b.entry?.pose.at, b.phase, +b.holder.position.x.toFixed(1), +b.holder.position.z.toFixed(1)]); },
    applyAgents,
    // Handover: [helper id, phase, lead id, item], the visible thank-you bubbles, and a switch for reduced motion.
    get hand() { return [...hand].map(([id, e]) => [id, handovers.phaseOf(id) || e.bot.phase, e.lead.id, e.item]); },
    get thanks() { return [...thanks.keys()]; },
    setReducedMotion(on) { reducedForce = on; },
    get camera() { return camera; },
    approve: () => $('officeApprove').click(),
    focus: (id) => { controls.focusRoom(rooms[id]); controls.update(10); },
    overview: () => { controls.overview(); controls.update(10); },
    turn: (n = 1) => { controls.turn(n); controls.update(10); },
    get view() { return { x: +view.target.x.toFixed(2), z: +view.target.z.toFixed(2), zoom: +view.zoom.toFixed(2), quarter: view.quarter, pitch: +view.pitch.toFixed(3), following: controls.following }; },
    walls: () => ctx.walls.map((w) => +w.lift.toFixed(2)),
    info: () => renderer.info.render,
    bench: benchStats,
    measure,
    maps: () => ({ ...lib.stats }),
    get scene() { return scene; },
  };

  // Locate in a chat panel: follow that chat's lead Brommie. Returns false when it has none in the Office.
  function followSession(ids) {
    const want = new Set(ids || []);
    const bot = [...crew.values()].find((b) => !b.entry?.helper && want.has(b.id));
    if (!bot) return false;
    followed = bot;
    controls.setFollow(true);
    paintCaption();
    return true;
  }

  // A lost WebGL context (GPU reset, driver update, too many contexts) blanks the canvas. Pause, and when
  // the browser restores it redraw what three.js cannot re-upload by itself: the environment map is a render
  // target, and the sun shadow map is only drawn on demand. If it never returns, rebuild the whole view.
  const contextWatch = watchContextLoss(renderer.domElement, {
    onLost() { contextLost = true; setLoading('The 3D view lost its graphics context. Restoring…'); },
    onRestored() {
      try {
        ctx.rebuildEnvironment();
        shadowSig = ''; renderer.shadowMap.needsUpdate = true;
        renderer.compileAsync(scene, camera).catch(() => {});
      } catch (err) { console.error('[office] restore failed; rebuilding', err); rebuildOffice(); return; }
      contextLost = false; setLoading(null);
    },
    onGaveUp() { console.warn('[office] the graphics context did not come back; rebuilding the view'); rebuildOffice(); },
  });

  function stop() { alive = false; setLocator(null); setActive(false); }
  // Leaving the Office for good: stop, then free the renderer, textures, environment and shadow maps.
  // The 3D Off button only calls setActive(false), so turning it back on resumes at once.
  function dispose() { stop(); items.dispose(); for (const el of thanks.values()) el.remove(); thanks.clear(); contextWatch.stop(); disposeScene({ renderer, scene }); if (live === ctx) live = null; }
  return { setActive, applyData: anim.applyData, applyAgents, applyChatWaiting, applyChatFocus, followSession, stop, dispose };
}

// Tear the office down and boot a fresh one (a context that never returned).
function rebuildOffice() {
  office?.dispose();
  office = null; booting = null; bootFailed = false;
  setLoading('Rebuilding the 3D view…');
  sync();
}
window.addEventListener('pagehide', (e) => { if (!e.persisted) office?.dispose(); });

function showError(err) {
  console.error('[office]', err);
  setLoading(`The office could not start: ${err?.message || err}. Open the Office tab again to retry.`);
}

// Chats with a parked approval (chat-panels.js), by session id: their Brommies show the amber lamp.
let chatWaiting = new Set();
window.addEventListener('chat-waiting', (e) => {
  chatWaiting = new Set(e.detail?.sessionIds || []);
  office?.applyChatWaiting();
});

// The focused chat panel's session ids (chat-panels.js): its Brommie and helpers stand on a ring.
let chatFocus = [];
window.addEventListener('chat-focus', (e) => {
  chatFocus = Array.isArray(e.detail?.sessionIds) ? e.detail.sessionIds : [];
  office?.applyChatFocus();
});
window.addEventListener('office-follow-agent', (e) => {
  const found = office?.followSession(e.detail?.sessionIds);
  if (e.detail) e.detail.found = Boolean(found);
});

// Live agents: app.js re-sends each SSE `agent-state-updated` (and the agent state inside /api/overview) as a
// window event. The latest list is kept while the tab is closed, so the office opens on the current cast.
let agentState = null;
window.addEventListener('agent-state-updated', (e) => {
  agentState = e.detail || agentState;
  office?.applyAgents(agentState);
});
async function loadAgents() {
  if (agentState) return agentState;
  try {
    const res = await fetch('/api/agents', { cache: 'no-store' });
    if (res.ok) agentState = await res.json();
  } catch { /* the SSE stream fills it in */ }
  return agentState;
}

function sync() {
  if (tabActive) shell();
  announceScene();
  if (tabActive && threeD && !office && !booting && !bootFailed) {
    // A failed boot is retried with a short back-off and its half-built renderer removed; the error shows
    // only when every try failed, and the next visit to the tab (or the 3D button) tries again.
    booting = bootWithRetry({
      boot: () => boot(),
      cleanup: discardLive,
      onRetry: (err, attempt) => { console.warn(`[office] start ${attempt} failed, retrying`, err); setLoading('The office is retrying…'); },
    })
      .then(async (o) => { office = o; o.applyAgents(await loadAgents()); })
      .catch((err) => { bootFailed = true; showError(err); })
      .finally(() => { booting = null; sync(); });
    return;
  }
  office?.setActive(visible());
  if (dataDirty && visible()) refreshData();
}

// Live boards: app.js re-sends the SSE `workspace-updated` event as a window event. Changes arrive in
// bursts (a skill writes several files), so wait for a quiet moment, then refetch once and repaint only the
// boards whose data changed. A change while the tab is hidden waits until the tab is shown.
let dataDirty = false, refreshTimer = 0, refreshing = false;
async function refreshData() {
  if (!office || !visible() || refreshing) return;
  refreshing = true; dataDirty = false;
  try {
    const data = await loadData();
    stampData(data);
    const changed = office.applyData(data);
    if (changed.length) console.debug('[office] repainted', changed.join(', '));
  } catch (err) {
    dataDirty = true;
    console.warn('[office] live refresh failed; the boards keep their last data', err);
  } finally { refreshing = false; }
}
window.addEventListener('workspace-updated', () => {
  dataDirty = true;
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refreshData, 600);
});

window.addEventListener('workspace-view', (e) => {
  const was = tabActive;
  tabActive = e.detail?.view === 'office';
  if (tabActive && !was) bootFailed = false; // a new visit gets a fresh try
  sync();
});
document.addEventListener('visibilitychange', sync);
