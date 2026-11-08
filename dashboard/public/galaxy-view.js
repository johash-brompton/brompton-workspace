// Galaxy tab: a 3D map of the Brompton platform built from .scratch/galaxy/galaxy.json (GET /api/galaxy).
// Systems and domains are always drawn. File planets and file links exist only for the focused domain.
// The view starts the first time the tab opens and stops rendering while the tab is hidden.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  LEVEL,
  buildIndex,
  citeLine,
  crumbs,
  domainRadius,
  domainReveal,
  domainRingRadius,
  FILE_KINDS,
  fileKind,
  fileKindInfo,
  fileScale,
  layoutLabels,
  REPO_COLORS,
  tint,
  edgeEndpoint,
  edgeStaleReason,
  editorUrl,
  graphStaleReason,
  edgeTouches,
  fileName,
  fileOffsets,
  flowLanes,
  flowText,
  flyDistance,
  sparkT,
  ghostOffsets,
  focusedDomain,
  formatCite,
  labelCandidates,
  OVERLAY_KINDS,
  overlayRelated,
  overlayState,
  overlaySummary,
  parentOf,
  relatedSet,
  searchNodes,
  staleIds,
  staleReasons,
  systemOf,
  systemReveal,
  tourCounter,
  tourKeyAction,
  tourRelated,
  tourStep,
  tourStopEdge,
  tourStopFocus,
  tourStopStaleReason,
  GALAXY_MODES,
  initialMode,
  WORKFLOW_EDGE_KINDS,
  WORKFLOW_LAYERS,
  WORKFLOW_STEP_KINDS,
  initialWorkflowLayer,
  workflowBend,
  workflowEdgeLayer,
} from './galaxy-model.js';
import { renderPanel, wirePanel } from './galaxy-panel.js';
import { renderCometPanel, renderWorkflowPanel } from './galaxy-workflow-panel.js';
import {
  COMET_COLORS,
  COMET_GRID,
  aheadOf,
  artifactWriters,
  cometLayout,
  cometRelated,
  cometStage,
  groupComets,
  isBlocked,
  isFinished,
  searchComets,
} from './galaxy-comets.js';

const COLORS = {
  repo: '#ffcf6b',
  external: '#6bc7ff',
  client: '#b48cff',
  fileLink: '#9aa6d8',
  edge: '#7d8cff',
  // Sparks are near-white so they stand out from the lavender or amber line they ride on.
  spark: '#e4fbff',
  sparkWarn: '#fff0c8',
  warn: '#ffb347',
  ticket: '#f4f1ff',
  bg: '#05060d',
};
const HOME_TARGET = new THREE.Vector3(100, 0, 190);
const PANEL_SPACE = 424;

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
// Workflow stages are numbered in their labels, so the order reads without following the road.
const labelText = (n) => (n.kind === 'stage' && n.order ? `${n.order} · ${n.name}` : n.name);

/** The System | Workflow switch. Each map has its own copy, so it sits in that map's top bar. */
function modeSwitch(mode) {
  return `<div class="galaxy-mode" role="radiogroup" aria-label="Which map to show">${GALAXY_MODES.map(
    (m) => `<button type="button" role="radio" data-galaxy-mode="${m.mode}" aria-checked="${m.mode === mode}" class="${m.mode === mode ? 'active' : ''}">${esc(m.label)}</button>`
  ).join('')}</div>`;
}

function systemLegend() {
  return `
      <div class="row">
      ${Object.entries(REPO_COLORS).map(([id, c]) => `<span class="dot" style="background:${c}"></span>brompton-${esc(id)}`).join('\n      ')}
      <span class="dot" style="background:${COLORS.external}"></span>External service
      <span class="dot" style="background:${COLORS.client}"></span>Visitor
      <span class="note">Domains take a lighter tint of their repo. Size shows file count.</span>
      </div>
      <div class="row files">
      <span class="note">Files:</span>
      ${FILE_KINDS.map((k) => `<span class="dot" style="background:${k.color}"></span>${esc(k.label)}`).join('\n      ')}
      <span class="note">Size shows function count.</span>
      </div>
      <div class="row">
      <span class="dash"></span>Unverified
      <span class="solid"></span>Stale cite
      <span class="ring"></span>Stale node
      <span class="flow">▶</span>Data direction
      </div>`;
}

/** The workflow legend names only what the active layer draws, plus the moons you see after flying in. */
function workflowLegend(layer) {
  const kinds = WORKFLOW_EDGE_KINDS.filter((k) => k.layer === layer);
  const extra = {
    journey: `<span class="solid" style="border-color:#ffe9b0;border-top-width:4px"></span>Next stage on the road
      <span class="note">Arcs below the road go back; arcs above it skip a stage.</span>`,
    data: '<span class="note">Each line is one cited step. Many lines between two stars read as one bright band.</span>',
    safety: '<span class="ring" style="border-color:#ff5f6d"></span>Fence: what agents may not do there',
  }[layer];
  return `
      <div class="row">
      ${kinds.map((k) => `<span class="solid" style="border-color:${k.color}"></span>${esc(k.label)}`).join('\n      ')}
      ${extra}
      </div>
      <div class="row comets">
      <span class="note">Tickets:</span>
      <span class="dot" style="background:#ffcf6b"></span>At its stage
      <span class="ring" style="border-color:${COMET_COLORS.blocked};border-style:solid"></span>Waiting on PO
      <span class="ring" style="border-color:${COMET_COLORS.ahead}"></span>Folder ahead of its stage
      <span class="dot" style="background:${COMET_COLORS.finished};opacity:.5"></span>Finished
      </div>
      <div class="row files">
      <span class="note">Inside a stage:</span>
      ${WORKFLOW_STEP_KINDS.map((k) => `<span class="dot" style="background:${k.color}"></span>${esc(k.label)}`).join('\n      ')}
      </div>`;
}

const WORKFLOW_HINT = 'Hover a star to see all its lines · click to fly in · drag to orbit · Esc to go back out';

