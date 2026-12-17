/**
 * Pure model for the Tickets view (Lane C). Ported from dashboard/public/app.js (stage labels, readiness flags,
 * filters, epic/wave grouping, row state). No DOM access here.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Json = Record<string, any>;

export const STAGE_LABELS: Record<string, string> = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on PO',
  READY_FOR_TECH_SPEC: 'Ready for Tech Spec',
  READY_TO_IMPLEMENT: 'Ready to Implement',
  IN_REVIEW: 'In Review',
  DONE: 'Done',
  CLOSED: 'Closed (no change)',
};
export const STAGE_FILTER_LABELS: Record<string, string> = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on product owner',
  READY_FOR_TECH_SPEC: 'Ready for Tech Spec',
  READY_TO_IMPLEMENT: 'Ready to implement',
  IN_REVIEW: 'In review',
  DONE: 'Done',
  CLOSED: 'Closed in Jira (no change)',
};
export const STAGE_SHORT_LABELS: Record<string, string> = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on PO',
  READY_FOR_TECH_SPEC: 'Tech Spec',
  READY_TO_IMPLEMENT: 'Ready to Build',
  IN_REVIEW: 'In Review',
  DONE: 'Done',
};
/** The stepper's six steps. CLOSED is not a step. */
export const STEPPER_STAGES = ['REFINING', 'BLOCKED_ON_PO', 'READY_FOR_TECH_SPEC', 'READY_TO_IMPLEMENT', 'IN_REVIEW', 'DONE'];
export const STAGE_ORDER = [...STEPPER_STAGES, 'CLOSED'];
export const STAGE_COLOR: Record<string, string> = {
  REFINING: 'var(--amber)',
  BLOCKED_ON_PO: 'var(--red)',
  READY_FOR_TECH_SPEC: 'var(--blue)',
  READY_TO_IMPLEMENT: 'var(--green)',
  IN_REVIEW: 'var(--violet)',
  DONE: 'var(--grey)',
  CLOSED: 'var(--grey)',
};
export const TYPE_LABELS: Record<string, string> = { STORY: 'Story', BUG: 'Bug', EPIC: 'Epic', TASK: 'Task' };
export const READINESS_LABELS: Record<string, string> = { BLOCKED: 'Blocked', PO: 'Open questions', READY: 'Ready' };
export const TIER_LABELS: Record<string, string> = { S: 'Tier S: Concise', M: 'Tier M: Standard', L: 'Tier L: Deep Slice' };
export const REPOS = ['brompton-vsf', 'brompton-cornerstone', 'brompton-integrations'];

export type ArtifactKey =
  | 'brief'
  | 'poQuestions'
  | 'jiraTechAnalysis'
  | 'agentTechSpec'
  | 'implementationPlan'
  | 'prAndQaHandover'
  | 'reviewFindings';
export const ARTIFACT_FILENAMES: Record<ArtifactKey, string> = {
  brief: 'brief.md',
  poQuestions: 'po-questions.md',
  jiraTechAnalysis: 'jira-tech-analysis.md',
  agentTechSpec: 'agent-tech-spec.md',
  implementationPlan: 'implementation-plan.json',
  prAndQaHandover: 'pr-and-qa-handover.md',
  reviewFindings: 'review-findings.md',
};
export type SubTab = 'overview' | 'po' | 'techspec' | 'prqa' | 'review';
export const TAB_TO_ARTIFACT: Record<SubTab, ArtifactKey> = {
  overview: 'brief',
  po: 'poQuestions',
  techspec: 'jiraTechAnalysis',
  prqa: 'prAndQaHandover',
  review: 'reviewFindings',
};
export type TechMode = 'blueprint' | 'jira' | 'agent';
export const TECH_MODE_KEY: Record<TechMode, ArtifactKey> = {
  blueprint: 'implementationPlan',
  jira: 'jiraTechAnalysis',
  agent: 'agentTechSpec',
};

export const stageLabel = (s?: string | null) => (s ? STAGE_LABELS[s] || s : '');
export const typeLabel = (t?: string | null) => TYPE_LABELS[t || ''] || t || 'Story';

