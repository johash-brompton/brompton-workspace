// Ticket comets on the Workflow map (Lane H step 4). A port of V1's dashboard/public/galaxy-comets.js:
// one comet per .scratch/work/<ID>/manifest.json from GET /api/galaxy/workflow/tickets, sitting at the
// stage its workflowStage maps to. Picking one shows what its folder proves, which checklist step
// writes each file (read from the map's own cited `writes` lines), and the dashboard's next command.
// Which steps a run finished is not recorded yet; that waits on the Run Ledger (W4).

import * as THREE from 'three';
import type { SceneModel } from './scene-model';
import type { CometTicket, GalaxyData } from './types';

/** Manifest workflowStage -> workflow map stage. */
export const COMET_STAGE: Record<string, string> = {
  REFINING: 'refine',
  BLOCKED_ON_PO: 'refine',
  READY_FOR_TECH_SPEC: 'design',
  READY_TO_IMPLEMENT: 'build',
  IN_REVIEW: 'review',
  DONE: 'compound',
  CLOSED: 'compound',
};

/** The dust colour of finished tickets: a scene colour on the dark sky, like the ship-mode gold. */
export const COMET_DUST = new THREE.Color('#f59ad0');

export const cometStage = (t: CometTicket): string | null => COMET_STAGE[t.workflowStage] ?? null;
export const isClosed = (t: CometTicket) => t.workflowStage === 'CLOSED';
/** DONE and stowed (or shipped) tickets, and closed ones, fade to dust past Compound. */
export const isFinished = (t: CometTicket) => isClosed(t) || (t.workflowStage === 'DONE' && !!(t.wikiStowed || t.shipped));
export const isBlocked = (t: CometTicket) => t.workflowStage === 'BLOCKED_ON_PO';
/** Phases not built yet (status not BUILT..., DONE, SHIPPED or MERGED). */
export const phasesLeft = (t: CometTicket) => (t.phases ?? []).filter((p) => !/^(BUILT|DONE|SHIPPED|MERGED)/i.test(p.status || ''));

export interface Writer {
  stage: string;
  skill: string;
  step: string;
  label: string;
}

/** Who writes each artifact, from the map's derived `writes` lines into the Ticket artifacts station. */
export function artifactWriters(data: GalaxyData): Map<string, Writer[]> {
  const out = new Map<string, Writer[]>();
  for (const e of data.edges ?? []) {
    if (e.kind !== 'writes' || !e.artifact || e.to !== 'artifacts') continue;
    if (!out.has(e.artifact)) out.set(e.artifact, []);
    out.get(e.artifact)!.push({ stage: e.from, skill: e.fromDomain ?? '', step: e.fromFile ?? '', label: e.label });
  }
  return out;
}

interface EvidenceDef {
  key: string;
  file?: string;
  label?: string;
  stage: string;
  /** The main output of a stage: present while the manifest says that stage or an earlier one means the stage looks done. */
  proof?: boolean;
  writer?: string;
  has?: (t: CometTicket) => boolean;
  note?: (t: CometTicket) => string | null | undefined;
}

// What a ticket folder can prove, in journey order. jira-tech-analysis.md and implementation-plan.json
// are written alongside the spec, so they prove nothing the spec does not.
const EVIDENCE: EvidenceDef[] = [
  { key: 'brief.md', file: 'brief.md', stage: 'refine' },
  { key: 'po-questions.md', file: 'po-questions.md', stage: 'refine' },
  { key: 'jira-tech-analysis.md', file: 'jira-tech-analysis.md', stage: 'design' },
  { key: 'agent-tech-spec.md', file: 'agent-tech-spec.md', stage: 'design', proof: true },
  { key: 'implementation-plan.json', file: 'implementation-plan.json', stage: 'design', writer: '/technical-analysis' },
  { key: 'pr-and-qa-handover.md', file: 'pr-and-qa-handover.md', stage: 'build', proof: true },
  { key: 'review-findings.md', file: 'review-findings.md', stage: 'review' },
  { key: 'review', label: 'Senior review verdict', stage: 'review', proof: true, writer: '/senior-review', has: (t) => !!t.reviewVerdict, note: (t) => t.reviewVerdict },
  { key: 'stowed', label: 'Stowed in the wiki', stage: 'compound', writer: '/stow-knowledge', has: (t) => !!t.wikiStowed },
];

