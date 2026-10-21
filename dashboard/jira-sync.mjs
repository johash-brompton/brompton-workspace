// Read-only Jira drift detector for the Brompton workspace.
// Zero dependencies. Only ever sends HTTP GET requests to Jira.
//
// Used by dashboard/server.mjs (3x-daily scheduler + API) and by agents via the CLI:
//   node dashboard/jira-sync.mjs check [--slot-aware] [BS-XXXX]
//   node dashboard/jira-sync.mjs ack BS-XXXX
//   node dashboard/jira-sync.mjs status
//
// A change never rewrites brief.md, po-questions.md or the tech specs. It only sets
// manifest.json jiraSync.stale and jiraSync.pendingChanges so a human can run /sync-ticket.

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const WORKSPACE_ROOT = path.resolve(path.dirname(__filename), '..');
const SCRATCH_WORK_DIR = path.join(WORKSPACE_ROOT, '.scratch', 'work');
const SCHEDULE_FILE = path.join(SCRATCH_WORK_DIR, '_jira-schedule.json');

const DEFAULT_SLOTS = '09:00,14:00,20:00';
const SLOT_NAMES = ['morning', 'afternoon', 'night'];
const FIELD_AC = 'customfield_11163';
const FIELD_NOTES = 'customfield_11161';
const FIELD_EPIC_FEATURE = 'customfield_11145';

const TARGETS_ALL = ['brief.md', 'po-questions.md', 'jira-tech-analysis.md', 'agent-tech-spec.md'];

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
    // no .env is fine: Jira checks simply stay unconfigured
  }
  const get = (k, d = '') => process.env[k] || env[k] || d;
  const baseUrl = get('JIRA_BASE_URL', 'https://brompton.atlassian.net').replace(/\/+$/, '');
  const email = get('JIRA_EMAIL');
  const token = get('JIRA_API_TOKEN');
  return {
    baseUrl,
    email,
    token,
    configured: Boolean(email && token),
    slots: parseSlots(get('JIRA_CHECK_SLOTS', DEFAULT_SLOTS)),
  };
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
    return { lastCompletedSlot: null, lastCheckedAt: null, lastResult: null };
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
    slots: cfg.slots.map((s) => ({ name: s.name, time: s.time })),
    activeSlotKey: active?.key || null,
    lastCompletedSlot: schedule.lastCompletedSlot,
    lastCheckedAt: schedule.lastCheckedAt,
    nextSlot: { name: next.name, time: next.time, day: next.day },
    upToDateForSlot: Boolean(active && schedule.lastCompletedSlot === active.key),
  };
}

// ---------------------------------------------------------------------------
// Jira REST (GET only)
// ---------------------------------------------------------------------------