/* ------------------------------------------------------------------ rows */

export interface Row {
  id: string;
  title: string;
  type: string;
  stage: string | null;
  epicId: string | null;
  repos: string[];
  po: number;
  green: number;
  red: number;
  /** RED | GREEN | UNKNOWN, same rule as app.js */
  statusColor: string;
  sp: number | null;
  tier: string | null;
  order: number | null;
  wave: string | null;
  scaffolded: boolean;
  devopsStatus: string | null;
  devopsPaths: string[];
  devopsProvisional: boolean;
  jiraStale: boolean;
  siblingStale: boolean;
  checklist: { total: number; verified: number } | null;
  /** Raw roadmap child, kept for the unscaffolded preview and scaffolding. */
  child?: Json;
}

export interface Overview {
  tickets: Json[];
  epicHierarchies: Record<string, Json>;
  agentState?: Json;
  [k: string]: unknown;
}

function colorOf(red: number, green: number): string {
  return red > 0 ? 'RED' : green > 0 ? 'GREEN' : 'UNKNOWN';
}

export function rowFromTicket(t: Json): Row {
  const m: Json = t.manifest || {};
  const reqs = m.requirementsSummary || {};
  const red = Number(reqs.red || 0);
  const green = Number(reqs.green || 0);
  const cl = t.manualChecklistSummary;
  return {
    id: m.ticketId,
    title: m.title || '',
    type: m.ticketType || 'STORY',
    stage: m.workflowStage || null,
    epicId: m.ticketType === 'EPIC' ? m.ticketId : m.parentEpicId || null,
    repos: m.targetRepositories || [],
    po: Number(m.openPoQuestionsCount || 0),
    green,
    red,
    statusColor: colorOf(red, green),
    sp: typeof m.devStoryPoints?.total === 'number' ? m.devStoryPoints.total : null,
    tier: m.devStoryPoints?.tier || null,
    order: m.implementationOrder ?? null,
    wave: m.implementationPhase || null,
    scaffolded: true,
    devopsStatus: m.devopsStatus || null,
    devopsPaths: (m.devops?.paths || []).map((p: Json) => `${p.repo}/${p.path} (${p.level})`),
    devopsProvisional: m.devopsMapProvisional === true,
    jiraStale: m.jiraSync?.stale === true,
    siblingStale: m.siblingSync?.stale === true,
    checklist: cl && cl.total ? { total: cl.total, verified: cl.verified } : null,
  };
}

export function rowFromChild(c: Json, epicId: string): Row {
  const color = c.statusColor || 'UNKNOWN';
  return {
    id: c.ticketId,
    title: c.title || '',
    type: c.ticketType || 'STORY',
    stage: c.workflowStage || null,
    epicId,
    repos: [],
    po: Number(c.openPoQuestionsCount || 0),
    green: color === 'GREEN' ? 1 : 0,
    red: color === 'RED' ? 1 : 0,
    statusColor: color,
    sp: typeof c.devStoryPoints?.total === 'number' ? c.devStoryPoints.total : null,
    tier: c.devStoryPoints?.tier || null,
    order: c.implementationOrder ?? null,
    wave: c.implementationPhase || null,
    scaffolded: c.scaffolded !== false,
    devopsStatus: null,
    devopsPaths: [],
    devopsProvisional: false,
    jiraStale: false,
    siblingStale: false,
    checklist: null,
    child: c,
  };
}

export function readinessFlags(r: Row) {
  return {
    blocked: r.statusColor === 'RED' || r.stage === 'BLOCKED_ON_PO',
    hasPo: r.po > 0,
    ready: r.statusColor === 'GREEN' || r.stage === 'READY_TO_IMPLEMENT' || r.stage === 'DONE',
  };
}

