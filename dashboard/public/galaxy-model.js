// Pure rules for the Galaxy tab: lookups, focus, semantic fade, edge endpoints, labels and layout.
// No DOM and no Three.js here, so dashboard/galaxy-model.test.mjs can run them under node --test.

export const LEVEL = { SYSTEM: 'system', DOMAIN: 'domain', FILE: 'file' };

// Fade distances (world units). Domains appear as the camera nears their system,
// files as it nears their domain.
export const FADE = {
  systemNear: 520,
  systemFar: 900,
  domainNear: 110,
  domainFar: 220,
};

export const FILE_LABEL_LIMIT = 30;

export function smoothstep(a, b, v) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** How visible a system's domains are, from the camera's distance to the system (1 near, 0 far). */
export function systemReveal(distance) {
  return 1 - smoothstep(FADE.systemNear, FADE.systemFar, distance);
}

/** How visible a domain's files are, from the camera's distance to the domain. */
export function domainReveal(distance) {
  return 1 - smoothstep(FADE.domainNear, FADE.domainFar, distance);
}

/** A file's display name. Index files take their folder too, so `useRandem/index.ts` is not just `index.ts`. */
export function fileName(path) {
  const parts = String(path || '').split('/').filter(Boolean);
  const base = parts[parts.length - 1] || String(path || '');
  if (/^index.[a-z]+$/i.test(base) && parts.length > 1) return `${parts[parts.length - 2]}/${base}`;
  return base;
}

/**
 * Builds one lookup over systems, domains and files, plus per-node edge and link lists.
 * `files` in galaxy.json is an object keyed by id like `vsf:composables/useRandem/index.ts`.
 */
export function buildIndex(galaxy) {
  const idx = new Map();
  for (const s of galaxy.systems || []) idx.set(s.id, { ...s, level: LEVEL.SYSTEM });
  // Workflow parts keep their own kind (skill, agent, hook, ...); system domains are all 'domain'.
  for (const d of galaxy.domains || []) idx.set(d.id, { ...d, level: LEVEL.DOMAIN, kind: d.kind || 'domain' });
  const files = galaxy.files || {};
  for (const [id, f] of Object.entries(files)) {
    idx.set(id, { ...f, id, name: f.name || fileName(f.path), level: LEVEL.FILE, kind: 'file' });
  }
  const imports = new Map();
  const callers = new Map();
  for (const l of galaxy.fileLinks || []) {
    if (!imports.has(l.from)) imports.set(l.from, []);
    imports.get(l.from).push(l.to);
    if (!callers.has(l.to)) callers.set(l.to, []);
    callers.get(l.to).push(l.from);
  }
  return { idx, imports, callers, galaxy };
}

export function systemOf(model, id) {
  const n = model.idx.get(id);
  if (!n) return null;
  if (n.level === LEVEL.SYSTEM) return n.id;
  if (n.level === LEVEL.DOMAIN) return n.system;
  return n.system || model.idx.get(n.domain)?.system || null;
}

/** The domain whose files are drawn: the selected domain, or the selected file's domain. */
export function focusedDomain(model, selected) {
  const n = selected ? model.idx.get(selected) : null;
  if (!n) return null;
  if (n.level === LEVEL.DOMAIN) return n.id;
  if (n.level === LEVEL.FILE) return n.domain;
  return null;
}

/** Where Esc goes: file → domain → system → galaxy (null). */
export function parentOf(model, id) {
  const n = id ? model.idx.get(id) : null;
  if (!n) return null;
  if (n.level === LEVEL.FILE) return n.domain;
  if (n.level === LEVEL.DOMAIN) return n.system;
  return null;
}

export function crumbs(model, id) {
  const out = [];
  let cur = id && model.idx.has(id) ? id : null;
  while (cur) {
    out.unshift(cur);
    cur = parentOf(model, cur);
  }
  return out;
}

/** Camera distance when flying to a node. */
export function flyDistance(model, id) {
  const n = id ? model.idx.get(id) : null;
  if (!n) return 1350;
  if (n.level === LEVEL.SYSTEM) {
    if (n.kind === 'repo') return 380;
    const count = (model.galaxy.domains || []).filter((d) => d.system === n.id).length;
    return count ? Math.max(300, domainRingRadius(count) * 2.6) : 220;
  }
  if (n.level === LEVEL.DOMAIN) {
    const count = (n.files || []).length;
    return count ? Math.max(110, fileOrbitRadius(count) * 2.6) : 170;
  }
  return 80;
}

