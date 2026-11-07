// Read-only Jira drift detector for the Brompton workspace.
// Zero npm dependencies. Reads Jira through the Atlassian MCP via the Cursor CLI or the
// Claude Code CLI (JIRA_CHECK_ENGINE=cursor|claude|auto; no Jira API token).
//
// Used by dashboard/server.mjs (3x-daily scheduler + API) and by agents via the CLI:
//   node dashboard/jira-sync.mjs check [--slot-aware] [BS-XXXX]
//   node dashboard/jira-sync.mjs ack BS-XXXX
//   node dashboard/jira-sync.mjs status
//
// A change never rewrites brief.md, po-questions.md, the tech specs, or the Implementation Blueprint. It only sets
// manifest.json jiraSync.stale and jiraSync.pendingChanges so a human can run /sync-ticket.

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { spawnAgentProcess } from './cursor-cli.mjs';
import {
  buildClaudeReadArgs,
  claudeAtlassianIsReady,
  resolveClaudeBinSync,
  runClaude,
  writeAtlassianMcpConfig,
} from './claude-cli.mjs';
import { stripBom } from './ticket-artifacts.mjs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const WORKSPACE_ROOT = path.resolve(path.dirname(__filename), '..');
const SCRATCH_WORK_DIR = path.join(WORKSPACE_ROOT, '.scratch', 'work');
function scratchDir() {
  return process.env.BROMPTON_TEST_SCRATCH_DIR || SCRATCH_WORK_DIR;
}
const SCHEDULE_FILE = path.join(SCRATCH_WORK_DIR, '_jira-schedule.json');
const LOCK_FILE = path.join(SCRATCH_WORK_DIR, '_jira-check.lock');
const PROMPT_TEMPLATE = path.join(path.dirname(__filename), 'jira-mcp-read.md');

const DEFAULT_SLOTS = '09:00,14:00,20:00';
const SLOT_NAMES = ['morning', 'afternoon', 'night'];
const TARGETS_ALL = [
  'brief.md',
  'po-questions.md',
  'jira-tech-analysis.md',
  'agent-tech-spec.md',
  'implementation-plan.json',
];

const MCP_TIMEOUT_MS = 4 * 60 * 1000;
const MCP_RETRY_DELAY_MS = 15 * 60 * 1000;
export const MCP_MAX_RETRIES_PER_SLOT = 3;
/**
 * A lock is stale, even with a live pid, once it outlives the longest run plus five minutes.
 * The longest run is both engines in `auto`: each a one-minute `mcp list` plus a full read.
 */
export const LOCK_STALE_AFTER_MS = 2 * (MCP_TIMEOUT_MS + 60 * 1000) + 5 * 60 * 1000;

let cachedAgentBin = null;
let cachedAgentBinKey = null;

// ---------------------------------------------------------------------------
// Config (.env) and schedule helpers
// ---------------------------------------------------------------------------

export function loadEnvConfig() {
  const env = {};
  try {
    const raw = fs.readFileSync(path.join(WORKSPACE_ROOT, '.env'), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m || line.trim().startsWith('#')) continue;
      env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    // no .env is fine
  }
  const get = (k, d = '') => process.env[k] || env[k] || d;
  const agentBin = resolveAgentBinSync(get('CURSOR_AGENT_BIN', ''));
  const engine = parseEngine(get('JIRA_CHECK_ENGINE', 'auto'));
  const claudeBin = engine === 'cursor' ? null : resolveClaudeBinSync(get('CLAUDE_CLI_BIN', ''));
  const testFixture = process.env.BROMPTON_TEST_MCP_JSON;
  const cfg = {
    agentBin,
    engine,
    claudeBin,
    slots: parseSlots(get('JIRA_CHECK_SLOTS', DEFAULT_SLOTS)),
    /** Cursor CLI --model for headless Jira reads (lightweight default; override in .env). */
    agentModel: get('JIRA_CHECK_AGENT_MODEL', 'composer-2.5').trim(),
    /** Claude Code CLI --model for headless Jira reads. */
    claudeModel: get('JIRA_CHECK_CLAUDE_MODEL', 'haiku').trim(),
    /** Claude Code CLI --effort for headless Jira reads. Empty means the CLI default. */
    claudeEffort: get('JIRA_CHECK_CLAUDE_EFFORT', '').trim(),
    /** Startup auto-sync (dashboard/auto-sync.mjs). Every agent in it uses this model and effort. */
    autoSync: {
      enabled: !/^(0|off|false|no)$/i.test(get('JIRA_AUTO_SYNC', 'on').trim()),
      model: get('JIRA_AUTO_SYNC_MODEL', 'claude-sonnet-5-5').trim(),
      effort: get('JIRA_AUTO_SYNC_EFFORT', 'medium').trim(),
      maxParallel: Math.max(1, Number.parseInt(get('JIRA_AUTO_SYNC_MAX_PARALLEL', '4'), 10) || 4),
      /** Most tickets one run sends to a full sync; the rest stay in the bell for the next run. */
      maxTickets: Math.max(1, Number.parseInt(get('JIRA_AUTO_SYNC_MAX_TICKETS', '6'), 10) || 6),
      timeoutMinutes: Math.max(5, Number.parseInt(get('JIRA_AUTO_SYNC_TIMEOUT_MIN', '90'), 10) || 90),
    },
    /** Cursor CLI --model for dashboard bot runs. Empty means the CLI default. */
    botModel: get('BROMPTON_BOT_MODEL', '').trim(),
  };
  cfg.configured = jiraEngineOrder(cfg).length > 0 || Boolean(testFixture && fs.existsSync(testFixture));
  return cfg;
}

const ENGINES = new Set(['cursor', 'claude', 'auto']);

export function parseEngine(value) {
  const v = String(value || '').trim().toLowerCase();
  return ENGINES.has(v) ? v : 'auto';
}

/**
 * Engines to try, in order, for the configured JIRA_CHECK_ENGINE and installed CLIs.
 * `auto` keeps the Cursor CLI first and falls back to Claude when Cursor fails.
 */