export type RowState = 'done' | 'closed' | 'blocked' | 'progress' | 'ready' | 'todo' | 'draft';
export const ROW_STATE_LABELS: Record<RowState, string> = {
  done: 'Done',
  closed: 'Closed in Jira',
  blocked: 'Blocked',
  progress: 'In review',
  ready: 'Ready',
  todo: 'In refinement',
  draft: 'Not scaffolded',
};
export const ROW_STATE_COLOR: Record<RowState, string> = {
  done: 'var(--grey)',
  closed: 'var(--grey)',
  blocked: 'var(--red)',
  progress: 'var(--violet)',
  ready: 'var(--green)',
  todo: 'var(--amber)',
  draft: 'var(--grey)',
};
export function rowState(r: Row): RowState {
  if (r.stage === 'DONE') return 'done';
  if (r.stage === 'CLOSED') return 'closed';
  if (r.statusColor === 'RED' || r.stage === 'BLOCKED_ON_PO' || r.red > 0) return 'blocked';
  if (r.stage === 'IN_REVIEW') return 'progress';
  if (r.stage === 'READY_TO_IMPLEMENT') return 'ready';
  if (!r.scaffolded) return r.statusColor === 'GREEN' ? 'ready' : 'draft';
  if (r.statusColor === 'GREEN' && !r.stage) return 'ready';
  return 'todo';
}

/** Every row the list can show: scaffolded tickets plus roadmap children without a workspace yet. */
export function allRows(o: Overview | null): Row[] {
  if (!o) return [];
  const rows = (o.tickets || []).map(rowFromTicket);
  const known = new Set(rows.map((r) => r.id));
  for (const h of Object.values(o.epicHierarchies || {})) {
    for (const c of h.children || []) {
      if (c.scaffolded === false && !known.has(c.ticketId)) {
        known.add(c.ticketId);
        rows.push(rowFromChild(c, h.epicId));
      }
    }
  }
  return rows;
}

/* ------------------------------------------------------------------ filters */

export interface Filters {
  q: string;
  /** empty = every status; else BLOCKED | PO | READY, matched as a union (the shell's ?seg=) */
  readiness: string[];
  types: string[];
  stage: string; // 'ALL' or a stage
  repo: string; // 'ALL' or a repo
  epic: string; // 'ALL' | 'NONE' | epic id
  scope: 'all' | 'scaffolded';
  wave: boolean; // group epic children by wave
}
export const DEFAULT_FILTERS: Filters = { q: '', readiness: [], types: [], stage: 'ALL', repo: 'ALL', epic: 'ALL', scope: 'all', wave: true };

export function hasActiveFilters(f: Filters) {
  return (
    f.stage !== 'ALL' || f.types.length > 0 || f.repo !== 'ALL' || f.epic !== 'ALL' || f.readiness.length > 0 || f.scope === 'scaffolded' || !!f.q.trim()
  );
}

export function matchesReadiness(r: Row, f: Filters) {
  if (!f.readiness.length) return true;
  const fl = readinessFlags(r);
  return f.readiness.some((k) => (k === 'BLOCKED' ? fl.blocked : k === 'PO' ? fl.hasPo : k === 'READY' ? fl.ready && !fl.blocked : false));
}

