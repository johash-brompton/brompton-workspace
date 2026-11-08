// Galaxy Workflow map, phase W3: ticket comets. Pure helpers (no Three.js), so node --test can load them.
// A comet is one .scratch/work/<ID>/manifest.json from GET /api/galaxy/workflow/tickets. It sits at the
// stage its workflowStage maps to. Picking it shows the files its folder proves, which skill step writes
// each one (read from the map's own cited `writes` lines), and the dashboard's next command.
// Which checklist steps a run finished is not recorded anywhere yet; that waits on the Run Ledger (W4).

/** Manifest workflowStage -> workflow map stage. */
export const COMET_STAGE = {
  REFINING: 'refine',
  BLOCKED_ON_PO: 'refine',
  READY_FOR_TECH_SPEC: 'design',
  READY_TO_IMPLEMENT: 'build',
  IN_REVIEW: 'review',
  DONE: 'compound',
  CLOSED: 'compound',
};

export const COMET_COLORS = { blocked: '#ffb547', ahead: '#c9a8ff', finished: '#f59ad0' };

/** The map stage a ticket sits at, or null for a stage this map does not know. */
export const cometStage = (t) => COMET_STAGE[t.workflowStage] || null;

/** Closed in Jira with no change. */
export const isClosed = (t) => t.workflowStage === 'CLOSED';

/** DONE and stowed (or shipped) tickets, and closed ones, fade to dust past Compound, so the map stays on live work. */
export const isFinished = (t) => isClosed(t) || (t.workflowStage === 'DONE' && (t.wikiStowed || t.shipped));

/** Waiting on the Product Owner. */
export const isBlocked = (t) => t.workflowStage === 'BLOCKED_ON_PO';

/** Phases of a phased ticket that are not built yet (status not BUILT..., DONE, SHIPPED or MERGED). */
export const phasesLeft = (t) => (t.phases || []).filter((p) => !/^(BUILT|DONE|SHIPPED|MERGED)/i.test(p.status || ''));

/**
 * Who writes each artifact, from the map's derived `writes` lines (edge.artifact is the file name the
 * cited line names). Returns Map file -> [{ stage, skill, step, label }], one entry per skill.
 */
export function artifactWriters(galaxy) {
  const out = new Map();
  for (const e of galaxy.edges || []) {
    if (e.kind !== 'writes' || !e.artifact || e.to !== 'artifacts') continue;
    if (!out.has(e.artifact)) out.set(e.artifact, []);
    out.get(e.artifact).push({ stage: e.from, skill: e.fromDomain, step: e.fromFile, label: e.label });
  }
  return out;
}

// What a ticket folder can prove, in journey order. `proof` marks the main output of a stage: when it
// exists while the manifest still says that stage (or an earlier one), the stage was probably never
// moved on. jira-tech-analysis.md and implementation-plan.json are written alongside the spec, so they
// prove nothing the spec does not.
const EVIDENCE = [
  { key: 'brief.md', file: 'brief.md', stage: 'refine' },
  { key: 'po-questions.md', file: 'po-questions.md', stage: 'refine' },
  { key: 'jira-tech-analysis.md', file: 'jira-tech-analysis.md', stage: 'design' },
  { key: 'agent-tech-spec.md', file: 'agent-tech-spec.md', stage: 'design', proof: true },
  { key: 'implementation-plan.json', file: 'implementation-plan.json', stage: 'design', writer: '/technical-analysis' },
  { key: 'pr-and-qa-handover.md', file: 'pr-and-qa-handover.md', stage: 'build', proof: true },
  { key: 'review-findings.md', file: 'review-findings.md', stage: 'review' },
  { key: 'review', label: 'Senior review verdict', stage: 'review', proof: true, writer: '/senior-review', has: (t) => Boolean(t.reviewVerdict), note: (t) => t.reviewVerdict },
  { key: 'stowed', label: 'Stowed in the wiki', stage: 'compound', writer: '/stow-knowledge', has: (t) => t.wikiStowed },
];

