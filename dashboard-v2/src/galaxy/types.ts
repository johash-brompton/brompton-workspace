// Response shapes of the Galaxy routes, read from dashboard/galaxy-route.mjs, galaxy-ticket.mjs,
// workflow-comets.mjs, scripts/galaxy-build.mjs and scripts/workflow-galaxy-build.mjs.
// Fields the view does not use are left out or loose on purpose.

export interface GalaxyCite {
  repo?: string;
  path?: string;
  lines?: string;
  sha?: string;
  match?: string;
}

export interface Staleness {
  status?: 'fresh' | 'stale' | 'unknown' | string;
  originDev?: string;
  commits?: { sha?: string; subject?: string; date?: string }[];
  reason?: string | null;
  next?: string;
}

export interface GalaxySystem {
  id: string;
  name: string;
  kind: 'repo' | 'client' | 'external' | 'stage' | 'station' | string;
  /** System map: [x, z]. Workflow map: [x, z, height]. */
  layout?: number[];
  about?: string;
  repo?: string;
  graph?: string;
  wiki?: string;
  // Workflow map only.
  color?: string;
  radius?: number;
  order?: number;
  command?: string;
  produces?: string;
  mode?: 'scout' | 'ship' | string;
  fence?: { title: string; detail?: string };
}

export interface GalaxyEdge {
  from: string;
  to: string;
  fromDomain?: string;
  toDomain?: string;
  fromFile?: string;
  toFile?: string;
  label: string;
  verified?: boolean;
  flow?: 'push' | 'pull' | 'both' | 'navigate' | 'unknown' | 'next' | 'blocked' | string;
  cite?: GalaxyCite;
  stale?: boolean;
  staleness?: Staleness;
  // Workflow map only.
  kind?: string;
  color?: string;
  derived?: boolean;
  artifact?: string;
  onRoad?: boolean;
  short?: string;
  layer?: string;
}

export interface GalaxyDomain {
  id: string;
  system: string;
  name: string;
  about?: string;
  wiki?: string;
  globs?: string[];
  generated?: boolean;
  files: string[];
  // Workflow map only.
  kind?: string;
  color?: string;
  slash?: string;
  source?: string;
  tier?: string;
  runMode?: string;
  lines?: number;
  readonly?: boolean;
  budget?: number;
  wiredIn?: string[];
}

export interface GalaxyFile {
  path: string;
  system: string;
  domain: string;
  functions: { name: string; line: number | null }[];
  changedSinceGraph?: boolean;
  // Workflow map only.
  name?: string;
  text?: string;
  line?: number;
  stepKind?: string;
  color?: string;
  size?: number;
}

export interface GalaxyGraph {
  graph: string;
  builtAtCommit?: string;
  files?: number;
  repo?: string;
  checkout?: boolean;
  originDev?: { ref?: string; sha?: string };
  fetchedAt?: string;
  fetchOld?: boolean;
  stale?: boolean;
  behind?: number | null;
  changedFiles?: number;
}

export interface TourStop {
  node: string;
  fallback?: string;
  title: string;
  caption: string;
  edge?: { from: string; to: string; fromDomain?: string; toDomain?: string; kind?: string } | null;
  cite?: GalaxyCite;
  stale?: boolean;
  staleness?: Staleness;
}

export interface GalaxyTour {
  id: string;
  title: string;
  summary?: string;
  stops: TourStop[];
}

/** GET /api/galaxy (galaxy.json). The workflow map has the same core shape. */
export interface GalaxyData {
  schema?: string;
  mode?: 'workflow';
  generatedAt?: string;
  verifiedAt?: Record<string, string>;
  graphs?: Record<string, GalaxyGraph>;
  systems: GalaxySystem[];
  edges: GalaxyEdge[];
  domains: GalaxyDomain[];
  files?: Record<string, GalaxyFile>;
  fileLinks?: { from: string; to: string; weight?: number }[];
  warnings?: string[];
  tours?: GalaxyTour[];
  workspaceRoot?: string;
}

/** GET /api/galaxy/workflow. */
export interface WorkflowData extends GalaxyData {
  mode: 'workflow';
  builtAtCommit?: string;
  home?: number[];
  homeDistance?: number;
  homeTilt?: number;
  about?: string;
  lanes?: { name: string; z: [number, number] }[];
  road?: { from: string; to: string; label: string; cite?: GalaxyCite; stale?: boolean; staleness?: Staleness }[];
  errors?: string[];
}

/** One entry of GET /api/galaxy/workflow/tickets. */
export interface CometTicket {
  id: string;
  title?: string;
  ticketType?: string;
  workflowStage: string;
  openPoQuestions?: number;
  workingFallback?: boolean;
  wikiStowed?: boolean;
  shipped?: boolean;
  reviewVerdict?: string | null;
  jiraStale?: boolean;
  siblingStale?: boolean;
  lastUpdated?: string;
  closed?: { on?: string; by?: string; reason?: string } | null;
  /** A ticket built in phases keeps its stage until the last phase is built. */
  phases?: { key: string; status?: string; waitingOn?: string[] }[];
  files?: string[];
  next?: { command?: string; secondary?: string; label?: string; guidance?: string };
}

export interface CometResponse {
  tickets: CometTicket[];
  problems?: { id?: string; error?: string }[];
}

/** One entry of GET /api/galaxy/tickets (overlay picker). */
export interface OverlayTicketSummary {
  ticketId: string;
  title?: string;
  workflowStage?: string;
  targetRepositories?: string[];
}

export interface OverlayEntry {
  kind: 'modify' | 'create' | 'leaveUnchanged';
  repo?: string;
  path: string;
  fileIds?: string[];
  domains?: string[];
  system?: string;
  ghost?: boolean;
  match?: 'file' | 'glob' | 'domain' | 'other' | 'unmatched' | string;
  note?: string;
  reason?: string;
  candidates?: string[];
}

/** GET /api/galaxy/ticket/:id. */
export interface TicketOverlay {
  ticketId: string;
  title?: string;
  workflowStage?: string;
  targetRepositories?: string[];
  modify?: OverlayEntry[];
  create?: OverlayEntry[];
  leaveUnchanged?: OverlayEntry[];
  unmatched?: OverlayEntry[];
  warnings?: string[];
  /** The server's own footprint ids; the view rebuilds its own from the entries. */
  lit?: string[];
}

export type GalaxyMode = 'system' | 'workflow';