export function rowMatches(r: Row, f: Filters): boolean {
  if (!matchesReadiness(r, f)) return false;
  if (f.scope === 'scaffolded' && !r.scaffolded && r.type !== 'EPIC') return false;
  if (f.types.length && !f.types.includes(r.type)) return false;
  // Unscaffolded roadmap children have no manifest yet, so stage and repo only filter scaffolded rows.
  if (f.stage !== 'ALL' && r.scaffolded && r.stage !== f.stage) return false;
  if (f.stage !== 'ALL' && !r.scaffolded && r.stage !== f.stage) return false;
  if (f.repo !== 'ALL' && r.scaffolded && !r.repos.includes(f.repo)) return false;
  if (f.epic === 'NONE') {
    if (r.epicId || r.type === 'EPIC') return false;
  } else if (f.epic !== 'ALL') {
    if (r.type === 'EPIC' ? r.id !== f.epic : r.epicId !== f.epic) return false;
  }
  const q = f.q.trim().toLowerCase();
  if (q) {
    const hay = [r.id, r.title, r.epicId || '', r.type, typeLabel(r.type), r.wave || ''].join(' ').toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

export function readinessCounts(rows: Row[]) {
  const c = { ALL: 0, READY: 0, BLOCKED: 0, PO: 0 };
  for (const r of rows) {
    if (r.type === 'EPIC') continue;
    const fl = readinessFlags(r);
    c.ALL += 1;
    if (fl.blocked) c.BLOCKED += 1;
    else if (fl.ready) c.READY += 1;
    if (fl.hasPo) c.PO += 1;
  }
  return c;
}

export function filterSummary(f: Filters, shown: number): string {
  const parts = [
    ...f.types.map((t) => TYPE_LABELS[t]),
    ...f.readiness.map((k) => READINESS_LABELS[k]),
    STAGE_FILTER_LABELS[f.stage],
    f.repo !== 'ALL' ? f.repo : '',
    f.epic === 'NONE' ? 'Standalone' : f.epic !== 'ALL' ? f.epic : '',
    f.scope === 'scaffolded' ? 'Scaffolded' : '',
    f.q.trim(),
  ].filter(Boolean);
  return parts.length ? `${parts.join(' · ')} · ${shown} shown` : `${shown} ${shown === 1 ? 'ticket' : 'tickets'}`;
}

/* ------------------------------------------------------------------ grouping: epic > wave > ticket */

const listRank = (r: Row) => {
  if (r.statusColor === 'RED' || r.stage === 'BLOCKED_ON_PO') return 0;
  if (r.stage === 'CLOSED') return 3;
  if (r.stage === 'DONE') return 2;
  return 1;
};
/** Stable: blocked first, done and closed last; otherwise the roadmap order. */
export function sortRows(rows: Row[]): Row[] {
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => listRank(a.r) - listRank(b.r) || (a.r.order ?? 999) - (b.r.order ?? 999) || a.i - b.i)
    .map((x) => x.r);
}

export interface StageCount {
  stage: string;
  n: number;
}
export interface WaveGroup {
  key: string;
  name: string;
  /** Wave number for the rail: "Wave 2: …" gives 2, otherwise its position; null for Unphased. */
  n: number | null;
  /** The name without its "Wave N:" prefix. */
  label: string;
  /** all rows in the wave, ignoring filters (for counts) */
  all: Row[];
  rows: Row[];
}
export interface TicketGroup {
  key: string;
  epicId: string | null;
  /** epic = one Jira epic; security | workspace | website = tickets with no epic, grouped by kind */
  kind: 'epic' | TicketKind;
  title: string;
  epicRow: Row | null;
  /** all non-epic rows, ignoring filters (for counts and progress) */
  all: Row[];
  shown: Row[];
  waves: WaveGroup[];
  /** shown rows when the group has no waves or wave grouping is off */
  flat: Row[];
}

export type TicketKind = 'security' | 'workspace' | 'website';
export const KIND_TITLES: Record<TicketKind, string> = {
  security: 'Security',
  workspace: 'Dashboard and workflow',
  website: 'Website and platform',
};
/** Tickets with no epic: security tickets, workspace tickets (DASH-, QA-), and the rest. */
export function ticketKind(r: Pick<Row, 'id' | 'type'>): TicketKind {
  if (r.type === 'SECURITY' || /^SEC-/i.test(r.id)) return 'security';
  if (/^(DASH|QA)-/i.test(r.id)) return 'workspace';
  return 'website';
}

/** The list title: drops the "[Security] - [repo]" prefix the type and repo already say. */
export function listTitle(title: string): string {
  return title.replace(/^\s*\[Security\]\s*-\s*\[[^\]]*\]\s*/i, '').trim();
}

/** "Wave 2: Core Request Route" -> { n: 2, label: "Core Request Route" }; other names keep their position. */
export function waveParts(name: string, position: number): { n: number | null; label: string } {
  if (name === 'Unphased') return { n: null, label: 'Unphased' };
  const m = name.match(/^\s*wave\s*(\d+)\s*[:.\-–—]?\s*(.*)$/i);
  if (m) return { n: Number(m[1]), label: m[2] || name };
  return { n: position, label: name };
}