async function jiraGet(cfg, pathAndQuery) {
  const auth = Buffer.from(`${cfg.email}:${cfg.token}`).toString('base64');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(`${cfg.baseUrl}${pathAndQuery}`, {
      method: 'GET',
      headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`Jira returned ${res.status} for ${pathAndQuery.split('?')[0]}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

const hash = (value) =>
  value == null || value === ''
    ? null
    : crypto.createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex').slice(0, 12);

/** Plain text from Jira rich text (ADF) for notification previews. */
function adfToText(node) {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const inner = Array.isArray(node.content) ? node.content.map(adfToText).join(node.type === 'doc' ? '\n' : ' ') : '';
  return inner;
}

const preview = (text, n = 140) => {
  const t = String(text).replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}...` : t;
};

/** Fetches the live fingerprint of a ticket (and its parent Epic's Feature Descriptions). */
export async function fetchFingerprint(cfg, ticketId, parentEpicId) {
  const fields = `summary,description,updated,comment,${FIELD_AC},${FIELD_NOTES}`;
  const issue = await jiraGet(cfg, `/rest/api/3/issue/${ticketId}?fields=${fields}`);
  const f = issue.fields || {};
  const comments = f.comment?.comments || [];
  const last = comments.reduce(
    (acc, c) => (!acc || new Date(c.updated || c.created) > new Date(acc.updated || acc.created) ? c : acc),
    null
  );

  let epicHash = null;
  let epicUpdated = null;
  if (parentEpicId) {
    try {
      const epic = await jiraGet(cfg, `/rest/api/3/issue/${parentEpicId}?fields=updated,${FIELD_EPIC_FEATURE}`);
      epicHash = hash(epic.fields?.[FIELD_EPIC_FEATURE]);
      epicUpdated = epic.fields?.updated || null;
    } catch {
      // Epic read failures must not hide story changes
    }
  }

  return {
    issueUpdated: f.updated || null,
    parentEpicUpdated: epicUpdated,
    commentCount: comments.length,
    lastCommentId: last?.id || null,
    lastCommentAuthor: last?.author?.displayName || null,
    lastCommentUpdated: last ? last.updated || last.created : null,
    lastCommentPreview: last ? preview(adfToText(last.body)) : null,
    comments: comments.map((c) => ({
      id: c.id,
      author: c.author?.displayName || 'Unknown',
      created: c.created,
      updated: c.updated || c.created,
      text: preview(adfToText(c.body)),
    })),
    fieldsHash: {
      summary: hash(f.summary),
      description: hash(f.description),
      acceptanceCriteria: hash(f[FIELD_AC]),
      storyNotes: hash(f[FIELD_NOTES]),
      epicFeatureDescriptions: epicHash,
    },
  };
}

function targetsFor(manifest, kind) {
  const generated = TARGETS_ALL.filter((name) => {
    if (name === 'brief.md' || name === 'po-questions.md') return true;
    return fs.existsSync(path.join(SCRATCH_WORK_DIR, manifest.ticketId, name));
  });
  if (kind === 'NEW_COMMENT' && !(manifest.openPoQuestionsCount > 0)) {
    return generated.filter((n) => n !== 'po-questions.md').concat(['po-questions.md']);
  }
  return generated;
}

/** Compares a live fingerprint with the stored baseline and returns the change list. */
export function diffFingerprint(manifest, baseline, live) {
  const changes = [];
  const push = (type, summary, extra = {}) =>
    changes.push({
      type,
      author: extra.author || null,
      timestamp: extra.timestamp || live.issueUpdated,
      summary,
      recommendedTargets: targetsFor(manifest, type),
    });

  const knownCommentIds = new Set();
  const baseCount = baseline.commentCount || 0;
  const newComments = live.comments.filter((c) => {
    if (baseline.lastCommentUpdated) return new Date(c.updated) > new Date(baseline.lastCommentUpdated);
    return baseCount === 0 ? true : false;
  });
  for (const c of newComments) {
    knownCommentIds.add(c.id);
    const isEdit = baseline.lastCommentId && live.commentCount <= baseCount && c.created !== c.updated;
    push(isEdit ? 'EDITED_COMMENT' : 'NEW_COMMENT', `${isEdit ? 'Edited' : 'New'} comment by ${c.author}: ${c.text}`, {
      author: c.author,
      timestamp: c.updated,
    });
  }

  const bh = baseline.fieldsHash || {};
  const lh = live.fieldsHash;
  const pairs = [
    ['acceptanceCriteria', 'AC_UPDATED', 'Acceptance Criteria was edited in Jira.'],
    ['storyNotes', 'NOTES_UPDATED', 'Story Notes were edited in Jira.'],
    ['description', 'DESCRIPTION_UPDATED', 'The story description was edited in Jira.'],
    ['summary', 'SUMMARY_UPDATED', 'The story title was changed in Jira.'],
    ['epicFeatureDescriptions', 'EPIC_UPDATED', 'The parent Epic Feature Descriptions were edited in Jira.'],
  ];
  for (const [key, type, summary] of pairs) {
    if (bh[key] !== undefined && bh[key] !== lh[key]) push(type, summary);
  }
  return changes;
}

function baselineFields(live, nowIso, slotKey) {
  const { comments, lastCommentPreview, ...rest } = live;
  return { ...rest, lastSyncedAt: nowIso, lastCheckedAt: nowIso, lastCheckedSlot: slotKey || null };
}

// ---------------------------------------------------------------------------
// Ticket-level operations
// ---------------------------------------------------------------------------

async function readManifest(ticketId) {
  const p = path.join(SCRATCH_WORK_DIR, ticketId, 'manifest.json');
  return { path: p, data: JSON.parse(await fsp.readFile(p, 'utf8')) };
}

async function saveManifest(p, data) {
  await fsp.writeFile(p, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

export async function listCheckableTicketIds() {
  const entries = await fsp.readdir(SCRATCH_WORK_DIR, { withFileTypes: true });
  const ids = [];
  for (const e of entries) {
    if (!e.isDirectory() || e.name.startsWith('_') || !/^BS-\d+$/.test(e.name)) continue;
    try {
      const { data } = await readManifest(e.name);
      if (data.workflowStage !== 'DONE') ids.push(e.name);
    } catch {
      // skip folders without a manifest
    }
  }
  return ids.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export async function checkTicket(cfg, ticketId, slotKey) {
  const { path: mPath, data: manifest } = await readManifest(ticketId);
  const nowIso = new Date().toISOString();
  const live = await fetchFingerprint(cfg, ticketId, manifest.parentEpicId);
  const existing = manifest.jiraSync;

  if (!existing || !existing.lastSyncedAt) {
    // First check: take the baseline. Comments newer than the last local update count as changes.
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
    return { ticketId, stale: pendingChanges.length > 0, changes: pendingChanges, baselineCreated: true };
  }

  const changes = diffFingerprint(manifest, existing, live);
  const merged = { ...existing, lastCheckedAt: nowIso, lastCheckedSlot: slotKey || existing.lastCheckedSlot || null };
  if (changes.length > 0) {
    // Keep earlier unacknowledged changes; add only ones we have not recorded yet.
    const seen = new Set((existing.pendingChanges || []).map((c) => `${c.type}|${c.timestamp}|${c.summary}`));
    const fresh = changes.filter((c) => !seen.has(`${c.type}|${c.timestamp}|${c.summary}`));
    merged.pendingChanges = [...(existing.pendingChanges || []), ...fresh];
    merged.stale = true;
  }
  manifest.jiraSync = merged;
  await saveManifest(mPath, manifest);
  return { ticketId, stale: Boolean(merged.stale), changes: merged.pendingChanges || [], baselineCreated: false };
}

/** Takes the current Jira state as the new baseline and clears the notification. */
export async function acknowledgeTicket(ticketId) {
  const cfg = loadEnvConfig();
  const { path: mPath, data: manifest } = await readManifest(ticketId);
  const nowIso = new Date().toISOString();
  if (cfg.configured) {
    const live = await fetchFingerprint(cfg, ticketId, manifest.parentEpicId);
    const active = getActiveSlot(cfg.slots);
    manifest.jiraSync = {
      ...baselineFields(live, nowIso, active?.key),
      stale: false,
      pendingChanges: [],
    };
  } else {
    manifest.jiraSync = {
      ...(manifest.jiraSync || {}),
      lastSyncedAt: nowIso,
      stale: false,
      pendingChanges: [],
    };
  }
  await saveManifest(mPath, manifest);
  return { ticketId, acknowledged: true, baselineRefreshed: cfg.configured };
}

// ---------------------------------------------------------------------------
// Run a check across tickets, honoring the 3x-daily slot rule
// ---------------------------------------------------------------------------

export async function runCheck({ slotAware = false, force = false, ticketId = null } = {}) {
  const cfg = loadEnvConfig();
  const status = await getScheduleStatus();
  if (!cfg.configured) {
    return { configured: false, skippedBySchedule: false, checkedCount: 0, staleTickets: [], errors: [], schedule: status };
  }

  const active = getActiveSlot(cfg.slots);
  if (slotAware && !force) {
    if (!active) return { configured: true, skippedBySchedule: true, reason: 'before-first-slot', checkedCount: 0, staleTickets: [], errors: [], schedule: status };
    if (status.lastCompletedSlot === active.key) {
      return { configured: true, skippedBySchedule: true, reason: 'slot-already-ran', checkedCount: 0, staleTickets: [], errors: [], schedule: status };
    }
  }

  const ids = ticketId ? [ticketId] : await listCheckableTicketIds();
  const staleTickets = [];
  const errors = [];
  let checkedCount = 0;
  for (const id of ids) {
    try {
      const r = await checkTicket(cfg, id, active?.key);
      checkedCount += 1;
      if (r.stale) staleTickets.push(id);
    } catch (err) {
      errors.push({ ticketId: id, error: err.message });
    }
  }

  // A full-board check completes the slot. A single-ticket manual check does not.
  if (!ticketId && errors.length < ids.length) {
    await writeSchedule({
      lastCompletedSlot: active?.key || status.lastCompletedSlot,
      lastCheckedAt: new Date().toISOString(),
      lastResult: { checkedCount, staleTickets, errorCount: errors.length },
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
    else if (cmd === 'status') out = await getScheduleStatus();
    else {
      console.error('Usage: node dashboard/jira-sync.mjs check [--slot-aware] [BS-XXXX] | ack BS-XXXX | status');
      process.exit(2);
    }
    console.log(JSON.stringify(out, null, 2));
  } catch (err) {
    console.error(`jira-sync failed: ${err.message}`);
    process.exit(1);
  }
}