export interface Evidence {
  key: string;
  label: string;
  /** A file name (shown as code) rather than a manifest field. */
  isFile: boolean;
  stage: string;
  proof: boolean;
  present: boolean;
  writers: Writer[];
  writer: string | null;
  note: string | null;
}

export function cometEvidence(t: CometTicket, writers: Map<string, Writer[]>): Evidence[] {
  const files = new Set(t.files ?? []);
  return EVIDENCE.map((e) => ({
    key: e.key,
    label: e.label ?? e.file ?? e.key,
    isFile: !!e.file,
    stage: e.stage,
    proof: !!e.proof,
    present: e.has ? e.has(t) : files.has(e.file!),
    writers: e.file ? (writers.get(e.file) ?? []) : [],
    writer: e.writer ?? null,
    note: e.note ? (e.note(t) ?? null) : null,
  }));
}

/**
 * The folder is ahead of the manifest stage: it holds the main output of the ticket's own stage or a
 * later one. Allowed cases are not flagged: a blocked ticket may carry a Working Fallback spec, a ticket
 * left IN_REVIEW with a BLOCKED verdict waits for its fix pass, and a phased ticket's build and review
 * evidence belongs to a finished phase while another is unbuilt.
 */
export function aheadOf(t: CometTicket, stageOrder: string[], writers: Map<string, Writer[]>): { stage: string; keys: string[] } | null {
  const at = stageOrder.indexOf(cometStage(t) ?? '');
  if (at < 0 || isFinished(t)) return null;
  let top = -1;
  const keys: string[] = [];
  const phased = phasesLeft(t).length > 0;
  for (const e of cometEvidence(t, writers)) {
    if (!e.proof || !e.present) continue;
    if (isBlocked(t) && t.workingFallback && e.stage === 'design') continue;
    if (e.key === 'review' && t.reviewVerdict === 'BLOCKED') continue;
    if (phased && (e.stage === 'build' || e.stage === 'review')) continue;
    const s = stageOrder.indexOf(e.stage);
    if (s >= at) {
      top = Math.max(top, s);
      keys.push(e.label);
    }
  }
  return top >= 0 ? { stage: stageOrder[top], keys } : null;
}

/** Every stage and part the comet's evidence touches, for dimming the rest of the map. */
export function cometRelated(t: CometTicket, stageOrder: string[], writers: Map<string, Writer[]>): Set<string> {
  const rel = new Set<string>();
  const at = stageOrder.indexOf(cometStage(t) ?? '');
  stageOrder.forEach((s, i) => {
    if (i <= at) rel.add(s);
  });
  rel.add('artifacts');
  for (const e of cometEvidence(t, writers)) {
    if (!e.present) continue;
    for (const w of e.writers) rel.add(w.skill).add(w.stage).add(w.step);
  }
  return rel;
}

/**
 * Comet grid under each stage's captions, up to 7 to a row. V1 used top 292 and gap 36; at a 1440px
 * window that put heads 11px apart (rings touching) and the first row on the loop notes, so the grid
 * is wider and starts a little lower. Seven at 50 still leaves a clear gap between stage clusters.
 */
export const COMET_GRID = { top: 304, gap: 50, cols: 7 };

/** One comet as the scene draws it. The director writes the runtime fields every frame. */
export interface CometBody {
  id: string;
  ticket: CometTicket;
  /** Map stage it sits at; finished dust sits past the last stage. */
  stage: string | null;
  stageName: string;
  pos: THREE.Vector3;
  color: THREE.Color;
  /** CSS colour of the head, for dots in the chrome. */
  css: string;
  dust: boolean;
  blocked: boolean;
  ahead: { stage: string; keys: string[] } | null;
  // ---- runtime ----
  a: number;
  sx: number;
  sy: number;
  /** Head radius in screen pixels. */
  rPx: number;
  onScreen: boolean;
}

