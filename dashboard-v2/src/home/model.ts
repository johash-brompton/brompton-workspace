/**
 * Home view (Lane B): response shapes and the derivations that turn GET /api/overview
 * (plus /api/todos, /api/prs, /api/security) into what the Home screen shows.
 * Shapes were read from dashboard/server.mjs (loadTicket, buildEpicHierarchies, getAgentState).
 */

export type Stage =
  | 'REFINING'
  | 'BLOCKED_ON_PO'
  | 'READY_FOR_TECH_SPEC'
  | 'READY_TO_IMPLEMENT'
  | 'IN_REVIEW'
  | 'DONE'
  | 'CLOSED';

export const PIPELINE: Stage[] = ['REFINING', 'BLOCKED_ON_PO', 'READY_FOR_TECH_SPEC', 'READY_TO_IMPLEMENT', 'IN_REVIEW', 'DONE'];

export const STAGE_LABEL: Record<Stage, string> = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on PO',
  READY_FOR_TECH_SPEC: 'Tech spec',
  READY_TO_IMPLEMENT: 'Ready to build',
  IN_REVIEW: 'In review',
  DONE: 'Done',
  CLOSED: 'Closed in Jira',
};

export const STAGE_COLOR: Record<Stage, string> = {
  REFINING: 'var(--violet)',
  BLOCKED_ON_PO: 'var(--red)',
  READY_FOR_TECH_SPEC: 'var(--blue)',
  READY_TO_IMPLEMENT: 'var(--green)',
  IN_REVIEW: 'var(--amber)',
  DONE: 'var(--grey)',
  CLOSED: 'var(--faint)',
};

/* ---- raw API shapes (loose on purpose) ---- */
interface RawManifest {
  ticketId: string;
  parentEpicId?: string | null;
  title?: string;
  ticketType?: string;
  workflowStage?: string;
  openPoQuestionsCount?: number;
  requirementsSummary?: { total?: number; green?: number; red?: number };
  devStoryPoints?: { total?: number } | null;
  implementationOrder?: number | null;
  implementationPhase?: string | null;
  lastUpdated?: string;
  jiraSync?: { stale?: boolean; lastSyncedAt?: string };
  siblingSync?: { stale?: boolean };
  prototypeSync?: { stale?: boolean };
  /** 'ask' means DevOps-owned paths with no approval recorded; other values mean cleared or not applicable. */
  devopsStatus?: string | null;
  shippedTo?: string | null;
}
export interface RawTicket {
  manifest: RawManifest;
  recommendedAction?: { slashCommand?: string; label?: string; guidance?: string } | null;
}
export interface RawAgent {
  id: string;
  name?: string;
  role?: string;
  primary?: boolean;
  ticketId?: string | null;
  slashCommand?: string | null;
  activityState?: string;
  runStatus?: string;
  actionLabel?: string;
  message?: string;
  updatedAt?: string | null;
  createdAt?: string | null;
}
export interface RawAgentState {
  agents?: RawAgent[];
}
interface RawHierarchy {
  epicId: string;
  title?: string;
  children?: { ticketId: string; title?: string; implementationOrder?: number; implementationPhase?: string; workflowStage?: string | null; scaffolded?: boolean }[];
}
export interface RawOverview {
  serverTime?: string;
  tickets?: RawTicket[];
  epicHierarchies?: Record<string, RawHierarchy>;
  agentState?: RawAgentState;
  wiki?: { files?: { status?: string }[] };
}

/* ---- derived ---- */
export interface Row {
  id: string;
  title: string;
  type: string;
  stage: Stage;
  epic: string;
  po: number;
  green: number;
  total: number;
  red: number;
  sp: number | null;
  order: number | null;
  phase: string;
  updated: string;
  jiraStale: boolean;
  siblingStale: boolean;
  devopsAsk: boolean;
  protoStale: boolean;
  command: string;
  guidance: string;
}

const STAGES = new Set<string>([...PIPELINE, 'CLOSED']);