export function jiraEngineOrder(cfg) {
  const order = [];
  if (cfg.engine !== 'claude' && cfg.agentBin) order.push('cursor');
  if (cfg.engine !== 'cursor' && cfg.claudeBin) order.push('claude');
  return order;
}

export function parseSlots(text) {
  const times = String(text)
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d{1,2}:\d{2}$/.test(s))
    .map((s) => {
      const [h, m] = s.split(':').map(Number);
      return { minutes: h * 60 + m, time: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` };
    })
    .sort((a, b) => a.minutes - b.minutes);
  const list = times.length ? times : parseSlots(DEFAULT_SLOTS);
  return list.map((t, i) => ({ ...t, name: SLOT_NAMES[i] || `slot${i + 1}` }));
}

function localDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Latest slot whose time has passed today, or null before the first slot. */
export function getActiveSlot(slots, now = new Date()) {
  const minutes = now.getHours() * 60 + now.getMinutes();
  let active = null;
  for (const s of slots) if (s.minutes <= minutes) active = s;
  return active ? { ...active, key: `${localDateKey(now)}:${active.name}` } : null;
}

export function getNextSlot(slots, now = new Date()) {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const next = slots.find((s) => s.minutes > minutes);
  if (next) return { ...next, day: 'today' };
  return { ...slots[0], day: 'tomorrow' };
}

export async function readSchedule() {
  try {
    return JSON.parse(await fsp.readFile(SCHEDULE_FILE, 'utf8'));
  } catch {
    return { lastCompletedSlot: null, lastCheckedAt: null, lastResult: null, lastError: null, slotRetry: null };
  }
}

async function writeSchedule(data) {
  await fsp.writeFile(SCHEDULE_FILE, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

export async function getScheduleStatus() {
  const cfg = loadEnvConfig();
  const schedule = await readSchedule();
  const now = new Date();
  const active = getActiveSlot(cfg.slots, now);
  const next = getNextSlot(cfg.slots, now);
  return {
    configured: cfg.configured,
    agentBin: cfg.agentBin || null,
    agentModel: cfg.agentModel || null,
    engine: cfg.engine,
    engineOrder: jiraEngineOrder(cfg),
    claudeBin: cfg.claudeBin || null,
    claudeModel: cfg.claudeModel || null,
    slots: cfg.slots.map((s) => ({ name: s.name, time: s.time })),
    activeSlotKey: active?.key || null,
    lastCompletedSlot: schedule.lastCompletedSlot,
    lastCheckedAt: schedule.lastCheckedAt,
    lastError: schedule.lastError || null,
    slotRetry: schedule.slotRetry || null,
    nextSlot: { name: next.name, time: next.time, day: next.day },
    upToDateForSlot: Boolean(active && schedule.lastCompletedSlot === active.key),
  };
}

// ---------------------------------------------------------------------------
// Cursor CLI + Atlassian MCP batch read
// ---------------------------------------------------------------------------

function windowsCursorAgentCandidates() {
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return [];
  const base = path.join(localAppData, 'cursor-agent');
  return ['agent.cmd', 'cursor-agent.cmd', 'agent.ps1', 'cursor-agent.ps1'].map((name) =>
    path.join(base, name)
  );
}

function pickExistingAgentPath(candidates) {
  for (const candidate of candidates) {
    const trimmed = String(candidate || '').trim();
    if (trimmed && fs.existsSync(trimmed)) return trimmed;
  }
  return null;
}

/** Resolves the Cursor CLI binary (agent). Honors CURSOR_AGENT_BIN from process.env and workspace .env. */
export function resolveAgentBinSync(cursorAgentBinFromEnvFile = '') {
  const cacheKey = `${process.env.CURSOR_AGENT_BIN || ''}|${cursorAgentBinFromEnvFile || ''}|${process.platform}`;
  if (cachedAgentBinKey === cacheKey) return cachedAgentBin;

  const fromEnv = pickExistingAgentPath([
    process.env.CURSOR_AGENT_BIN,
    cursorAgentBinFromEnvFile,
  ]);
  if (fromEnv) {
    cachedAgentBin = fromEnv;
    cachedAgentBinKey = cacheKey;
    return cachedAgentBin;
  }

  try {
    const out = execSync(process.platform === 'win32' ? 'where agent' : 'which agent', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const line = out.split(/\r?\n/).find((l) => l.trim());
    const fromPath = line ? pickExistingAgentPath([line.trim()]) : null;
    if (fromPath) {
      cachedAgentBin = fromPath;
      cachedAgentBinKey = cacheKey;
      return cachedAgentBin;
    }
  } catch {
    // PATH lookup failed; try well-known install locations below
  }

  if (process.platform === 'win32') {
    const fromWindowsInstall = pickExistingAgentPath(windowsCursorAgentCandidates());
    if (fromWindowsInstall) {
      cachedAgentBin = fromWindowsInstall;
      cachedAgentBinKey = cacheKey;
      return cachedAgentBin;
    }
  }

  cachedAgentBin = null;
  cachedAgentBinKey = cacheKey;
  return cachedAgentBin;
}

export const hash = (value) =>
  value == null || value === ''
    ? null
    : crypto.createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex').slice(0, 12);

/**
 * Version 2 hashes field text after normalizeFieldText. The CLI model retypes Jira text
 * instead of copying bytes, so zero-width characters and whitespace vary between runs.
 */
export const FIELDS_HASH_VERSION = 2;

export function normalizeFieldText(value) {
  if (typeof value !== 'string') return value;
  return value
    .normalize('NFC')
    .replace(/[​-‍⁠﻿]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const fieldHash = (value) => hash(normalizeFieldText(value));

/** True when two Jira timestamps are the same instant (`+0000` and `+00:00` both occur). */
export function sameInstant(a, b) {
  if (a === b) return true;
  const ta = Date.parse(String(a || '').replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  const tb = Date.parse(String(b || '').replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  return Number.isFinite(ta) && ta === tb;
}

const preview = (text, n = 140) => {
  const t = String(text).replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}...` : t;
};

/** Converts MCP JSON payload for one ticket into the internal fingerprint shape. */
export function buildFingerprintFromMcpPayload(ticketId, ticketRaw, epicRaw) {
  if (!ticketRaw) throw new Error(`Missing ticket ${ticketId} in MCP response`);
  const comments = (ticketRaw.comments || []).map((c) => ({
    id: String(c.id),
    author: c.author || 'Unknown',
    created: c.created,
    updated: c.updated || c.created,
    text: preview(c.text || ''),
  }));
  const last = comments.reduce(
    (acc, c) => (!acc || new Date(c.updated) > new Date(acc.updated) ? c : acc),
    null
  );
  const epicFeature = epicRaw?.featureDescriptions ?? null;
  return {
    issueUpdated: ticketRaw.issueUpdated || null,
    parentEpicUpdated: epicRaw?.epicUpdated || null,
    commentCount: comments.length,
    lastCommentId: last?.id || null,
    lastCommentAuthor: last?.author || null,
    lastCommentUpdated: last ? last.updated : null,
    lastCommentPreview: last ? last.text : null,
    comments,
    fieldsHashVersion: FIELDS_HASH_VERSION,
    fieldsHash: {
      summary: fieldHash(ticketRaw.summary),
      description: fieldHash(ticketRaw.description),
      acceptanceCriteria: fieldHash(ticketRaw.acceptanceCriteria),
      storyNotes: fieldHash(ticketRaw.storyNotes),
      epicFeatureDescriptions: epicRaw ? fieldHash(epicFeature) : null,
    },
  };
}

/** A fingerprint can be stored only when Jira actually returned an update time and some field text. */
export function isUsableFingerprint(fp) {
  if (!fp || typeof fp.issueUpdated !== 'string' || !fp.issueUpdated.trim()) return false;
  if (fp.issueUpdated.includes('ISO-8601')) return false;
  const hashes = fp.fieldsHash || {};
  const values = Object.values(hashes);
  if (!values.length || values.every((value) => value == null)) return false;
  return true;
}

export function baselineIsMissing(baseline) {
  if (!baseline || typeof baseline.issueUpdated !== 'string' || !baseline.issueUpdated.trim()) return true;
  const hashes = baseline.fieldsHash;
  if (!hashes || typeof hashes !== 'object') return true;
  return Object.values(hashes).every((value) => value == null);
}

function rejectCollectorFailure(obj) {
  if (obj && typeof obj.error === 'string') throw new Error(obj.error);
  if (obj?.collectionStatus === 'failed') {
    throw new Error(obj.collectionReason || 'Jira collector reported collectionStatus failed');
  }
}

function assertLivePayload(payload) {
  const tickets = payload.tickets || {};
  for (const [key, ticket] of Object.entries(tickets)) {
    if (key.includes('XXXX') || key.includes('YYYY')) {
      throw new Error('MCP payload echoed the prompt template');
    }
    const updated = ticket?.issueUpdated;
    if (typeof updated !== 'string' || !updated.trim() || updated.includes('ISO-8601')) {
      throw new Error(`MCP payload has no Jira updated time for ${key}`);
    }
  }
  if (payload.cloudId != null && String(payload.cloudId).trim() === '') {
    throw new Error('MCP payload has an empty cloudId');
  }
  return payload;
}

/**
 * Parses the collector JSON from a CLI result string. The model sometimes narrates its
 * reads first, so a JSON object that starts a line and runs to the end is accepted.
 * Text after the JSON still fails, because a closing remark can contradict the data.
 */
function parseResultText(result) {
  const text = result.trim();
  const starts = [0];
  for (let i = text.indexOf('\n{'); i !== -1; i = text.indexOf('\n{', i + 1)) starts.push(i + 1);
  for (const start of starts) {
    try {
      return JSON.parse(text.slice(start));
    } catch {
      // try the next line that opens an object
    }
  }
  throw new Error('CLI result has trailing text after the collector output');
}

/** Extracts the tickets/epics JSON object from Cursor CLI or Claude Code CLI stdout. */
export function parseAgentMcpPayload(stdout) {
  const text = String(stdout || '').trim();
  if (!text) throw new Error('CLI returned empty output');

  const tryParse = (s) => {
    const obj = JSON.parse(s);
    // Claude Code reports a failed run (not logged in, turn cap, API error) as is_error with the reason in result.
    if (obj?.is_error === true) {
      throw new Error(`Claude CLI run failed: ${preview(String(obj.result || obj.subtype || 'unknown error'), 200)}`);
    }
    rejectCollectorFailure(obj);
    if (obj?.tickets && typeof obj.tickets === 'object') return assertLivePayload(obj);
    if (obj?.result && typeof obj.result === 'string') {
      const parsedInner = parseResultText(obj.result);
      rejectCollectorFailure(parsedInner);
      if (parsedInner?.tickets && typeof parsedInner.tickets === 'object') return assertLivePayload(parsedInner);
    }
    if (typeof obj?.result === 'object' && obj.result) {
      rejectCollectorFailure(obj.result);
      if (obj.result.tickets && typeof obj.result.tickets === 'object') return assertLivePayload(obj.result);
    }
    throw new Error('Parsed JSON missing tickets object');
  };

  try {
    return tryParse(text);
  } catch (err) {
    if (err.message && !/JSON|tickets object|Unexpected/.test(err.message)) throw err;
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) return tryParse(fenced[1].trim());
    throw new Error('Could not parse MCP JSON from CLI output');
  }
}

function buildPrompt(descriptors) {
  const template = fs.readFileSync(PROMPT_TEMPLATE, 'utf8');
  const rows = descriptors
    .map((d) => `- **${d.ticketId}** | parentEpicId: ${d.parentEpicId || 'null'}`)
    .join('\n');
  return template.replace('{{TICKET_TABLE}}', rows || '- (none)');
}

function lockOwnerAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM means the process exists and this user cannot signal it.
    return err.code === 'EPERM';
  }
}

