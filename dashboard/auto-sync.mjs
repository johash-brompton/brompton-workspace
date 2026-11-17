// Unattended Jira sync. It runs once when the dashboard starts (unless JIRA_AUTO_SYNC=off) and
// again whenever someone clicks Sync now in the notification bell. There is no timed schedule.
//
//   1. Probe   – one cheap Jira search (updated time only) finds tickets and epics that moved.
//   2. Confirm – the normal fingerprint read runs on those tickets (and on any ticket with no
//                baseline yet), so a status or assignee change does not count as a requirement change.
//   3. Plan    – tickets that need a sync are grouped by cross-story contract links. Groups share
//                no files and run in parallel; tickets inside a group run one at a time.
//   4. Sync    – a headless Claude Code lead agent launches one `ticket-syncer` subagent per ticket.
//   5. Ack     – one batched Jira read resets the baseline on every ticket the lead reports synced.
//
// Every agent in the run (probe, confirm read, lead, subagents) uses the same model and effort,
// JIRA_AUTO_SYNC_MODEL and JIRA_AUTO_SYNC_EFFORT (default claude-sonnet-5-5 at medium).
//
//   node dashboard/auto-sync.mjs plan   – prints the current sync plan (the lead calls this)
//   node dashboard/auto-sync.mjs run    – runs the whole flow now

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CLAUDE_DENIED_TOOLS,
  CLAUDE_READ_TOOLS,
  buildClaudeReadArgs,
  claudeAtlassianIsReady,
  resolveClaudeBinSync,
  runClaude,
  writeAtlassianMcpConfig,
} from './claude-cli.mjs';
import {
  acknowledgeLocal,
  acquireLock,
  canAcknowledgeLocally,
  listCheckableTicketIds,
  loadEnvConfig,
  releaseLock,
  runCheck,
  sameInstant,
} from './jira-sync.mjs';
import { writeSiblingSync } from '../scripts/check-contracts.mjs';
import { checkPrototypes } from '../scripts/check-prototype.mjs';
import { stripBom } from './ticket-artifacts.mjs';

const __filename = fileURLToPath(import.meta.url);
const DASHBOARD_DIR = path.dirname(__filename);
const WORKSPACE_ROOT = path.resolve(DASHBOARD_DIR, '..');
const PROMPTS_DIR = path.join(DASHBOARD_DIR, 'auto-sync');

function workDir() {
  return process.env.BROMPTON_TEST_SCRATCH_DIR || path.join(WORKSPACE_ROOT, '.scratch', 'work');
}
const statusFile = () => path.join(workDir(), '_auto-sync.json');

export const SEARCH_TOOL = 'mcp__atlassian__searchJiraIssuesUsingJql';
const PROBE_TOOLS = ['mcp__atlassian__getAccessibleAtlassianResources', SEARCH_TOOL];
const JIRA_READ_TOOLS = [...CLAUDE_READ_TOOLS, SEARCH_TOOL];
const SYNCER_TOOLS = ['Read', 'Edit', 'Write', 'Glob', 'Grep', 'Bash', ...JIRA_READ_TOOLS];
// The run reads Jira comments that anyone with Jira access can write, so the shell allowlist names
// each command /sync-ticket and the ticket-syncer use, never a folder. Claude Code reads `*` in a
// Bash rule as any characters, `/` and `..` included: `Bash(node scripts/*)` let
// `node scripts/../x.cjs` run (checked 2026-11-13, CLI 2.1.318, dontAsk). LEAD_DENIED closes `..`.
export const SYNC_SCRIPT_COMMANDS = [
  'node scripts/audit-po-questions.mjs *',
  'node scripts/audit-prose-tells.mjs *',
  'node scripts/audit-implementation-blueprint.mjs *',
  'node scripts/audit-jira-prose.mjs *',
  'node scripts/devops-ownership.mjs check *',
  'node scripts/check-contracts.mjs ack *',
  'node dashboard/jira-sync.mjs ack-local *',
];
const LEAD_ALLOWED = [
  'Read',
  'Edit',
  'Write',
  'Glob',
  'Grep',
  'Agent',
  'Task',
  ...SYNC_SCRIPT_COMMANDS.map((c) => `Bash(${c})`),
  // Repo Freshness Gate: fetch only the configured remotes.
  'Bash(git fetch --all --prune)',
  'Bash(git -C * fetch --all --prune)',
  'Bash(git log *)',
  'Bash(git show *)',
  'Bash(git rev-parse *)',
  'Bash(git -C * log *)',
  'Bash(git -C * show *)',
  'Bash(git -C * rev-parse *)',
  ...JIRA_READ_TOOLS,
];