export function toRows(ov: RawOverview): Row[] {
  return (ov.tickets || []).map((t) => {
    const m = t.manifest;
    const stage = (STAGES.has(String(m.workflowStage)) ? m.workflowStage : 'REFINING') as Stage;
    return {
      id: m.ticketId,
      title: m.title || m.ticketId,
      type: m.ticketType || 'STORY',
      stage,
      epic: m.parentEpicId || '',
      po: m.openPoQuestionsCount || 0,
      green: m.requirementsSummary?.green || 0,
      total: m.requirementsSummary?.total || 0,
      red: m.requirementsSummary?.red || 0,
      sp: typeof m.devStoryPoints?.total === 'number' ? m.devStoryPoints.total : null,
      order: typeof m.implementationOrder === 'number' ? m.implementationOrder : null,
      phase: m.implementationPhase || '',
      updated: m.lastUpdated || '',
      jiraStale: m.jiraSync?.stale === true,
      siblingStale: m.siblingSync?.stale === true,
      devopsAsk: m.devopsStatus === 'ask',
      protoStale: m.prototypeSync?.stale === true,
      command: t.recommendedAction?.slashCommand || '',
      guidance: t.recommendedAction?.guidance || '',
    };
  });
}

export type Tone = 'red' | 'amber' | 'violet' | 'blue' | 'grey';
export interface Need {
  key: string;
  tone: Tone;
  icon: 'sync' | 'shield' | 'ask' | 'eye' | 'image';
  title: string;
  text: string;
  /** Command to copy, or a ticket to open. */
  command?: string;
  open?: string;
  actionLabel?: string;
}

const list = (ids: string[], max = 4) => (ids.length > max ? `${ids.slice(0, max).join(', ')} and ${ids.length - max} more` : ids.join(', '));
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function deriveNeeds(rows: Row[]): Need[] {
  const live = rows.filter((r) => r.stage !== 'DONE' && r.stage !== 'CLOSED');
  const needs: Need[] = [];
  for (const r of live.filter((x) => x.jiraStale || x.siblingStale)) {
    needs.push({
      key: `sync-${r.id}`,
      tone: 'red',
      icon: 'sync',
      title: `${r.id} ${r.jiraStale ? 'changed in Jira' : 'has a changed sibling contract'} after it was refined`,
      text: 'Work on this ticket stops until it is synced.',
      command: `/sync-ticket ${r.id}`,
    });
  }
  const dev = live.filter((x) => x.devopsAsk);
  if (dev.length) {
    needs.push({
      key: 'devops',
      tone: 'amber',
      icon: 'shield',
      title: `${plural(dev.length, 'ticket')} need DevOps sign-off`,
      text: `${list(dev.map((x) => x.id))} touch DevOps-owned paths and have no approval recorded.`,
      open: dev[0].id,
      actionLabel: 'Review',
    });
  }
  const poTickets = live.filter((x) => x.po > 0);
  if (poTickets.length) {
    const n = poTickets.reduce((a, x) => a + x.po, 0);
    needs.push({
      key: 'po',
      tone: 'violet',
      icon: 'ask',
      title: `${plural(n, 'PO question')} open on ${plural(poTickets.length, 'ticket')}`,
      text: 'Copy-ready blocks are written. Product has not answered on Jira yet.',
      open: poTickets[0].id,
      actionLabel: 'Show tickets',
    });
  }
  for (const r of rows.filter((x) => x.stage === 'IN_REVIEW')) {
    needs.push({
      key: `review-${r.id}`,
      tone: 'blue',
      icon: 'eye',
      title: `${r.id} is in review`,
      text: `${r.title}. ${r.green} of ${r.total} criteria ready.`,
      command: `/senior-review ${r.id}`,
    });
  }
  const proto = live.filter((x) => x.protoStale);
  if (proto.length) {
    needs.push({
      key: 'proto',
      tone: 'grey',
      icon: 'image',
      title: `Prototype moved on ${plural(proto.length, 'story', 'stories')}`,
      text: 'A heads-up, not a stop. The next refine or sync re-runs the design pass.',
      open: proto[0].id,
      actionLabel: 'See stories',
    });
  }
  return needs;
}