/** Each evidence row for a ticket: { key, label, stage, present, writers, writer, note }. */
export function cometEvidence(t, writers = new Map()) {
  const files = new Set(t.files || []);
  return EVIDENCE.map((e) => ({
    key: e.key,
    label: e.label || e.file,
    stage: e.stage,
    proof: Boolean(e.proof),
    present: e.has ? Boolean(e.has(t)) : files.has(e.file),
    writers: e.file ? writers.get(e.file) || [] : [],
    writer: e.writer || null,
    note: e.note ? e.note(t) : null,
  }));
}

/**
 * The folder is ahead of the manifest stage: it holds the main output of the ticket's own stage or a
 * later one. Returns { stage, keys } or null. Allowed cases are not flagged: a blocked ticket may carry
 * a Working Fallback spec, a ticket left IN_REVIEW with a BLOCKED verdict is waiting for its fix pass,
 * and a phased ticket's build and review evidence belongs to a finished phase while another is unbuilt.
 */
export function aheadOf(t, stageOrder, writers) {
  const at = stageOrder.indexOf(cometStage(t));
  if (at < 0 || isFinished(t)) return null;
  let top = -1;
  const keys = [];
  for (const e of cometEvidence(t, writers)) {
    if (!e.proof || !e.present) continue;
    if (isBlocked(t) && t.workingFallback && e.stage === 'design') continue;
    if (e.key === 'review' && t.reviewVerdict === 'BLOCKED') continue;
    // A handover and a review from an earlier phase do not finish a ticket with phases still to build.
    if (phasesLeft(t).length && (e.stage === 'build' || e.stage === 'review')) continue;
    const s = stageOrder.indexOf(e.stage);
    if (s >= at) {
      top = Math.max(top, s);
      keys.push(e.label);
    }
  }
  return top >= 0 ? { stage: stageOrder[top], keys } : null;
}

/** Live comets grouped by stage, in id order, plus the finished dust. */
export function groupComets(tickets) {
  const byStage = new Map();
  const finished = [];
  const unplaced = [];
  for (const t of tickets) {
    if (isFinished(t)) finished.push(t);
    else if (cometStage(t)) {
      const s = cometStage(t);
      if (!byStage.has(s)) byStage.set(s, []);
      byStage.get(s).push(t);
    } else unplaced.push(t);
  }
  return { byStage, finished, unplaced };
}

/**
 * Comet positions in the map's ground plane (x, z), as a grid under each stage's caption, so the
 * overview's top-down camera reads them as a cluster belonging to that stage.
 * `stages` is [{ id, x }]. Returns Map id -> { x, z, stage }.
 */
export const COMET_GRID = { top: 292, gap: 36, cols: 7 };
export function cometLayout(tickets, stages, grid = COMET_GRID) {
  const { byStage, finished } = groupComets(tickets);
  const out = new Map();
  for (const s of stages) {
    const list = byStage.get(s.id) || [];
    const cols = Math.min(grid.cols, list.length);
    list.forEach((t, i) => {
      const row = Math.floor(i / grid.cols);
      const inRow = Math.min(grid.cols, list.length - row * grid.cols);
      const col = i % grid.cols;
      out.set(t.id, { x: s.x + (col - (inRow - 1) / 2) * grid.gap, z: grid.top + row * grid.gap, stage: s.id, cols });
    });
  }
  // Finished tickets trail off to the right of the last stage, two to a column.
  const last = stages[stages.length - 1];
  if (last) {
    finished.forEach((t, i) => {
      out.set(t.id, { x: last.x + 160 + Math.floor(i / 2) * 18, z: grid.top - 40 + (i % 2) * 18, stage: last.id, dust: true });
    });
  }
  return out;
}

/** Jump-to search over comets by id or title. */
export function searchComets(tickets, query, limit = 5) {
  const q = String(query || '').trim().toLowerCase();
  if (q.length < 2) return [];
  return tickets.filter((t) => t.id.toLowerCase().includes(q) || t.title.toLowerCase().includes(q)).slice(0, limit);
}

/** Every stage and part the comet's evidence touches, for dimming the rest of the map. */
export function cometRelated(t, stageOrder, writers) {
  const rel = new Set();
  const at = stageOrder.indexOf(cometStage(t));
  stageOrder.forEach((s, i) => { if (i <= at) rel.add(s); });
  rel.add('artifacts');
  for (const e of cometEvidence(t, writers)) {
    if (!e.present) continue;
    for (const w of e.writers) rel.add(w.skill).add(w.stage);
  }
  return rel;
}