/** True when the lock file is unreadable, its owner is gone, or it has outlived a check. */
export function lockRecordIsStale(record, now = Date.now()) {
  if (!record || typeof record !== 'object') return true;
  const age = now - new Date(record.at).getTime();
  if (!Number.isFinite(age) || age > LOCK_STALE_AFTER_MS) return true;
  return !lockOwnerAlive(Number(record.pid));
}

async function readLockRecord(lockFile) {
  try {
    return JSON.parse(await fsp.readFile(lockFile, 'utf8'));
  } catch {
    return null;
  }
}

export async function acquireLock(lockFile = LOCK_FILE) {
  const payload = `${JSON.stringify({ pid: process.pid, at: new Date().toISOString() })}\n`;
  const tryCreate = async () => {
    try {
      await fsp.writeFile(lockFile, payload, { flag: 'wx' });
      return true;
    } catch (err) {
      if (err.code === 'EEXIST') return false;
      throw err;
    }
  };

  if (await tryCreate()) return true;

  const record = await readLockRecord(lockFile);
  if (!lockRecordIsStale(record)) return false;

  console.warn(`[jira] removed stale lock from pid ${record?.pid ?? 'unknown'} (${record?.at ?? 'unreadable'})`);
  try {
    await fsp.unlink(lockFile);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  return tryCreate();
}

export async function releaseLock() {
  try {
    await fsp.unlink(LOCK_FILE);
  } catch {
    // ignore
  }
}

function agentSandboxArgs() {
  // Cursor sandbox is macOS/Linux only; Windows headless checks use allowlist mode instead.
  return ['--sandbox', process.platform === 'win32' ? 'disabled' : 'enabled'];
}

function spawnAgentRead(prompt, agentBin, agentModel = '') {
  const args = [
    '-p',
    '--output-format',
    'json',
    '--mode',
    'ask',
    '--trust',
    '--approve-mcps',
  ];
  const model = String(agentModel || '').trim();
  if (model) args.push('--model', model);
  args.push(...agentSandboxArgs(), '--workspace', WORKSPACE_ROOT, prompt);
  return new Promise((resolve, reject) => {
    const child = spawnAgentProcess(agentBin, args, {
      cwd: WORKSPACE_ROOT,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`Cursor CLI timed out after ${Math.round(MCP_TIMEOUT_MS / 60000)} minutes`));
    }, MCP_TIMEOUT_MS);
    child.stdout.on('data', (d) => {
      stdout += d;
    });
    child.stderr.on('data', (d) => {
      stderr += d;
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(`Cursor CLI exited ${code}: ${preview(stderr || stdout, 400)}`));
        return;
      }
      resolve(stdout);
    });
  });
}