export function pipelineCounts(rows: Row[]) {
  const counts = Object.fromEntries(PIPELINE.map((s) => [s, 0])) as Record<Stage, number>;
  let closed = 0;
  for (const r of rows) {
    if (r.stage === 'CLOSED') closed += 1;
    else counts[r.stage] += 1;
  }
  return { counts, closed, max: Math.max(1, ...PIPELINE.map((s) => counts[s])) };
}

export function readyToBuild(rows: Row[]) {
  const big = Number.MAX_SAFE_INTEGER;
  return rows
    .filter((r) => r.stage === 'READY_TO_IMPLEMENT')
    .sort((a, b) => (a.order ?? big) - (b.order ?? big) || a.id.localeCompare(b.id, undefined, { numeric: true }));
}

export interface WaveGroup {
  name: string;
  label: string;
  rows: Row[];
}
export interface EpicSummary {
  id: string;
  title: string;
  rows: Row[];
  waves: WaveGroup[];
  counts: Record<Stage, number>;
}

/** Splits "Wave 2: Request route" into the short label "Wave 2" and the rest. */
function waveLabel(phase: string) {
  const m = /^(Wave\s*\d+)\s*[:\-·]?\s*(.*)$/i.exec(phase);
  return m ? m[1] : phase || 'Unphased';
}

export function deriveEpics(ov: RawOverview, rows: Row[]): EpicSummary[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out: EpicSummary[] = [];
  for (const h of Object.values(ov.epicHierarchies || {})) {
    const kids = (h.children || [])
      .map((c) => byId.get(c.ticketId))
      .filter((r): r is Row => Boolean(r) && r!.type !== 'EPIC');
    if (kids.length < 2) continue;
    const groups = new Map<string, WaveGroup>();
    for (const r of kids) {
      const name = r.phase || 'Unphased';
      if (!groups.has(name)) groups.set(name, { name, label: waveLabel(name), rows: [] });
      groups.get(name)!.rows.push(r);
    }
    const waves = [...groups.values()].map((g) => ({
      ...g,
      rows: g.rows.sort((a, b) => (a.order ?? 999) - (b.order ?? 999) || a.id.localeCompare(b.id, undefined, { numeric: true })),
    }));
    waves.sort((a, b) => Math.min(...a.rows.map((r) => r.order ?? 999)) - Math.min(...b.rows.map((r) => r.order ?? 999)));
    const counts = Object.fromEntries(PIPELINE.map((s) => [s, 0])) as Record<Stage, number>;
    for (const r of kids) if (r.stage !== 'CLOSED') counts[r.stage] += 1;
    out.push({ id: h.epicId, title: byId.get(h.epicId)?.title || h.title || h.epicId, rows: kids, waves, counts });
  }
  // Epic with the most unfinished work first.
  const open = (e: EpicSummary) => e.rows.filter((r) => r.stage !== 'DONE' && r.stage !== 'CLOSED').length;
  return out.sort((a, b) => open(b) - open(a) || b.rows.length - a.rows.length);
}

/** The ticket touched most recently that is not finished: the best "where you left off" guess from manifests. */
export function leftOff(rows: Row[]): Row | null {
  const live = rows.filter((r) => r.stage !== 'DONE' && r.stage !== 'CLOSED' && r.updated);
  live.sort((a, b) => b.updated.localeCompare(a.updated) || (b.order ?? 0) - (a.order ?? 0));
  return live[0] || null;
}

export function ago(iso?: string | null, now = Date.now()) {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

/** Agents worth showing: real runs first, newest first; the idle fallback liaison only when nothing else exists. */
export function recentAgents(state: RawAgentState | undefined, max = 5): RawAgent[] {
  const all = state?.agents || [];
  const real = all.filter((a) => !a.primary);
  const pick = (real.length ? real : all).slice();
  pick.sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
  return pick.slice(0, max);
}

export function agentTone(a: RawAgent): string {
  if (a.activityState === 'error' || a.runStatus === 'failed') return 'var(--red)';
  if (a.runStatus === 'running' || (a.activityState && a.activityState !== 'idle')) return 'var(--green)';
  if (a.runStatus === 'done') return 'var(--blue)';
  return 'var(--grey)';
}
