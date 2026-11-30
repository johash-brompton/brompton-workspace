// Pure rules for the Galaxy view, ported from the V1 dashboard/public/galaxy-model.js so the two
// views agree: lookups, parents and crumbs, staleness reasons, flow direction and file naming.
// No React and no three.js here.

import type { GalaxyData, GalaxyEdge, GalaxyGraph, GalaxyDomain, GalaxyFile, GalaxySystem, OverlayEntry, TicketOverlay, TourStop } from './types';

export type Level = 0 | 1 | 2;

export interface IndexedNode {
  id: string;
  level: Level;
  name: string;
  kind: string;
  system: GalaxySystem | null;
  domain: GalaxyDomain | null;
  file: GalaxyFile | null;
  /** The system id this node belongs to. */
  systemId: string;
  /** The domain id this node belongs to (files and domains). */
  domainId: string | null;
}

export interface GalaxyIndex {
  data: GalaxyData;
  nodes: Map<string, IndexedNode>;
  imports: Map<string, string[]>;
  callers: Map<string, string[]>;
}

/** A file's display name. Index files take their folder too, so `useRandem/index.ts` is not just `index.ts`. */
export function fileName(path: string): string {
  const parts = String(path || '').split('/').filter(Boolean);
  const base = parts[parts.length - 1] || String(path || '');
  if (/^index\.[a-z]+$/i.test(base) && parts.length > 1) return `${parts[parts.length - 2]}/${base}`;
  return base;
}

export function buildIndex(data: GalaxyData): GalaxyIndex {
  const nodes = new Map<string, IndexedNode>();
  for (const s of data.systems) {
    nodes.set(s.id, { id: s.id, level: 0, name: s.name, kind: s.kind, system: s, domain: null, file: null, systemId: s.id, domainId: null });
  }
  for (const d of data.domains) {
    nodes.set(d.id, { id: d.id, level: 1, name: d.name, kind: d.kind || 'domain', system: null, domain: d, file: null, systemId: d.system, domainId: d.id });
  }
  for (const [id, f] of Object.entries(data.files ?? {})) {
    const sys = f.system || data.domains.find((d) => d.id === f.domain)?.system || '';
    nodes.set(id, { id, level: 2, name: f.name || fileName(f.path), kind: f.stepKind ? 'step' : 'file', system: null, domain: null, file: f, systemId: sys, domainId: f.domain });
  }
  const imports = new Map<string, string[]>();
  const callers = new Map<string, string[]>();
  for (const l of data.fileLinks ?? []) {
    if (!imports.has(l.from)) imports.set(l.from, []);
    imports.get(l.from)!.push(l.to);
    if (!callers.has(l.to)) callers.set(l.to, []);
    callers.get(l.to)!.push(l.from);
  }
  return { data, nodes, imports, callers };
}

/** Where Esc goes: file → domain → system → overview (null). */
export function parentOf(index: GalaxyIndex, id: string | null): string | null {
  const n = id ? index.nodes.get(id) : null;
  if (!n) return null;
  if (n.level === 2) return n.domainId;
  if (n.level === 1) return n.systemId;
  return null;
}

/** The chain from the system down to `id`. */
export function crumbs(index: GalaxyIndex, id: string | null): string[] {
  const out: string[] = [];
  let cur = id && index.nodes.has(id) ? id : null;
  while (cur) {
    out.unshift(cur);
    cur = parentOf(index, cur);
  }
  return out;
}

/** Spark lanes for a flow: +1 runs from → to, -1 runs to → from. Unknown flows get none. */
export function flowLanes(flow: string | undefined): number[] {
  if (flow === 'pull') return [-1];
  if (flow === 'push' || flow === 'navigate' || flow === 'next') return [1];
  if (flow === 'both') return [1, -1];
  return [];
}