function runAgentCapture(agentBin, args, timeoutMs = MCP_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const child = spawnAgentProcess(agentBin, args, {
      cwd: WORKSPACE_ROOT,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`Cursor CLI timed out after ${Math.round(timeoutMs / 1000)} seconds`));
    }, timeoutMs);
    child.stdout.on('data', (d) => {
      stdout += d;
    });
    child.stderr.on('data', (d) => {
      stderr += d;
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(`Cursor CLI exited ${code}: ${preview(stderr || stdout, 400)}`));
        return;
      }
      resolve({ stdout, stderr });
    });
  });
}

function atlassianMcpIsReady(stdout) {
  return String(stdout || '')
    .split(/\r?\n/)
    .some((line) => /atlassian/i.test(line) && /ready/i.test(line) && !/needsAuth/i.test(line));
}

/** @param {{ ticketId: string, parentEpicId?: string|null }[]} descriptors */
export async function fetchFingerprintsViaMcp(cfg, descriptors) {
  if (process.env.BROMPTON_TEST_MCP_JSON) {
    const payload = JSON.parse(await fsp.readFile(process.env.BROMPTON_TEST_MCP_JSON, 'utf8'));
    return payloadToFingerprintMap(descriptors, payload);
  }

  const engines = jiraEngineOrder(cfg);
  if (!engines.length) throw new Error(noEngineMessage(cfg));
  if (!descriptors.length) return { fingerprints: new Map(), errors: [] };

  const locked = await acquireLock();
  if (!locked) throw new Error('Another Jira MCP check is already running');

  const failures = [];
  try {
    const prompt = buildPrompt(descriptors);
    for (const engine of engines) {
      try {
        const payload =
          engine === 'claude' ? await readViaClaude(cfg, prompt) : await readViaCursor(cfg, prompt);
        if (failures.length) console.warn(`[jira] ${failures.join('; ')}; read succeeded with ${engine}`);
        return payloadToFingerprintMap(descriptors, payload);
      } catch (err) {
        failures.push(`${engine}: ${err.message}`);
      }
    }
  } finally {
    await releaseLock();
  }
  throw new Error(failures.length === 1 ? failures[0].replace(/^\w+: /, '') : `Jira check failed. ${failures.join(' | ')}`);
}

function noEngineMessage(cfg) {
  if (cfg.engine === 'claude') {
    return 'Claude Code CLI (claude) not found. Install it, run claude to sign in, or set CLAUDE_CLI_BIN.';
  }
  if (cfg.engine === 'cursor') {
    return 'Cursor CLI (agent) not found. Run agent login and ensure agent is on PATH.';
  }
  return 'Neither the Cursor CLI (agent) nor the Claude Code CLI (claude) was found. Install one and sign in.';
}

async function readViaCursor(cfg, prompt) {
  const listed = await runAgentCapture(cfg.agentBin, ['mcp', 'list'], 60_000);
  if (!atlassianMcpIsReady(listed.stdout)) {
    throw new Error('the Cursor CLI has no ready Atlassian MCP server. Run agent mcp login atlassian.');
  }
  return parseAgentMcpPayload(await spawnAgentRead(prompt, cfg.agentBin, cfg.agentModel));
}