export type SignalTone = 'red' | 'amber' | 'violet';
/** The one warning a row shows: Jira changed, then a sibling contract changed, then open PO questions. */
export function rowSignal(r: Pick<Row, 'jiraStale' | 'siblingStale' | 'po'>): { text: string; tone: SignalTone; why: string } | null {
  if (r.jiraStale) return { text: 'Jira changed', tone: 'red', why: 'Jira changed after refinement. Run /sync-ticket.' };
  if (r.siblingStale) return { text: 'Contract', tone: 'amber', why: "A sibling story's contract changed. Run /sync-ticket." };
  if (r.po > 0) return { text: `${r.po} PO`, tone: 'violet', why: `${r.po} open product owner ${r.po === 1 ? 'question' : 'questions'}` };
  return null;
}

export type PipState = 'past' | 'now' | 'next';
/** Six pips, one per stepper stage. DONE fills them all; CLOSED and no stage leave them all empty. */
export function stagePips(stage: string | null): PipState[] {
  const at = STEPPER_STAGES.indexOf(stage || '');
  return STEPPER_STAGES.map((_, i) => {
    if (stage === 'DONE') return 'past';
    if (at < 0) return 'next';
    return i < at ? 'past' : i === at ? 'now' : 'next';
  });
}

export const isFinished = (r: Pick<Row, 'stage'>) => r.stage === 'DONE' || r.stage === 'CLOSED';

export function stageCounts(rows: Row[]): StageCount[] {
  return STAGE_ORDER.map((stage) => ({ stage, n: rows.filter((r) => (r.stage || 'REFINING') === stage).length })).filter((c) => c.n > 0);
}

export function buildGroups(o: Overview | null, f: Filters): { groups: TicketGroup[]; visible: number } {
  if (!o) return { groups: [], visible: 0 };
  const rows = allRows(o);
  const hierarchies = o.epicHierarchies || {};
  const byEpic = new Map<string, Row[]>();
  const epicRows = new Map<string, Row>();
  const standalone: Row[] = [];
  for (const r of rows) {
    if (r.type === 'EPIC') {
      epicRows.set(r.id, r);
      continue;
    }
    if (r.epicId) {
      if (!byEpic.has(r.epicId)) byEpic.set(r.epicId, []);
      byEpic.get(r.epicId)!.push(r);
    } else standalone.push(r);
  }
  const epicIds = new Set<string>([...Object.keys(hierarchies), ...epicRows.keys(), ...byEpic.keys()]);
  const groups: TicketGroup[] = [];
  let visible = 0;

  const makeGroup = (
    key: string,
    epicId: string | null,
    kind: TicketGroup['kind'],
    title: string,
    epicRow: Row | null,
    kids: Row[],
  ): TicketGroup | null => {
    const shown = kids.filter((r) => rowMatches(r, f));
    const epicShown = epicRow && rowMatches(epicRow, f) ? epicRow : null;
    if (!shown.length && !epicShown) return null;
    const waveNames: string[] = [];
    for (const r of kids) if (r.wave && !waveNames.includes(r.wave)) waveNames.push(r.wave);
    const useWaves = f.wave && waveNames.length > 1;
    // Inside a wave the rail reads in implementation order, so rows keep the roadmap order.
    const byOrder = (rs: Row[]) => rs.map((r, i) => ({ r, i })).sort((a, b) => (a.r.order ?? 999) - (b.r.order ?? 999) || a.i - b.i).map((x) => x.r);
    const waves: WaveGroup[] = useWaves
      ? [...waveNames, ...(kids.some((r) => !r.wave) ? ['Unphased'] : [])]
          .map((name, i) => {
            const all = kids.filter((r) => (r.wave || 'Unphased') === name);
            return { key: `${key}::${name}`, name, ...waveParts(name, i + 1), all, rows: byOrder(shown.filter((r) => (r.wave || 'Unphased') === name)) };
          })
          .sort((a, b) => (a.n ?? 999) - (b.n ?? 999))
          .filter((w) => w.rows.length)
      : [];
    visible += shown.length + (epicShown ? 1 : 0);
    return { key, epicId, kind, title, epicRow: epicShown, all: kids, shown, waves, flat: useWaves ? [] : sortRows(shown) };
  };

  // Epics with open work first, most open stories first; finished epics last; then by ID.
  const openIn = (id: string) => (byEpic.get(id) || []).filter((r) => r.stage !== 'DONE' && r.stage !== 'CLOSED').length;
  [...epicIds]
    .sort((a, b) => openIn(b) - openIn(a) || a.localeCompare(b, undefined, { numeric: true }))
    .forEach((id) => {
      const g = makeGroup(id, id, 'epic', hierarchies[id]?.title || epicRows.get(id)?.title || '', epicRows.get(id) || null, byEpic.get(id) || []);
      if (g) groups.push(g);
    });
  (Object.keys(KIND_TITLES) as TicketKind[]).forEach((kind) => {
    const g = makeGroup(`__kind:${kind}`, null, kind, KIND_TITLES[kind], null, standalone.filter((r) => ticketKind(r) === kind));
    if (g) groups.push(g);
  });
  return { groups, visible };
}