// The full Jira check and ack take the shared lock and re-read Jira; inside a run they belong to the dashboard.
const LEAD_DENIED = [
  'Bash(node dashboard/jira-sync.mjs check*)',
  'Bash(node dashboard/jira-sync.mjs ack *)',
  'Bash(node scripts/check-contracts.mjs check*)',
  'Bash(node dashboard/auto-sync.mjs*)',
  // A `*` above would otherwise reach a file outside scripts/ or pass a path that climbs out.
  'Bash(node *..*)',
  // git options that run a program, load config, or write a file (`-C *` would otherwise absorb them).
  'Bash(git -c *)',
  'Bash(git * -c *)',
  'Bash(git *--config-env*)',
  'Bash(git *--upload-pack*)',
  'Bash(git *--exec-path*)',
  'Bash(git *--output*)',
];

// ---------------------------------------------------------------------------
// Manifests
// ---------------------------------------------------------------------------

function readManifests(ids) {
  const out = new Map();
  for (const id of ids) {
    try {
      out.set(id, JSON.parse(stripBom(fs.readFileSync(path.join(workDir(), id, 'manifest.json'), 'utf8'))));
    } catch {
      // folder without a readable manifest
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 1. Probe
// ---------------------------------------------------------------------------

/** Ticket keys plus their distinct parent epics, for the probe JQL. */
export function probeKeys(manifests) {
  const keys = new Set();
  for (const [id, m] of manifests) {
    keys.add(id);
    if (m.parentEpicId) keys.add(m.parentEpicId);
  }
  return [...keys].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export function buildProbePrompt(keys) {
  return fs.readFileSync(path.join(PROMPTS_DIR, 'probe.md'), 'utf8').replace('{{KEYS}}', keys.join(', '));
}

/** Pulls the last JSON object out of `claude -p --output-format json` stdout. */
export function parseAgentJson(stdout) {
  let text = String(stdout || '').trim();
  let cost = null;
  try {
    const envelope = JSON.parse(text);
    if (envelope && typeof envelope === 'object' && 'result' in envelope) {
      cost = typeof envelope.total_cost_usd === 'number' ? envelope.total_cost_usd : null;
      if (envelope.is_error) throw new Error(`agent reported an error: ${String(envelope.result).slice(0, 300)}`);
      text = typeof envelope.result === 'string' ? envelope.result.trim() : JSON.stringify(envelope.result);
    }
  } catch (err) {
    if (/agent reported/.test(err.message)) throw err;
  }
  // A model sometimes prints a corrected object after a first one; the last complete object wins.
  const objects = topLevelJsonObjects(text);
  if (!objects.length) throw new Error('agent reply had no JSON object');
  const data = objects[objects.length - 1];
  if (data.error) throw new Error(String(data.error));
  return { data, cost };
}

/** Every top-level {...} in the text that parses as JSON, in order. */
export function topLevelJsonObjects(text) {
  const found = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"' && depth > 0) inString = true;
    else if (ch === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0) {
        try {
          found.push(JSON.parse(text.slice(start, i + 1)));
        } catch {
          // prose in braces, not JSON
        }
      }
    }
  }
  return found;
}

/**
 * Tickets whose Jira `updated` time (or their epic's) differs from the stored baseline.
 * A ticket with no baseline goes to the confirm read, which creates one.
 */
export function changedFromProbe(manifests, updated) {
  const changed = [];
  const noBaseline = [];
  const unread = [];
  for (const [id, m] of manifests) {
    const base = m.jiraSync;
    if (!base?.issueUpdated) {
      noBaseline.push(id);
      continue;
    }
    if (!updated[id]) {
      unread.push(id);
      continue;
    }
    const epicLive = m.parentEpicId ? updated[m.parentEpicId] : null;
    const ticketMoved = !sameInstant(updated[id], base.issueUpdated);
    const epicMoved = Boolean(epicLive && base.parentEpicUpdated && !sameInstant(epicLive, base.parentEpicUpdated));
    if (ticketMoved || epicMoved) changed.push(id);
  }
  return { changed, noBaseline, unread };
}

export async function runProbe(cfg, run, keys) {
  if (process.env.BROMPTON_TEST_PROBE_JSON) {
    return { data: JSON.parse(await fsp.readFile(process.env.BROMPTON_TEST_PROBE_JSON, 'utf8')), cost: 0 };
  }
  const locked = await acquireLock();
  if (!locked) throw new Error('another Jira check is running');
  const mcp = writeAtlassianMcpConfig(WORKSPACE_ROOT);
  try {
    const args = buildClaudeReadArgs({
      model: run.model,
      effort: run.effort,
      mcpConfigPath: mcp.file,
      maxTurns: 6,
      tools: PROBE_TOOLS,
    });
    const { stdout } = await runClaude(cfg.claudeBin, args, {
      cwd: WORKSPACE_ROOT,
      input: buildProbePrompt(keys),
      timeoutMs: 3 * 60 * 1000,
      label: 'Auto-sync probe',
    });
    return parseAgentJson(stdout);
  } finally {
    mcp.cleanup();
    await releaseLock();
  }
}

// ---------------------------------------------------------------------------
// 3. Plan
// ---------------------------------------------------------------------------

function byId(a, b) {
  return a.localeCompare(b, undefined, { numeric: true });
}

/**
 * Groups ticket ids so two syncs that could write the same file never run at once.
 * A sync may edit its own folder and a contract row on a linked sibling, so tickets in one
 * connected component of the whole contract graph (provider ↔ consumer, through any ticket)
 * share a group. Inside a group, providers come before their consumers.
 */
export function buildSyncPlan(ids, contractState) {
  const parent = new Map();
  const find = (x) => {
    if (!parent.has(x)) parent.set(x, x);
    while (parent.get(x) !== x) {
      parent.set(x, parent.get(parent.get(x)));
      x = parent.get(x);
    }
    return x;
  };
  const union = (a, b) => parent.set(find(a), find(b));
  const edges = [];
  for (const [provider, entry] of contractState.state) {
    for (const { consumer } of entry.consumedBy) edges.push([provider, consumer]);
  }
  for (const [id, t] of contractState.tickets) {
    for (const c of Array.isArray(t.manifest?.consumes) ? t.manifest.consumes : []) {
      const providerId = String(c?.contract || '').split('#')[0];
      if (/^BS-\d+$/.test(providerId)) edges.push([providerId, id]);
    }
  }
  for (const [a, b] of edges) union(a, b);

  const wanted = new Set(ids);
  const components = new Map();
  for (const id of [...wanted].sort(byId)) {
    const root = find(id);
    if (!components.has(root)) components.set(root, []);
    components.get(root).push(id);
  }

  const groups = [];
  for (const members of components.values()) {
    const inGroup = new Set(members);
    const deps = new Map(members.map((m) => [m, new Set()]));
    for (const [p, c] of edges) if (p !== c && inGroup.has(p) && inGroup.has(c)) deps.get(c).add(p);
    const order = [];
    const done = new Set();
    while (order.length < members.length) {
      const ready = members.filter((m) => !done.has(m) && [...deps.get(m)].every((d) => done.has(d)));
      // A contract cycle has no provider-first order; fall back to id order for the rest.
      const next = ready.length ? ready[0] : members.find((m) => !done.has(m));
      order.push(next);
      done.add(next);
    }
    groups.push(order);
  }
  return { groups: groups.sort((a, b) => byId(a[0], b[0])) };
}

/** Refreshes siblingSync flags, then plans every unshipped ticket with a Jira or sibling change. */
export async function currentPlan() {
  const contractState = writeSiblingSync(workDir());
  const manifests = readManifests(await listCheckableTicketIds());
  const ids = [...manifests]
    .filter(([, m]) => m.jiraSync?.stale || m.siblingSync?.stale)
    .map(([id]) => id);
  const plan = buildSyncPlan(ids, contractState);
  plan.jiraStale = ids.filter((id) => manifests.get(id).jiraSync?.stale);
  return plan;
}

// ---------------------------------------------------------------------------
// 4. Lead agent
// ---------------------------------------------------------------------------

export function formatPlan(plan) {
  return plan.groups.map((g, i) => `- Group ${i + 1}: ${g.join(' → ')}`).join('\n');
}

export function buildLeadPrompt(plan, run) {
  return fs
    .readFileSync(path.join(PROMPTS_DIR, 'lead.md'), 'utf8')
    .replace('{{PLAN}}', formatPlan(plan))
    .replace('{{MAX_PARALLEL}}', String(run.maxParallel));
}

export function buildAgentsJson(run) {
  return {
    'ticket-syncer': {
      description: 'Syncs one already-refined ticket with its Jira and sibling-contract changes, unattended.',
      prompt: fs.readFileSync(path.join(PROMPTS_DIR, 'ticket-syncer.md'), 'utf8'),
      model: run.model,
      effort: run.effort,
      tools: SYNCER_TOOLS,
    },
  };
}

export function buildLeadArgs(run, { mcpConfigPath, agentsPath }) {
  return [
    '-p',
    '--output-format',
    'json',
    '--no-session-persistence',
    '--model',
    run.model,
    '--effort',
    run.effort,
    '--max-turns',
    '300',
    '--permission-mode',
    'dontAsk',
    '--strict-mcp-config',
    '--mcp-config',
    mcpConfigPath,
    '--agents',
    agentsPath,
    '--allowedTools',
    ...LEAD_ALLOWED,
    '--disallowedTools',
    ...CLAUDE_DENIED_TOOLS,
    ...LEAD_DENIED,
  ];
}

/** Environment for the lead: scout write scope, and subagents pinned to the run model. */
export function leadEnv(run) {
  return { BROMPTON_RUN_MODE: 'scout', CLAUDE_CODE_SUBAGENT_MODEL: run.model };
}

async function runLead(cfg, run, plan) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-sync-'));
  const agentsPath = path.join(dir, 'agents.json');
  fs.writeFileSync(agentsPath, JSON.stringify(buildAgentsJson(run)));
  const mcp = writeAtlassianMcpConfig(WORKSPACE_ROOT);
  try {
    const { stdout } = await runClaude(cfg.claudeBin, buildLeadArgs(run, { mcpConfigPath: mcp.file, agentsPath }), {
      cwd: WORKSPACE_ROOT,
      input: buildLeadPrompt(plan, run),
      timeoutMs: run.timeoutMinutes * 60 * 1000,
      label: 'Auto-sync lead',
      env: leadEnv(run),
    });
    return parseAgentJson(stdout);
  } finally {
    mcp.cleanup();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------------------
// Whole run
// ---------------------------------------------------------------------------

async function writeStatus(status) {
  await fsp.writeFile(statusFile(), JSON.stringify(status, null, 2) + '\n', 'utf8');
}

export const RUNNING_STATES = ['probing', 'confirming', 'triaging', 'planned', 'syncing', 'acknowledging'];

async function readStatusFile() {
  try {
    return JSON.parse(await fsp.readFile(statusFile(), 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Tickets a previous run synced but never acknowledged, because it stopped before the end.
 * Only the run's own result counts, and only when that run did not finish.
 */
export function carriedOverTickets(prev) {
  if (!prev || prev.state === 'done') return [];
  return Array.isArray(prev.result?.synced) ? prev.result.synced : [];
}

/** True when the Jira state behind a ticket's pending changes is older than the cutoff. */
export function jiraStateSeenBy(jiraSync, cutoffIso) {
  const cutoff = new Date(cutoffIso || 0).getTime();
  const live = jiraSync?.pendingLive || jiraSync || {};
  const times = [live.issueUpdated, live.parentEpicUpdated, live.lastCommentUpdated].filter(Boolean);
  return times.length > 0 && times.every((t) => new Date(t).getTime() <= cutoff);
}

const COMMENT_TYPES = new Set(['NEW_COMMENT', 'EDITED_COMMENT', 'ISSUE_UPDATED']);

/**
 * How much work a stale ticket needs, decided from its pending change types alone:
 *   ack      – only ISSUE_UPDATED: Jira moved a field no document uses (status, assignee, sprint)
 *   comments – only comments: one batched model call decides chatter or sync
 *   sync     – a tracked field, the epic, a missing baseline, or a sibling contract changed
 */
export function triageKind(manifest) {
  if (manifest.siblingSync?.stale) return 'sync';
  if (!manifest.jiraSync?.stale) return 'none';
  const types = (manifest.jiraSync.pendingChanges || []).map((c) => c.type);
  if (!types.length) return 'sync';
  if (types.every((t) => t === 'ISSUE_UPDATED')) return 'ack';
  if (types.every((t) => COMMENT_TYPES.has(t))) return 'comments';
  return 'sync';
}

/** True while the manifest holds a PO answer taken from Jira that the developer has not confirmed. */
export function hasProposedAnswers(manifest) {
  return Array.isArray(manifest?.proposedAnswers) && manifest.proposedAnswers.some((a) => a?.status === 'proposed');
}

/** Keeps whole groups, in order, up to `max` tickets (always at least the first group). */
export function capPlan(plan, max) {
  const kept = [];
  const deferred = [];
  let count = 0;
  for (const group of plan.groups) {
    if (kept.length && count + group.length > max) deferred.push(...group);
    else {
      kept.push(group);
      count += group.length;
    }
  }
  return { plan: { ...plan, groups: kept }, deferred };
}

/**
 * Jira comment text as one JSON string literal per comment. Anyone with Jira access writes it, so
 * `<` and `>` are escaped too: a comment cannot close the block it is quoted in.
 */
export function quoteJiraText(text) {
  return JSON.stringify(String(text || '').slice(0, 600))
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');
}

export function buildTriagePrompt(entries) {
  const blocks = entries.map(([id, m]) => {
    const comments = (m.jiraSync.pendingChanges || [])
      .filter((c) => c.type !== 'ISSUE_UPDATED')
      .map((c) => quoteJiraText(c.summary))
      .join('\n');
    return `## ${id}: ${m.title || ''}\nOpen PO questions: ${m.openPoQuestionsCount || 0}\n<jira-comments>\n${comments}\n</jira-comments>`;
  });
  return fs.readFileSync(path.join(PROMPTS_DIR, 'triage.md'), 'utf8').replace('{{TICKETS}}', blocks.join('\n\n'));
}

export function buildTriageArgs(run) {
  return [
    '-p',
    '--output-format',
    'json',
    '--no-session-persistence',
    '--max-turns',
    '2',
    '--permission-mode',
    'dontAsk',
    '--tools',
    '',
    '--strict-mcp-config',
    '--model',
    run.model,
    '--effort',
    run.effort,
  ];
}

async function runTriage(cfg, run, entries) {
  if (process.env.BROMPTON_TEST_TRIAGE_JSON) {
    return { data: JSON.parse(await fsp.readFile(process.env.BROMPTON_TEST_TRIAGE_JSON, 'utf8')), cost: 0 };
  }
  const { stdout } = await runClaude(cfg.claudeBin, buildTriageArgs(run), {
    cwd: WORKSPACE_ROOT,
    input: buildTriagePrompt(entries),
    timeoutMs: 3 * 60 * 1000,
    label: 'Auto-sync triage',
  });
  return parseAgentJson(stdout);
}

function processAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

/**
 * The last run's status for the dashboard. A run whose process is gone reads as interrupted,
 * and while the lead works, `progress` counts plan tickets whose manifest changed since it began.
 */
export async function readStatus() {
  const status = await readStatusFile();
  if (!status) return null;
  if (RUNNING_STATES.includes(status.state) && !processAlive(status.pid)) {
    return { ...status, state: 'interrupted' };
  }
  if (status.state === 'syncing' && status.syncingAt && status.plan) {
    const since = new Date(status.syncingAt).getTime();
    const ids = status.plan.groups.flat();
    const touched = ids.filter((id) => {
      try {
        return fs.statSync(path.join(workDir(), id, 'manifest.json')).mtimeMs > since;
      } catch {
        return false;
      }
    });
    return { ...status, progress: { done: touched.length, total: ids.length } };
  }
  return status;
}

let inFlight = false;

/** True while this process is inside runAutoSync. */
export function isAutoSyncRunning() {
  return inFlight;
}

/**
 * @param {{ manual?: boolean, guard?: (fn: () => Promise<any>) => Promise<any>, log?: (msg: string) => void }} opts
 * manual: started by the bell's Sync now button or the CLI. JIRA_AUTO_SYNC=off skips only the startup run.
 * guard: wraps the short Jira reads (the dashboard uses it to silence its file watcher).
 * onStatus: called after each stage with the status the dashboard shows.
 */
export async function runAutoSync({ manual = false, guard = (fn) => fn(), log = () => {}, onStatus = () => {} } = {}) {
  if (inFlight) return { skipped: 'a sync is already running' };
  inFlight = true;
  try {
    return await runAutoSyncOnce({ manual, guard, log, onStatus });
  } finally {
    inFlight = false;
  }
}

async function runAutoSyncOnce({ manual, guard, log, onStatus }) {
  const base = loadEnvConfig();
  const run = base.autoSync;
  if (!run.enabled && !manual) return { skipped: 'JIRA_AUTO_SYNC is off' };
  const claudeBin = base.claudeBin || resolveClaudeBinSync();
  if (!claudeBin && !process.env.BROMPTON_TEST_PROBE_JSON) return { skipped: 'Claude Code CLI not found' };
  const cfg = { ...base, claudeBin, claudeModel: run.model, claudeEffort: run.effort };
  const cfgOverrides = { claudeBin, claudeModel: run.model, claudeEffort: run.effort };

  // One run at a time across every dashboard and terminal on this machine.
  const prev = await readStatusFile();
  if (prev && RUNNING_STATES.includes(prev.state) && prev.pid !== process.pid && processAlive(prev.pid)) {
    return { skipped: `another auto-sync is already running (pid ${prev.pid})` };
  }
  const carried = carriedOverTickets(prev);

  const status = {
    state: 'probing',
    pid: process.pid,
    trigger: manual ? 'manual' : 'startup',
    startedAt: new Date().toISOString(),
    model: run.model,
    effort: run.effort,
    costUsd: {},
  };
  const step = async (state, extra = {}) => {
    Object.assign(status, { state, ...extra });
    await writeStatus(status);
    try {
      onStatus(await readStatus());
    } catch {
      // a display callback never stops the run
    }
  };
  await step('probing');

  try {
    if (!process.env.BROMPTON_TEST_PROBE_JSON) {
      const listed = await runClaude(claudeBin, ['mcp', 'list'], { cwd: WORKSPACE_ROOT, timeoutMs: 60_000 });
      if (!claudeAtlassianIsReady(listed.stdout)) throw new Error('Claude Code CLI has no connected Atlassian MCP server');
    }

    const manifests = readManifests(await listCheckableTicketIds());
    const probe = await guard(() => runProbe(cfg, run, probeKeys(manifests)));
    status.costUsd.probe = probe.cost;
    const found = changedFromProbe(manifests, probe.data.updated || {});
    const changed = found.changed;
    await step('confirming', { probe: { ...found, missing: probe.data.missing || [] } });
    log(`probe: ${changed.length} moved in Jira${changed.length ? ` (${changed.join(', ')})` : ''}`);
    // Stale tickets flagged before pendingLive existed need one read so they can be acked locally.
    const manifestsNow = readManifests(await listCheckableTicketIds());
    const needRead = [...manifestsNow]
      .filter(([, m]) => m.jiraSync?.stale && !canAcknowledgeLocally(m.jiraSync))
      .map(([id]) => id);
    const confirmIds = [...new Set([...changed, ...found.noBaseline, ...needRead])];
    if (confirmIds.length) {
      const checked = await guard(() => runCheck({ ticketIds: confirmIds, cfgOverrides }));
      if (checked.errors?.length) log(`confirm read: ${checked.errors.length} error(s)`);
    }
    // Prototype drift goes to the bell for the developer as a heads-up. No unattended agent runs the design pass or the developer grill.
    if (!process.env.BROMPTON_TEST_PROBE_JSON) {
      try {
        const proto = await checkPrototypes({ workDir: workDir() });
        if (proto.stale.length) log(`prototype: ${proto.stale.length} story(ies) behind the epic prototype`);
      } catch (err) {
        log(`prototype check failed: ${err.message}`);
      }
    }

    // Free triage first: finish what an interrupted run already synced, and clear changes that
    // no document depends on. Only what is left reaches an agent.
    const triage = { cleared: [], likelyChatter: [], awaitingConfirmation: [], deferred: [] };
    const clear = async (id, reason) => {
      try {
        await acknowledgeLocal(id);
        triage.cleared.push({ ticketId: id, reason });
      } catch (err) {
        log(`${id}: could not clear (${err.message})`);
      }
    };
    await step('triaging');
    const contractState = writeSiblingSync(workDir());
    let candidates = readManifests(await listCheckableTicketIds());
    // A PO answer an earlier run took from Jira waits for the developer's /sync-ticket. Until then the
    // ticket stays flagged and no unattended run touches it again.
    const held = new Set();
    for (const [id, m] of candidates) {
      if ((m.jiraSync?.stale || m.siblingSync?.stale) && hasProposedAnswers(m)) {
        held.add(id);
        triage.awaitingConfirmation.push(id);
      }
    }
    for (const [id, m] of candidates) {
      if (!(m.jiraSync?.stale || m.siblingSync?.stale) || held.has(id)) continue;
      if (carried.includes(id) && !m.siblingSync?.stale && jiraStateSeenBy(m.jiraSync, prev.syncingAt || prev.startedAt)) await clear(id, 'synced by the previous run, which stopped before saving the baseline');
      else if (triageKind(m) === 'ack') await clear(id, 'Jira updated a field no document uses (status, assignee or sprint)');
    }
    candidates = readManifests(await listCheckableTicketIds());
    const commentOnly = [...candidates].filter(([id, m]) => !held.has(id) && triageKind(m) === 'comments');
    if (commentOnly.length) {
      const verdicts = await runTriage(cfg, run, commentOnly);
      status.costUsd.triage = verdicts.cost;
      for (const [id] of commentOnly) {
        const v = verdicts.data[id];
        // The verdict came from a model reading untrusted text, so it only skips the agent. The
        // ticket stays flagged in the bell until the developer acknowledges or syncs it.
        if (v?.decision === 'chatter') {
          held.add(id);
          triage.likelyChatter.push({ ticketId: id, reason: String(v.reason || 'chatter').slice(0, 200) });
        }
      }
    }

    candidates = readManifests(await listCheckableTicketIds());
    const ids = [...candidates]
      .filter(([id, m]) => !held.has(id) && (m.jiraSync?.stale || m.siblingSync?.stale))
      .map(([id]) => id);
    const { plan, deferred } = capPlan(buildSyncPlan(ids, contractState), run.maxTickets);
    triage.deferred = deferred;
    await step('planned', { plan, triage });
    log(`triage: cleared ${triage.cleared.length} without an agent, ${ids.length} need a sync`);
    if (!plan.groups.length) {
      await step('done', { finishedAt: new Date().toISOString(), result: { synced: [], failed: [] } });
      return status;
    }

    log(`syncing ${plan.groups.flat().length} ticket(s) in ${plan.groups.length} group(s)`);
    await step('syncing', { syncingAt: new Date().toISOString() });
    const lead = await runLead(cfg, run, plan);
    status.costUsd.lead = lead.cost;
    const result = { synced: lead.data.synced || [], failed: lead.data.failed || [], wikiFiled: lead.data.wikiFiled || [] };

    // Each subagent acks its own ticket; this catches any that did not. A ticket where the subagent
    // recorded a proposed PO answer stays flagged for the developer.
    for (const id of result.synced) {
      const m = readManifests([id]).get(id);
      if (m && hasProposedAnswers(m)) {
        triage.awaitingConfirmation.push(id);
        continue;
      }
      if (m?.jiraSync?.stale && canAcknowledgeLocally(m.jiraSync)) await acknowledgeLocal(id).catch(() => {});
    }
    await step('done', { finishedAt: new Date().toISOString(), result });
    log(`synced ${result.synced.length}, failed ${result.failed.length}`);
    return status;
  } catch (err) {
    await step('failed', { finishedAt: new Date().toISOString(), error: err.message });
    log(`failed: ${err.message}`);
    return status;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const cmd = process.argv[2];
  try {
    if (cmd === 'plan') {
      const plan = await currentPlan();
      console.log(plan.groups.length ? formatPlan(plan) : 'Nothing to sync.');
    } else if (cmd === 'run') {
      console.log(JSON.stringify(await runAutoSync({ manual: true, log: (m) => console.error(`[auto-sync] ${m}`) }), null, 2));
    } else {
      console.error('Usage: node dashboard/auto-sync.mjs plan | run');
      process.exit(2);
    }
  } catch (err) {
    console.error(`auto-sync failed: ${err.message}`);
    process.exit(1);
  }
}