/** Radius of the ring that holds a system's domains, wider when there are many. */
export function domainRingRadius(count) {
  return Math.max(110, count * 9);
}

/** Radius of the shell of file planets around a domain. */
export function fileOrbitRadius(count) {
  return 16 + 2.4 * Math.sqrt(Math.max(0, count));
}

/** Evenly spread points on a sphere (Fibonacci lattice), as [x, y, z] offsets. */
export function fileOffsets(count, radius = fileOrbitRadius(count)) {
  if (count <= 0) return [];
  if (count === 1) return [[radius, 0, 0]];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const out = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    out.push([Math.cos(th) * r * radius, y * radius * 0.7, Math.sin(th) * r * radius]);
  }
  return out;
}

const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/**
 * One end of a system edge. It sits on the system star, slides to the domain as the domain
 * fades in, then to the file as that file fades in. Missing positions are skipped.
 */
export function edgeEndpoint(systemPos, domain, file) {
  let p = systemPos.slice();
  if (domain?.pos) p = lerp3(p, domain.pos, clamp01(domain.alpha));
  if (file?.pos) p = lerp3(p, file.pos, clamp01(file.alpha));
  return p;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, Number(v) || 0));
}

/** Ids that stay bright when `id` is hovered or selected: its edges' ends, links, and children. */
export function relatedSet(model, id) {
  if (!id || !model.idx.has(id)) return null;
  const set = new Set([id]);
  const n = model.idx.get(id);
  for (const e of model.galaxy.edges || []) {
    const ends = [
      [e.from, e.fromDomain, e.fromFile],
      [e.to, e.toDomain, e.toFile],
    ];
    if (ends.some((end) => end.includes(id))) {
      for (const end of ends) for (const x of end) if (x) set.add(x);
    }
  }
  for (const x of model.imports.get(id) || []) set.add(x);
  for (const x of model.callers.get(id) || []) set.add(x);
  if (n.level === LEVEL.SYSTEM) {
    for (const d of model.galaxy.domains || []) if (d.system === id) set.add(d.id);
  } else if (n.level === LEVEL.DOMAIN) {
    for (const f of n.files || []) set.add(f);
    set.add(n.system);
  } else {
    set.add(n.domain);
    set.add(systemOf(model, id));
  }
  return set;
}

/** True when the edge touches the focused node at any of its levels. */
export function edgeTouches(edge, id) {
  if (!id) return true;
  return [edge.from, edge.to, edge.fromDomain, edge.toDomain, edge.fromFile, edge.toFile].includes(id);
}

/**
 * How data moves along an edge. `from` is always the side whose code starts the call;
 * `flow` says which way the data then travels, and the sparks and arrowheads follow the data.
 *   pull:     from asks, to answers (a GET); data travels to → from.
 *   push:     from sends data to to (a POST, sync, email or webhook).
 *   both:     from reads and writes; data travels both ways.
 *   navigate: from sends the browser to to; the visitor moves, not a payload.
 *   unknown:  the direction is not confirmed in code (only allowed on unverified edges).
 * The workflow galaxy adds two:
 *   next:     from hands the ticket on to to (the next skill in the lifecycle).
 *   blocked:  from is a guard that refuses the action toward to; nothing travels.
 */
export const FLOWS = ['pull', 'push', 'both', 'navigate', 'unknown', 'next', 'blocked'];

/** Spark lanes for a flow: +1 runs from → to, -1 runs to → from. Unknown flows get none. */
export function flowLanes(flow) {
  if (flow === 'pull') return [-1];
  if (flow === 'push' || flow === 'navigate' || flow === 'next') return [1];
  if (flow === 'both') return [1, -1];
  return [];
}

/** Position along the curve (0 = from, 1 = to) of a spark at `phase` in `lane`. */
export function sparkT(phase, lane) {
  const p = ((phase % 1) + 1) % 1;
  return lane < 0 ? 1 - p : p;
}