function buildShell(root, galaxy, layer) {
  const workflow = galaxy.mode === 'workflow';
  const firstTour = (galaxy.tours || [])[0];
  root.innerHTML = `
    <div class="galaxy-stage"></div>
    <div class="galaxy-notes" aria-hidden="true"></div>
    <div class="galaxy-labels" aria-hidden="true"></div>
    <div class="galaxy-comet-tip" aria-hidden="true" hidden></div>
    <div class="galaxy-topbar">
      ${modeSwitch(workflow ? 'workflow' : 'system')}
      ${workflow ? `<div class="galaxy-layers" role="radiogroup" aria-label="Which lines to show">${WORKFLOW_LAYERS.map(
        (l) => `<button type="button" role="radio" data-galaxy-layer="${l.id}" aria-checked="${l.id === layer}"><span class="dot" style="background:${l.color}"></span>${esc(l.label)}</button>`
      ).join('')}</div>` : ''}
      ${workflow ? '<button type="button" class="galaxy-comets-toggle" aria-pressed="true" title="Show each ticket as a comet at its stage">Tickets <b class="galaxy-comets-count">…</b></button>' : ''}
      ${workflow && firstTour ? `<div class="galaxy-intro" hidden>New here? Follow one story from Jira to merged code.
        <button type="button" class="galaxy-btn primary" data-intro-tour="${esc(firstTour.id)}">Start the tour</button>
        <button type="button" class="x" data-intro-close aria-label="Dismiss">✕</button></div>` : ''}
      <div class="galaxy-search">
        <input type="search" placeholder="${workflow ? 'Jump to… (e.g. refine-story)' : 'Jump to… (e.g. useRandem)'}" aria-label="${workflow ? 'Jump to a stage, skill, subagent or step' : 'Jump to a system, domain or file'}" autocomplete="off" />
        <div class="galaxy-search-results hidden" role="listbox"></div>
      </div>
      <div class="galaxy-tours">
        <button type="button" class="galaxy-tour-btn" aria-haspopup="menu" aria-expanded="false">Tours ▾</button>
        <div class="galaxy-tour-menu hidden" role="menu"></div>
      </div>
      <label class="galaxy-ticket-pick"${workflow ? ' hidden' : ''}>
        <select aria-label="Show a ticket's planned files"><option value="">Ticket overlay…</option></select>
      </label>
      <nav class="galaxy-crumbs" aria-label="Galaxy breadcrumbs"></nav>
    </div>
    <section class="galaxy-ticket hidden" aria-label="Ticket overlay" aria-live="polite">
      <div class="galaxy-tour-head"><span class="galaxy-ticket-id"></span><span class="galaxy-ticket-stage"></span></div>
      <h3 class="galaxy-tour-title galaxy-ticket-title"></h3>
      <div class="galaxy-ticket-summary"></div>
      <div class="galaxy-ticket-key">
        <span class="k-glow"></span>Modify <span class="k-ghost"></span>New file <span class="k-outline"></span>Leave unchanged <span class="k-lit"></span>Domain or system touched
      </div>
      <div class="galaxy-tour-nav">
        <button type="button" class="galaxy-btn primary" data-ticket-nav="files">Ticket files</button>
        <button type="button" class="galaxy-btn" data-ticket-nav="clear">Clear overlay</button>
        <span class="galaxy-tour-keys">Esc on the galaxy view clears it</span>
      </div>
    </section>
    <section class="galaxy-tour hidden" aria-label="Guided tour" aria-live="polite">
      <div class="galaxy-tour-head"><span class="galaxy-tour-name"></span><span class="galaxy-tour-count"></span></div>
      <h3 class="galaxy-tour-title"></h3>
      <div class="galaxy-tour-hop"></div>
      <p class="galaxy-tour-caption"></p>
      <div class="galaxy-tour-stale"></div>
      <div class="galaxy-tour-cite"></div>
      <div class="galaxy-tour-nav">
        <button type="button" class="galaxy-btn" data-tour-nav="back">← Back</button>
        <button type="button" class="galaxy-btn primary" data-tour-nav="next">Next →</button>
        <button type="button" class="galaxy-btn" data-tour-nav="exit">Exit</button>
        <span class="galaxy-tour-keys">← → to step · Esc to exit</span>
      </div>
    </section>
    <div class="galaxy-legend"><div class="galaxy-legend-rows">${workflow ? workflowLegend(layer) : systemLegend()}</div>
      <div class="hint">${workflow ? WORKFLOW_HINT : 'Drag to orbit · right-drag to pan · scroll to zoom · click to fly in · Esc to go back out'}</div>
    </div>
    <aside class="galaxy-panel"><p class="galaxy-muted">Loading the galaxy map…</p></aside>`;
  return {
    stage: root.querySelector('.galaxy-stage'),
    labels: root.querySelector('.galaxy-labels'),
    notes: root.querySelector('.galaxy-notes'),
    layers: root.querySelector('.galaxy-layers'),
    cometsToggle: root.querySelector('.galaxy-comets-toggle'),
    cometsCount: root.querySelector('.galaxy-comets-count'),
    cometTip: root.querySelector('.galaxy-comet-tip'),
    intro: root.querySelector('.galaxy-intro'),
    legendRows: root.querySelector('.galaxy-legend-rows'),
    search: root.querySelector('.galaxy-search input'),
    results: root.querySelector('.galaxy-search-results'),
    crumbs: root.querySelector('.galaxy-crumbs'),
    panel: root.querySelector('.galaxy-panel'),
    legend: root.querySelector('.galaxy-legend'),
    tourBtn: root.querySelector('.galaxy-tour-btn'),
    tourMenu: root.querySelector('.galaxy-tour-menu'),
    tour: root.querySelector('.galaxy-tour'),
    ticketPick: root.querySelector('.galaxy-ticket-pick select'),
    ticket: root.querySelector('.galaxy-ticket'),
  };
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** A spark: a solid bright core with a short glow, so a few pixels still read as a dot. */
function sparkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,.95)');
  g.addColorStop(0.65, 'rgba(255,255,255,.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** A thin ring, drawn around stale systems and domains so it reads apart from their colour. */
function ringTexture(dashed = true) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.strokeStyle = 'rgba(255,255,255,1)';
  x.lineWidth = dashed ? 7 : 9;
  if (dashed) x.setLineDash([14, 8]);
  x.beginPath();
  x.arc(64, 64, 54, 0, Math.PI * 2);
  x.stroke();
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------------------
// Side panel
// ---------------------------------------------------------------------------

function renderCrumbs(model, id, el) {
  // At the top level the trail would only say "Galaxy", so it stays hidden until you fly in.
  el.hidden = !(id && model.idx.has(id));
  el.innerHTML = [`<a data-go="">Galaxy</a>`]
    .concat(crumbs(model, id).map((c) => `<a data-go="${esc(c)}">${esc(model.idx.get(c).name)}</a>`))
    .join(' › ');
}

const KIND_TITLE = { modify: 'Modify', create: 'Create', leaveUnchanged: 'Leave unchanged' };
const MATCH_TEXT = { file: 'in the graph', glob: 'folder or glob', domain: 'ghost in its domain', other: 'ghost in Other', unmatched: 'unmatched' };

/** Side panel for the ticket overlay: the ticket's files grouped by kind, then the paths the map could not place. */
function renderTicketPanel(model, overlay, el) {
  el.classList.remove('gp');
  const { idx, galaxy } = model;
  const nodeLink = (id, label) => (idx.has(id) ? `<a data-go="${esc(id)}">${esc(label || idx.get(id).name)}</a>` : esc(label || id));
  const row = (e) => {
    const target = e.fileIds?.length === 1 ? e.fileIds[0] : e.domains?.[0];
    const shown = e.fileIds?.length === 1 ? nodeLink(e.fileIds[0], e.path) : esc(e.path);
    const where = e.fileIds?.length > 1
      ? `${e.fileIds.length} files in ${e.domains.map((d) => nodeLink(d)).join(', ')}`
      : e.domains?.length && e.fileIds?.length !== 1 ? `in ${e.domains.map((d) => nodeLink(d)).join(', ')}` : target ? `in ${nodeLink(idx.get(target)?.domain || '')}` : '';
    // Only files that exist get an editor link; a planned new file would open an empty buffer.
    const url = e.match === 'file' ? editorUrl(galaxy.workspaceRoot, e.repo, idx.get(e.fileIds[0])?.path || e.path, null) : null;
    return `<div class="galaxy-conn galaxy-ticket-row k-${esc(e.kind)}">
      <div>${shown} <span class="galaxy-tag-unv galaxy-tag-match">${esc(MATCH_TEXT[e.match] || e.match)}</span></div>
      <div class="galaxy-cite">${esc(e.repo || 'repo not decided')} ${where}${url ? ` <a class="galaxy-btn" href="${esc(url)}" title="${esc(`${e.repo}/${e.path}`)}">Open in editor</a>` : ''}</div>
      ${e.note ? `<div class="galaxy-muted galaxy-small">${esc(e.note)}</div>` : ''}</div>`;
  };
  let h = `<div><span class="galaxy-badge k-ticket">ticket</span></div><h2>${esc(overlay.ticketId)}</h2>
    <p>${esc(overlay.title)}</p>
    <div class="galaxy-cite">${esc(overlay.workflowStage || '')}${overlay.targetRepositories?.length ? ` · ${esc(overlay.targetRepositories.join(', '))}` : ''}</div>
    <p class="galaxy-muted">From section 4 of .scratch/work/${esc(overlay.ticketId)}/agent-tech-spec.md. Modified files glow, new files are ghost planets in the domain whose globs claim them, and files to leave unchanged are outlined. Click a file or domain to fly to it.</p>`;
  for (const w of overlay.warnings || []) h += `<div class="galaxy-stale">${esc(w)}</div>`;
  for (const kind of OVERLAY_KINDS) {
    const list = (overlay[kind] || []).filter((e) => e.match !== 'unmatched');
    h += `<h3>${KIND_TITLE[kind]} (${list.length})</h3>`;
    h += list.length ? list.map(row).join('') : '<p class="galaxy-muted">None.</p>';
  }
  const unmatched = overlay.unmatched || [];
  if (unmatched.length) {
    h += `<h3 class="warn">Not on the map (${unmatched.length})</h3>`;
    h += unmatched
      .map((e) => `<div class="galaxy-conn unverified"><div><code>${esc(e.path)}</code> <span class="galaxy-count">${esc(KIND_TITLE[e.kind] || e.kind)} · ${esc(e.repo || 'repo not decided')}</span></div>
        <div class="galaxy-muted galaxy-small">${esc(e.reason || '')}</div>
        ${e.candidates?.length ? `<div class="galaxy-list">${e.candidates.map((c) => nodeLink(c, idx.get(c)?.path)).join('')}</div>` : ''}</div>`)
      .join('');
  }
  el.innerHTML = h;
  el.scrollTop = 0;
}

/** A short note at the top of a node's panel saying what the open ticket plans for it. */
function ticketNote(model, overlay, state, id) {
  if (!overlay || !id) return '';
  const n = model.idx.get(id);
  if (!n) return '';
  const back = `<a data-ticket-files>${esc(overlay.ticketId)}</a>`;
  if (n.level === LEVEL.FILE && state.fileKind.has(id)) {
    return `<div class="galaxy-ticket-note">${back} plans to <b>${esc(KIND_TITLE[state.fileKind.get(id)].toLowerCase())}</b> this file.</div>`;
  }
  const domainId = n.level === LEVEL.FILE ? n.domain : n.level === LEVEL.DOMAIN ? n.id : null;
  if (domainId && state.lit.has(domainId)) {
    const files = (model.idx.get(domainId).files || []).filter((f) => state.fileKind.has(f)).length;
    const ghosts = state.ghostsByDomain.get(domainId) || [];
    const parts = [];
    if (files) parts.push(`${files} existing file${files === 1 ? '' : 's'}`);
    if (ghosts.length) parts.push(`${ghosts.length} file${ghosts.length === 1 ? '' : 's'} not in the graph: ${ghosts.map((g) => `<code>${esc(fileName(g.path))}</code> (${esc(KIND_TITLE[g.kind].toLowerCase())})`).join(', ')}`);
    return `<div class="galaxy-ticket-note">${back} touches ${parts.join(' and ') || 'this domain'} here.</div>`;
  }
  if (n.level === LEVEL.SYSTEM && state.lit.has(id)) return `<div class="galaxy-ticket-note">${back} touches this system.</div>`;
  return '';
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

const LAYER_KEY = 'galaxy-workflow-layer';
const INTRO_KEY = 'galaxy-workflow-intro-done';
const COMETS_KEY = 'galaxy-workflow-comets';
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine for this visit */ } },
};