export interface CometSet {
  list: CometBody[];
  byId: Map<string, CometBody>;
  stageOrder: string[];
  writers: Map<string, Writer[]>;
  /** Where the "N finished" note sits, or null without dust. */
  dustNote: { pos: THREE.Vector3; count: number } | null;
  live: number;
}

/** Places the tickets on the scene: a grid under each stage, finished dust trailing off past the last one. */
export function buildComets(tickets: CometTicket[], model: SceneModel): CometSet {
  const data = model.index.data;
  const stages = model.tops.filter((n) => n.kind === 'stage').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const stageOrder = stages.map((s) => s.id);
  const writers = artifactWriters(data);
  const grid = COMET_GRID;
  const list: CometBody[] = [];
  const make = (t: CometTicket, x: number, z: number, dust: boolean): CometBody => {
    const stage = cometStage(t);
    const sn = stage ? model.nodes.get(stage) : null;
    const color = dust || !sn ? COMET_DUST.clone() : sn.color.clone();
    return {
      id: t.id,
      ticket: t,
      stage,
      stageName: sn ? sn.name.replace(/^\d+\s+/, '') : 'Stage not on the map',
      pos: new THREE.Vector3(x, 2, z),
      color,
      css: `#${color.getHexString()}`,
      dust,
      blocked: !dust && isBlocked(t),
      ahead: dust ? null : aheadOf(t, stageOrder, writers),
      a: 0,
      sx: 0,
      sy: 0,
      rPx: 0,
      onScreen: false,
    };
  };
  const finished: CometTicket[] = [];
  const byStage = new Map<string, CometTicket[]>();
  for (const t of tickets) {
    if (isFinished(t)) finished.push(t);
    else {
      const s = cometStage(t);
      if (!s || !model.nodes.has(s)) continue;
      if (!byStage.has(s)) byStage.set(s, []);
      byStage.get(s)!.push(t);
    }
  }
  for (const s of stages) {
    const group = byStage.get(s.id) ?? [];
    group.forEach((t, i) => {
      const row = Math.floor(i / grid.cols);
      const inRow = Math.min(grid.cols, group.length - row * grid.cols);
      const col = i % grid.cols;
      list.push(make(t, s.base.x + (col - (inRow - 1) / 2) * grid.gap, grid.top + row * grid.gap, false));
    });
  }
  const last = stages[stages.length - 1];
  let dustNote: CometSet['dustNote'] = null;
  if (last && finished.length) {
    finished.forEach((t, i) => list.push(make(t, last.base.x + 190 + Math.floor(i / 2) * 22, grid.top - 22 + (i % 2) * 22, true)));
    dustNote = { pos: new THREE.Vector3(last.base.x + 180, 0, grid.top + 40), count: finished.length };
  }
  return { list, byId: new Map(list.map((c) => [c.id, c])), stageOrder, writers, dustNote, live: list.length - finished.length };
}

/** Jump-to search over comets by id or title. */
export function searchComets(set: CometSet | null, query: string, limit = 5): CometBody[] {
  const q = query.trim().toLowerCase();
  if (!set || q.length < 2) return [];
  return set.list.filter((c) => c.id.toLowerCase().includes(q) || (c.ticket.title ?? '').toLowerCase().includes(q)).slice(0, limit);
}

/** The short flag label the overview list and the jump list show. */
export function cometFlag(c: CometBody): { text: string; tone: 'amber' | 'violet' | 'faint' } {
  if (c.blocked) return { text: 'Waiting on PO', tone: 'amber' };
  if (c.ahead) return { text: 'Folder ahead', tone: 'violet' };
  if (c.dust) return { text: isClosed(c.ticket) ? 'Closed' : 'Finished', tone: 'faint' };
  return { text: c.stageName, tone: 'faint' };
}
