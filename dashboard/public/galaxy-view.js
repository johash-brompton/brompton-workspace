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
  declutter,
  domainReveal,
  domainRingRadius,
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
} from './galaxy-model.js';

const COLORS = {
  repo: '#ffcf6b',
  external: '#6bc7ff',
  client: '#b48cff',
  domain: '#ff8fb1',
  file: '#9dffb0',
  edge: '#7d8cff',
  // Sparks are near-white so they stand out from the lavender or amber line they ride on.
  spark: '#e4fbff',
  sparkWarn: '#fff0c8',
  warn: '#ffb347',
  ticket: '#f4f1ff',
  bg: '#05060d',
};
const HOME_TARGET = new THREE.Vector3(100, 0, 190);
const PANEL_SPACE = 392;

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

function buildShell(root) {
  root.innerHTML = `
    <div class="galaxy-stage"></div>
    <div class="galaxy-labels" aria-hidden="true"></div>
    <div class="galaxy-topbar">
      <div class="galaxy-title">Galaxy</div>
      <div class="galaxy-search">
        <input type="search" placeholder="Jump to… (e.g. useRandem)" aria-label="Jump to a system, domain or file" autocomplete="off" />
        <div class="galaxy-search-results hidden" role="listbox"></div>
      </div>
      <div class="galaxy-tours">
        <button type="button" class="galaxy-tour-btn" aria-haspopup="menu" aria-expanded="false">Tours ▾</button>
        <div class="galaxy-tour-menu hidden" role="menu"></div>
      </div>
      <label class="galaxy-ticket-pick">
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
    <div class="galaxy-legend">
      <span class="dot" style="background:${COLORS.repo}"></span>Repo
      <span class="dot" style="background:${COLORS.external}"></span>External service
      <span class="dot" style="background:${COLORS.client}"></span>Visitor
      <span class="dot" style="background:${COLORS.domain}"></span>Domain
      <span class="dot" style="background:${COLORS.file}"></span>File
      <span class="dash"></span>Unverified
      <span class="solid"></span>Stale cite
      <span class="ring"></span>Stale node
      <span class="flow">▶</span>Data direction
      <div class="hint">Drag to orbit · right-drag to pan · scroll to zoom · click to fly in · Esc to go back out</div>
    </div>
    <aside class="galaxy-panel"><p class="galaxy-muted">Loading the galaxy map…</p></aside>`;
  return {
    stage: root.querySelector('.galaxy-stage'),
    labels: root.querySelector('.galaxy-labels'),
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

function renderPanel(model, id, el) {
  const { idx, galaxy } = model;
  const root = galaxy.workspaceRoot;
  const link = (x) => {
    const n = idx.get(x);
    if (!n) return `<span class="galaxy-muted">${esc(x)}</span>`;
    const title = n.level === LEVEL.FILE ? ` title="${esc(n.path)}"` : '';
    return `<a data-go="${esc(x)}"${title}>${esc(n.name)}</a>`;
  };
  // vscode:// links open the product repo checkout inside this workspace; nothing leaves the page.
  const editorLink = (repo, relPath, line, label = 'Open in editor') => {
    const url = editorUrl(root, repo, relPath, line);
    return url ? `<a class="galaxy-btn" href="${esc(url)}" title="${esc(`${repo}/${relPath}${line ? `:${line}` : ''}`)}">${esc(label)}</a>` : '';
  };
  const wikiButton = (wiki) => (wiki ? `<div class="galaxy-actions"><button type="button" class="galaxy-btn" data-wiki="${esc(wiki)}">Open in Wiki</button><span class="galaxy-cite">${esc(wiki)}</span></div>` : '');
  const reasonBlock = (r) =>
    `<div class="galaxy-stale"><div>${esc(r.text)}</div>${
      r.commits?.length
        ? `<ul class="galaxy-commits">${r.commits.map((c) => `<li><code>${esc(c.sha)}</code> ${esc(c.subject)}</li>`).join('')}</ul>`
        : ''
    }<div class="galaxy-next">Next: ${esc(r.next)}</div></div>`;
  const staleSection = (all, shown = []) => {
    const reasons = all.filter((r) => !shown.includes(r.edge));
    return reasons.length ? `<h3 class="warn">Stale</h3>${reasons.map(reasonBlock).join('')}` : '';
  };
  const conn = (e, dir) => {
    const other = dir === 'out' ? e.to : e.from;
    const { arrow, text: flowLine } = flowText(e.flow, dir);
    const tags = [
      e.verified ? '<span class="galaxy-tag-ok">verified</span>' : '<span class="galaxy-tag-unv">unverified</span>',
      e.stale ? '<span class="galaxy-tag-stale">stale</span>' : '',
      e.staleness?.status === 'unknown' ? '<span class="galaxy-tag-unv" title="' + esc(e.staleness.reason) + '">not checked</span>' : '',
    ].join('');
    const r = edgeStaleReason(e);
    const c = e.cite || {};
    return `<div class="galaxy-conn ${e.verified ? '' : 'unverified'} ${e.stale ? 'stale' : ''}"><span class="galaxy-flow" title="Which way the data moves">${arrow}</span> ${link(other)} ${tags}
      <div class="galaxy-cite">${esc(flowLine)}</div>
      <div>${esc(e.label)}</div>
      <div class="galaxy-cite">${esc(formatCite(c))} ${editorLink(c.repo, c.path, citeLine(c.lines), 'open')}</div>
      ${r ? reasonBlock(r) : ''}</div>`;
  };
  const connSection = (out, inc) =>
    (out.length ? `<h3>Talks to</h3>${out.map((e) => conn(e, 'out')).join('')}` : '') +
    (inc.length ? `<h3>Called by</h3>${inc.map((e) => conn(e, 'in')).join('')}` : '');
  const edges = galaxy.edges || [];

  if (!id) {
    const graphs = Object.entries(galaxy.graphs || {})
      .map(([k, g]) => {
        const dev = g.originDev ? ` · ${esc(g.originDev.ref)} @ ${esc(g.originDev.sha)}` : '';
        const fetched = g.fetchedAt ? ` · fetched ${esc(new Date(g.fetchedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}` : ' · never fetched';
        const r = graphStaleReason(g);
        return `<div class="galaxy-cite ${g.stale || g.fetchOld ? 'warn' : ''}">${esc(k)}: ${g.files} files, graph @ ${esc(String(g.builtAtCommit || '').slice(0, 8))}${dev}${fetched}</div>${r ? reasonBlock(r) : ''}`;
      })
      .join('');
    const staleEdges = edges.filter((e) => e.stale);
    const warnings = (galaxy.warnings || []).length
      ? `<h3>Build warnings</h3>${galaxy.warnings.map((w) => `<div class="galaxy-cite warn">${esc(typeof w === 'string' ? w : JSON.stringify(w))}</div>`).join('')}`
      : '';
    el.innerHTML = `<h2>Brompton platform</h2>
      <p>Every star is a system. Gold stars are our repositories, blue ones are external services, and the lines are connections. Sparks and arrowheads travel the way the data moves, which is not always the way the call goes: when the website asks Randem for shops, the sparks run from Randem to the website. Each line cites the file and commit where it was checked.</p>
      <p>Amber dashed lines have not been confirmed in code yet. A solid amber line cites a file that has changed on origin/dev since it was checked, and an amber ring marks a system, domain or file whose map may be out of date.</p>
      ${(galaxy.tours || []).length ? `<h3>Guided tours</h3>${galaxy.tours.map((t) => `<div class="galaxy-conn"><a data-tour="${esc(t.id)}">${esc(t.title)}</a> <span class="galaxy-count">${t.stops.length} stops</span><div>${esc(t.summary)}</div></div>`).join('')}` : ''}
      <h3>Repositories</h3><div class="galaxy-list">${galaxy.systems.filter((s) => s.kind === 'repo').map((s) => link(s.id)).join('')}</div>
      <h3>External services</h3><div class="galaxy-list">${galaxy.systems.filter((s) => s.kind !== 'repo').map((s) => link(s.id)).join('')}</div>
      <h3>Built from</h3>${graphs}
      <div class="galaxy-cite">${staleEdges.length ? `${staleEdges.length} of ${edges.length} cited connections are stale.` : `All ${edges.length} cited files are unchanged on origin/dev since they were checked.`}</div>
      <div class="galaxy-cite">Generated ${esc(galaxy.generatedAt || '')}</div>${warnings}`;
    return;
  }

  const n = idx.get(id);
  const badge = n.level === LEVEL.SYSTEM ? n.kind : n.level;
  let h = `<div><span class="galaxy-badge k-${esc(n.kind)}">${esc(badge)}</span></div><h2>${esc(n.name)}</h2>`;
  const reasons = staleReasons(model, id);
  if (n.level === LEVEL.SYSTEM) {
    h += `<p>${esc(n.about)}</p>`;
    const sha = n.repo ? galaxy.verifiedAt?.[n.repo] : null;
    if (sha) h += `<div class="galaxy-cite">Connections verified at ${esc(n.repo)} @ ${esc(sha)}</div>`;
    h += wikiButton(n.wiki);
    h += staleSection(reasons);
    const ds = galaxy.domains.filter((d) => d.system === id);
    if (ds.length) {
      h += `<h3>Inside (${ds.length} domains)</h3><div class="galaxy-list">${ds
        .map((d) => `${link(d.id).replace('</a>', ` <span class="galaxy-count">${d.files.length}</span></a>`)}`)
        .join('')}</div>`;
    }
    h += connSection(edges.filter((e) => e.from === id), edges.filter((e) => e.to === id));
  } else if (n.level === LEVEL.DOMAIN) {
    h += `<p>${esc(n.about)}</p>`;
    h += wikiButton(n.wiki);
    const out = edges.filter((e) => e.fromDomain === id);
    const inc = edges.filter((e) => e.toDomain === id);
    h += staleSection(reasons, [...out, ...inc]);
    h += connSection(out, inc);
    const files = [...(n.files || [])].sort((a, b) => idx.get(a)?.name.localeCompare(idx.get(b)?.name));
    const fileLink = (f) => (idx.get(f)?.changedSinceGraph ? link(f).replace('<a ', '<a class="stale" ') : link(f));
    h += `<h3>Files (${files.length})</h3>` + (files.length ? `<div class="galaxy-list">${files.map(fileLink).join('')}</div>` : '<p class="galaxy-muted">No files matched this domain\'s globs.</p>');
    if (n.globs?.length) h += `<h3>Globs</h3>${n.globs.map((g) => `<div class="galaxy-cite">${esc(g)}</div>`).join('')}`;
  } else {
    const sys = idx.get(systemOf(model, id));
    const graph = galaxy.graphs?.[sys?.id];
    const sha = String(graph?.builtAtCommit || '').slice(0, 8);
    h += `<div class="galaxy-cite">${esc(sys?.repo || sys?.name || '')} ${esc(n.path)}${sha ? ` @ ${esc(sha)}` : ''}</div>`;
    h += `<div class="galaxy-actions">${editorLink(sys?.repo, n.path, null)}</div>`;
    h += `<div class="galaxy-cite">In ${link(n.domain)}</div>`;
    const out = edges.filter((e) => e.fromFile === id);
    const inc = edges.filter((e) => e.toFile === id);
    h += staleSection(reasons, [...out, ...inc]);
    const fns = n.functions || [];
    if (fns.length) {
      h += `<h3>Functions (${fns.length})</h3><ul class="galaxy-fns">${fns
        .map((f) => {
          const url = editorUrl(root, sys?.repo, n.path, f.line);
          const name = url ? `<a href="${esc(url)}" title="Open at line ${esc(f.line)}"><code>${esc(f.name)}</code></a>` : `<code>${esc(f.name)}</code>`;
          return `<li>${name}<span class="galaxy-line">line ${esc(f.line)}</span></li>`;
        })
        .join('')}</ul>`;
    }
    const imports = model.imports.get(id) || [];
    const callers = model.callers.get(id) || [];
    if (imports.length) h += `<h3>Imports (${imports.length})</h3><div class="galaxy-list">${imports.map(link).join('')}</div>`;
    if (callers.length) h += `<h3>Used by (${callers.length})</h3><div class="galaxy-list">${callers.map(link).join('')}</div>`;
    if (out.length) h += `<h3>Leaves the system</h3>${out.map((e) => conn(e, 'out')).join('')}`;
    if (inc.length) h += `<h3>Called from outside</h3>${inc.map((e) => conn(e, 'in')).join('')}`;
  }
  el.innerHTML = h;
  el.scrollTop = 0;
}

function renderCrumbs(model, id, el) {
  el.innerHTML = [`<a data-go="">Galaxy</a>`]
    .concat(crumbs(model, id).map((c) => `<a data-go="${esc(c)}">${esc(model.idx.get(c).name)}</a>`))
    .join(' › ');
}

const KIND_TITLE = { modify: 'Modify', create: 'Create', leaveUnchanged: 'Leave unchanged' };
const MATCH_TEXT = { file: 'in the graph', glob: 'folder or glob', domain: 'ghost in its domain', other: 'ghost in Other', unmatched: 'unmatched' };

/** Side panel for the ticket overlay: the ticket's files grouped by kind, then the paths the map could not place. */
function renderTicketPanel(model, overlay, el) {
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

function createGalaxy(root, galaxy) {
  const ui = buildShell(root);
  const model = buildIndex(galaxy);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  ui.stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.bg);
  scene.fog = new THREE.FogExp2(COLORS.bg, 0.00018);
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 20000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.25;
  controls.minDistance = 15;
  controls.maxDistance = 5000;

  // Background stars: one draw call.
  {
    const n = 4000;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 3000 + Math.random() * 4000;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      arr.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.6, r * Math.sin(ph) * Math.sin(th)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfd6ff', size: 2, sizeAttenuation: false, fog: false })));
  }
  const glowTex = glowTexture();
  const ringTex = ringTexture();
  const solidRingTex = ringTexture(false);
  const stale = staleIds(model);
  // Ticket overlay (phase 5). Only one mode at a time: opening a ticket exits a tour and vice versa.
  const overlay = { data: null, state: overlayState(model, null), seq: 0 };

  // ---- systems and domains (always drawn) ----
  const nodes = new Map(); // id -> { pos, core, halo, alpha, radius }
  const pickables = [];
  const sphere = new THREE.SphereGeometry(1, 32, 16);
  function makeNode(id, pos, radius, color) {
    const group = new THREE.Group();
    group.position.copy(pos);
    const core = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color, transparent: true }));
    core.scale.setScalar(radius);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.scale.setScalar(radius * 6);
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
    nodes.set(id, { pos: pos.clone(), group, core, halo, ring, ticket: null, radius, alpha: 1 });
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
    const [x, z] = s.layout || [0, 0];
    const y = ((hash(s.id) % 400) - 200) * (s.kind === 'repo' ? 0.3 : 1);
    makeNode(s.id, new THREE.Vector3(x, y, z), s.kind === 'repo' ? 34 : 20, COLORS[s.kind] || COLORS.external);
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
    const ring = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(ringPts),
      new THREE.LineDashedMaterial({ color: COLORS.domain, dashSize: 4, gapSize: 8, transparent: true })
    );
    ring.computeLineDistances();
    scene.add(ring);
    rings.push({ ring, system: s.id });
    ds.forEach((d, i) => {
      const a = (i / ds.length) * Math.PI * 2;
      const p = new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R).applyEuler(tilt).add(c);
      makeNode(d.id, p, 7, COLORS.domain);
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
    if (e.verified && !e.stale) mat = new THREE.LineBasicMaterial({ color: COLORS.edge, transparent: true });
    else if (e.verified) mat = new THREE.LineBasicMaterial({ color: COLORS.warn, transparent: true });
    else if (e.stale) mat = new THREE.LineDashedMaterial({ color: COLORS.warn, dashSize: 3, gapSize: 6, transparent: true });
    else mat = new THREE.LineDashedMaterial({ color: COLORS.warn, dashSize: 10, gapSize: 10, transparent: true });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    scene.add(line);
    return { e, i, geo, mat, line, curve: new THREE.QuadraticBezierCurve3() };
  });
  // Each edge gets up to two lanes (one per data direction, see flowLanes). A lane carries
  // HEADS comets, each a bright head plus TAIL fading points behind it, so motion shows its way.
  // Sizes are in screen pixels (no distance attenuation), so sparks stay visible from the home view.
  const HEADS = 3;
  const TAIL = 4;
  const TAIL_STEP = 0.022;
  const PER_LANE = HEADS * (TAIL + 1);
  const sparkCount = edges.length * 2 * PER_LANE;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparkCount * 3), 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(sparkCount * 3), 3));
  const sparks = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({
      map: sparkTexture(), size: 8, sizeAttenuation: false, vertexColors: true, transparent: true,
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
  }
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- focused domain: file planets (instanced) and file links ----
  const emptyFiles = () => ({
    domain: null, ids: [], pos: new Map(), index: new Map(), mesh: null, glow: null, links: null, linkPairs: [],
    marks: null, ghosts: null, ghostPos: new Map(), ghostInfo: new Map(),
  });
  const files = emptyFiles();
  const fileBase = new THREE.Color(COLORS.file);
  const fileStale = new THREE.Color(COLORS.warn);
  const fileTicket = new THREE.Color(COLORS.ticket);
  // A file the open ticket modifies glows in the ticket colour; staleness then shows as an amber outline instead.
  const fileColor = (id) => (overlay.state.fileKind.get(id) === 'modify' ? fileTicket : stale.has(id) ? fileStale : fileBase);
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
      tmpMatrix.makeTranslation(p.x, p.y, p.z);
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
      el.textContent = n.name;
      el.style.display = 'none';
      ui.labels.appendChild(el);
      labelEls.set(id, el);
    }
    return el;
  }

  // ---- selection and fly-to ----
  let selected = null;
  let hover = null;
  const fly = { active: false, pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  function posOf(id) {
    return nodes.get(id)?.pos || files.pos.get(id) || files.ghostPos.get(id) || null;
  }
  function flyTo(point, dist) {
    const dir = camera.position.clone().sub(controls.target).normalize();
    if (dir.lengthSq() < 0.1) dir.set(0, 0.5, 1).normalize();
    fly.tgt.copy(point);
    fly.pos.copy(point).add(dir.multiplyScalar(dist));
    fly.active = true;
  }
  function go(id) {
    selected = id && model.idx.has(id) ? id : null;
    buildFiles(focusedDomain(model, selected));
    if (!selected && overlay.data) renderTicketPanel(model, overlay.data, ui.panel);
    else {
      renderPanel(model, selected, ui.panel);
      const note = ticketNote(model, overlay.data, overlay.state, selected);
      if (note) ui.panel.insertAdjacentHTML('afterbegin', note);
    }
    renderCrumbs(model, selected, ui.crumbs);
    controls.autoRotate = !selected && !overlay.data;
    if (!selected && overlay.data) {
      // Frame the footprint: the one system it touches, or the whole galaxy when it spans several.
      const systems = galaxy.systems.filter((s) => overlay.state.lit.has(s.id));
      if (systems.length === 1) return flyTo(nodes.get(systems[0].id).pos, flyDistance(model, systems[0].id));
    }
    if (!selected) return flyTo(HOME_TARGET, flyDistance(model, null));
    const p = posOf(selected);
    if (p) flyTo(p, flyDistance(model, selected));
  }

  const wireGo = (el) =>
    el.addEventListener('click', (ev) => {
      const tourLink = ev.target.closest('[data-tour]');
      if (tourLink) return startTour(tourLink.dataset.tour);
      if (ev.target.closest('[data-ticket-files]')) return go(null);
      const w = ev.target.closest('[data-wiki]');
      // app.js owns the Wiki tab: it switches to it and opens the page there.
      if (w) return window.dispatchEvent(new CustomEvent('open-wiki', { detail: { path: w.dataset.wiki } }));
      const a = ev.target.closest('[data-go]');
      if (a) go(a.dataset.go || null);
    });
  wireGo(ui.panel);
  wireGo(ui.crumbs);

  // Jump-to search with a small result list (many files share names such as index.ts).
  let hits = [];
  function showResults() {
    hits = searchNodes(model, ui.search.value);
    ui.results.classList.toggle('hidden', !hits.length);
    ui.results.innerHTML = hits
      .map(
        (n, i) => `<button type="button" role="option" data-hit="${i}"><span class="galaxy-badge k-${esc(n.kind)}">${esc(
          n.level === LEVEL.SYSTEM ? n.kind : n.level
        )}</span>${esc(n.name)}<span class="galaxy-hit-path">${esc(n.level === LEVEL.FILE ? n.path : n.system || '')}</span></button>`
      )
      .join('');
  }
  function pickHit(i) {
    const n = hits[i];
    ui.search.value = '';
    ui.results.classList.add('hidden');
    if (n) go(n.id);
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
  fetch('/api/galaxy/tickets', { cache: 'no-store' })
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
    tourEls.hop.innerHTML = tour.edge ? `${name(tour.edge.from)} → ${name(tour.edge.to)}: ${esc(tour.edge.label)}` : '';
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
      if (!selected && overlay.data) clearOverlay();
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
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5 && e.button === 0) go(pick(e));
    down = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (down) return;
    hover = pick(e);
    canvas.style.cursor = hover ? 'pointer' : 'grab';
  });
  canvas.addEventListener('pointerleave', () => {
    hover = null;
  });

  // ---- sizing ----
  let width = 1;
  let height = 1;
  function resize() {
    width = Math.max(1, root.clientWidth);
    height = Math.max(1, root.clientHeight);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // Centre the scene in the space left of the side panel.
    const pw = width > 760 ? PANEL_SPACE : 0;
    camera.setViewOffset(width + pw, height, pw, 0, width, height);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(() => resize());
  ro.observe(root);
  resize();
  camera.position.set(100, 750, 1300);
  controls.target.copy(HOME_TARGET);
  go(null);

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
      : overlay.data ? overlayRelated(overlay.state, selected, hover) : relatedSet(model, focus);
    const reveal = {};
    for (const s of galaxy.systems) {
      reveal[s.id] = systemReveal(cam.distanceTo(nodes.get(s.id).pos));
      nodes.get(s.id).alpha = 1;
    }
    for (const d of galaxy.domains) if (nodes.has(d.id)) nodes.get(d.id).alpha = reveal[d.system] ?? 0;
    fileAlpha = files.domain ? domainReveal(cam.distanceTo(nodes.get(files.domain).pos)) * (nodes.get(files.domain).alpha) : 0;

    for (const [id, n] of nodes) {
      const dim = rel && !rel.has(id) ? 0.22 : 1;
      const a = n.alpha * dim;
      n.core.material.opacity = a;
      n.halo.material.opacity = a * 0.9;
      if (n.ring) n.ring.material.opacity = a * (0.75 + 0.25 * Math.sin(t * 2.2));
      if (n.ticket) n.ticket.material.opacity = n.alpha * (0.6 + 0.35 * Math.sin(t * 1.6));
      n.group.visible = n.alpha > 0.02;
      n.core.scale.setScalar(n.radius * (selected === id ? 1.25 + 0.08 * Math.sin(t * 4) : 1));
    }
    for (const r of rings) {
      r.ring.material.opacity = reveal[r.system] * 0.35;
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
          tmpMatrix.makeScale(...Array(3).fill(selected === id ? 1.3 + 0.08 * Math.sin(t * 4) : planned));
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
          tmpColor.copy(fileBase).multiplyScalar(on ? 0.8 : 0.18);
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
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y += a.distanceTo(b) * 0.18;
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
      const touring = Boolean(tour.edge) && !hover;
      const lit = touring && e === tour.edge;
      const on = touring ? lit : edgeTouches(e, focus);
      E.mat.opacity = lit ? 1 : on ? 0.75 : touring && edgeTouches(e, focus) ? 0.25 : 0.07;
      const strength = lit ? 1.4 : on ? 1 : 0.06;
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
    }
    sparkPos.needsUpdate = true;
    sparkCol.needsUpdate = true;

    renderer.render(scene, camera);
    placeLabels(rel);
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
      const radiusPx = n.level === LEVEL.SYSTEM ? 14 : n.level === LEVEL.DOMAIN ? 8 : 5;
      const x = ((projected.x + 1) / 2) * width;
      const y = ((1 - projected.y) / 2) * height - radiusPx;
      const fontW = n.level === LEVEL.SYSTEM ? 7.6 : 6.4;
      const planned = overlay.state.lit.has(id) || n.ghost;
      const priority = id === hover ? 4 : id === selected ? 3 : n.level === LEVEL.SYSTEM || planned ? 2 : 1;
      items.push({ id, x, y, w: n.name.length * fontW + 12, h: 18, priority, a: a * (rel && !rel.has(id) ? 0.35 : 1) });
    }
    const keep = declutter(items);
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
      el.style.transform = `translate(${Math.round(it.x)}px, ${Math.round(it.y)}px) translate(-50%, -100%)`;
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
    renderer,
  };
}

