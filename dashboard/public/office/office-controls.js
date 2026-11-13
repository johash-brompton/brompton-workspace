// Agent Office camera controls (DASH-1 Phase 2): pan, zoom, 90° turns, a temporary tilt, room focus, follow
// mode, a room switcher with a mini floor plan, a shortcut sheet and a remembered view. All maths lives in
// office-camera.js; this module only wires input and DOM to it.

import { FLOOR, CORRIDOR, ROLES, ROOM_ORDER } from './office-layout.js';
import {
  ZOOM_MIN, ZOOM_MAX, ZOOM_STEP, PITCH_DEFAULT, TARGET_Y,
  normQuarter, yawForQuarter, angleDelta, ease, clampZoom, clampPitch, clampTarget,
  panByPixels, panByKeys, zoomAtCursor, frameRoom, visibleFootprint, roomForKey, parseSavedView, serializeView,
} from './office-camera.js';

const STORE_KEY = 'brompton.office.view.v1';
const KEY_PAN_SPEED = 12; // metres per second at zoom 1
const DRAG_THRESHOLD = 4; // pixels before a press becomes a pan instead of a click
const SVG = 'http://www.w3.org/2000/svg';

const storage = {
  get() { try { return window.localStorage.getItem(STORE_KEY); } catch { return null; } },
  set(v) { try { window.localStorage.setItem(STORE_KEY, v); } catch { /* private window or blocked storage */ } },
};

/** The tooltip for a board link (office-displays.js regions). */
export function linkTitle(link) {
  if (link.ticket) return `Open ${link.ticket}`;
  if (link.wiki) return `Open ${link.wiki.replace(/^\.wiki\//, '')} in the Knowledge base`;
  if (link.view) return `Open the ${link.view[0].toUpperCase()}${link.view.slice(1)} view`;
  return '';
}

const editable = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