/* ------------------------------------------------------------------ misc helpers */

export function parseDate(v: unknown): Date | null {
  if (!v) return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}
export function shortDate(v: unknown): string {
  const d = parseDate(v);
  return d ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
}
export function dateTime(v: unknown): string {
  const d = parseDate(v);
  return d ? d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
}
export function timeAgo(v: unknown): string {
  const d = parseDate(v);
  if (!d) return '';
  const s = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
export function stripMd(text = ''): string {
  return String(text)
    .replace(/\*\*|__|`/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .trim();
}
/** "BS-3429 (5.5 SP — scope)" -> parts */
export function parseReference(raw: unknown) {
  const text = String(raw || '');
  const m = text.match(/^\s*(BS-\d+)\s*\(\s*(\d+(?:\.\d+)?)\s*SP\s*[—–-]\s*(.+?)\)\s*$/i);
  if (!m) {
    const id = text.match(/BS-\d+/i)?.[0]?.toUpperCase() || '';
    return { raw: text, id, sp: null as number | null, scope: id ? text.replace(id, '').replace(/^[\s:—–-]+/, '') : text };
  }
  return { raw: text, id: m[1].toUpperCase(), sp: Number(m[2]), scope: m[3] };
}

/** Skill id for a slash command such as "/refine-story BS-1" -> "refine-story". */
export const skillIdOf = (cmd: string) => cmd.trim().replace(/^\//, '').split(/\s+/)[0];
/** Skills whose bot run may edit product code and need the ship authorisation grant. */
export const SHIP_SKILLS = new Set(['implement-ticket']);

export const DEVOPS_CHIP: Record<string, { tone: 'red' | 'amber' | 'default' | 'green'; text: string; why: string }> = {
  ask: { tone: 'red', text: 'DevOps: ask', why: 'DevOps owns a file this ticket changes and has not approved it yet.' },
  tell: { tone: 'amber', text: 'DevOps: shared', why: 'This ticket changes a file DevOps shares; tell them, then record devops.askedOn.' },
  told: { tone: 'default', text: 'DevOps: told', why: 'DevOps has been told about the shared files this ticket changes.' },
  approved: { tone: 'green', text: 'DevOps: approved', why: 'DevOps approved the owned files this ticket changes.' },
};

export function nextActionTone(m: Json): 'red' | 'amber' | 'blue' {
  if (m.jiraSync?.lastError && m.jiraSync?.stale !== true) return 'red';
  if (m.jiraSync?.stale === true || m.siblingSync?.stale === true || m.workflowStage === 'BLOCKED_ON_PO') return 'amber';
  if (m.devopsStatus === 'ask') return 'amber';
  if (m.workflowStage === 'IN_REVIEW' && m.seniorReview?.verdict === 'BLOCKED') return 'amber';
  return 'blue';
}