/** The arrow and sentence the inspector shows for an edge, seen from one end. */
export function flowText(flow: string | undefined, out: boolean): { arrow: string; text: string } {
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

/** `brompton-vsf composables/useRandem/index.ts:9-17 @ 81ca1423` */
export function formatCite(cite: GalaxyEdge['cite'] | string | undefined): string {
  if (!cite) return '';
  if (typeof cite === 'string') return cite;
  const lines = cite.lines ? `:${cite.lines}` : '';
  const sha = cite.sha ? ` @ ${cite.sha}` : '';
  return `${cite.repo || ''} ${cite.path || ''}${lines}${sha}`.trim();
}

const short = (sha: string | undefined) => String(sha || '').slice(0, 8);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export interface StaleReason {
  kind: 'edge' | 'graph';
  text: string;
  next: string;
}

export function edgeStaleReason(edge: GalaxyEdge): StaleReason | null {
  if (!edge.stale) return null;
  const s = edge.staleness || {};
  if (s.reason && !(s.commits || []).length) {
    return { kind: 'edge', text: s.reason, next: s.next || 'Update the cite in .wiki/workflow.json.' };
  }
  const n = (s.commits || []).length;
  const dev = s.originDev ? ` (origin/dev is ${short(s.originDev)})` : '';
  return {
    kind: 'edge',
    text: `${fileName(edge.cite?.path || '')} changed in ${n ? plural(n, 'commit') : 'some commits'} since ${short(edge.cite?.sha)}${dev}.`,
    next: 'Re-check the cite against origin/dev and update its lines and sha in .wiki/systems.json.',
  };
}

export function graphStaleReason(graph: GalaxyGraph | undefined): StaleReason | null {
  if (!graph?.stale) return null;
  const behind = graph.behind != null ? ` (${plural(graph.behind, 'commit')} apart, ${plural(graph.changedFiles || 0, 'file')} changed)` : '';
  return {
    kind: 'graph',
    text: `The ${graph.graph} graph was built at ${short(graph.builtAtCommit)}, but ${graph.originDev?.ref || 'origin/dev'} is ${short(graph.originDev?.sha)}${behind}.`,
    next: 'Run npm run graph, then npm run galaxy.',
  };
}

function systemForRepo(index: GalaxyIndex, repo: string | undefined) {
  return index.data.systems.find((s) => s.repo === repo)?.id ?? null;
}

/** Node id of the file an edge cites, when that file is in the galaxy. */
export function citedFileId(index: GalaxyIndex, edge: GalaxyEdge): string | null {
  const sys = systemForRepo(index, edge.cite?.repo);
  const id = sys && edge.cite?.path ? `${sys}:${edge.cite.path}` : null;
  return id && index.nodes.has(id) ? id : null;
}

/**
 * Every reason a node is stale. Systems are stale when their graph is; domains when a stale cite
 * lands on them or they hold files changed since the graph; files when a stale edge cites them or
 * they changed since the graph.
 */
export function staleReasons(index: GalaxyIndex, id: string): StaleReason[] {
  const n = index.nodes.get(id);
  if (!n) return [];
  const out: StaleReason[] = [];
  const edges = index.data.edges;
  const graph = index.data.graphs?.[n.systemId];
  if (n.level === 0) {
    const r = graphStaleReason(graph);
    if (r) out.push(r);
    return out;
  }
  if (n.level === 1) {
    for (const e of edges) if (e.stale && (e.fromDomain === id || e.toDomain === id)) out.push(edgeStaleReason(e)!);
    const changed = (n.domain?.files || []).filter((f) => index.nodes.get(f)?.file?.changedSinceGraph).length;
    if (changed) {
      out.push({
        kind: 'graph',
        text: `${plural(changed, 'file')} here changed between the graph's commit ${short(graph?.builtAtCommit)} and ${graph?.originDev?.ref || 'origin/dev'} ${short(graph?.originDev?.sha)}.`,
        next: 'Run npm run graph, then npm run galaxy.',
      });
    }
    return out;
  }
  for (const e of edges) if (e.stale && (citedFileId(index, e) === id || e.fromFile === id || e.toFile === id)) out.push(edgeStaleReason(e)!);
  if (n.file?.changedSinceGraph) {
    out.push({
      kind: 'graph',
      text: `This file changed between the graph's commit ${short(graph?.builtAtCommit)} and ${graph?.originDev?.ref || 'origin/dev'} ${short(graph?.originDev?.sha)}, so its functions and links may be out of date.`,
      next: 'Run npm run graph, then npm run galaxy.',
    });
  }
  return out;
}

export function staleIds(index: GalaxyIndex): Set<string> {
  const out = new Set<string>();
  for (const id of index.nodes.keys()) if (staleReasons(index, id).length) out.add(id);
  return out;
}

/** A domain planet's radius from its file count, square-root scaled. */
export function domainRadius(fileCount: number): number {
  return Math.max(4.5, Math.min(16, 3 + 0.9 * Math.sqrt(Math.max(0, fileCount || 0))));
}

/** Radius of the ring that holds a system's domains, wider when there are many. */
export function domainRingRadius(count: number): number {
  return Math.max(110, count * 9);
}

/** A file moon's scale (1 = the base size) from how many functions it holds. */
export function fileScale(functionCount: number): number {
  return Math.max(0.55, Math.min(1.3, 0.55 + 0.15 * Math.sqrt(Math.max(0, functionCount || 0))));
}

/** Stable 0..1 hash of a string (FNV-1a). */
export function hash01(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

// ---------------------------------------------------------------------------------------------
// Chrome helpers (step 2): search, editor links, labels and the health summary.
// ---------------------------------------------------------------------------------------------

/** Plain names for node kinds, as the approved design labels them. */
export const KIND_LABEL: Record<string, string> = {
  repo: 'Repository',
  external: 'External service',
  client: 'Client',
  domain: 'Domain',
  file: 'File',
  stage: 'Lifecycle stage',
  station: 'Station',
  skill: 'Slash skill',
  agent: 'Subagent',
  template: 'Template',
  hook: 'Hook',
  rule: 'Always-on rule',
  wiki: 'Wiki',
  service: 'Dashboard service',
  step: 'Checklist step',
};

/** Jump-to search: exact name, then name without extension, prefix, substring, then path or id. */
export function searchNodes(index: GalaxyIndex, query: string, limit = 8): IndexedNode[] {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const scored: { n: IndexedNode; score: number; len: number }[] = [];
  for (const n of index.nodes.values()) {
    const name = String(n.name || '').toLowerCase();
    const extra = String(n.file?.path || n.id || '').toLowerCase();
    let score = 0;
    if (name === q) score = 4;
    else if (name.replace(/\.[a-z]+$/, '') === q) score = 3.5;
    else if (name.startsWith(q)) score = 3;
    else if (name.includes(q)) score = 2;
    else if (extra.includes(q)) score = 1;
    if (!score) continue;
    const levelBoost = n.level === 0 ? 0.3 : n.level === 1 ? 0.2 : 0;
    scored.push({ n, score: score + levelBoost, len: extra.length });
  }
  scored.sort((a, b) => b.score - a.score || a.len - b.len);
  return scored.slice(0, limit).map((s) => s.n);
}

/** First line number in a cite's `lines`, so "9-17, 86, 101" opens at 9. */
export function citeLine(lines: string | undefined | null): number | null {
  const m = /\d+/.exec(String(lines ?? ''));
  return m ? Number(m[0]) : null;
}

/** The repo name cites use for this workspace (the workflow galaxy's files). */
export const WORKSPACE_REPO = 'brompton-workspace';

/**
 * A `vscode://file/<absolute path>[:line]` link into the workspace's repo checkout, or null when
 * the workspace root, repo or path is unknown. Each segment is URI-encoded, so a space survives.
 */
export function editorUrl(workspaceRoot: string | undefined, repo: string | undefined, relPath: string | undefined, line?: number | null): string | null {
  if (!workspaceRoot || !repo || !relPath) return null;
  const full = [workspaceRoot, repo === WORKSPACE_REPO ? '' : repo, relPath]
    .join('/')
    // Windows roots arrive with backslashes; turn every run of either slash into one '/'.
    .replace(/[\\/]+/g, '/')
    .replace(/^\//, '');
  const encoded = full
    .split('/')
    .map((seg, i) => (i === 0 && /^[a-z]:$/i.test(seg) ? seg : encodeURIComponent(seg)))
    .join('/');
  return `vscode://file/${encoded}${line ? `:${line}` : ''}`;
}

export interface Health {
  staleCites: number;
  staleGraphs: number;
  unverified: number;
  verified: number;
  /** True when a cite or a graph is behind origin/dev. */
  warn: boolean;
  /** The chip's one line, in the V1 wording. */
  text: string;
  /** Workflow map only: build problems and warnings. */
  errors?: number;
  warnings?: number;
  mode?: 'system' | 'workflow';
}

/** Map health from the data: stale cites, graphs behind or fetched long ago, unverified flows. */
export function healthOf(data: GalaxyData): Health {
  const edges = data.edges || [];
  const staleCites = edges.filter((e) => e.stale).length;
  const staleGraphs = Object.values(data.graphs || {}).filter((g) => g.stale || g.fetchOld).length;
  const unverified = edges.filter((e) => !e.verified).length;
  const parts: string[] = [];
  if (staleCites) parts.push(plural(staleCites, 'stale cite'));
  if (staleGraphs) parts.push(`${plural(staleGraphs, 'graph')} out of date`);
  if (!parts.length) parts.push('Cites match origin/dev');
  if (unverified) parts.push(`${unverified} unverified`);
  return { staleCites, staleGraphs, unverified, verified: edges.length - unverified, warn: Boolean(staleCites || staleGraphs), text: parts.join(' · '), mode: 'system' };
}

// ---------------------------------------------------------------------------------------------
// Workflow map (step 3), ported from V1 galaxy-model.js so the two views agree.
// ---------------------------------------------------------------------------------------------

export type WorkflowLayer = 'journey' | 'data' | 'safety';

/** The overview layers. Only one shows at a time, so the overview is never all 100-odd lines at once. */
export const WORKFLOW_LAYERS: { id: WorkflowLayer; label: string }[] = [
  { id: 'journey', label: 'Journey' },
  { id: 'data', label: 'Data' },
  { id: 'safety', label: 'Safety' },
];

export interface WorkflowEdgeKind {
  kind: string;
  label: string;
  /** Short legend name. */
  short: string;
  color: string;
  flow: string;
  layer: WorkflowLayer;
}

/** What each kind of workflow line means, with its colour, flow and layer, in legend order. */
export const WORKFLOW_EDGE_KINDS: WorkflowEdgeKind[] = [
  { kind: 'handoff', label: 'Hands the ticket on', short: 'Hand-off', color: '#ffe28a', flow: 'next', layer: 'journey' },
  { kind: 'delegates', label: 'Delegates to a subagent', short: 'Delegates', color: '#8fb4ff', flow: 'push', layer: 'data' },
  { kind: 'writes', label: 'Writes an artifact, wiki page or code', short: 'Writes', color: '#9dffb0', flow: 'push', layer: 'data' },
  { kind: 'reads', label: 'Reads Jira or product code', short: 'Reads', color: '#6bc7ff', flow: 'pull', layer: 'data' },
  { kind: 'uses', label: 'Runs the writing pass', short: 'Writing pass', color: '#c9a8ff', flow: 'push', layer: 'data' },
  { kind: 'runs', label: 'Starts it', short: 'Starts a run', color: '#b48cff', flow: 'push', layer: 'journey' },
  { kind: 'blocked', label: 'Blocked by a guard', short: 'Blocked', color: '#ff5f6d', flow: 'blocked', layer: 'safety' },
  { kind: 'you', label: 'You do it instead', short: 'You do this', color: '#d9c5ff', flow: 'push', layer: 'safety' },
];

export function workflowEdgeKind(kind: string | undefined): WorkflowEdgeKind | null {
  return WORKFLOW_EDGE_KINDS.find((k) => k.kind === kind) ?? null;
}

/** The layer a workflow line belongs to: its own `layer` when the map names one, else its kind's. */
export function workflowEdgeLayer(edge: Pick<GalaxyEdge, 'layer' | 'kind'>): WorkflowLayer {
  const own = edge.layer as WorkflowLayer | undefined;
  if (own && WORKFLOW_LAYERS.some((l) => l.id === own)) return own;
  return workflowEdgeKind(edge.kind)?.layer ?? 'journey';
}

/**
 * Where a stage-to-stage line bends on the flat overview, as a sign on the z axis (screen up is
 * -z). Lines back to an earlier stage bend below the road, forward shortcuts above it, every other
 * line keeps the default arc (0).
 */
export function workflowBend(data: GalaxyData, edge: Pick<GalaxyEdge, 'from' | 'to'>): number {
  const order = new Map(data.systems.filter((s) => s.kind === 'stage').map((s) => [s.id, s.order ?? 0]));
  if (!order.has(edge.from) || !order.has(edge.to) || edge.from === edge.to) return 0;
  return order.get(edge.to)! < order.get(edge.from)! ? 1 : -1;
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

export function workflowStepKind(kind: string | undefined) {
  return WORKFLOW_STEP_KINDS.find((k) => k.kind === kind) ?? WORKFLOW_STEP_KINDS[0];
}

/** Planet kinds in the workflow galaxy, as the panel names them. */
export const WORKFLOW_PART_KINDS: Record<string, string> = {
  skill: 'Slash skill',
  agent: 'Subagent',
  template: 'Template',
  hook: 'Hook',
  rule: 'Always-on rule',
  wiki: 'Wiki',
  repo: 'Product repository',
  service: 'Dashboard service',
};

/** What a part's moons are called. */
export function workflowUnit(kind: string | undefined): string {
  return kind === 'wiki' ? 'page' : kind === 'skill' ? 'step' : kind === 'agent' ? 'check' : 'section';
}

export const OUT_TITLE: Record<string, string> = { handoff: 'Hands on to', delegates: 'Delegates to', writes: 'Writes', reads: 'Reads', uses: 'Runs', runs: 'Starts', blocked: 'Blocks', you: 'You do' };
export const IN_TITLE: Record<string, string> = { handoff: 'Picks up from', delegates: 'Called by', writes: 'Written by', reads: 'Read by', uses: 'Run by', runs: 'Started by', blocked: 'Blocked by', you: 'You do, toward here' };

/** Edges grouped by kind in legend order, each split into the ones leaving and the ones arriving. */
export function groupEdgesByKind(edges: GalaxyEdge[], isOut: (e: GalaxyEdge) => boolean, isIn: (e: GalaxyEdge) => boolean) {
  const groups: (WorkflowEdgeKind & { out: GalaxyEdge[]; in: GalaxyEdge[] })[] = [];
  for (const k of WORKFLOW_EDGE_KINDS) {
    const out = edges.filter((e) => e.kind === k.kind && isOut(e));
    const inc = edges.filter((e) => e.kind === k.kind && isIn(e));
    if (out.length || inc.length) groups.push({ ...k, out, in: inc });
  }
  return groups;
}

/** The health chip for the workflow map: build problems, stale cites and warnings. */
export function workflowHealthOf(data: GalaxyData & { errors?: string[]; road?: { stale?: boolean }[] }): Health {
  const edges = data.edges || [];
  const staleCites = edges.filter((e) => e.stale).length + (data.road ?? []).filter((r) => r.stale).length;
  const errors = (data.errors ?? []).length;
  const warnings = (data.warnings ?? []).length;
  const unverified = edges.filter((e) => e.verified === false).length;
  const parts: string[] = [];
  if (errors) parts.push(plural(errors, 'problem'));
  if (staleCites) parts.push(plural(staleCites, 'stale cite'));
  if (!parts.length) parts.push('Map matches the working tree');
  if (warnings) parts.push(plural(warnings, 'warning'));
  return { staleCites, staleGraphs: 0, unverified, verified: edges.length - unverified, warn: Boolean(errors || staleCites), text: parts.join(' · '), errors, warnings, mode: 'workflow' };
}

// ---------------------------------------------------------------------------------------------
// Guided tours and the ticket overlay (step 5), ported from V1 galaxy-model.js.
// ---------------------------------------------------------------------------------------------

/** The node a tour stop flies to: its own node, else the build's fallback, else null. */
export function tourStopFocus(index: GalaxyIndex, stop: TourStop | null | undefined): string | null {
  if (!stop) return null;
  if (index.nodes.has(stop.node)) return stop.node;
  if (stop.fallback && index.nodes.has(stop.fallback)) return stop.fallback;
  return null;
}

/** The edge a stop lights, matched by its ends (and domains or kind when the stop names them). */
export function tourStopEdge(data: GalaxyData, stop: TourStop | null | undefined): GalaxyEdge | null {
  const want = stop?.edge;
  if (!want) return null;
  return (
    data.edges.find(
      (e) =>
        e.from === want.from &&
        e.to === want.to &&
        (!want.fromDomain || e.fromDomain === want.fromDomain) &&
        (!want.toDomain || e.toDomain === want.toDomain) &&
        (!want.kind || e.kind === want.kind),
    ) ?? null
  );
}

/** Why a stop's caption may be out of date, with the next step, or null when its cite is fresh. */
export function tourStopStaleReason(stop: TourStop | null | undefined): { text: string; next: string } | null {
  if (!stop?.stale) return null;
  const s = stop.staleness || {};
  if (s.reason && !(s.commits || []).length) return { text: s.reason, next: s.next || 'Update the stop in .wiki/tours/workflow.' };
  const n = (s.commits || []).length;
  const dev = s.originDev ? ` (origin/dev is ${short(s.originDev)})` : '';
  return {
    text: `${fileName(stop.cite?.path || '')} changed in ${n ? plural(n, 'commit') : 'some commits'} since ${short(stop.cite?.sha)}${dev}, so this caption may be out of date.`,
    next: 'Re-read the cited lines at origin/dev and update the stop in .wiki/tours.',
  };
}

export type OverlayKind = 'modify' | 'create' | 'leaveUnchanged';
export const OVERLAY_KINDS: OverlayKind[] = ['modify', 'create', 'leaveUnchanged'];
export const OVERLAY_TITLE: Record<OverlayKind, string> = { modify: 'Modify', create: 'Create', leaveUnchanged: 'Leave unchanged' };
/** Where an entry landed on the map, in V1's words. */
export const MATCH_TEXT: Record<string, string> = { file: 'in the graph', glob: 'folder or glob', domain: 'ghost in its domain', other: 'ghost in Other', unmatched: 'unmatched' };
const KIND_RANK: Record<string, number> = { modify: 3, create: 2, leaveUnchanged: 1 };

export interface OverlayGhost {
  path: string;
  kind: OverlayKind;
  note: string;
}

export interface OverlayState {
  /** File id → what the ticket plans for it. Modify wins when a spec lists a file twice. */
  fileKind: Map<string, OverlayKind>;
  /** Domain id → files the graph does not have yet (new files, ghosts). */
  ghostsByDomain: Map<string, OverlayGhost[]>;
  /** Every system, domain and file in the footprint; everything else dims. */
  lit: Set<string>;
}

/**
 * What the map needs from GET /api/galaxy/ticket/:id. Ids the current galaxy does not know are
 * skipped, so an overlay built against an older graph cannot break the scene.
 */
export function overlayState(index: GalaxyIndex, overlay: TicketOverlay | null | undefined): OverlayState {
  const fileKind = new Map<string, OverlayKind>();
  const ghostsByDomain = new Map<string, OverlayGhost[]>();
  const lit = new Set<string>();
  if (!overlay) return { fileKind, ghostsByDomain, lit };
  for (const kind of OVERLAY_KINDS) {
    for (const e of overlay[kind] ?? []) {
      if (e.match === 'unmatched') continue;
      for (const id of e.fileIds ?? []) {
        const n = index.nodes.get(id);
        if (!n) continue;
        if ((KIND_RANK[kind] ?? 0) > (KIND_RANK[fileKind.get(id) ?? ''] ?? 0)) fileKind.set(id, kind);
        lit.add(id);
        if (n.domainId) lit.add(n.domainId);
        lit.add(n.systemId);
      }
      for (const d of e.domains ?? []) {
        const n = index.nodes.get(d);
        if (!n) continue;
        lit.add(d);
        lit.add(n.systemId);
      }
      if (e.system && index.nodes.has(e.system)) lit.add(e.system);
      const home = e.domains?.[0];
      if (e.ghost && home && index.nodes.has(home)) {
        if (!ghostsByDomain.has(home)) ghostsByDomain.set(home, []);
        const list = ghostsByDomain.get(home)!;
        if (!list.some((g) => g.path === e.path)) list.push({ path: e.path, kind, note: e.note || '' });
      }
    }
  }
  return { fileKind, ghostsByDomain, lit };
}

/** The overlay's entries of one kind that landed on the map. */
export function overlayPlaced(overlay: TicketOverlay, kind: OverlayKind): OverlayEntry[] {
  return (overlay[kind] ?? []).filter((e) => e.match !== 'unmatched');
}

/** Entries that could not be placed: the response's own list, else the unmatched entries of each kind. */
export function overlayUnmatched(overlay: TicketOverlay): OverlayEntry[] {
  if (overlay.unmatched) return overlay.unmatched;
  return OVERLAY_KINDS.flatMap((k) => (overlay[k] ?? []).filter((e) => e.match === 'unmatched'));
}

/** The system the overlay touches most, where the camera flies when it loads. */
export function overlayHome(index: GalaxyIndex, overlay: TicketOverlay): string | null {
  const count = new Map<string, number>();
  for (const k of OVERLAY_KINDS) {
    for (const e of overlay[k] ?? []) {
      if (e.match === 'unmatched') continue;
      const sys = e.system && index.nodes.has(e.system) ? e.system : index.nodes.get(e.fileIds?.[0] ?? e.domains?.[0] ?? '')?.systemId;
      if (sys) count.set(sys, (count.get(sys) ?? 0) + (k === 'modify' || k === 'create' ? 2 : 1));
    }
  }
  let best: string | null = null;
  for (const [id, n] of count) if (!best || n > count.get(best)!) best = id;
  return best;
}