// pickBot(ev) returns the Brommie under the pointer (or null); onBot(bot) runs on a click on one. followName()
// names the followed Brommie for the crumb and chip; mapBots() lists the other Brommies for the mini map.
export function createOfficeControls({
  ctx, rooms, panel, visible, pickRoom, pickBot, followTarget, followShift = () => null, boardLink = () => null, openLink = () => {},
  onBot = null, followName = () => 'Brommie', mapBots = () => [],
}) {
  const { view, renderer, CENTER } = ctx;
  const canvas = renderer.domElement;
  const $ = (id) => panel.querySelector(`#${id}`);
  const reducedQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduced = () => Boolean(reducedQuery?.matches);

  let focused = null, hovered = null, following = false, atOverview = true;
  const held = new Set();

  // ---------- DOM: room switcher, toolbar, follow chip, help ----------
  const nav = document.createElement('div');
  nav.className = 'office-nav';
  nav.innerHTML = `
    <svg class="office-map" id="officeMap" viewBox="-0.6 -0.6 25.2 17.2" role="group" aria-label="Rooms"></svg>
    <div class="office-tools" role="toolbar" aria-label="Camera">
      <button type="button" class="office-icon" id="officeRotL" title="Turn left (Q)" aria-label="Turn the view left">⟲</button>
      <button type="button" class="office-icon" id="officeRotR" title="Turn right (E)" aria-label="Turn the view right">⟳</button>
      <span class="office-tool-sep"></span>
      <button type="button" class="office-icon" id="officeZoomOut" title="Zoom out (−)" aria-label="Zoom out">−</button>
      <input type="range" class="office-zoom" id="officeZoom" min="${Math.log(ZOOM_MIN)}" max="${Math.log(ZOOM_MAX)}" step="0.01" aria-label="Zoom">
      <button type="button" class="office-icon" id="officeZoomIn" title="Zoom in (+)" aria-label="Zoom in">+</button>
      <span class="office-tool-sep"></span>
      <button type="button" class="office-icon" id="officeFollowBtn" title="Follow Brommie (F)" aria-label="Follow Brommie" aria-pressed="false">◎</button>
      <button type="button" class="office-icon" id="officeHelpBtn" title="Shortcuts (?)" aria-label="Keyboard shortcuts" aria-expanded="false" aria-controls="officeHelp">?</button>
    </div>`;
  panel.appendChild(nav);

  const help = document.createElement('div');
  help.className = 'office-help hidden';
  help.id = 'officeHelp';
  help.setAttribute('role', 'dialog');
  help.setAttribute('aria-label', 'Office shortcuts');
  help.innerHTML = `
    <div class="office-help-head"><b>Moving around</b><button type="button" class="office-icon" id="officeHelpClose" aria-label="Close">×</button></div>
    <dl>
      <dt>Drag · arrows · WASD</dt><dd>Pan</dd>
      <dt>Wheel · pinch · + −</dt><dd>Zoom toward the pointer</dd>
      <dt>Two-finger swipe</dt><dd>Pan (trackpad)</dd>
      <dt>Q · E</dt><dd>Turn the view 90°</dd>
      <dt>Alt + drag</dt><dd>Tilt for a moment</dd>
      <dt>Click a room · 1–8</dt><dd>Go to a room</dd>
      <dt>Double-click Brommie · F</dt><dd>Follow Brommie</dd>
      <dt>Esc · Home</dt><dd>Back to the overview</dd>
      <dt>?</dt><dd>This sheet</dd>
    </dl>`;
  panel.appendChild(help);

  const chip = $('officeFollowChip');
  const zoomInput = $('officeZoom');
  let zoomDragging = false;

  // ---------- Mini floor plan ----------
  const map = $('officeMap');
  const el = (tag, attrs, parent = map) => {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    parent.appendChild(n);
    return n;
  };
  el('rect', { x: 0, y: 0, width: FLOOR.w, height: FLOOR.d, rx: 0.4, class: 'office-map-floor' });
  el('rect', { x: 0, y: CORRIDOR.z0, width: FLOOR.w, height: CORRIDOR.z1 - CORRIDOR.z0, class: 'office-map-corridor' });
  const mapRooms = {};
  ROOM_ORDER.forEach((id, i) => {
    const r = rooms[id];
    const g = el('g', { class: 'office-map-room', tabindex: '0', role: 'button', 'aria-label': `${r.name} (${i + 1})`, 'data-room': id });
    el('title', {}, g).textContent = `${i + 1} · ${r.name}`;
    el('rect', { x: r.x0 + 0.15, y: r.z0 + 0.15, width: r.x1 - r.x0 - 0.3, height: r.z1 - r.z0 - 0.3, rx: 0.35 }, g);
    el('rect', { x: r.doorX - 1, y: r.doorZ - 0.12, width: 2, height: 0.24, class: 'office-map-door', fill: ROLES[r.role].accent }, g);
    const t = el('text', { x: r.cx, y: r.cz + 0.5, 'text-anchor': 'middle' }, g);
    t.textContent = r.short;
    const n = el('text', { x: r.x0 + 0.75, y: r.z0 + 1.45, class: 'office-map-num' }, g);
    n.textContent = String(i + 1);
    mapRooms[id] = g;
    g.addEventListener('click', () => focusRoom(r));
    g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); focusRoom(r); } });
  });
  const mapView = el('polygon', { class: 'office-map-view', points: '' });
  const mapBot = el('circle', { r: 0.55, class: 'office-map-bot' });
  const mapOthers = [];

  // ---------- Camera goals ----------
  const setGoalTarget = (t) => { const c = clampTarget(t, FLOOR); view.goalTarget.set(c.x, c.y, c.z); };
  const goalState = () => ({ target: view.goalTarget, zoom: view.goalZoom, yaw: view.goalYaw, pitch: view.goalPitch, width: view.width, height: view.height });
  const liveState = () => ({ target: view.target, zoom: view.zoom, yaw: view.yaw, pitch: view.pitch, width: view.width, height: view.height });

  function setCrumb() { $('officeCrumb').textContent = focused ? focused.name : following ? followName() : atOverview ? 'Overview' : 'Free view'; }
  function setFollow(on) {
    following = Boolean(on);
    if (following) { atOverview = false; focused = null; }
    setCrumb();
    if (chip?.firstChild) chip.firstChild.textContent = `Following ${followName()} `;
    chip?.classList.toggle('hidden', !following);
    $('officeFollowBtn').setAttribute('aria-pressed', String(following));
    $('officeFollowBtn').classList.toggle('on', following);
  }
  /** Any manual move leaves room focus and follow mode. */
  function manual() {
    if (following) setFollow(false);
    focused = null;
    atOverview = false;
    setCrumb();
  }

  function focusRoom(r) {
    if (!r) return;
    setFollow(false);
    focused = r;
    atOverview = false;
    const f = frameRoom(r, goalState());
    setGoalTarget(f.target);
    view.goalZoom = f.zoom;
    setCrumb();
  }
  function overview() {
    setFollow(false);
    focused = null;
    atOverview = true;
    setGoalTarget(CENTER);
    view.goalZoom = 1;
    view.goalPitch = PITCH_DEFAULT;
    setCrumb();
  }
  function turn(step) {
    view.quarter = normQuarter(view.quarter + step);
    const yaw = yawForQuarter(view.quarter);
    view.goalYaw += angleDelta(view.goalYaw, yaw); // keep the angle continuous so the turn takes the short way
  }
  function zoomBy(factor, ndc = { x: 0, y: 0 }) {
    const z = zoomAtCursor(goalState(), view.goalZoom * factor, ndc);
    if (ndc.x || ndc.y) { manual(); setGoalTarget(z.target); }
    view.goalZoom = z.zoom;
  }
  const ndcOf = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return { x: ((ev.clientX - rect.left) / rect.width) * 2 - 1, y: -((ev.clientY - rect.top) / rect.height) * 2 + 1 };
  };
  /** Drag moves follow the pointer 1:1, so they skip the easing. */
  function panPixels(dx, dy) {
    manual();
    const t = panByPixels(liveState(), dx, dy);
    const c = clampTarget(t, FLOOR);
    view.target.set(c.x, c.y, c.z);
    view.goalTarget.copy(view.target);
  }

  // ---------- Pointer: drag to pan, Alt-drag to tilt, click a room, double-click Brommie ----------
  const pointers = new Map();
  let drag = null; // { mode: 'pan' | 'tilt', x, y, moved, pitch }
  let pinch = null; // { dist, mid }
  canvas.style.touchAction = 'none';

  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 && ev.button !== 1) return;
    if (ev.button === 1) ev.preventDefault(); // no autoscroll
    try { canvas.setPointerCapture(ev.pointerId); } catch { /* pointer already gone */ }
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      if (drag) drag.moved = true;
      return;
    }
    drag = { mode: ev.altKey && ev.button === 0 ? 'tilt' : 'pan', x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, moved: false, pitch: view.goalPitch };
  });
  canvas.addEventListener('pointermove', (ev) => {
    const p = pointers.get(ev.pointerId);
    if (p) { p.x = ev.clientX; p.y = ev.clientY; }
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      panPixels(mid.x - pinch.mid.x, mid.y - pinch.mid.y);
      if (pinch.dist > 0) zoomBy(dist / pinch.dist, ndcOf({ clientX: mid.x, clientY: mid.y }));
      pinch = { dist, mid };
      return;
    }
    if (drag) {
      if (!drag.moved && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) < DRAG_THRESHOLD) return;
      drag.moved = true;
      if (drag.mode === 'tilt') view.goalPitch = clampPitch(drag.pitch + (ev.clientY - drag.sy) * 0.004);
      else panPixels(ev.clientX - drag.x, ev.clientY - drag.y);
      drag.x = ev.clientX; drag.y = ev.clientY;
      canvas.classList.add('office-dragging');
      return;
    }
    hovered = pickRoom(ev);
    const link = boardLink(ev);
    panel.querySelector('.office-stage')?.classList.toggle('hover', Boolean(link) || (Boolean(hovered) && hovered !== focused));
    canvas.title = link ? linkTitle(link) : '';
  });
  function endPointer(ev) {
    pointers.delete(ev.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0 && drag) {
      if (drag.mode === 'tilt') view.goalPitch = PITCH_DEFAULT; // the tilt springs back
      // A press that never moved is a click; keep `drag` until the click event has read it.
      const d = drag;
      setTimeout(() => { if (drag === d) drag = null; }, 0);
      canvas.classList.remove('office-dragging');
    }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => { hovered = null; panel.querySelector('.office-stage')?.classList.remove('hover'); });
  canvas.addEventListener('click', (ev) => {
    const wasDrag = drag?.moved;
    drag = null;
    if (wasDrag || ev.detail > 1) return;
    const bot = onBot ? pickBot(ev) : null;
    if (bot) { onBot(bot); return; } // a click on a live Brommie follows it and opens its robot menu
    const link = boardLink(ev);
    if (link) { openLink(link); return; } // a board's ticket chip or number opens the view that owns it
    const r = pickRoom(ev);
    if (r) focusRoom(r);
  });
  canvas.addEventListener('dblclick', (ev) => { if (pickBot(ev)) setFollow(true); });
  canvas.addEventListener('auxclick', (ev) => { if (ev.button === 1) ev.preventDefault(); });

  // Wheel: a mouse wheel and a pinch (ctrlKey) zoom; a trackpad's two-finger swipe pans.
  canvas.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const px = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? view.height : 1;
    const dx = ev.deltaX * px, dy = ev.deltaY * px;
    if (ev.ctrlKey) { zoomBy(Math.exp(-dy * 0.01), ndcOf(ev)); return; }
    const trackpad = ev.deltaMode === 0 && (dx !== 0 || (Math.abs(dy) < 40 && !Number.isInteger(dy)));
    if (trackpad) { panPixels(-dx, -dy); return; }
    if (dy) zoomBy(dy < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, ndcOf(ev));
  }, { passive: false });

  // ---------- Toolbar ----------
  $('officeRotL').onclick = () => turn(-1);
  $('officeRotR').onclick = () => turn(1);
  $('officeZoomIn').onclick = () => zoomBy(ZOOM_STEP);
  $('officeZoomOut').onclick = () => zoomBy(1 / ZOOM_STEP);
  $('officeFollowBtn').onclick = () => { if (following) setFollow(false); else { focused = null; setCrumb(); setFollow(true); } };
  chip?.addEventListener('click', () => setFollow(false));
  zoomInput.addEventListener('input', () => { zoomDragging = true; view.goalZoom = clampZoom(Math.exp(Number(zoomInput.value))); });
  zoomInput.addEventListener('change', () => { zoomDragging = false; });
  const helpBtn = $('officeHelpBtn');
  function toggleHelp(open = help.classList.contains('hidden')) {
    help.classList.toggle('hidden', !open);
    helpBtn.setAttribute('aria-expanded', String(open));
  }
  helpBtn.onclick = () => toggleHelp();
  $('officeHelpClose').onclick = () => toggleHelp(false);

  // ---------- Keyboard ----------
  const PAN_KEYS = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1] };
  window.addEventListener('keydown', (ev) => {
    if (!visible() || editable(ev.target) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.target.closest?.('.drawer-backdrop:not(.hidden), .modal-backdrop:not(.hidden)')) return;
    const k = ev.key.toLowerCase();
    let handled = true;
    if (PAN_KEYS[k] && !ev.target.matches?.('input[type=range]')) { held.add(k); manual(); }
    else if (k === '+' || k === '=') zoomBy(ZOOM_STEP);
    else if (k === '-' || k === '_') zoomBy(1 / ZOOM_STEP);
    else if (k === 'q') turn(-1);
    else if (k === 'e') turn(1);
    else if (k === 'f') $('officeFollowBtn').click();
    else if (k === '?') toggleHelp();
    else if (k === 'escape') { if (!help.classList.contains('hidden')) toggleHelp(false); else overview(); }
    else if (k === 'home') overview();
    else if (roomForKey(k, ROOM_ORDER)) focusRoom(rooms[roomForKey(k, ROOM_ORDER)]);
    else handled = false;
    if (handled) ev.preventDefault();
  });
  window.addEventListener('keyup', (ev) => held.delete(ev.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());

  // ---------- Saved view ----------
  const saved = parseSavedView(storage.get(), FLOOR);
  if (saved) {
    view.target.set(saved.target.x, saved.target.y, saved.target.z);
    view.goalTarget.copy(view.target);
    view.zoom = view.goalZoom = saved.zoom;
    view.quarter = saved.quarter;
    view.yaw = view.goalYaw = yawForQuarter(saved.quarter);
    atOverview = saved.quarter === 0 && saved.zoom === 1 && saved.target.x === CENTER.x && saved.target.z === CENTER.z;
  }
  let lastSaved = '', saveT = 0;
  function maybeSave(dt) {
    saveT += dt;
    if (saveT < 1) return;
    saveT = 0;
    const s = serializeView({ target: view.goalTarget, zoom: view.goalZoom, quarter: view.quarter });
    if (s !== lastSaved) { lastSaved = s; storage.set(s); }
  }

  // ---------- Per frame ----------
  let mapT = 1;
  function update(dt) {
    if (held.size) {
      let sx = 0, sy = 0;
      for (const k of held) { const v = PAN_KEYS[k]; if (v) { sx += v[0]; sy += v[1]; } }
      if (sx || sy) {
        const t = panByKeys({ target: view.goalTarget, zoom: view.goalZoom, yaw: view.yaw, pitch: view.pitch }, sx, sy, KEY_PAN_SPEED * dt);
        setGoalTarget(t);
      }
    }
    if (following) {
      const p = followTarget();
      // `followShift` is a pixel offset from the canvas centre (open chat panels push it aside).
      const s = p ? followShift() : null;
      if (p) setGoalTarget(s ? panByPixels({ ...liveState(), target: { x: p.x, y: TARGET_Y, z: p.z } }, s.x, s.y) : { x: p.x, y: TARGET_Y, z: p.z });
    }
    const rm = reduced();
    const rate = 6;
    view.target.x = ease(view.target.x, view.goalTarget.x, dt, rate, rm);
    view.target.y = ease(view.target.y, view.goalTarget.y, dt, rate, rm);
    view.target.z = ease(view.target.z, view.goalTarget.z, dt, rate, rm);
    view.zoom = ease(view.zoom, view.goalZoom, dt, rate, rm);
    view.yaw = ease(view.yaw, view.goalYaw, dt, 7, rm);
    view.pitch = ease(view.pitch, view.goalPitch, dt, 7, rm);
    ctx.updateWalls(dt, rm);
    if (!zoomDragging && document.activeElement !== zoomInput) zoomInput.value = String(Math.log(view.goalZoom));
    maybeSave(dt);
    mapT += dt;
    if (mapT > 0.1) { mapT = 0; drawMap(); }
  }
  function drawMap() {
    const pts = visibleFootprint(liveState());
    mapView.setAttribute('points', pts.map((p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`).join(' '));
    const b = followTarget();
    if (b) { mapBot.setAttribute('cx', b.x.toFixed(2)); mapBot.setAttribute('cy', b.z.toFixed(2)); }
    // One small dot per other Brommie, in its role colour; helpers are smaller.
    const others = mapBots();
    while (mapOthers.length < others.length) mapOthers.push(map.insertBefore(el('circle', { r: 0.42, class: 'office-map-other' }), mapBot));
    mapOthers.forEach((c, i) => {
      const o = others[i];
      c.style.display = o ? '' : 'none';
      if (!o) return;
      c.setAttribute('cx', o.x.toFixed(2)); c.setAttribute('cy', o.z.toFixed(2));
      c.setAttribute('r', o.helper ? '0.28' : '0.42');
      c.setAttribute('fill', o.accent);
    });
    const inside = (p, r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1;
    for (const [id, g] of Object.entries(mapRooms)) {
      const r = rooms[id];
      g.classList.toggle('focused', focused === r);
      g.classList.toggle('has-bot', (Boolean(b) && inside(b, r)) || others.some((o) => !o.helper && inside(o, r)));
    }
  }

  setCrumb();
  return {
    update,
    focusRoom,
    overview,
    turn,
    setFollow,
    get hovered() { return hovered; },
    get focused() { return focused; },
    get following() { return following; },
  };
}