async function readViaClaude(cfg, prompt) {
  const listed = await runClaude(cfg.claudeBin, ['mcp', 'list'], {
    cwd: WORKSPACE_ROOT,
    timeoutMs: 60_000,
  });
  if (!claudeAtlassianIsReady(listed.stdout)) {
    throw new Error('the Claude Code CLI has no connected Atlassian MCP server. Run claude, then /mcp to sign in.');
  }
  const mcp = writeAtlassianMcpConfig(WORKSPACE_ROOT);
  try {
    const args = buildClaudeReadArgs({ model: cfg.claudeModel, effort: cfg.claudeEffort, mcpConfigPath: mcp.file });
    const { stdout } = await runClaude(cfg.claudeBin, args, {
      cwd: WORKSPACE_ROOT,
      input: prompt,
      timeoutMs: MCP_TIMEOUT_MS,
    });
    return parseAgentMcpPayload(stdout);
  } finally {
    mcp.cleanup();
  }
}

export function payloadToFingerprintMap(descriptors, payload) {
  const epics = payload.epics || {};
  const tickets = payload.tickets || {};
  const fingerprints = new Map();
  const errors = [];
  for (const d of descriptors) {
    const ticketRaw = tickets[d.ticketId];
    if (!ticketRaw) {
      errors.push({ ticketId: d.ticketId, error: `Missing ticket ${d.ticketId} in MCP response` });
      continue;
    }
    try {
      const epicRaw = d.parentEpicId ? epics[d.parentEpicId] : null;
      const fp = buildFingerprintFromMcpPayload(d.ticketId, ticketRaw, epicRaw);
      if (!isUsableFingerprint(fp)) {
        errors.push({
          ticketId: d.ticketId,
          error: `Jira payload for ${d.ticketId} had no updated time or field text`,
        });
        continue;
      }
      fingerprints.set(d.ticketId, fp);
    } catch (err) {
      errors.push({ ticketId: d.ticketId, error: err.message });
    }
  }
  return { fingerprints, errors };
}

/** @deprecated Single-ticket fetch; prefer batch fetchFingerprintsViaMcp. */
export async function fetchFingerprint(cfg, ticketId, parentEpicId) {
  const { fingerprints, errors } = await fetchFingerprintsViaMcp(cfg, [{ ticketId, parentEpicId }]);
  const live = fingerprints.get(ticketId);
  if (!live) {
    const reason = errors.find((entry) => entry.ticketId === ticketId);
    throw new Error(reason?.error || `Missing ticket ${ticketId} in MCP response`);
  }
  return live;
}

// ---------------------------------------------------------------------------
// Diff and targets
// ---------------------------------------------------------------------------

export function targetsFor(manifest, kind) {
  const generated = TARGETS_ALL.filter((name) => {
    if (name === 'brief.md' || name === 'po-questions.md') return true;
    return fs.existsSync(path.join(scratchDir(), manifest.ticketId, name));
  });
  if (kind === 'NEW_COMMENT' && !(manifest.openPoQuestionsCount > 0)) {
    return generated.filter((n) => n !== 'po-questions.md').concat(['po-questions.md']);
  }
  return generated;
}

/** Compares a live fingerprint with the stored baseline. An empty change list is clean only when baselineMissing is false. */
export function diffFingerprint(manifest, baseline, live) {
  const changes = [];
  if (baselineIsMissing(baseline)) {
    return { changes, baselineMissing: true };
  }
  const push = (type, summary, extra = {}) =>
    changes.push({
      type,
      author: extra.author || null,
      timestamp: extra.timestamp || live.issueUpdated,
      summary,
      recommendedTargets: targetsFor(manifest, type),
    });

  const baseCount = baseline.commentCount || 0;
  const newComments = live.comments.filter((c) => {
    if (baseline.lastCommentUpdated) return new Date(c.updated) > new Date(baseline.lastCommentUpdated);
    return baseCount === 0 ? true : false;
  });
  for (const c of newComments) {
    const isEdit = baseline.lastCommentId && live.commentCount <= baseCount && c.created !== c.updated;
    push(isEdit ? 'EDITED_COMMENT' : 'NEW_COMMENT', `${isEdit ? 'Edited' : 'New'} comment by ${c.author}: ${c.text}`, {
      author: c.author,
      timestamp: c.updated,
    });
  }

  // Jira moves `updated` on every field edit, so a field hash is compared only when that time
  // moved. With an unchanged time, a hash difference is the CLI model retyping text, not an edit.
  const issueMoved = !sameInstant(baseline.issueUpdated, live.issueUpdated);
  const epicMoved = !baseline.parentEpicUpdated || !sameInstant(baseline.parentEpicUpdated, live.parentEpicUpdated);
  // A baseline hashed by another version cannot name the edited field.
  const comparable = (baseline.fieldsHashVersion || 1) === (live.fieldsHashVersion || 1);
  const bh = baseline.fieldsHash || {};
  const lh = live.fieldsHash;
  const pairs = [
    ['acceptanceCriteria', 'AC_UPDATED', 'Acceptance Criteria was edited in Jira.', issueMoved],
    ['storyNotes', 'NOTES_UPDATED', 'Story Notes were edited in Jira.', issueMoved],
    ['description', 'DESCRIPTION_UPDATED', 'The story description was edited in Jira.', issueMoved],
    ['summary', 'SUMMARY_UPDATED', 'The story title was changed in Jira.', issueMoved],
    ['epicFeatureDescriptions', 'EPIC_UPDATED', 'The parent Epic Feature Descriptions were edited in Jira.', epicMoved],
  ];
  for (const [key, type, summary, moved] of pairs) {
    if (comparable && moved && bh[key] !== undefined && bh[key] !== lh[key]) push(type, summary);
  }
  if (baseline.issueUpdated && live.issueUpdated && issueMoved && changes.length === 0) {
    push(
      'ISSUE_UPDATED',
      'Jira updated the issue and none of the hashed fields explain it. Review the ticket history.'
    );
  }
  return { changes, baselineMissing: false };
}

function baselineFields(live, nowIso, slotKey) {
  const { comments, lastCommentPreview, ...rest } = live;
  return { ...rest, lastSyncedAt: nowIso, lastCheckedAt: nowIso, lastCheckedSlot: slotKey || null };
}

// ---------------------------------------------------------------------------
// Ticket-level operations
// ---------------------------------------------------------------------------