function createGalaxy(root, galaxy) {
  const workflow = galaxy.mode === 'workflow';
  let layer = initialWorkflowLayer(store.get(LAYER_KEY));
  const ui = buildShell(root, galaxy, layer);
  const model = buildIndex(galaxy);
  const HOME = galaxy.home ? new THREE.Vector3(galaxy.home[0], 0, galaxy.home[1]) : HOME_TARGET;
  const showPanel = workflow ? renderWorkflowPanel : renderPanel;
  // The workflow overview looks almost straight down (homeTilt degrees off vertical), so the lanes,
  // the road and the captions read like a diagram. Flying into a star tilts back to the usual angle.
  const DEFAULT_DIR = new THREE.Vector3(0, 750, 1110).normalize();
  const tiltRad = THREE.MathUtils.degToRad(galaxy.homeTilt ?? 0);
  const HOME_DIR = workflow && galaxy.homeTilt != null ? new THREE.Vector3(0, Math.cos(tiltRad), Math.sin(tiltRad)) : DEFAULT_DIR;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  ui.stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.bg);
  // Light depth fog: far nodes and lines sink toward the background, so the 3D layout reads as depth.
  scene.fog = new THREE.FogExp2(COLORS.bg, 0.00042);
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 20000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  // The workflow overview holds still: turning it would turn the captions and lanes with it.
  controls.autoRotate = !workflow;
  controls.autoRotateSpeed = 0.25;
  controls.minDistance = 15;
  controls.maxDistance = 5000;

  // Background stars: one draw call, fewer and dimmer than the sparks so they never compete with them.
  {
    const n = 2200;
    const arr = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const base = new THREE.Color('#aab4e6');
    for (let i = 0; i < n; i++) {
      const r = 3000 + Math.random() * 4000;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      arr.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.6, r * Math.sin(ph) * Math.sin(th)], i * 3);
      const b = 0.15 + 0.45 * Math.random() ** 2;
      col.set([base.r * b, base.g * b, base.b * b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false })));
  }
  const glowTex = glowTexture();
  const ringTex = ringTexture();
  const solidRingTex = ringTexture(false);
  const stale = staleIds(model);
  // Ticket overlay (phase 5). Only one mode at a time: opening a ticket exits a tour and vice versa.
  const overlay = { data: null, state: overlayState(model, null), seq: 0 };
  // Ticket comets (phase W3), workflow map only. Filled once GET /api/galaxy/workflow/tickets answers.
  const comets = { tickets: [], objs: new Map(), writers: new Map(), stageOrder: [], picked: null, hover: null, rel: null,
    shown: store.get(COMETS_KEY) !== '0', loaded: false, error: null, problems: [], fade: 0 };

  // ---- systems and domains (always drawn) ----
  const nodes = new Map(); // id -> { pos, core, halo, alpha, radius }
  const pickables = [];
  const sphere = new THREE.SphereGeometry(1, 32, 16);
  function makeNode(id, pos, radius, color, haloScale = 6) {
    const group = new THREE.Group();
    group.position.copy(pos);
    const core = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color, transparent: true }));
    core.scale.setScalar(radius);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.setScalar(radius * haloScale);
    core.userData.id = id;
    group.add(core, halo);
    let ring = null;
    if (stale.has(id)) {
      ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, color: COLORS.warn, transparent: true, depthWrite: false }));
      ring.scale.setScalar(radius * 3.4);
      group.add(ring);
    }
    scene.add(group);
    pickables.push(core);
    nodes.set(id, { pos: pos.clone(), group, core, halo, ring, ticket: null, radius, haloScale, color, alpha: 1 });
  }

  // A solid ring in the ticket colour around every system and domain the open ticket touches.
  // It is wider than the dashed amber stale ring, so both can show on one node.
  function applyNodeRings() {
    for (const [id, n] of nodes) {
      const want = overlay.state.lit.has(id);
      if (want && !n.ticket) {
        n.ticket = new THREE.Sprite(new THREE.SpriteMaterial({ map: solidRingTex, color: COLORS.ticket, transparent: true, depthWrite: false }));
        n.ticket.scale.setScalar(n.radius * 4.6);
        n.group.add(n.ticket);
      } else if (!want && n.ticket) {
        n.group.remove(n.ticket);
        n.ticket.material.dispose();
        n.ticket = null;
      }
    }
  }
  for (const s of galaxy.systems) {
    const [x, z, layoutY] = s.layout || [0, 0];
    // The workflow map gives each star a height; the system map scatters them by id.
    const y = layoutY ?? ((hash(s.id) % 400) - 200) * (s.kind === 'repo' ? 0.3 : 1);
    const color = s.color || (s.kind === 'repo' ? REPO_COLORS[s.id] || COLORS.repo : COLORS[s.kind] || COLORS.external);
    const big = s.kind === 'repo' || s.kind === 'stage';
    makeNode(s.id, new THREE.Vector3(x, y, z), s.radius || (s.kind === 'repo' ? 34 : 20), color, big ? 5 : 6);
    // The one stage that edits product code wears a gold dashed ring.
    if (s.mode === 'ship') {
      const n = nodes.get(s.id);
      n.ship = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, color: '#ffcf6b', transparent: true, depthWrite: false }));
      n.ship.scale.setScalar(n.radius * 3);
      n.group.add(n.ship);
    }
  }

  // ---- workflow overview: lanes, the road, guardrail fences and the notes drawn over them ----
  const wf = { lanes: [], road: [], fences: [], notes: [], glints: null, fade: 1 };
  /** A note drawn over the map on the overview: placed at a world point, or just under a star (`node`). */
  function addNote(cls, html, pos, opts = {}) {
    const el = document.createElement('div');
    el.className = `galaxy-note ${cls}`;
    el.innerHTML = html;
    ui.notes.appendChild(el);
    wf.notes.push({ el, pos, layer: opts.layer || null, below: opts.below || 0, anchor: opts.anchor || 'center', node: opts.node || null, comet: Boolean(opts.comet) });
  }
  if (workflow) buildWorkflowOverview();
  function buildWorkflowOverview() {
    const xs = galaxy.systems.map((s) => (s.layout || [0])[0]);
    const x0 = Math.min(...xs) - 260;
    const x1 = Math.max(...xs) + 260;
    const note = addNote;
    // Lanes: faint bands that group the stars into who starts it, the journey, and what is read and written.
    for (const l of galaxy.lanes || []) {
      const depth = l.z[1] - l.z[0];
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(x1 - x0, depth),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.025, depthWrite: false, side: THREE.DoubleSide })
      );
      plane.rotation.x = -Math.PI / 2;
      plane.position.set((x0 + x1) / 2, -2, (l.z[0] + l.z[1]) / 2);
      scene.add(plane);
      wf.lanes.push(plane);
      note('lane-lbl', esc(l.name), new THREE.Vector3(x0 + 24, 0, l.z[0] + 26), { anchor: 'left' });
    }
    // The road: a thick tube from each stage to the next, an arrowhead, and the label of what moves the ticket on.
    const tubeArrow = new THREE.ConeGeometry(11, 26, 16);
    tubeArrow.rotateX(Math.PI / 2);
    for (const s of galaxy.road || []) {
      const a = nodes.get(s.from);
      const b = nodes.get(s.to);
      if (!a || !b) continue;
      const dir = b.pos.clone().sub(a.pos).normalize();
      const start = a.pos.clone().addScaledVector(dir, a.radius + 14);
      const end = b.pos.clone().addScaledVector(dir, -(b.radius + 30));
      const color = s.stale ? COLORS.warn : a.color;
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.LineCurve3(start, end), 1, 4.5, 10, false),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
      );
      const tip = new THREE.Mesh(tubeArrow, new THREE.MeshBasicMaterial({ color, transparent: true }));
      tip.position.copy(end).addScaledVector(dir, 10);
      tip.lookAt(tip.position.clone().add(dir));
      scene.add(tube, tip);
      wf.road.push({ s, tube, tip, start, end });
      const mid = start.clone().lerp(end, 0.5);
      note(`road-lbl${s.stale ? ' stale' : ''}`, esc(s.label), mid, { below: -16, layer: 'journey' });
    }
    // Two glints travel each stretch, so the road reads as one direction at a glance.
    if (wf.road.length) {
      wf.glints = new THREE.Points(
        new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(wf.road.length * 2 * 3), 3)),
        new THREE.PointsMaterial({ map: sparkTexture(), size: 9, sizeAttenuation: false, color: '#fffbe8', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
      );
      wf.glints.frustumCulled = false;
      scene.add(wf.glints);
    }
    // Stage captions: the main command, what the stage produces, and whether it may edit code.
    for (const s of galaxy.systems.filter((x) => x.kind === 'stage' && (x.command || x.produces))) {
      const mode = s.mode === 'ship' ? '<span class="mode ship">Ship: edits code</span>' : s.mode ? '<span class="mode">Scout: read-only</span>' : '';
      note('stage-cap', `${s.command ? `<div class="cmd">${esc(s.command)}</div>` : ''}${s.produces ? `<div>→ ${esc(s.produces)}</div>` : ''}${mode}`,
        nodes.get(s.id).pos, { node: s.id, below: 1 });
    }
    // Fences: a red dashed circle round each guarded station, shown on the Safety layer.
    for (const s of galaxy.systems.filter((x) => x.fence)) {
      const n = nodes.get(s.id);
      const R = 150;
      const pts = [];
      for (let i = 0; i <= 96; i++) pts.push(new THREE.Vector3(Math.cos((i / 96) * Math.PI * 2) * R, 0, Math.sin((i / 96) * Math.PI * 2) * R).add(n.pos));
      const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: '#ff5f6d', dashSize: 14, gapSize: 9, transparent: true }));
      ring.computeLineDistances();
      const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshBasicMaterial({ color: '#ff5f6d', transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }));
      disc.rotation.x = -Math.PI / 2;
      disc.position.copy(n.pos).add(new THREE.Vector3(0, -1, 0));
      scene.add(ring, disc);
      wf.fences.push({ ring, disc });
      note('fence-lbl', `<b>🔒 ${esc(s.fence.title)}</b>${esc(s.fence.detail)}`, n.pos, { node: s.id, below: 1, layer: 'safety' });
    }
  }
  const rings = [];
  for (const s of galaxy.systems) {
    const ds = galaxy.domains.filter((d) => d.system === s.id);
    if (!ds.length) continue;
    const c = nodes.get(s.id).pos;
    const R = domainRingRadius(ds.length);
    const tilt = new THREE.Euler(0.45, 0, 0.2);
    const ringPts = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R).applyEuler(tilt).add(c));
    }
    // A thin solid orbit in the repo's tint. Solid, because dashes on this map mean "unverified".
    const domainColor = tint(nodes.get(s.id).color, 0.35);
    const ring = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineBasicMaterial({ color: domainColor, transparent: true, depthWrite: false })
    );
    scene.add(ring);
    rings.push({ ring, system: s.id });
    ds.forEach((d, i) => {
      const a = (i / ds.length) * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R).applyEuler(tilt).add(c);
      makeNode(d.id, p, domainRadius((d.files || []).length), d.color || domainColor, 4);
    });
  }

  // ---- system edges: one line each, sparks share one Points object ----
  const edgeList = galaxy.edges.filter((e) => nodes.has(e.from) && nodes.has(e.to));
  const SEG = 40;
  const edges = edgeList.map((e, i) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 3), 3));
    // Unverified: amber dashes. Stale cite: solid amber. Both: short amber dots.
    let mat;
    // Workflow lines carry their kind's colour; system lines share one.
    if (e.verified && !e.stale) mat = new THREE.LineBasicMaterial({ color: e.color || COLORS.edge, transparent: true });
    else if (e.verified) mat = new THREE.LineBasicMaterial({ color: COLORS.warn, transparent: true });
    else if (e.stale) mat = new THREE.LineDashedMaterial({ color: COLORS.warn, dashSize: 3, gapSize: 6, transparent: true });
    else mat = new THREE.LineDashedMaterial({ color: COLORS.warn, dashSize: 10, gapSize: 10, transparent: true });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    scene.add(line);
    return { e, i, geo, mat, line, curve: new THREE.QuadraticBezierCurve3(), bend: workflow ? workflowBend(galaxy, e) : 0, layer: workflowEdgeLayer(e) };
  });
  // Each edge gets up to two lanes (one per data direction, see flowLanes). A lane carries
  // HEADS comets, each a bright head plus TAIL fading points behind it, so motion shows its way.
  // Sizes are in screen pixels (no distance attenuation), so sparks stay visible from the home view.
  const HEADS = 2;
  const TAIL = 3;
  const TAIL_STEP = 0.02;
  const PER_LANE = HEADS * (TAIL + 1);
  const sparkCount = edges.length * 2 * PER_LANE;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparkCount * 3), 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(sparkCount * 3), 3));
  const sparks = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({
      map: sparkTexture(), size: 6, sizeAttenuation: false, vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    })
  );
  sparks.frustumCulled = false;
  sparks.renderOrder = 2;
  scene.add(sparks);

  // Arrowheads near the end where the data arrives: one cone per lane, scaled each frame to a fixed screen size.
  const arrowGeo = new THREE.ConeGeometry(0.5, 1.4, 12);
  arrowGeo.rotateX(Math.PI / 2); // point along +Z so lookAt aims the tip
  for (const E of edges) {
    E.lanes = flowLanes(E.e.flow);
    E.arrows = E.lanes.map(() => {
      const m = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ color: E.mat.color, transparent: true, depthWrite: false, fog: false }));
      m.frustumCulled = false;
      scene.add(m);
      return m;
    });
    // A blocked line carries nothing, so it gets a stop ring near the guarded end instead of sparks.
    if (E.e.flow === 'blocked') {
      E.stop = new THREE.Sprite(new THREE.SpriteMaterial({ map: solidRingTex, color: E.mat.color, transparent: true, depthWrite: false, fog: false }));
      scene.add(E.stop);
    }
  }
  // How far a stage-to-stage line bends off the road. A quadratic curve peaks at half this, so it
  // clears the stage captions under the road.
  const bendOffset = (d) => 260 + d * 0.25;
  // Each loop or shortcut off the road is labelled at its peak (one label per pair of stages).
  if (workflow) {
    const seenLoop = new Set();
    for (const E of edges) {
      const e = E.e;
      const text = e.short || e.label;
      if (!E.bend || e.kind !== 'handoff' || e.onRoad || seenLoop.has(`${e.from}|${e.to}`) || seenLoop.has(text)) continue;
      seenLoop.add(`${e.from}|${e.to}`).add(text);
      const a = nodes.get(e.from).pos;
      const b = nodes.get(e.to).pos;
      const peak = a.clone().lerp(b, 0.5);
      peak.z += (E.bend * bendOffset(a.distanceTo(b))) / 2;
      addNote('road-lbl loop-lbl', esc(text), peak, { below: E.bend > 0 ? 14 : -14, layer: 'journey' });
    }
  }
  const reduceMotion =typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- focused domain: file planets (instanced) and file links ----
  const emptyFiles = () => ({
    domain: null, ids: [], pos: new Map(), index: new Map(), mesh: null, glow: null, links: null, linkPairs: [],
    marks: null, ghosts: null, ghostPos: new Map(), ghostInfo: new Map(),
  });
  const files = emptyFiles();
  const fileLinkBase = new THREE.Color(COLORS.fileLink);
  const fileStale = new THREE.Color(COLORS.warn);
  const fileTicket = new THREE.Color(COLORS.ticket);
  const kindColor = new Map(FILE_KINDS.map((k) => [k.kind, new THREE.Color(k.color)]));
  const fileLook = new Map(); // id -> { color, scale }, worked out once per file
  const lookOf = (id) => {
    let l = fileLook.get(id);
    if (!l) {
      const f = model.idx.get(id) || {};
      // Workflow moons (checklist steps) carry their own colour and size.
      const color = f.color ? new THREE.Color(f.color) : kindColor.get(fileKind(f.path, f.system)) || kindColor.get('other');
      l = { color, scale: fileScale(f.size ?? (f.functions || []).length) };
      fileLook.set(id, l);
    }
    return l;
  };
  // A file the open ticket modifies glows in the ticket colour; staleness then shows as an amber outline instead.
  const fileColor = (id) => (overlay.state.fileKind.get(id) === 'modify' ? fileTicket : stale.has(id) ? fileStale : lookOf(id).color);
  const tmpColor = new THREE.Color();
  const tmpMatrix = new THREE.Matrix4();

  const disposeObj = (obj) => {
    if (!obj) return;
    scene.remove(obj);
    obj.geometry.dispose();
    obj.material.dispose();
  };
  function disposeFileOverlay() {
    disposeObj(files.marks);
    disposeObj(files.ghosts);
    Object.assign(files, { marks: null, ghosts: null, ghostPos: new Map(), ghostInfo: new Map() });
  }
  function disposeFiles() {
    for (const obj of [files.mesh, files.glow, files.links]) disposeObj(obj);
    disposeFileOverlay();
    Object.assign(files, emptyFiles());
  }

  // Ticket marks for the focused domain: outlines on files to leave unchanged (amber on a stale file the
  // ticket modifies), and wireframe ghost planets for files that are not in the graph yet.
  function buildFileOverlay() {
    disposeFileOverlay();
    if (!files.domain || !overlay.data) return;
    const marked = files.ids.filter((id) => {
      const kind = overlay.state.fileKind.get(id);
      return kind === 'leaveUnchanged' || (kind === 'modify' && stale.has(id));
    });
    if (marked.length) {
      const pos = new Float32Array(marked.length * 3);
      const col = new Float32Array(marked.length * 3);
      const keep = new THREE.Color(COLORS.ticket);
      marked.forEach((id, i) => {
        const p = files.pos.get(id);
        const c = overlay.state.fileKind.get(id) === 'leaveUnchanged' ? keep : fileStale;
        pos.set([p.x, p.y, p.z], i * 3);
        col.set([c.r, c.g, c.b], i * 3);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      files.marks = new THREE.Points(geo, new THREE.PointsMaterial({ map: solidRingTex, size: 13, vertexColors: true, transparent: true, depthWrite: false }));
      scene.add(files.marks);
    }
    const ghosts = overlay.state.ghostsByDomain.get(files.domain) || [];
    if (ghosts.length) {
      const center = nodes.get(files.domain).pos;
      const offsets = ghostOffsets(ghosts.length, files.ids.length);
      const mesh = new THREE.InstancedMesh(
        new THREE.SphereGeometry(2.6, 12, 8),
        new THREE.MeshBasicMaterial({ color: COLORS.ticket, wireframe: true, transparent: true }),
        ghosts.length
      );
      ghosts.forEach((g, i) => {
        const p = new THREE.Vector3(...offsets[i]).add(center);
        const id = `ghost:${g.path}`;
        files.ghostPos.set(id, p);
        files.ghostInfo.set(id, { id, name: `${fileName(g.path)} (${g.kind === 'create' ? 'new' : 'not in graph'})`, level: LEVEL.FILE, kind: 'file', ghost: true });
        tmpMatrix.makeTranslation(p.x, p.y, p.z);
        mesh.setMatrixAt(i, tmpMatrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      files.ghosts = mesh;
      scene.add(mesh);
    }
  }

  function buildFiles(domainId) {
    if (files.domain === domainId) return;
    disposeFiles();
    const domain = domainId ? model.idx.get(domainId) : null;
    if (!domain || !nodes.has(domainId)) return;
    if (!domain.files?.length) {
      // A domain with no files can still hold a ticket's ghost planets.
      files.domain = domainId;
      buildFileOverlay();
      return;
    }
    const center = nodes.get(domainId).pos;
    const ids = domain.files;
    const offsets = fileOffsets(ids.length);
    files.domain = domainId;
    files.ids = ids;
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(2.4, 16, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }), ids.length);
    const glowPos = new Float32Array(ids.length * 3);
    const glowCol = new Float32Array(ids.length * 3);
    ids.forEach((id, i) => {
      const p = new THREE.Vector3(...offsets[i]).add(center);
      files.pos.set(id, p);
      files.index.set(id, i);
      tmpMatrix.makeScale(...Array(3).fill(lookOf(id).scale));
      tmpMatrix.setPosition(p.x, p.y, p.z);
      mesh.setMatrixAt(i, tmpMatrix);
      const col = fileColor(id);
      mesh.setColorAt(i, col);
      glowPos.set([p.x, p.y, p.z], i * 3);
      glowCol.set([col.r, col.g, col.b], i * 3);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.userData.fileIds = ids;
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
    glowGeo.setAttribute('color', new THREE.BufferAttribute(glowCol, 3));
    const glow = new THREE.Points(
      glowGeo,
      new THREE.PointsMaterial({ map: glowTex, size: 14, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const inDomain = new Set(ids);
    const pairs = (galaxy.fileLinks || []).filter((l) => inDomain.has(l.from) && inDomain.has(l.to));
    const linkPos = new Float32Array(pairs.length * 6);
    const linkCol = new Float32Array(pairs.length * 6);
    pairs.forEach((l, k) => {
      const a = files.pos.get(l.from);
      const b = files.pos.get(l.to);
      linkPos.set([a.x, a.y, a.z, b.x, b.y, b.z], k * 6);
    });
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3));
    linkGeo.setAttribute('color', new THREE.BufferAttribute(linkCol, 3));
    const links = new THREE.LineSegments(linkGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true }));
    scene.add(mesh, glow, links);
    Object.assign(files, { mesh, glow, links, linkPairs: pairs });
    buildFileOverlay();
  }

  // ---- labels: own DOM layer so overlapping labels can be dropped ----
  const labelEls = new Map();
  const nodeInfo = (id) => model.idx.get(id) || files.ghostInfo.get(id) || null;
  function labelEl(id) {
    let el = labelEls.get(id);
    if (!el) {
      const n = nodeInfo(id);
      el = document.createElement('div');
      el.className = `galaxy-lbl ${n.level === LEVEL.SYSTEM ? n.kind : n.level}${stale.has(id) ? ' stale' : ''}${n.ghost ? ' ghost' : ''}`;
      el.textContent = labelText(n);
      if (n.level === LEVEL.DOMAIN && nodes.has(id)) el.style.color = tint(nodes.get(id).color, 0.55);
      el.style.display = 'none';
      ui.labels.appendChild(el);
      labelEls.set(id, el);
    }
    return el;
  }

  // The colour a node is drawn in, so the panel's swatches match the map.
  const colorOf = (id) => {
    if (nodes.has(id)) return nodes.get(id).color;
    const f = model.idx.get(id);
    if (f?.level !== LEVEL.FILE) return '#7d8cff';
    return f.color || fileKindInfo(f.path, f.system).color;
  };

  // ---- selection and fly-to ----
  let selected = null;
  let hover = null;
  const fly = { active: false, pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  function posOf(id) {
    return nodes.get(id)?.pos || files.pos.get(id) || files.ghostPos.get(id) || null;
  }
  function flyTo(point, dist, angle = null) {
    const dir = angle ? angle.clone() : camera.position.clone().sub(controls.target).normalize();
    if (dir.lengthSq() < 0.1) dir.set(0, 0.5, 1).normalize();
    fly.tgt.copy(point);
    fly.pos.copy(point).add(dir.multiplyScalar(dist));
    fly.active = true;
  }
  function go(id) {
    selected = id && model.idx.has(id) ? id : null;
    if (selected) comets.picked = null;
    buildFiles(focusedDomain(model, selected));
    if (!selected && overlay.data) renderTicketPanel(model, overlay.data, ui.panel);
    else if (!selected && comets.picked) renderCometPanel(model, comets.picked, ui.panel, cometOpts());
    else {
      showPanel(model, selected, ui.panel, { colorOf, comets: workflow && comets.loaded ? cometOpts() : null });
      const note = ticketNote(model, overlay.data, overlay.state, selected);
      if (note) ui.panel.insertAdjacentHTML('afterbegin', note);
    }
    renderCrumbs(model, selected, ui.crumbs);
    controls.autoRotate = !workflow && !selected && !overlay.data;
    if (!selected && overlay.data) {
      // Frame the footprint: the one system it touches, or the whole galaxy when it spans several.
      const systems = galaxy.systems.filter((s) => overlay.state.lit.has(s.id));
      if (systems.length === 1) return flyTo(nodes.get(systems[0].id).pos, flyDistance(model, systems[0].id));
    }
    // On the workflow map, going home always returns to the readable top-down angle, and flying into
    // a star from there tilts back to the usual 3D angle so its parts and moons show depth.
    if (!selected) return flyTo(HOME, galaxy.homeDistance || flyDistance(model, null), workflow ? HOME_DIR : null);
    const p = posOf(selected);
    if (p) flyTo(p, flyDistance(model, selected), workflow ? DEFAULT_DIR : null);
  }

  const wireGo = (el) =>
    el.addEventListener('click', (ev) => {
      const tourLink = ev.target.closest('[data-tour]');
      if (tourLink) return startTour(tourLink.dataset.tour);
      if (ev.target.closest('[data-ticket-files]')) return go(null);
      const c = ev.target.closest('[data-comet]');
      if (c) return pickComet(c.dataset.comet);
      if (ev.target.closest('[data-comet-clear]')) return clearComet();
      const open = ev.target.closest('[data-open-ticket]');
      // app.js owns the Tickets tab, as it owns the Wiki tab.
      if (open) return window.dispatchEvent(new CustomEvent('open-ticket', { detail: { ticketId: open.dataset.openTicket } }));
      const w = ev.target.closest('[data-wiki]');
      // app.js owns the Wiki tab: it switches to it and opens the page there.
      if (w) return window.dispatchEvent(new CustomEvent('open-wiki', { detail: { path: w.dataset.wiki } }));
      const a = ev.target.closest('[data-go]');
      if (a) go(a.dataset.go || null);
    });
  wireGo(ui.panel);
  // The mount below owns both maps; this map only asks for the switch.
  root.querySelector('.galaxy-mode')?.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-galaxy-mode]');
    if (b) window.dispatchEvent(new CustomEvent('galaxy-mode', { detail: { mode: b.dataset.galaxyMode } }));
  });
  // Hovering a row in the panel lights that node on the map, the same as hovering it in 3D.
  wirePanel(ui.panel, { onHover: (id) => { hover = id && model.idx.has(id) ? id : null; } });
  wireGo(ui.crumbs);

  // Workflow layers (Journey, Data, Safety): one at a time, remembered per browser.
  ui.layers?.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-galaxy-layer]');
    if (!b) return;
    layer = initialWorkflowLayer(b.dataset.galaxyLayer);
    store.set(LAYER_KEY, layer);
    ui.layers.querySelectorAll('[data-galaxy-layer]').forEach((x) => x.setAttribute('aria-checked', String(x.dataset.galaxyLayer === layer)));
    ui.legendRows.innerHTML = workflowLegend(layer);
  });
  // First visit to the workflow map: offer the story tour once.
  if (ui.intro && !store.get(INTRO_KEY)) ui.intro.hidden = false;
  ui.intro?.addEventListener('click', (ev) => {
    const start = ev.target.closest('[data-intro-tour]');
    if (!start && !ev.target.closest('[data-intro-close]')) return;
    ui.intro.hidden = true;
    store.set(INTRO_KEY, '1');
    if (start) startTour(start.dataset.introTour);
  });

  // Jump-to search with a small result list (many files share names such as index.ts).
  let hits = [];
  function showResults() {
    const cometHits = comets.shown ? searchComets(comets.tickets, ui.search.value).map((t) => ({ comet: t })) : [];
    hits = [...cometHits, ...searchNodes(model, ui.search.value)];
    ui.results.classList.toggle('hidden', !hits.length);
    ui.results.innerHTML = hits
      .map((n, i) => n.comet
        ? `<button type="button" role="option" data-hit="${i}"><span class="galaxy-badge k-ticket">ticket</span>${esc(n.comet.id)}<span class="galaxy-hit-path">${esc(n.comet.title)}</span></button>`
        : `<button type="button" role="option" data-hit="${i}"><span class="galaxy-badge k-${esc(n.kind)}">${esc(
          n.stepKind ? 'step' : n.level === LEVEL.FILE ? n.level : n.kind
        )}</span>${esc(n.name)}<span class="galaxy-hit-path">${esc(n.level === LEVEL.FILE ? n.path : n.system || '')}</span></button>`
      )
      .join('');
  }
  function pickHit(i) {
    const n = hits[i];
    ui.search.value = '';
    ui.results.classList.add('hidden');
    if (n?.comet) pickComet(n.comet.id);
    else if (n) go(n.id);
  }
  ui.search.addEventListener('input', showResults);
  ui.search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') pickHit(0);
    if (e.key === 'Escape') {
      ui.search.value = '';
      ui.results.classList.add('hidden');
      ui.search.blur();
    }
  });
  ui.search.addEventListener('blur', () => setTimeout(() => ui.results.classList.add('hidden'), 150));
  ui.results.addEventListener('mousedown', (e) => {
    const b = e.target.closest('[data-hit]');
    if (b) {
      e.preventDefault();
      pickHit(Number(b.dataset.hit));
    }
  });

  // ---- guided tours ----
  const tours = galaxy.tours || [];
  const tour = { current: null, index: 0, stop: null, edge: null };
  const tourEls = {
    name: ui.tour.querySelector('.galaxy-tour-name'),
    count: ui.tour.querySelector('.galaxy-tour-count'),
    title: ui.tour.querySelector('.galaxy-tour-title'),
    hop: ui.tour.querySelector('.galaxy-tour-hop'),
    caption: ui.tour.querySelector('.galaxy-tour-caption'),
    stale: ui.tour.querySelector('.galaxy-tour-stale'),
    cite: ui.tour.querySelector('.galaxy-tour-cite'),
    back: ui.tour.querySelector('[data-tour-nav="back"]'),
    next: ui.tour.querySelector('[data-tour-nav="next"]'),
  };
  ui.tourMenu.innerHTML = tours.length
    ? tours.map((t) => `<button type="button" role="menuitem" data-tour="${esc(t.id)}"><b>${esc(t.title)}</b><span>${esc(t.summary)}</span></button>`).join('')
    : '<p class="galaxy-muted">No tours in .wiki/tours yet. Run npm run galaxy.</p>';
  const setMenu = (open) => {
    ui.tourMenu.classList.toggle('hidden', !open);
    ui.tourBtn.setAttribute('aria-expanded', String(open));
  };
  ui.tourBtn.addEventListener('click', () => setMenu(ui.tourMenu.classList.contains('hidden')));
  ui.tourMenu.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tour]');
    if (!b) return;
    setMenu(false);
    startTour(b.dataset.tour);
  });
  root.addEventListener('pointerdown', (ev) => {
    if (!ev.target.closest('.galaxy-tours')) setMenu(false);
  });
  ui.tour.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-tour-nav]');
    if (!b || !tour.current) return;
    const nav = b.dataset.tourNav;
    if (nav === 'exit') return exitTour();
    if (nav === 'next' && tour.index === tour.current.stops.length - 1) return exitTour();
    showStop(tourStep(tour.current, tour.index, nav === 'next' ? 1 : -1));
  });

  function startTour(id) {
    const t = tours.find((x) => x.id === id);
    if (!t) return;
    clearOverlay({ rerender: false });
    comets.picked = null;
    tour.current = t;
    ui.tour.classList.remove('hidden');
    ui.legend.classList.add('hidden');
    showStop(0);
  }
  function exitTour() {
    Object.assign(tour, { current: null, index: 0, stop: null, edge: null });
    ui.tour.classList.add('hidden');
    ui.legend.classList.remove('hidden');
  }
  // ---- ticket overlay ----
  const ticketEls = {
    id: ui.ticket.querySelector('.galaxy-ticket-id'),
    stage: ui.ticket.querySelector('.galaxy-ticket-stage'),
    title: ui.ticket.querySelector('.galaxy-ticket-title'),
    summary: ui.ticket.querySelector('.galaxy-ticket-summary'),
  };
  // The ticket overlay reads tech-spec file paths, which only the system map can place.
  (workflow ? Promise.resolve({ ok: false }) : fetch('/api/galaxy/tickets', { cache: 'no-store' }))
    .then((r) => (r.ok ? r.json() : { tickets: [] }))
    .then(({ tickets = [] }) => {
      ui.ticketPick.insertAdjacentHTML(
        'beforeend',
        tickets
          .map((t) => {
            const repos = t.targetRepositories.map((r) => r.replace(/^brompton-/, '')).join('+');
            const title = t.title.length > 60 ? `${t.title.slice(0, 59)}…` : t.title;
            return `<option value="${esc(t.ticketId)}">${esc(t.ticketId)} · ${esc(repos || '?')} · ${esc(title)}</option>`;
          })
          .join('')
      );
      if (!tickets.length) ui.ticketPick.insertAdjacentHTML('beforeend', '<option disabled>No ticket has an agent-tech-spec.md yet</option>');
    })
    .catch(() => {});
  ui.ticketPick.addEventListener('change', () => (ui.ticketPick.value ? showTicket(ui.ticketPick.value) : clearOverlay()));
  ui.ticket.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ticket-nav]');
    if (!b) return;
    if (b.dataset.ticketNav === 'clear') clearOverlay();
    else go(null);
  });

  async function showTicket(id) {
    const seq = ++overlay.seq;
    exitTour();
    try {
      const res = await fetch(`/api/galaxy/ticket/${encodeURIComponent(id)}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (seq !== overlay.seq) return; // a newer pick or a clear won
      if (!res.ok) throw new Error(body.error || `The ticket overlay could not be loaded (HTTP ${res.status}).`);
      applyOverlay(body);
    } catch (err) {
      if (seq !== overlay.seq) return;
      clearOverlay({ rerender: false });
      ui.panel.classList.remove('gp');
      ui.panel.innerHTML = `<h2>${esc(id)}</h2><div class="galaxy-stale">${esc(err.message)}</div>`;
    }
  }
  function applyOverlay(data) {
    overlay.data = data;
    overlay.state = overlayState(model, data);
    applyNodeRings();
    buildFileOverlay();
    ui.ticketPick.value = data.ticketId;
    ticketEls.id.textContent = data.ticketId;
    ticketEls.stage.textContent = data.workflowStage || '';
    ticketEls.title.textContent = data.title || '';
    ticketEls.summary.textContent = overlaySummary(data);
    ui.ticket.classList.remove('hidden');
    ui.legend.classList.add('hidden');
    go(null);
  }
  function clearOverlay({ rerender = true } = {}) {
    overlay.seq += 1;
    ui.ticketPick.value = '';
    if (!overlay.data) return;
    overlay.data = null;
    overlay.state = overlayState(model, null);
    applyNodeRings();
    buildFileOverlay();
    ui.ticket.classList.add('hidden');
    ui.legend.classList.remove('hidden');
    if (rerender) go(selected);
  }

  function showStop(i) {
    const t = tour.current;
    const stop = t.stops[i];
    tour.index = i;
    tour.stop = stop;
    tour.edge = tourStopEdge(galaxy, stop);
    // go() builds the focused domain's file planets, renders the panel and flies the camera.
    go(tourStopFocus(model, stop));
    const name = (x) => esc(model.idx.get(x)?.name || x);
    const c = stop.cite || {};
    const url = editorUrl(galaxy.workspaceRoot, c.repo, c.path, citeLine(c.lines));
    tourEls.name.textContent = t.title;
    tourEls.count.textContent = tourCounter(t, i);
    tourEls.title.textContent = stop.title;
    // Name the parts when the line has them, so a hand-off inside one stage does not read "Refine → Refine".
    const hopFrom = tour.edge?.fromDomain || tour.edge?.from;
    const hopTo = tour.edge?.toDomain || tour.edge?.to;
    tourEls.hop.innerHTML = tour.edge ? `${name(hopFrom)} → ${name(hopTo)}: ${esc(tour.edge.label)}` : '';
    tourEls.caption.textContent = stop.caption;
    const r = tourStopStaleReason(stop);
    const missing = !model.idx.has(stop.node) ? `<div>${esc(stop.node)} is not in the graph, so the map shows ${name(stop.fallback || '')} instead.</div>` : '';
    tourEls.stale.innerHTML = r || missing ? `<div class="galaxy-stale">${missing}${r ? `<div>${esc(r.text)}</div><div class="galaxy-next">Next: ${esc(r.next)}</div>` : ''}</div>` : '';
    tourEls.cite.innerHTML = `${esc(formatCite(c))}${url ? ` <a class="galaxy-btn" href="${esc(url)}">Open in editor</a>` : ''}`;
    tourEls.back.disabled = i === 0;
    tourEls.next.textContent = i === t.stops.length - 1 ? 'Finish' : 'Next →';
  }

  let active = true;
  let fileAlpha = 0;
  function onKey(e) {
    if (!active) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) return;
    if (tour.current) {
      const action = tourKeyAction(e.key);
      if (!action) return;
      e.preventDefault();
      if (action === 'exit') exitTour();
      else showStop(tourStep(tour.current, tour.index, action === 'next' ? 1 : -1));
      return;
    }
    if (e.key === 'Escape') {
      if (!selected && comets.picked) clearComet();
      else if (!selected && overlay.data) clearOverlay();
      else go(parentOf(model, selected));
    }
  }
  window.addEventListener('keydown', onKey);
  controls.addEventListener('start', () => {
    fly.active = false;
    controls.autoRotate = false;
  });

  // ---- picking ----
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const canvas = renderer.domElement;
  const projected = new THREE.Vector3();
  function alphaOf(id) {
    if (nodes.has(id)) return nodes.get(id).alpha;
    return files.pos.has(id) || files.ghostPos.has(id) ? fileAlpha : 0;
  }
  function pick(ev) {
    const r = canvas.getBoundingClientRect();
    const px = ev.clientX - r.left;
    const py = ev.clientY - r.top;
    mouse.set((px / r.width) * 2 - 1, -(py / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const targets = pickables.filter((m) => nodes.get(m.userData.id).alpha > 0.4);
    if (files.mesh && fileAlpha > 0.4) targets.push(files.mesh);
    const hit = ray.intersectObjects(targets, false)[0];
    if (hit) return hit.object === files.mesh ? files.ids[hit.instanceId] : hit.object.userData.id;
    // Forgiving pick: the nearest node centre on screen within 18px.
    let best = null;
    let bd = 18;
    const consider = (id, p) => {
      if (alphaOf(id) < 0.4) return;
      projected.copy(p).project(camera);
      if (projected.z > 1) return;
      const d = Math.hypot(((projected.x + 1) / 2) * r.width - px, ((1 - projected.y) / 2) * r.height - py);
      if (d < bd) {
        bd = d;
        best = id;
      }
    };
    for (const [id, n] of nodes) consider(id, n.pos);
    for (const [id, p] of files.pos) consider(id, p);
    return best;
  }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5 && e.button === 0) {
      const c = cometAt(e);
      if (c) pickComet(c);
      else go(pick(e));
    }
    down = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (down) return;
    comets.hover = cometAt(e);
    hover = comets.hover ? null : pick(e);
    canvas.style.cursor = hover || comets.hover ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointerleave', () => {
    hover = null;
    comets.hover = null;
  });

  // ---- sizing ----
  let width = 1;
  let height = 1;
  let pxPerUnit = 1; // screen pixels per world unit at distance 1, for label clearance
  function resize() {
    width = Math.max(1, root.clientWidth);
    height = Math.max(1, root.clientHeight);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // Centre the scene in the space left of the side panel.
    const pw = width > 760 ? PANEL_SPACE : 0;
    camera.setViewOffset(width + pw, height, pw, 0, width, height);
    camera.updateProjectionMatrix();
    pxPerUnit = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }
  const ro = new ResizeObserver(() => resize());
  ro.observe(root);
  resize();
  // The same viewing angle as before, scaled when a map asks to start further out. The workflow map
  // starts at its own tilt.
  if (workflow && galaxy.homeTilt != null) camera.position.copy(HOME).addScaledVector(HOME_DIR, galaxy.homeDistance || 1350);
  else camera.position.copy(HOME).add(new THREE.Vector3(0, 750, 1110).multiplyScalar((galaxy.homeDistance || 1350) / 1350));
  controls.target.copy(HOME);
  go(null);

  // ---- ticket comets (phase W3): each .scratch/work manifest at the stage it says ----
  // A comet is a bright head with a short tail behind it, in its stage's colour. An amber ring means it
  // waits on the Product Owner, a dashed violet ring means its folder is ahead of its stage, and finished
  // tickets are dim dust past the last stage. Picking one keeps the overview, lights the road up to its
  // stage and dims every part its folder's evidence does not touch.
  const cometTex = sparkTexture();
  const tmpCometColor = new THREE.Color();
  function cometOpts() {
    return { tickets: comets.tickets, writers: comets.writers, stageOrder: comets.stageOrder, error: comets.error, problems: comets.problems, colorOf };
  }
  function ringSprite(map, color, size) {
    const r = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, fog: false }));
    r.scale.setScalar(size);
    return r;
  }
  function setCometsShown(on) {
    comets.shown = on;
    store.set(COMETS_KEY, on ? '1' : '0');
    ui.cometsToggle?.setAttribute('aria-pressed', String(on));
    if (!on) {
      comets.hover = null;
      if (comets.picked) clearComet();
    }
  }
  ui.cometsToggle?.addEventListener('click', () => setCometsShown(!comets.shown));

  function buildComets(tickets) {
    comets.tickets = tickets;
    const stages = comets.stageOrder.filter((id) => nodes.has(id)).map((id) => ({ id, x: nodes.get(id).pos.x }));
    const layout = cometLayout(tickets, stages);
    for (const t of tickets) {
      const at = layout.get(t.id);
      if (!at) continue;
      const pos = new THREE.Vector3(at.x, 2, at.z);
      const dust = Boolean(at.dust);
      const color = dust ? COMET_COLORS.finished : nodes.get(at.stage).color;
      const group = new THREE.Group();
      group.position.copy(pos);
      const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: cometTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      head.scale.setScalar(dust ? 10 : 24);
      group.add(head);
      let tail = null;
      if (!dust) {
        // The tail points back along the road, so the comet reads as travelling toward the next stage.
        tmpCometColor.set(color);
        const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-38, 0, 0), new THREE.Vector3(-8, 0, 0)]);
        g.setAttribute('color', new THREE.BufferAttribute(new Float32Array([0, 0, 0, tmpCometColor.r, tmpCometColor.g, tmpCometColor.b]), 3));
        tail = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        group.add(tail);
      }
      const rings = [];
      if (isBlocked(t)) rings.push(ringSprite(solidRingTex, COMET_COLORS.blocked, 34));
      if (aheadOf(t, comets.stageOrder, comets.writers)) rings.push(ringSprite(ringTex, COMET_COLORS.ahead, 44));
      for (const r of rings) group.add(r);
      group.visible = false;
      scene.add(group);
      comets.objs.set(t.id, { t, group, head, tail, rings, pos, dust });
    }
    // Per-stage counts live in the hover tip and the Tickets tab: the overview has no free row for a
    // label under each cluster. The finished dust gets one short note.
    const { finished } = groupComets(tickets);
    const last = stages[stages.length - 1];
    if (finished.length && last) {
      addNote('comet-count dust', `${finished.length} finished`, new THREE.Vector3(last.x + 150, 0, COMET_GRID.top + 34), { comet: true, anchor: 'left' });
    }
    if (ui.cometsCount) ui.cometsCount.textContent = String(tickets.length - finished.length);
  }

  function pickComet(id) {
    const t = comets.tickets.find((x) => x.id === id);
    if (!t) return;
    if (tour.current) exitTour();
    if (!comets.shown) setCometsShown(true);
    comets.picked = t;
    comets.rel = cometRelated(t, comets.stageOrder, comets.writers);
    go(null);
  }
  function clearComet() {
    if (!comets.picked) return;
    comets.picked = null;
    comets.rel = null;
    go(null);
  }

  /** The comet under the pointer, within a few pixels of its head. */
  function cometAt(ev) {
    if (!comets.shown || comets.fade < 0.4) return null;
    const r = canvas.getBoundingClientRect();
    const px = ev.clientX - r.left;
    const py = ev.clientY - r.top;
    let best = null;
    let bd = 13;
    for (const [id, o] of comets.objs) {
      projected.copy(o.pos).project(camera);
      if (projected.z > 1) continue;
      const d = Math.hypot(((projected.x + 1) / 2) * r.width - px, ((1 - projected.y) / 2) * r.height - py);
      if (d < (o.dust ? 9 : bd)) {
        bd = d;
        best = id;
      }
    }
    return best;
  }

  function updateComets(t, dt) {
    const want = comets.shown && !tour.current && !selected && !overlay.data ? 1 : 0;
    comets.fade += (want - comets.fade) * (1 - Math.exp(-dt / 0.18));
    for (const [id, o] of comets.objs) {
      const picked = comets.picked?.id === id;
      const a = comets.fade * (comets.picked ? (picked ? 1 : 0.16) : 1) * (o.dust ? 0.5 : 1);
      o.group.visible = a > 0.02;
      if (!o.group.visible) continue;
      const big = picked ? 1.45 + 0.12 * Math.sin(t * 4) : comets.hover === id ? 1.35 : 1;
      // Never smaller than about 11 screen pixels, so the clusters still read in a narrow window.
      const minScale = (11 * camera.position.distanceTo(o.pos)) / (pxPerUnit * 24);
      o.group.scale.setScalar(Math.max(1, Math.min(1.6, minScale)));
      o.head.material.opacity = a;
      o.head.scale.setScalar((o.dust ? 10 : 24) * big);
      if (o.tail) o.tail.material.opacity = a * 0.85;
      for (const r of o.rings) r.material.opacity = a * (0.7 + 0.3 * Math.sin(t * 2.2));
    }
    const h = comets.hover && comets.objs.get(comets.hover);
    if (!ui.cometTip) return;
    if (!h || comets.fade < 0.4) {
      ui.cometTip.hidden = true;
      return;
    }
    projected.copy(h.pos).project(camera);
    ui.cometTip.hidden = false;
    const text = `${h.t.id} · ${h.t.title}`;
    if (ui.cometTip.textContent !== text) ui.cometTip.textContent = text;
    ui.cometTip.style.transform = `translate(${Math.round(((projected.x + 1) / 2) * width)}px, ${Math.round(((1 - projected.y) / 2) * height) - 16}px) translate(-50%, -100%)`;
  }

  if (workflow) {
    comets.stageOrder = galaxy.systems.filter((s) => s.kind === 'stage').sort((a, b) => (a.order || 0) - (b.order || 0)).map((s) => s.id);
    comets.writers = artifactWriters(galaxy);
    ui.cometsToggle?.setAttribute('aria-pressed', String(comets.shown));
    fetch('/api/galaxy/workflow/tickets', { cache: 'no-store' })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error || `HTTP ${r.status}`);
        comets.problems = body.problems || [];
        buildComets(body.tickets || []);
      })
      .catch((err) => {
        comets.error = `The ticket comets could not be loaded (${err.message}).`;
        if (ui.cometsCount) ui.cometsCount.textContent = '!';
      })
      .finally(() => {
        comets.loaded = true;
        // Refresh the home panel so its Tickets tab appears; leave any other panel alone.
        if (!selected && !overlay.data && !comets.picked && !tour.current) showPanel(model, null, ui.panel, { colorOf, comets: cometOpts() });
      });
  }

  // ---- frame loop ----
  // Plain timer (THREE.Clock is deprecated in r186). `elapsed` only advances while the tab renders.
  const clock = { last: performance.now(), elapsed: 0 };
  const sparkColor = new THREE.Color();
  const verifiedSpark = new THREE.Color(COLORS.spark);
  const warnSpark = new THREE.Color(COLORS.sparkWarn);
  const arrowPos = new THREE.Vector3();
  const arrowAim = new THREE.Vector3();
  const lastLabels = new Set();

  function frame() {
    const now = performance.now();
    const dt = Math.min(1, (now - clock.last) / 1000);
    clock.last = now;
    clock.elapsed += dt;
    const t = clock.elapsed;
    if (fly.active) {
      const k = 1 - Math.exp(-dt / 0.2); // time-based easing, so a throttled frame rate still lands
      camera.position.lerp(fly.pos, k);
      controls.target.lerp(fly.tgt, k);
      if (camera.position.distanceTo(fly.pos) < 1) fly.active = false;
    }
    controls.update();

    // Semantic fade.
    const cam = camera.position;
    const focus = hover || selected;
    const rel = tour.stop && !hover
      ? tourRelated(model, tour.stop)
      : overlay.data ? overlayRelated(overlay.state, selected, hover)
        : comets.picked && !selected && !hover ? comets.rel : relatedSet(model, focus);
    const reveal = {};
    for (const s of galaxy.systems) {
      reveal[s.id] = systemReveal(cam.distanceTo(nodes.get(s.id).pos));
      nodes.get(s.id).alpha = 1;
    }
    for (const d of galaxy.domains) if (nodes.has(d.id)) nodes.get(d.id).alpha = reveal[d.system] ?? 0;
    fileAlpha = files.domain ? domainReveal(cam.distanceTo(nodes.get(files.domain).pos)) * (nodes.get(files.domain).alpha) : 0;
    // Inside a domain, step the parent levels back: the repo sun fades almost out, sibling domains
    // dim, and the focused domain shrinks so its files are the subject, not its glow.
    for (const n of nodes.values()) n.shrink = 1;
    if (files.domain && fileAlpha > 0) {
      const sys = model.idx.get(files.domain)?.system;
      for (const [id, n] of nodes) {
        if (id === sys) n.alpha *= 1 - 0.88 * fileAlpha;
        else if (id === files.domain) n.shrink = 1 - 0.55 * fileAlpha;
        else if (model.idx.get(id)?.system === sys) n.alpha *= 1 - 0.5 * fileAlpha;
      }
    }

    for (const [id, n] of nodes) {
      const dim = rel && !rel.has(id) ? 0.22 : 1;
      const a = n.alpha * dim;
      n.core.material.opacity = a;
      n.halo.material.opacity = a * 0.9 * (id === files.domain ? 1 - 0.6 * fileAlpha : 1);
      if (n.ring) n.ring.material.opacity = a * (0.75 + 0.25 * Math.sin(t * 2.2));
      if (n.ticket) n.ticket.material.opacity = n.alpha * (0.6 + 0.35 * Math.sin(t * 1.6));
      if (n.ship) n.ship.material.opacity = a * (0.55 + 0.35 * Math.sin(t * 1.8));
      n.group.visible = n.alpha > 0.02;
      n.core.scale.setScalar(n.radius * n.shrink * (selected === id ? 1.25 + 0.08 * Math.sin(t * 4) : 1));
      n.halo.scale.setScalar(n.radius * n.shrink * n.haloScale);
    }
    for (const r of rings) {
      r.ring.material.opacity = reveal[r.system] * 0.22 * (nodes.get(r.system).alpha);
      r.ring.visible = reveal[r.system] > 0.02;
    }
    if (files.mesh) {
      const show = fileAlpha > 0.02;
      files.mesh.visible = files.glow.visible = files.links.visible = show;
      files.mesh.material.opacity = fileAlpha;
      files.glow.material.opacity = fileAlpha * 0.8;
      files.links.material.opacity = fileAlpha * 0.7;
      if (show) {
        const glowCol = files.glow.geometry.attributes.color;
        files.ids.forEach((id, i) => {
          const dim = rel && !rel.has(id) ? 0.25 : 1;
          tmpColor.copy(fileColor(id)).multiplyScalar(dim);
          files.mesh.setColorAt(i, tmpColor);
          glowCol.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
          const planned = overlay.state.fileKind.get(id) === 'modify' ? 1.55 + 0.12 * Math.sin(t * 3) : 1;
          const s = lookOf(id).scale * (selected === id ? 1.3 + 0.08 * Math.sin(t * 4) : planned);
          tmpMatrix.makeScale(s, s, s);
          const p = files.pos.get(id);
          tmpMatrix.setPosition(p.x, p.y, p.z);
          files.mesh.setMatrixAt(i, tmpMatrix);
        });
        files.mesh.instanceColor.needsUpdate = true;
        files.mesh.instanceMatrix.needsUpdate = true;
        glowCol.needsUpdate = true;
        const lc = files.links.geometry.attributes.color;
        const focusLevel = focus ? model.idx.get(focus)?.level : null;
        files.linkPairs.forEach((l, k) => {
          // A focused file lights only its own links; otherwise every link stays lit.
          const on = focusLevel !== LEVEL.FILE || l.from === focus || l.to === focus;
          tmpColor.copy(fileLinkBase).multiplyScalar(on ? 0.7 : 0.15);
          lc.setXYZ(k * 2, tmpColor.r, tmpColor.g, tmpColor.b);
          lc.setXYZ(k * 2 + 1, tmpColor.r, tmpColor.g, tmpColor.b);
        });
        lc.needsUpdate = true;
      }
    }

    if (files.marks) {
      files.marks.visible = fileAlpha > 0.02;
      files.marks.material.opacity = fileAlpha * (0.75 + 0.25 * Math.sin(t * 2));
    }
    if (files.ghosts) {
      files.ghosts.visible = fileAlpha > 0.02;
      files.ghosts.material.opacity = fileAlpha * (0.5 + 0.25 * Math.sin(t * 1.5));
    }

    // Edges slide from the star to the domain to the file as those come into view.
    const sparkPos = sparkGeo.attributes.position;
    const sparkCol = sparkGeo.attributes.color;
    const end = (sys, dom, file) => {
      const domain = dom && nodes.has(dom) ? { pos: nodes.get(dom).pos.toArray(), alpha: nodes.get(dom).alpha } : null;
      const f = file && files.pos.has(file) ? { pos: files.pos.get(file).toArray(), alpha: fileAlpha } : null;
      return new THREE.Vector3(...edgeEndpoint(nodes.get(sys).pos.toArray(), domain, f));
    };
    for (const E of edges) {
      const e = E.e;
      const a = end(e.from, e.fromDomain, e.fromFile);
      const b = end(e.to, e.toDomain, e.toFile);
      // A higher arc keeps lines off the sun and its orbit when the ends slide out to domains.
      const mid = a.clone().add(b).multiplyScalar(0.5);
      // On the flat workflow map a line between two stages bends sideways off the road instead:
      // back to an earlier stage below it, a forward shortcut above it.
      if (E.bend) mid.z += E.bend * bendOffset(a.distanceTo(b));
      else mid.y += a.distanceTo(b) * 0.28;
      E.curve.v0.copy(a);
      E.curve.v1.copy(mid);
      E.curve.v2.copy(b);
      const arr = E.geo.attributes.position.array;
      for (let k = 0; k <= SEG; k++) {
        const p = E.curve.getPoint(k / SEG);
        arr[k * 3] = p.x;
        arr[k * 3 + 1] = p.y;
        arr[k * 3 + 2] = p.z;
      }
      E.geo.attributes.position.needsUpdate = true;
      E.geo.computeBoundingSphere();
      if (E.mat.isLineDashedMaterial) E.line.computeLineDistances();
      // On a tour stop with an edge, that edge is the one bright line; others touching the node stay faint.
      // Lines are calm by default: with nothing focused, or a whole system selected, they rest at half
      // strength. A hovered node, a selected domain or file, or a tour stop brings its own lines to full.
      const touring = Boolean(tour.edge) && !hover;
      const lit = touring && e === tour.edge;
      const sharp = hover || (selected && model.idx.get(selected)?.level !== LEVEL.SYSTEM ? selected : null);
      const on = touring ? lit : sharp ? edgeTouches(e, sharp) : false;
      const resting = !touring && !sharp && edgeTouches(e, focus);
      // Workflow layers: a line shows when it is in the active layer (and not already drawn as the road),
      // or when the hovered or selected star is one of its ends, whatever layer it is in.
      const shown = !workflow || lit || on || (selected && edgeTouches(e, selected)) || (E.layer === layer && !e.onRoad);
      E.mat.opacity = !shown ? 0 : lit ? 1 : on ? 0.8 : resting ? (workflow && E.layer === layer ? 0.65 : 0.4) : touring && edgeTouches(e, focus) ? 0.22 : 0.06;
      const strength = !shown ? 0 : lit ? 1.3 : on ? 1 : resting ? 0.45 : 0.05;
      E.line.visible = shown;
      sparkColor.copy(e.verified && !e.stale ? verifiedSpark : warnSpark);
      // Reduced motion: comets hold still; the arrowheads still show the direction.
      const clockT = reduceMotion ? 0 : t / 2.6;
      for (let l = 0; l < 2; l++) {
        const lane = E.lanes[l];
        for (let h = 0; h < HEADS; h++) {
          const phase = clockT + h / HEADS + E.i * 0.137 + l * 0.5 / HEADS;
          for (let k = 0; k <= TAIL; k++) {
            const idx = (E.i * 2 + l) * PER_LANE + h * (TAIL + 1) + k;
            if (!lane) { sparkCol.setXYZ(idx, 0, 0, 0); continue; } // additive black draws nothing
            const p = E.curve.getPoint(sparkT(phase - k * TAIL_STEP, lane));
            const fade = strength * (k === 0 ? 1 : 0.55 * (1 - k / (TAIL + 1)));
            sparkPos.setXYZ(idx, p.x, p.y, p.z);
            sparkCol.setXYZ(idx, sparkColor.r * fade, sparkColor.g * fade, sparkColor.b * fade);
          }
        }
      }
      E.arrows.forEach((m, l) => {
        const lane = E.lanes[l];
        // The tip sits short of the receiving node so the node's glow does not swallow it.
        const at = lane > 0 ? 0.86 : 0.14;
        E.curve.getPoint(at, arrowPos);
        E.curve.getPoint(at + lane * 0.02, arrowAim);
        m.position.copy(arrowPos);
        m.lookAt(arrowAim);
        m.scale.setScalar(Math.max(1.5, cam.distanceTo(arrowPos) * 0.011));
        m.material.opacity = Math.min(1, E.mat.opacity * 1.2);
        m.visible = E.mat.opacity > 0.05;
      });
      if (E.stop) {
        E.curve.getPoint(0.84, arrowPos);
        E.stop.position.copy(arrowPos);
        E.stop.scale.setScalar(Math.max(5, cam.distanceTo(arrowPos) * 0.028));
        E.stop.material.opacity = Math.min(1, E.mat.opacity * 1.5);
        E.stop.visible = E.mat.opacity > 0.05;
      }
    }
    sparkPos.needsUpdate = true;
    sparkCol.needsUpdate = true;
    if (workflow) updateOverview(t, dt);
    if (workflow) updateComets(t, dt);

    renderer.render(scene, camera);
    placeLabels(rel);
    if (workflow) placeNotes(rel);
  }

  // The overview's own pieces fade out when you fly into a star, start a tour or open a ticket,
  // and the road dims when another layer is showing so it still gives your bearings.
  function updateOverview(t, dt) {
    const overview = !selected && !tour.current && !overlay.data;
    // A picked comet keeps the overview, so its road and captions stay readable.
    wf.fade += ((overview ? 1 : 0) - wf.fade) * (1 - Math.exp(-dt / 0.18));
    const journey = layer === 'journey';
    const roadA = (journey ? 0.92 : 0.22) * (0.35 + 0.65 * wf.fade);
    const upTo = comets.picked ? comets.stageOrder.indexOf(cometStage(comets.picked)) : -1;
    for (const r of wf.road) {
      const past = upTo >= 0 && comets.stageOrder.indexOf(r.s.to) > upTo ? 0.2 : 1;
      r.tube.material.opacity = roadA * past;
      r.tip.material.opacity = roadA * past;
    }
    if (wf.glints) {
      const pos = wf.glints.geometry.attributes.position;
      wf.road.forEach((r, i) => {
        for (let h = 0; h < 2; h++) {
          const k = reduceMotion ? 0.25 + h * 0.5 : (t / 3.2 + h / 2 + i * 0.13) % 1;
          const p = r.start.clone().lerp(r.end, k);
          pos.setXYZ(i * 2 + h, p.x, p.y + 1, p.z);
        }
      });
      pos.needsUpdate = true;
      wf.glints.material.opacity = journey ? wf.fade : 0.15 * wf.fade;
    }
    const safety = layer === 'safety' ? 0.4 + 0.6 * wf.fade : 0;
    for (const f of wf.fences) {
      f.ring.material.opacity = safety * 0.95;
      f.disc.material.opacity = safety * 0.08;
      f.ring.visible = f.disc.visible = safety > 0.01;
    }
    for (const l of wf.lanes) l.material.opacity = 0.025 * wf.fade;
  }

  function placeNotes(rel) {
    for (const n of wf.notes) {
      const a = wf.fade * (n.layer && n.layer !== layer ? 0 : 1) * (rel && n.node && !rel.has(n.node) ? 0.3 : 1) * (n.comet ? (comets.shown ? (comets.picked ? 0.35 : 1) : 0) : 1);
      if (a < 0.02) { n.el.style.display = 'none'; continue; }
      projected.copy(n.pos).project(camera);
      if (projected.z > 1) { n.el.style.display = 'none'; continue; }
      let x = ((projected.x + 1) / 2) * width;
      let y = ((1 - projected.y) / 2) * height;
      if (n.node) {
        // Clear the star's own radius on screen, so the caption sits just under it at any zoom.
        const g = nodes.get(n.node);
        y += Math.min(60, (g.radius * pxPerUnit) / Math.max(1, camera.position.distanceTo(g.pos))) + 6;
      } else y += n.below;
      n.el.style.display = '';
      n.el.style.opacity = String(a);
      const shift = n.anchor === 'left' ? 'translate(0, -50%)' : n.node ? 'translate(-50%, 0)' : 'translate(-50%, -50%)';
      n.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) ${shift}`;
    }
  }

  function placeLabels(rel) {
    const wanted = labelCandidates(model, selected, hover);
    if (tour.edge) wanted.add(tour.edge.from).add(tour.edge.to);
    if (overlay.data) {
      // The footprint's own files and ghosts are always labelled in the focused domain, however many files it has.
      for (const id of files.ids) if (overlay.state.fileKind.has(id)) wanted.add(id);
      for (const id of files.ghostPos.keys()) wanted.add(id);
    }
    const items = [];
    for (const id of wanted) {
      const p = posOf(id);
      if (!p) continue;
      const a = alphaOf(id);
      if (a < 0.15) continue;
      projected.copy(p).project(camera);
      if (projected.z > 1 || Math.abs(projected.x) > 1.1 || Math.abs(projected.y) > 1.1) continue;
      const n = nodeInfo(id);
      if (!n) continue;
      // The node's real radius on screen, so a label clears its planet at any zoom.
      const g = nodes.get(id);
      const worldR = g ? g.radius * g.shrink : 2.4 * (files.pos.has(id) ? lookOf(id).scale : 1);
      const radiusPx = Math.min(60, Math.max(4, (worldR * pxPerUnit) / Math.max(1, camera.position.distanceTo(p))));
      const x = ((projected.x + 1) / 2) * width;
      const y = ((1 - projected.y) / 2) * height - radiusPx - 3;
      const fontW = n.level === LEVEL.SYSTEM ? 7.6 : n.level === LEVEL.DOMAIN ? 6.4 : 5.9;
      const planned = overlay.state.lit.has(id) || n.ghost;
      const priority = id === hover ? 4 : id === selected ? 3 : n.level === LEVEL.SYSTEM || planned ? 2 : 1;
      items.push({ id, x, y, r: radiusPx + 3, w: labelText(n).length * fontW + 12, h: 18, priority, a: a * (rel && !rel.has(id) ? 0.35 : 1) });
    }
    const spots = layoutLabels(items, 5);
    const keep = new Set(spots.keys());
    for (const id of lastLabels) {
      if (!keep.has(id)) {
        labelEls.get(id).style.display = 'none';
        lastLabels.delete(id);
      }
    }
    for (const it of items) {
      if (!keep.has(it.id)) continue;
      const el = labelEl(it.id);
      el.style.display = '';
      el.style.opacity = String(it.a);
      const s = spots.get(it.id);
      el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px) translate(-50%, -100%)`;
      el.classList.toggle('is-hover', it.id === hover);
      el.classList.toggle('ticket', overlay.state.lit.has(it.id));
      lastLabels.add(it.id);
    }
  }

  // rAF can be throttled in a hidden pane; the easing above is time-based so it still lands.
  let raf = 0;
  function loop() {
    raf = 0;
    if (!active) return;
    frame();
    raf = requestAnimationFrame(loop);
  }
  function setActive(on) {
    active = on;
    if (on && !raf) {
      clock.last = performance.now();
      resize();
      raf = requestAnimationFrame(loop);
    } else if (!on && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }
  setActive(true);

  return {
    setActive,
    go,
    startTour,
    exitTour,
    get selected() { return selected; },
    get tour() { return tour.current ? { id: tour.current.id, index: tour.index } : null; },
    showTicket,
    clearOverlay,
    get overlay() { return overlay.data ? { ticketId: overlay.data.ticketId, lit: [...overlay.state.lit] } : null; },
    pickComet,
    clearComet,
    get comet() { return comets.picked ? comets.picked.id : null; },
    get comets() { return { loaded: comets.loaded, shown: comets.shown, count: comets.tickets.length, error: comets.error }; },
    renderer,
  };
}

// ---------------------------------------------------------------------------
// Lazy mount
// ---------------------------------------------------------------------------

// Each map (System, Workflow) gets its own container and scene, built the first time it is shown.
// Switching hides one and pauses its render loop, so each keeps its camera and selection.
const MODE_KEY = 'galaxy-mode';
const maps = new Map(); // mode -> { el, instance, loading }
let mode = 'system';
let tabActive = false;

try {
  mode = initialMode(localStorage.getItem(MODE_KEY));
} catch {
  mode = 'system';
}

const visible = () => tabActive && document.visibilityState !== 'hidden';

function mapEl(root, m) {
  let entry = maps.get(m);
  if (!entry) {
    const el = document.createElement('div');
    el.className = `galaxy-map galaxy-map-${m}`;
    root.appendChild(el);
    entry = { el, instance: null, loading: null };
    maps.set(m, entry);
  }
  return entry;
}

async function mount(m) {
  const root = document.getElementById('view-galaxy');
  if (!root) return;
  const entry = mapEl(root, m);
  const { endpoint, label } = GALAXY_MODES.find((x) => x.mode === m);
  entry.el.innerHTML = `<div class="galaxy-message">Loading the ${esc(label.toLowerCase())} map…</div>`;
  try {
    const res = await fetch(endpoint, { cache: 'no-store' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `The galaxy map could not be loaded (HTTP ${res.status}).`);
    entry.instance = createGalaxy(entry.el, body);
    entry.instance.setActive(visible() && mode === m);
  } catch (err) {
    entry.loading = null;
    entry.el.innerHTML = `<div class="galaxy-message">${modeSwitch(m)}<h2>${esc(label)} map unavailable</h2><p>${esc(err.message)}</p>
      <button type="button" class="btn btn-secondary btn-xs" data-galaxy-retry>Try again</button></div>`;
    entry.el.querySelector('[data-galaxy-retry]')?.addEventListener('click', () => {
      if (!entry.loading) entry.loading = mount(m);
    });
    entry.el.querySelector('.galaxy-mode')?.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-galaxy-mode]');
      if (b) showMode(b.dataset.galaxyMode);
    });
  }
}

function showMode(next) {
  mode = initialMode(next);
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    /* the switch still works for this visit */
  }
  const root = document.getElementById('view-galaxy');
  if (!root) return;
  if (tabActive) {
    const entry = mapEl(root, mode);
    if (!entry.loading) entry.loading = mount(mode);
  }
  for (const [m, entry] of maps) {
    entry.el.hidden = m !== mode;
    entry.instance?.setActive(visible() && m === mode);
  }
}

window.addEventListener('galaxy-mode', (e) => showMode(e.detail?.mode));
window.addEventListener('workspace-view', (e) => {
  tabActive = e.detail?.view === 'galaxy';
  showMode(mode);
});
document.addEventListener('visibilitychange', () => {
  for (const [m, entry] of maps) entry.instance?.setActive(visible() && m === mode);
});