/** The arrow and sentence the panel shows for an edge, seen from one end ('out' = this node is `from`). */
export function flowText(flow, dir) {
  const out = dir === 'out';
  switch (flow) {
    case 'pull': return { arrow: out ? '←' : '→', text: out ? 'Calls it; the data comes back here.' : 'Called by it; the data goes back to it.' };
    case 'push': return { arrow: out ? '→' : '←', text: out ? 'Calls it and sends it data.' : 'Called by it, and receives its data.' };
    case 'both': return { arrow: '⇄', text: out ? 'Calls it; data goes both ways.' : 'Called by it; data goes both ways.' };
    case 'navigate': return { arrow: out ? '→' : '←', text: out ? 'Sends the browser there.' : 'The browser arrives here from it.' };
    case 'next': return { arrow: out ? '→' : '←', text: out ? 'Hands the ticket on to it.' : 'Picks the ticket up from it.' };
    case 'blocked': return { arrow: '⊘', text: out ? 'Refuses this action toward it.' : 'This action toward here is refused by it.' };
    default: return { arrow: '?', text: 'Which way the data moves is not confirmed in code yet.' };
  }
}

/**
 * Which nodes get a label. Only the focused level and the hovered node are labelled:
 * the galaxy labels its systems, a system its domains, a domain its files (when few enough).
 */
export function labelCandidates(model, selected, hover) {
  const out = new Set();
  const n = selected ? model.idx.get(selected) : null;
  if (!n) {
    for (const s of model.galaxy.systems || []) out.add(s.id);
  } else if (n.level === LEVEL.SYSTEM) {
    out.add(n.id);
    for (const d of model.galaxy.domains || []) if (d.system === n.id) out.add(d.id);
  } else {
    const domainId = n.level === LEVEL.DOMAIN ? n.id : n.domain;
    const domain = model.idx.get(domainId);
    out.add(domainId);
    const files = domain?.files || [];
    if (files.length <= FILE_LABEL_LIMIT) for (const f of files) out.add(f);
    if (n.level === LEVEL.FILE) {
      out.add(n.id);
      for (const x of model.imports.get(n.id) || []) if (files.includes(x)) out.add(x);
      for (const x of model.callers.get(n.id) || []) if (files.includes(x)) out.add(x);
    }
  }
  if (hover && model.idx.has(hover)) out.add(hover);
  return out;
}

/**
 * Greedy overlap removal for screen-space labels. Items are { id, x, y, w, h, priority };
 * higher priority places first. Returns the set of ids that fit without overlapping.
 */
export function declutter(items, pad = 2) {
  return new Set(layoutLabels(items, pad).keys());
}

/**
 * Places screen-space labels without overlap. Each item is { id, x, y, w, h, priority, r? }, where
 * (x, y) is the bottom centre of the label above its node and `r` is the node's radius in pixels.
 * A label that collides above its node tries below it, then to its right, then to its left, and is
 * dropped only when all four collide. Returns Map id → { x, y } (the bottom centre actually used).
 */