// ---------------------------------------------------------------------------
// Lazy mount
// ---------------------------------------------------------------------------

let instance = null;
let loading = null;
let tabActive = false;

async function mount() {
  const root = document.getElementById('view-galaxy');
  if (!root) return;
  root.innerHTML = '<div class="galaxy-message">Loading the galaxy map…</div>';
  try {
    const res = await fetch('/api/galaxy', { cache: 'no-store' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `The galaxy map could not be loaded (HTTP ${res.status}).`);
    instance = createGalaxy(root, body);
    instance.setActive(tabActive && document.visibilityState !== 'hidden');
  } catch (err) {
    loading = null;
    root.innerHTML = `<div class="galaxy-message"><h2>Galaxy map unavailable</h2><p>${esc(err.message)}</p>
      <button type="button" class="btn btn-secondary btn-xs" data-galaxy-retry>Try again</button></div>`;
    root.querySelector('[data-galaxy-retry]')?.addEventListener('click', () => {
      if (!loading) loading = mount();
    });
  }
}

window.addEventListener('workspace-view', (e) => {
  tabActive = e.detail?.view === 'galaxy';
  if (tabActive && !loading) loading = mount();
  instance?.setActive(tabActive && document.visibilityState !== 'hidden');
});
document.addEventListener('visibilitychange', () => {
  instance?.setActive(tabActive && document.visibilityState !== 'hidden');
});