async function readManifest(ticketId) {
  const p = path.join(scratchDir(), ticketId, 'manifest.json');
  return { path: p, data: JSON.parse(stripBom(await fsp.readFile(p, 'utf8'))) };
}

async function saveManifest(p, data) {
  await fsp.writeFile(p, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

export async function listCheckableTicketIds() {
  const entries = await fsp.readdir(scratchDir(), { withFileTypes: true });
  const ids = [];
  for (const e of entries) {
    if (!e.isDirectory() || e.name.startsWith('_') || !/^BS-\d+$/.test(e.name)) continue;
    try {
      const { data } = await readManifest(e.name);
      // DONE means the local review passed. Requirements can still move until the code is on dev.
      if (!data.shippedTo) ids.push(e.name);
    } catch {
      // skip folders without a manifest
    }
  }
  return ids.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

async function descriptorsForIds(ids) {
  const descriptors = [];
  for (const ticketId of ids) {
    const { data } = await readManifest(ticketId);
    descriptors.push({ ticketId, parentEpicId: data.parentEpicId || null });
  }
  return descriptors;
}

async function stampReadFailure(manifest, mPath, message) {
  const nowIso = new Date().toISOString();
  const existing = manifest.jiraSync;
  manifest.jiraSync = {
    ...(existing || {}),
    lastError: message,
    lastErrorAt: nowIso,
    lastCheckedAt: nowIso,
  };
  await saveManifest(mPath, manifest);
}

function changesAfterCutoff(manifest, live, nowIso) {
  const cutoff = manifest.lastUpdated ? new Date(`${manifest.lastUpdated}T23:59:59`) : null;
  const late = cutoff ? live.comments.filter((c) => new Date(c.updated) > cutoff) : live.comments;
  const pendingChanges = late.map((c) => ({
    type: 'NEW_COMMENT',
    author: c.author,
    timestamp: c.updated,
    summary: `New comment by ${c.author}: ${c.text}`,
    recommendedTargets: targetsFor(manifest, 'NEW_COMMENT'),
  }));
  if (cutoff && new Date(live.issueUpdated) > cutoff) {
    pendingChanges.push({
      type: 'ISSUE_UPDATED',
      author: null,
      timestamp: live.issueUpdated,
      summary:
        'Jira updated this issue after the docs were last saved, and the stored baseline was empty so the field diff could not run.',
      recommendedTargets: targetsFor(manifest, 'ISSUE_UPDATED'),
    });
  }
  pendingChanges.unshift({
    type: 'NO_BASELINE',
    author: null,
    timestamp: nowIso,
    summary: `Jira check failed to keep a baseline for ${manifest.ticketId}. Review the ticket before treating it as unchanged.`,
    recommendedTargets: targetsFor(manifest, 'NO_BASELINE'),
  });
  return pendingChanges;
}

export async function checkTicketWithLive(manifest, mPath, live, slotKey) {
  const nowIso = new Date().toISOString();
  const existing = manifest.jiraSync;
  if (!isUsableFingerprint(live)) {
    const message = `Jira check failed for ${manifest.ticketId}: the read had no updated time or field text`;
    await stampReadFailure(manifest, mPath, message);
    return {
      ticketId: manifest.ticketId,
      stale: Boolean(existing?.stale),
      changes: existing?.pendingChanges || [],
      baselineCreated: false,
      failed: true,
      error: message,
    };
  }
  if (existing?.lastError) {
    delete existing.lastError;
    delete existing.lastErrorAt;
  }

  if (!existing || !existing.lastSyncedAt) {
    const cutoff = manifest.lastUpdated ? new Date(`${manifest.lastUpdated}T23:59:59`) : null;
    const baseline = baselineFields(live, nowIso, slotKey);
    const late = cutoff ? live.comments.filter((c) => new Date(c.updated) > cutoff) : [];
    const pendingChanges = late.map((c) => ({
      type: 'NEW_COMMENT',
      author: c.author,
      timestamp: c.updated,
      summary: `New comment by ${c.author}: ${c.text}`,
      recommendedTargets: targetsFor(manifest, 'NEW_COMMENT'),
    }));
    manifest.jiraSync = { ...baseline, stale: pendingChanges.length > 0, pendingChanges };
    await saveManifest(mPath, manifest);
    return {
      ticketId: manifest.ticketId,
      stale: pendingChanges.length > 0,
      changes: pendingChanges,
      baselineCreated: true,
    };
  }

  const diff = diffFingerprint(manifest, existing, live);
  if (diff.baselineMissing) {
    const pendingChanges = changesAfterCutoff(manifest, live, nowIso);
    manifest.jiraSync = { ...baselineFields(live, nowIso, slotKey), stale: true, pendingChanges };
    await saveManifest(mPath, manifest);
    return { ticketId: manifest.ticketId, stale: true, changes: pendingChanges, baselineCreated: true };
  }
  const changes = diff.changes;
  const merged = { ...existing, lastCheckedAt: nowIso, lastCheckedSlot: slotKey || existing.lastCheckedSlot || null };
  if (changes.length > 0) {
    const seen = new Set((existing.pendingChanges || []).map((c) => `${c.type}|${c.timestamp}|${c.summary}`));
    const fresh = changes.filter((c) => !seen.has(`${c.type}|${c.timestamp}|${c.summary}`));
    merged.pendingChanges = [...(existing.pendingChanges || []), ...fresh];
    merged.stale = true;
    // The Jira state these pending changes were read from. acknowledgeLocal makes it the baseline
    // once the ticket is synced, so an ack needs no second Jira read and cannot be lost.
    merged.pendingLive = baselineFields(live, nowIso, slotKey);
  }
  manifest.jiraSync = merged;
  await saveManifest(mPath, manifest);
  return {
    ticketId: manifest.ticketId,
    stale: Boolean(merged.stale),
    changes: merged.pendingChanges || [],
    baselineCreated: false,
  };
}

export async function checkTicket(cfg, ticketId, slotKey, liveCache) {
  const { path: mPath, data: manifest } = await readManifest(ticketId);
  let live = liveCache?.get(ticketId);
  if (!live) {
    live = await fetchFingerprint(cfg, ticketId, manifest.parentEpicId);
  }
  return checkTicketWithLive(manifest, mPath, live, slotKey);
}

/** True when acknowledgeLocal can clear this ticket without reading Jira again. */
export function canAcknowledgeLocally(jiraSync) {
  if (!jiraSync?.stale) return true;
  if (jiraSync.pendingLive && !baselineIsMissing(jiraSync.pendingLive)) return true;
  // These paths already stored the live read as the baseline when they flagged the ticket.
  return (jiraSync.pendingChanges || []).some((c) => c.type === 'NO_BASELINE');
}

/**
 * Clears a synced ticket using the Jira state its pending changes came from (jiraSync.pendingLive).
 * No Jira read and no lock, so parallel syncs can each ack their own ticket the moment they finish.
 * Anything Jira changed after that read moves `updated` past the new baseline, so the next check sees it.
 */
export async function acknowledgeLocal(ticketId) {
  const { path: mPath, data: manifest } = await readManifest(ticketId);
  const sync = manifest.jiraSync;
  if (!canAcknowledgeLocally(sync)) {
    throw new Error(`${ticketId} has no stored Jira read to ack against. Run node dashboard/jira-sync.mjs ack ${ticketId}.`);
  }
  if (!sync?.stale) return { ticketId, acknowledged: false, reason: 'not stale' };
  const { pendingLive, ...rest } = sync;
  const nowIso = new Date().toISOString();
  manifest.jiraSync = {
    ...rest,
    ...(pendingLive || {}),
    lastSyncedAt: nowIso,
    stale: false,
    pendingChanges: [],
  };
  delete manifest.jiraSync.lastError;
  delete manifest.jiraSync.lastErrorAt;
  await saveManifest(mPath, manifest);
  return { ticketId, acknowledged: true };
}

/** Takes the current Jira state as the new baseline and clears the notification. */
export async function acknowledgeTicket(ticketId) {
  const cfg = loadEnvConfig();
  const { path: mPath, data: manifest } = await readManifest(ticketId);
  const nowIso = new Date().toISOString();
  if (cfg.configured) {
    const live = await fetchFingerprint(cfg, ticketId, manifest.parentEpicId);
    if (!isUsableFingerprint(live)) {
      throw new Error(`Jira check failed for ${ticketId}: the read had no updated time or field text`);
    }
    const active = getActiveSlot(cfg.slots);
    manifest.jiraSync = {
      ...baselineFields(live, nowIso, active?.key),
      stale: false,
      pendingChanges: [],
    };
    await saveManifest(mPath, manifest);
    return { ticketId, acknowledged: true, baselineRefreshed: true };
  }
  manifest.jiraSync = {
    ...(manifest.jiraSync || {}),
    lastSyncedAt: nowIso,
    stale: false,
    pendingChanges: [],
  };
  await saveManifest(mPath, manifest);
  return { ticketId, acknowledged: true, baselineRefreshed: false };
}

/**
 * Batch form of acknowledgeTicket: one Jira read for every id, then a fresh baseline on each
 * ticket the read returned. Used after an unattended sync, so parallel acks never fight the lock.
 */
export async function acknowledgeTickets(ids, cfgOverrides = null) {
  const cfg = { ...loadEnvConfig(), ...(cfgOverrides || {}) };
  if (!ids.length) return { acknowledged: [], errors: [] };
  const { fingerprints, errors } = await fetchFingerprintsViaMcp(cfg, await descriptorsForIds(ids));
  const nowIso = new Date().toISOString();
  const active = getActiveSlot(cfg.slots);
  const acknowledged = [];
  for (const ticketId of ids) {
    const live = fingerprints.get(ticketId);
    if (!live || !isUsableFingerprint(live)) {
      if (!errors.some((e) => e.ticketId === ticketId)) errors.push({ ticketId, error: 'no usable Jira read' });
      continue;
    }
    const { path: mPath, data: manifest } = await readManifest(ticketId);
    manifest.jiraSync = { ...baselineFields(live, nowIso, active?.key), stale: false, pendingChanges: [] };
    await saveManifest(mPath, manifest);
    acknowledged.push(ticketId);
  }
  return { acknowledged, errors };
}

export function shouldSkipSlot(schedule, active, slotAware, force, now = Date.now()) {
  if (!slotAware || force || !active) return { skip: false };
  const retry = schedule.slotRetry?.slotKey === active.key ? schedule.slotRetry : null;

  if (schedule.lastCompletedSlot === active.key) {
    if (retry && retry.count > 0 && retry.count < MCP_MAX_RETRIES_PER_SLOT) {
      const nextAt = retry.nextRetryAt ? new Date(retry.nextRetryAt).getTime() : 0;
      if (now >= nextAt) return { skip: false, isRetry: true };
    }
    return { skip: true, reason: 'slot-already-ran' };
  }

  // A failed run never sets lastCompletedSlot, so the cap has to apply here.
  // Otherwise the one-minute scheduler starts a new headless check on every tick.
  if (retry) {
    if (retry.count >= MCP_MAX_RETRIES_PER_SLOT) return { skip: true, reason: 'retry-cap' };
    const nextAt = retry.nextRetryAt ? new Date(retry.nextRetryAt).getTime() : 0;
    if (now < nextAt) return { skip: true, reason: 'retry-wait' };
  }
  return { skip: false };
}

async function recordMcpFailure(schedule, active, err) {
  const slotKey = active?.key || schedule.slotRetry?.slotKey || 'manual';
  const prev = schedule.slotRetry?.slotKey === slotKey ? schedule.slotRetry.count : 0;
  const count = prev + 1;
  const nextRetryAt =
    count < MCP_MAX_RETRIES_PER_SLOT ? new Date(Date.now() + MCP_RETRY_DELAY_MS).toISOString() : null;
  await writeSchedule({
    ...schedule,
    lastError: err.message,
    slotRetry: { slotKey, count, nextRetryAt, lastFailedAt: new Date().toISOString() },
  });
}

// ---------------------------------------------------------------------------
// Run a check across tickets, honoring the 3x-daily slot rule
// ---------------------------------------------------------------------------

export async function runCheck({ slotAware = false, force = false, ticketId = null, ticketIds = null, cfgOverrides = null } = {}) {
  const cfg = { ...loadEnvConfig(), ...(cfgOverrides || {}) };
  // A run over a chosen subset (one ticket or the auto-sync list) never completes or fails a slot.
  const partial = Boolean(ticketId || ticketIds);
  const schedule = await readSchedule();
  let status = await getScheduleStatus();
  if (!cfg.configured) {
    return {
      configured: false,
      skippedBySchedule: false,
      checkedCount: 0,
      staleTickets: [],
      errors: [],
      schedule: status,
    };
  }

  const active = getActiveSlot(cfg.slots);
  const skipInfo = shouldSkipSlot(schedule, active, slotAware, force);
  if (skipInfo.skip) {
    return {
      configured: true,
      skippedBySchedule: true,
      reason: skipInfo.reason,
      checkedCount: 0,
      staleTickets: [],
      errors: [],
      schedule: status,
    };
  }
  if (slotAware && !force && !active) {
    return {
      configured: true,
      skippedBySchedule: true,
      reason: 'before-first-slot',
      checkedCount: 0,
      staleTickets: [],
      errors: [],
      schedule: status,
    };
  }

  const ids = ticketId ? [ticketId] : ticketIds ? [...ticketIds] : await listCheckableTicketIds();
  if (!ids.length) {
    return {
      configured: true,
      skippedBySchedule: false,
      slotKey: active?.key || null,
      checkedCount: 0,
      staleTickets: [],
      errors: [],
      schedule: status,
    };
  }

  let fetched;
  try {
    const descriptors = await descriptorsForIds(ids);
    fetched = await fetchFingerprintsViaMcp(cfg, descriptors);
  } catch (err) {
    if (!partial) await recordMcpFailure(schedule, active, err);
    return {
      configured: true,
      skippedBySchedule: false,
      slotKey: active?.key || null,
      checkedCount: 0,
      staleTickets: [],
      errors: [{ ticketId: null, error: err.message }],
      schedule: await getScheduleStatus(),
    };
  }

  const fingerprintMap = fetched.fingerprints;
  const staleTickets = [];
  const errors = [...fetched.errors];
  let checkedCount = 0;
  for (const id of ids) {
    const fetchError = errors.find((entry) => entry.ticketId === id);
    if (fetchError) {
      try {
        const { path: mPath, data: manifest } = await readManifest(id);
        const message = fetchError.error.startsWith('Jira check failed')
          ? fetchError.error
          : `Jira check failed for ${id}: ${fetchError.error}`;
        await stampReadFailure(manifest, mPath, message);
        fetchError.error = message;
        fetchError.failed = true;
      } catch {
        fetchError.failed = true;
      }
      continue;
    }
    try {
      const { path: mPath, data: manifest } = await readManifest(id);
      const live = fingerprintMap.get(id);
      if (!live) throw new Error(`No fingerprint for ${id}`);
      const r = await checkTicketWithLive(manifest, mPath, live, active?.key);
      if (r.failed) {
        errors.push({ ticketId: id, error: r.error, failed: true });
        continue;
      }
      checkedCount += 1;
      if (r.stale) staleTickets.push(id);
    } catch (err) {
      errors.push({ ticketId: id, error: err.message, failed: true });
    }
  }

  const failedTickets = [...new Set(errors.map((entry) => entry.ticketId).filter(Boolean))];
  const failureSummary = failedTickets.length
    ? `Jira check failed for ${failedTickets.join(', ')}`
    : errors[0]?.error || 'Jira check failed';

  if (!partial && checkedCount === 0 && errors.length > 0) {
    await recordMcpFailure(schedule, active, new Error(failureSummary));
    const latest = await readSchedule();
    await writeSchedule({
      ...latest,
      lastResult: { checkedCount, staleTickets, errorCount: errors.length, failedTickets },
    });
  } else if (!partial && errors.length === 0) {
    await writeSchedule({
      ...(await readSchedule()),
      lastError: null,
      slotRetry: null,
      lastCompletedSlot: active?.key || schedule.lastCompletedSlot,
      lastCheckedAt: new Date().toISOString(),
      lastResult: { checkedCount, staleTickets, errorCount: 0, failedTickets: [] },
    });
  } else if (!partial && errors.length > 0) {
    await writeSchedule({
      ...(await readSchedule()),
      lastError: failureSummary,
      slotRetry: null,
      lastCompletedSlot: active?.key || schedule.lastCompletedSlot,
      lastCheckedAt: new Date().toISOString(),
      lastResult: { checkedCount, staleTickets, errorCount: errors.length, failedTickets },
    });
  }

  return {
    configured: true,
    skippedBySchedule: false,
    slotKey: active?.key || null,
    checkedCount,
    staleTickets,
    errors,
    schedule: await getScheduleStatus(),
  };
}

// ---------------------------------------------------------------------------
// CLI for agents
// ---------------------------------------------------------------------------

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const [cmd, ...rest] = process.argv.slice(2);
  const slotAware = rest.includes('--slot-aware');
  const id = rest.find((a) => /^BS-\d+$/i.test(a))?.toUpperCase() || null;
  try {
    let out;
    if (cmd === 'check') out = await runCheck({ slotAware, force: !slotAware, ticketId: id });
    else if (cmd === 'ack' && id) out = await acknowledgeTicket(id);
    else if (cmd === 'ack-local' && id) out = await acknowledgeLocal(id);
    else if (cmd === 'status') out = await getScheduleStatus();
    else {
      console.error('Usage: node dashboard/jira-sync.mjs check [--slot-aware] [BS-XXXX] | ack BS-XXXX | ack-local BS-XXXX | status');
      process.exit(2);
    }
    console.log(JSON.stringify(out, null, 2));
  } catch (err) {
    console.error(`jira-sync failed: ${err.message}`);
    process.exit(1);
  }
}