export function layoutLabels(items, pad = 4) {
  const placed = [];
  const out = new Map();
  const sorted = [...items].sort((a, b) => b.priority - a.priority);
  for (const it of sorted) {
    const r = it.r || 0;
    const nodeY = it.y + r;
    const half = it.w / 2;
    const spots = [
      { x: it.x, y: it.y },
      { x: it.x, y: nodeY + r + it.h + 2 },
      { x: it.x + r + half + 4, y: nodeY + it.h / 2 },
      { x: it.x - r - half - 4, y: nodeY + it.h / 2 },
    ];
    for (const s of spots) {
      const box = { l: s.x - half - pad, r: s.x + half + pad, t: s.y - it.h - pad, b: s.y + pad };
      if (placed.some((p) => box.l < p.r && box.r > p.l && box.t < p.b && box.b > p.t)) continue;
      placed.push(box);
      out.set(it.id, s);
      break;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Visual encoding: size and colour carry meaning.
// ---------------------------------------------------------------------------

/** Each repository has its own hue. Its domains use a lighter tint of it. */
export const REPO_COLORS = { vsf: '#ffcf6b', cornerstone: '#ff8a6b', integrations: '#f59ad0' };

/** File kinds, in legend order, with their colours. */
export const FILE_KINDS = [
  { kind: 'page', label: 'Page', color: '#7ef0ff' },
  { kind: 'component', label: 'Component', color: '#9dffb0' },
  { kind: 'composable', label: 'Composable', color: '#c9a8ff' },
  { kind: 'service', label: 'Service or Lambda', color: '#ff86b8' },
  { kind: 'store', label: 'Store', color: '#fff17a' },
  { kind: 'script', label: 'Theme script', color: '#d9c7a1' },
  { kind: 'infra', label: 'Infrastructure', color: '#7d86a6' },
  { kind: 'other', label: 'Types, helpers, other', color: '#b8bfd6' },
];

/** What a file is, from its path and repo, so the file planets can be coloured by role. */
export function fileKind(path, system) {
  const p = String(path || '');
  const base = p.split('/').pop() || '';
  if (/\.(tf|hcl|sh)$/i.test(p) || /(^|\/)(terraform|modules)\//.test(p)) return 'infra';
  if (/(^|\/)(pages|layouts)\//.test(p)) return 'page';
  if (/(^|\/)stores?\//.test(p)) return 'store';
  if (/(^|\/)composables\//.test(p) || /^use[A-Z]/.test(base)) return 'composable';
  if (/\.vue$/i.test(p) || (system !== 'cornerstone' && /(^|\/)components\//.test(p))) return 'component';
  if (system === 'integrations' && /\.[cm]?[jt]s$/.test(p)) return 'service';
  if (/(^|\/)(integrations|middleware|server|api|services?|handlers?)(\/|\.)/i.test(p) || /Service\.[jt]s$/.test(base)) return 'service';
  if (system === 'cornerstone' && /(^|\/)assets\/js\//.test(p)) return 'script';
  return 'other';
}

/** The legend entry for a file's kind. */
export function fileKindInfo(path, system) {
  const k = fileKind(path, system);
  return FILE_KINDS.find((x) => x.kind === k) || FILE_KINDS[FILE_KINDS.length - 1];
}

/**
 * Files grouped by kind in legend order, each group sorted by name, for the side panel's Files tab.
 * Each file is { id, name, path, functions, changed }. Unknown ids are skipped and empty groups dropped.
 */
export function groupFilesByKind(model, ids) {
  const groups = new Map(FILE_KINDS.map((k) => [k.kind, { ...k, files: [] }]));
  for (const id of ids || []) {
    const f = model.idx.get(id);
    if (!f || f.level !== LEVEL.FILE) continue;
    groups.get(fileKind(f.path, f.system)).files.push({
      id, name: f.name, path: f.path, functions: (f.functions || []).length, changed: Boolean(f.changedSinceGraph),
    });
  }
  const out = [...groups.values()].filter((g) => g.files.length);
  for (const g of out) g.files.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

/** A domain planet's radius from its file count: square-root scaled, so a 212-file domain is not 16 times a 13-file one. */
export function domainRadius(fileCount) {
  return Math.max(4.5, Math.min(16, 3 + 0.9 * Math.sqrt(Math.max(0, fileCount || 0))));
}

/** A file planet's scale (1 = the base sphere) from how many functions it holds. */
export function fileScale(functionCount) {
  return Math.max(0.55, Math.min(1.3, 0.55 + 0.15 * Math.sqrt(Math.max(0, functionCount || 0))));
}

/** Mixes a #rrggbb colour toward white by `t` (0..1). */
export function tint(hex, t) {
  const n = parseInt(String(hex).slice(1), 16);
  const ch = (s) => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * t);
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('')}`;
}

/** Jump-to search: exact name, then name prefix, then name or path substring. */
export function searchNodes(model, query, limit = 8) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const scored = [];
  for (const n of model.idx.values()) {
    const name = String(n.name || '').toLowerCase();
    const extra = String(n.path || n.id || '').toLowerCase();
    let score = 0;
    if (name === q) score = 4;
    else if (name.replace(/\.[a-z]+$/, '') === q) score = 3.5;
    else if (name.startsWith(q)) score = 3;
    else if (name.includes(q)) score = 2;
    else if (extra.includes(q)) score = 1;
    if (!score) continue;
    const levelBoost = n.level === LEVEL.SYSTEM ? 0.3 : n.level === LEVEL.DOMAIN ? 0.2 : 0;
    scored.push({ n, score: score + levelBoost, len: extra.length });
  }
  scored.sort((a, b) => b.score - a.score || a.len - b.len);
  return scored.slice(0, limit).map((s) => s.n);
}

/** `brompton-vsf composables/useRandem/index.ts:9-17 @ 81ca1423` */
export function formatCite(cite) {
  if (!cite) return '';
  if (typeof cite === 'string') return cite;
  const lines = cite.lines ? `:${cite.lines}` : '';
  const sha = cite.sha ? ` @ ${cite.sha}` : '';
  return `${cite.repo || ''} ${cite.path || ''}${lines}${sha}`.trim();
}

// ---------------------------------------------------------------------------
// Links and staleness (phase 3)
// ---------------------------------------------------------------------------

/** First line number in a cite's `lines`, so "9-17, 86, 101" opens at 9. */
export function citeLine(lines) {
  const m = /\d+/.exec(String(lines ?? ''));
  return m ? Number(m[0]) : null;
}

/** The repo name cites use for this workspace (the workflow galaxy's files). */
export const WORKSPACE_REPO = 'brompton-workspace';

/**
 * A `vscode://file/<absolute path>[:line]` link into the workspace's product repo checkout.
 * Returns null when the workspace root is unknown. Backslashes become slashes and each
 * segment is URI-encoded, so `Brompton Workspace` survives as `Brompton%20Workspace`.
 */
export function editorUrl(workspaceRoot, repo, relPath, line) {
  if (!workspaceRoot || !repo || !relPath) return null;
  // The workflow galaxy cites the workspace repo itself, which is the root, not a folder in it.
  const full = [workspaceRoot, repo === WORKSPACE_REPO ? '' : repo, relPath]
    .join('/')
    .replace(/[\\/]+/g, '/')
    .replace(/^\//, '');
  const encoded = full
    .split('/')
    .map((seg, i) => (i === 0 && /^[a-z]:$/i.test(seg) ? seg : encodeURIComponent(seg)))
    .join('/');
  return `vscode://file/${encoded}${line ? `:${line}` : ''}`;
}

const short = (sha) => String(sha || '').slice(0, 8);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The system id whose repo matches a cite's repo, for turning a cite into a file node id. */
function systemForRepo(model, repo) {
  for (const s of model.galaxy.systems || []) if (s.repo === repo) return s.id;
  return null;
}

/** Node id of the file an edge cites, when that file is in the galaxy. */
export function citedFileId(model, edge) {
  const sys = systemForRepo(model, edge.cite?.repo);
  const id = sys ? `${sys}:${edge.cite.path}` : null;
  return id && model.idx.has(id) ? id : null;
}

/** "useRandem/index.ts changed in 2 commits since 81ca1423", with the next step. */
export function edgeStaleReason(edge) {
  if (!edge?.stale) return null;
  const s = edge.staleness || {};
  // The workflow galaxy finds each hand-written cite by its text; a cite whose text is gone has a reason instead of commits.
  if (s.reason && !(s.commits || []).length) {
    return { kind: 'edge', edge, text: s.reason, next: s.next || 'Update the cite in .wiki/workflow.json.', commits: [] };
  }
  const n = (s.commits || []).length;
  const dev = s.originDev ? ` (origin/dev is ${short(s.originDev)})` : '';
  return {
    kind: 'edge',
    edge,
    text: `${fileName(edge.cite.path)} changed in ${n ? plural(n, 'commit') : 'some commits'} since ${short(edge.cite.sha)}${dev}.`,
    next: 'Re-check the cite against origin/dev and update its lines and sha in .wiki/systems.json.',
    commits: s.commits || [],
  };
}

/** Why the repo's Graphify graph is stale, or null when it matches origin/dev. */
export function graphStaleReason(graph) {
  if (!graph?.stale) return null;
  const behind = graph.behind != null ? ` (${plural(graph.behind, 'commit')} apart, ${plural(graph.changedFiles || 0, 'file')} changed)` : '';
  return {
    kind: 'graph',
    text: `The ${graph.graph} graph was built at ${short(graph.builtAtCommit)}, but ${graph.originDev?.ref || 'origin/dev'} is ${short(graph.originDev?.sha)}${behind}.`,
    next: 'Run npm run graph, then npm run galaxy.',
  };
}

/** Graph of the system a node belongs to. */
function graphOf(model, id) {
  const sys = model.idx.get(systemOf(model, id));
  return sys ? model.galaxy.graphs?.[sys.id] || null : null;
}

/**
 * Every reason a node is stale, newest-first in importance: stale cites first, then the graph.
 * Systems are stale when their graph is; domains when a stale cite lands on them or they hold
 * files changed since the graph; files when they are cited by a stale edge or changed since the graph.
 */
export function staleReasons(model, id) {
  const n = id ? model.idx.get(id) : null;
  if (!n) return [];
  const out = [];
  const edges = model.galaxy.edges || [];
  if (n.level === LEVEL.SYSTEM) {
    const g = model.galaxy.graphs?.[n.id];
    const r = graphStaleReason(g);
    if (r) out.push(r);
    return out;
  }
  if (n.level === LEVEL.DOMAIN) {
    for (const e of edges) if (e.stale && (e.fromDomain === id || e.toDomain === id)) out.push(edgeStaleReason(e));
    const changed = (n.files || []).filter((f) => model.idx.get(f)?.changedSinceGraph).length;
    if (changed) {
      const g = graphOf(model, id);
      out.push({
        kind: 'graph',
        text: `${plural(changed, 'file')} here changed between the graph's commit ${short(g?.builtAtCommit)} and ${g?.originDev?.ref || 'origin/dev'} ${short(g?.originDev?.sha)}.`,
        next: 'Run npm run graph, then npm run galaxy.',
      });
    }
    return out;
  }
  for (const e of edges) if (e.stale && (citedFileId(model, e) === id || e.fromFile === id || e.toFile === id)) out.push(edgeStaleReason(e));
  if (n.changedSinceGraph) {
    const g = graphOf(model, id);
    out.push({
      kind: 'graph',
      text: `This file changed between the graph's commit ${short(g?.builtAtCommit)} and ${g?.originDev?.ref || 'origin/dev'} ${short(g?.originDev?.sha)}, so its functions and links may be out of date.`,
      next: 'Run npm run graph, then npm run galaxy.',
    });
  }
  return out;
}

/** Set of node ids that draw the stale marker. */
export function staleIds(model) {
  const out = new Set();
  for (const id of model.idx.keys()) if (staleReasons(model, id).length) out.add(id);
  return out;
}

// ---------------------------------------------------------------------------
// Guided tours (phase 4)
// ---------------------------------------------------------------------------

/** Index of the stop after moving `delta` from `index`, kept inside the tour. */
export function tourStep(tour, index, delta) {
  const last = Math.max(0, (tour?.stops?.length || 0) - 1);
  return Math.max(0, Math.min(last, (Number(index) || 0) + delta));
}

/** The node a stop flies to: its own node, else the build's fallback, else null. */
export function tourStopFocus(model, stop) {
  if (!stop) return null;
  if (model.idx.has(stop.node)) return stop.node;
  if (stop.fallback && model.idx.has(stop.fallback)) return stop.fallback;
  return null;
}

/** The system edge a stop highlights, matched by from/to, or null. */
export function tourStopEdge(galaxy, stop) {
  if (!stop?.edge) return null;
  const want = stop.edge;
  // A stop may also name the domains, because several workflow edges can join the same two stars.
  return (galaxy.edges || []).find((e) => e.from === want.from && e.to === want.to
    && (!want.fromDomain || e.fromDomain === want.fromDomain)
    && (!want.toDomain || e.toDomain === want.toDomain)
    && (!want.kind || e.kind === want.kind)) || null;
}

/** Ids kept bright during a stop: the focused node's related set plus every end of the stop's edge. */
export function tourRelated(model, stop) {
  const focus = tourStopFocus(model, stop);
  const set = relatedSet(model, focus) || new Set();
  const e = tourStopEdge(model.galaxy, stop);
  if (e) for (const x of [e.from, e.to, e.fromDomain, e.toDomain, e.fromFile, e.toFile]) if (x) set.add(x);
  return set;
}

/** What a key does while a tour is open: next, back, exit, or null to let it through. */
export function tourKeyAction(key) {
  if (key === 'ArrowRight') return 'next';
  if (key === 'ArrowLeft') return 'back';
  if (key === 'Escape') return 'exit';
  return null;
}

/** "Stop 3 of 7". */
export function tourCounter(tour, index) {
  return `Stop ${index + 1} of ${tour?.stops?.length || 0}`;
}

/** Why a stop's cite is stale, with the next step, or null when it is fresh. */
export function tourStopStaleReason(stop) {
  if (!stop?.stale) return null;
  const s = stop.staleness || {};
  if (s.reason && !(s.commits || []).length) return { text: s.reason, next: s.next || 'Update the stop in .wiki/tours/workflow.', commits: [] };
  const n = (s.commits || []).length;
  const dev = s.originDev ? ` (origin/dev is ${short(s.originDev)})` : '';
  return {
    text: `${fileName(stop.cite.path)} changed in ${n ? plural(n, 'commit') : 'some commits'} since ${short(stop.cite.sha)}${dev}, so this caption may be out of date.`,
    next: 'Re-read the cited lines at origin/dev and update the stop in .wiki/tours.',
    commits: s.commits || [],
  };
}

// ---------------------------------------------------------------------------
// Ticket overlay (phase 5)
// ---------------------------------------------------------------------------

export const OVERLAY_KINDS = ['modify', 'create', 'leaveUnchanged'];
const KIND_RANK = { modify: 3, create: 2, leaveUnchanged: 1 };

/**
 * What the view needs from a GET /api/galaxy/ticket/:id response.
 * fileKind: file id → modify | create | leaveUnchanged (modify wins when a spec lists a file twice).
 * ghostsByDomain: domain id → [{ path, kind, note }] for files not in the graph (new files, tests).
 * lit: every system, domain and file id in the footprint, kept bright while the overlay is on.
 * Ids that the current galaxy does not know are ignored, so a stale overlay cannot break the scene.
 */
export function overlayState(model, overlay) {
  const fileKind = new Map();
  const ghostsByDomain = new Map();
  const lit = new Set();
  if (!overlay) return { fileKind, ghostsByDomain, lit };
  for (const kind of OVERLAY_KINDS) {
    for (const e of overlay[kind] || []) {
      if (e.match === 'unmatched') continue;
      for (const id of e.fileIds || []) {
        if (!model.idx.has(id)) continue;
        if ((KIND_RANK[kind] || 0) > (KIND_RANK[fileKind.get(id)] || 0)) fileKind.set(id, kind);
        lit.add(id);
      }
      for (const d of e.domains || []) {
        if (!model.idx.has(d)) continue;
        lit.add(d);
        const sys = model.idx.get(d).system;
        if (sys) lit.add(sys);
      }
      if (e.system && model.idx.has(e.system)) lit.add(e.system);
      if (e.ghost && e.domains?.[0] && model.idx.has(e.domains[0])) {
        const d = e.domains[0];
        if (!ghostsByDomain.has(d)) ghostsByDomain.set(d, []);
        const list = ghostsByDomain.get(d);
        if (!list.some((g) => g.path === e.path)) list.push({ path: e.path, kind, note: e.note || '' });
      }
    }
  }
  return { fileKind, ghostsByDomain, lit };
}

/** Ids kept bright while the overlay is on: the footprint plus whatever is focused or hovered. */
export function overlayRelated(state, focus, hover) {
  const set = new Set(state?.lit || []);
  if (focus) set.add(focus);
  if (hover) set.add(hover);
  return set;
}

/** "3 to modify · 2 new · 4 to keep · 1 unmatched", for the picker card. */
export function overlaySummary(overlay) {
  if (!overlay) return '';
  // Placed entries only, so the counts agree with the panel; unmatched paths get their own count.
  const count = (kind) => (overlay[kind] || []).filter((e) => e.match !== 'unmatched').length;
  const parts = [`${count('modify')} to modify`, `${count('create')} new`, `${count('leaveUnchanged')} to keep`];
  const unmatched = (overlay.unmatched || []).length;
  if (unmatched) parts.push(`${unmatched} unmatched`);
  return parts.join(' · ');
}

/** Ghost planet positions: a shell just outside the domain's real files, so new files read as apart. */
export function ghostOffsets(ghostCount, fileCount) {
  return fileOffsets(ghostCount, fileOrbitRadius(fileCount) + 9);
}

// ---------------------------------------------------------------------------
// Workflow galaxy (the Galaxy tab's System | Workflow switch)
// ---------------------------------------------------------------------------

/** The two maps the Galaxy tab can show. */
export const GALAXY_MODES = [
  { mode: 'system', label: 'System', endpoint: '/api/galaxy' },
  { mode: 'workflow', label: 'Workflow', endpoint: '/api/galaxy/workflow' },
];

/** The mode to open with: the remembered one when it is valid, else System. */
export function initialMode(saved) {
  return GALAXY_MODES.some((m) => m.mode === saved) ? saved : 'system';
}

/**
 * The workflow map's overview layers. Only one shows at a time, so the overview is never all 90-odd
 * lines at once: Journey is the road and the hand-offs, Data what the stages read and write, Safety
 * what agents may not do and who does it instead.
 */
export const WORKFLOW_LAYERS = [
  { id: 'journey', label: 'Journey', color: '#ffcf6b' },
  { id: 'data', label: 'Data', color: '#9dffb0' },
  { id: 'safety', label: 'Safety', color: '#ff5f6d' },
];

/** What each kind of workflow line means, with its colour, flow and layer, in legend order. */
export const WORKFLOW_EDGE_KINDS = [
  { kind: 'handoff', label: 'Hands the ticket on', color: '#ffe28a', flow: 'next', layer: 'journey' },
  { kind: 'delegates', label: 'Delegates to a subagent', color: '#8fb4ff', flow: 'push', layer: 'data' },
  { kind: 'writes', label: 'Writes an artifact, wiki page or code', color: '#9dffb0', flow: 'push', layer: 'data' },
  { kind: 'reads', label: 'Reads Jira or product code', color: '#6bc7ff', flow: 'pull', layer: 'data' },
  { kind: 'uses', label: 'Runs the writing pass', color: '#c9a8ff', flow: 'push', layer: 'data' },
  { kind: 'runs', label: 'Starts it', color: '#b48cff', flow: 'push', layer: 'journey' },
  { kind: 'blocked', label: 'Blocked by a guard', color: '#ff5f6d', flow: 'blocked', layer: 'safety' },
  { kind: 'you', label: 'You do it instead', color: '#d9c5ff', flow: 'push', layer: 'safety' },
];

/** The layer a workflow line belongs to: its own `layer` when the map names one, else its kind's. */
export function workflowEdgeLayer(edge) {
  return edge?.layer || WORKFLOW_EDGE_KINDS.find((k) => k.kind === edge?.kind)?.layer || 'journey';
}

/** The remembered layer when it is valid, else Journey. */
export function initialWorkflowLayer(saved) {
  return WORKFLOW_LAYERS.some((l) => l.id === saved) ? saved : 'journey';
}

/**
 * Where a stage-to-stage line bends on the flat workflow overview, as a sign on the z axis
 * (screen up is -z). Lines back to an earlier stage bend below the road, forward shortcuts above
 * it, and every other line keeps the default upward arc (0).
 */
export function workflowBend(galaxy, edge) {
  const order = new Map((galaxy.systems || []).filter((s) => s.kind === 'stage').map((s) => [s.id, s.order]));
  if (!order.has(edge.from) || !order.has(edge.to) || edge.from === edge.to) return 0;
  return order.get(edge.to) < order.get(edge.from) ? 1 : -1;
}

/** Moon kinds: a skill's checklist steps, or a page's sections. */
export const WORKFLOW_STEP_KINDS = [
  { kind: 'step', label: 'Checklist step', color: '#b8bfd6' },
  { kind: 'delegate', label: 'Step that delegates', color: '#8fb4ff' },
  { kind: 'write', label: 'Step that writes', color: '#9dffb0' },
  { kind: 'gate', label: 'Gate or checkpoint', color: '#ff86b8' },
  { kind: 'section', label: 'Section of a file', color: '#7d86a6' },
  { kind: 'page', label: 'Wiki page', color: '#d9c7a1' },
];

/** Planet kinds in the workflow galaxy, as the panel names them. */
export const WORKFLOW_PART_KINDS = {
  skill: 'Slash skill',
  agent: 'Subagent',
  template: 'Template',
  hook: 'Hook',
  rule: 'Always-on rule',
  wiki: 'Wiki',
  repo: 'Product repository',
  service: 'Dashboard service',
};

export function workflowEdgeKind(kind) {
  return WORKFLOW_EDGE_KINDS.find((k) => k.kind === kind) || null;
}

export function workflowStepKind(kind) {
  return WORKFLOW_STEP_KINDS.find((k) => k.kind === kind) || WORKFLOW_STEP_KINDS[0];
}

/** Edges grouped by kind in legend order, each split into the ones leaving and the ones arriving. */
export function groupEdgesByKind(edges, isOut, isIn) {
  const groups = [];
  for (const k of WORKFLOW_EDGE_KINDS) {
    const out = edges.filter((e) => e.kind === k.kind && isOut(e));
    const inc = edges.filter((e) => e.kind === k.kind && isIn(e));
    if (out.length || inc.length) groups.push({ ...k, out, in: inc });
  }
  return groups;
}
