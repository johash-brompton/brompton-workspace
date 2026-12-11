#!/usr/bin/env node
// Token ledger, slice 1 (DASH-7): a read-only importer of Claude Code session files into one
// rebuildable SQLite file, plus a command-line baseline report.
//
//   node scripts/token-ledger.mjs import [--projects <dir>] [--db <file>] [--workspace <dir>]
//   node scripts/token-ledger.mjs report [--db <file>] [--top N] [--session <id>]
//
// Design: .scratch/work/_discussions/2026-12-11-observability-layer-for-the-workflow/notes.md
// (Q2 unit observed, Q5 capture, Q6 storage, Q8 privacy). The database keeps numbers and labels
// only, plus a pointer to the source file. Prompt text, thinking, tool input and output, command
// text, file contents and session titles are read in memory to find a label and never stored.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// node:sqlite is still flagged experimental on Node 22; keep its one warning out of the report.
const emitWarning = process.emitWarning;
process.emitWarning = (warning, ...rest) => {
  if (String(warning?.message ?? warning).includes('SQLite')) return;
  return emitWarning.call(process, warning, ...rest);
};
let DatabaseSync;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch {
  console.error(`token-ledger: node:sqlite is not available on Node ${process.versions.node}. It needs Node >= 22.13.0 (package.json engines).`);
  process.exit(1);
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_WORKSPACE = path.resolve(HERE, '..');
export const DEFAULT_DB = path.join(DEFAULT_WORKSPACE, '.scratch', 'ledger', 'token-ledger.sqlite');
export function defaultProjectsDir(workspace = DEFAULT_WORKSPACE) {
  return path.join(os.homedir(), '.claude', 'projects', workspace.replace(/[^A-Za-z0-9]/g, '-'));
}

const TOKEN_KEYS = ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens'];
const JOB_RE = /\b(BS-\d{2,6}|SEC-\d+|DASH-\d+)\b/;
const DISCUSSION_RE = /_discussions[\\/]+(\d{4}-\d{2}-\d{2}-[a-z0-9-]+)/i;
const COMMAND_RE = /<command-name>\/?([^<\s]+)<\/command-name>/;
const ARGS_RE = /<command-args>([^<]*)<\/command-args>/;
const SKILL_NAME_RE = /^[a-z0-9][a-z0-9:_-]*$/i;
// Built-in slash commands are not skills.
const BUILTIN_COMMANDS = new Set(['model', 'autocompact', 'compact', 'clear', 'config', 'permissions', 'fast', 'effort', 'help', 'login', 'logout',
  'resume', 'status', 'cost', 'usage', 'context', 'memory', 'init', 'mcp', 'hooks', 'agents', 'plugin', 'plugins', 'doctor', 'exit', 'rewind',
  'add-dir', 'output-style', 'theme', 'vim', 'terminal-setup', 'ide', 'export', 'statusline', 'bug', 'feedback', 'release-notes', 'upgrade']);

const norm = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
const isInside = (ws, p) => norm(p) === norm(ws) || norm(p).startsWith(`${norm(ws)}/`);

function userText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter((b) => b?.type === 'text').map((b) => b.text || '').join('\n');
}
const stripReminders = (t) => t.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').replace(/<local-command-stdout>[\s\S]*?<\/local-command-stdout>/g, '');
const skillFromCommand = (name) => (name && SKILL_NAME_RE.test(name) && !BUILTIN_COMMANDS.has(name.toLowerCase()) ? name : null);

function jobFromCwd(workspace, cwd) {
  if (!cwd || !isInside(workspace, cwd)) return null;
  const rel = norm(cwd).slice(norm(workspace).length + 1).split('/');
  if (rel[0] !== '.scratch' || rel[1] !== 'work' || !rel[2]) return null;
  const original = String(cwd).replace(/\\/g, '/').split('/');
  const name = original[original.length - rel.length + 2];
  if (rel[2] === '_discussions' && rel[3]) return `discussion:${original[original.length - rel.length + 3]}`;
  const m = JOB_RE.exec(name);
  return m && m[1] === name ? name : null;
}

// Parse one session or helper file into labels and de-duplicated messages (in file order).
export function parseSessionFile(file, workspace) {
  const out = { file, firstTs: null, lastTs: null, firstCwd: null, badLines: 0, model: null,
    branchJob: null, argsJob: null, firstMessageJob: null, discussionJob: null, cwdJob: null,
    firstSkill: null, firstSkillSource: 'none', messages: new Map(), toolUseSkill: new Map() };
  let currentCommandSkill = null;
  let sawFirstMessage = false;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let r;
    try { r = JSON.parse(line); } catch { out.badLines++; continue; }
    if (r.timestamp) {
      if (!out.firstTs || r.timestamp < out.firstTs) out.firstTs = r.timestamp;
      if (!out.lastTs || r.timestamp > out.lastTs) out.lastTs = r.timestamp;
    }
    if (r.cwd) {
      if (!out.firstCwd) out.firstCwd = r.cwd;
      if (!out.cwdJob) out.cwdJob = jobFromCwd(workspace, r.cwd);
    }
    if (r.gitBranch && !out.branchJob) out.branchJob = JOB_RE.exec(r.gitBranch)?.[1] ?? null;

    if (r.type === 'user' && !r.isMeta && r.message) {
      const raw = userText(r.message.content);
      if (!raw) continue;
      const text = stripReminders(raw);
      const cmd = COMMAND_RE.exec(text);
      if (cmd) {
        const skill = skillFromCommand(cmd[1]);
        if (skill) {
          currentCommandSkill = skill;
          if (!out.firstSkill) { out.firstSkill = skill; out.firstSkillSource = 'command'; }
        }
        if (!out.argsJob) out.argsJob = JOB_RE.exec(ARGS_RE.exec(text)?.[1] ?? '')?.[1] ?? null;
      }
      if (!sawFirstMessage && text.trim()) {
        sawFirstMessage = true;
        out.firstMessageJob = JOB_RE.exec(text)?.[1] ?? null;
      }
      if (!out.discussionJob) {
        const d = DISCUSSION_RE.exec(text);
        if (d) out.discussionJob = `discussion:${d[1]}`;
      }
      continue;
    }

    if (r.type === 'assistant' && r.message?.usage && r.message.id) {
      const skill = r.attributionSkill || null;
      if (skill && !out.firstSkill) { out.firstSkill = skill; out.firstSkillSource = 'attribution'; }
      const effective = skill || currentCommandSkill;
      if (Array.isArray(r.message.content)) {
        for (const b of r.message.content) if (b?.type === 'tool_use' && b.id) out.toolUseSkill.set(b.id, effective);
      }
      const model = r.message.model && r.message.model !== '<synthetic>' ? r.message.model : null;
      if (model && !out.model) out.model = model;
      const existing = out.messages.get(r.message.id);
      if (existing) {
        if (!existing.skill && effective) existing.skill = effective;
        continue;
      }
      const u = r.message.usage;
      out.messages.set(r.message.id, {
        id: r.message.id, ts: r.timestamp ?? null, model: r.message.model ?? null, skill: effective,
        tokens: TOKEN_KEYS.map((k) => Number(u[k]) || 0),
      });
    }
  }
  return out;
}

function pickJob(p) {
  if (p.branchJob) return [p.branchJob, 'branch'];
  if (p.argsJob) return [p.argsJob, 'command-args'];
  if (p.firstMessageJob) return [p.firstMessageJob, 'first-message'];
  if (p.discussionJob) return [p.discussionJob, 'discussion'];
  if (p.cwdJob) return [p.cwdJob, 'cwd'];
  return ['unassigned', 'none'];
}

const SCHEMA = `
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS import_runs;
CREATE TABLE sessions (
  id TEXT PRIMARY KEY, parent_id TEXT, kind TEXT NOT NULL, agent_type TEXT, model TEXT,
  job TEXT NOT NULL, job_source TEXT NOT NULL, skill TEXT NOT NULL, skill_source TEXT NOT NULL,
  started_at TEXT, ended_at TEXT, resumed INTEGER NOT NULL, first_prompt_tokens INTEGER, source_path TEXT NOT NULL);
CREATE TABLE messages (
  message_id TEXT PRIMARY KEY, session_id TEXT NOT NULL, ts TEXT, model TEXT, skill TEXT NOT NULL,
  input_tokens INTEGER NOT NULL, cache_creation_input_tokens INTEGER NOT NULL,
  cache_read_input_tokens INTEGER NOT NULL, output_tokens INTEGER NOT NULL);
CREATE INDEX messages_session ON messages(session_id);
CREATE TABLE import_runs (
  imported_at TEXT NOT NULL, projects_dir TEXT NOT NULL, files_read INTEGER NOT NULL, sessions INTEGER NOT NULL,
  helpers INTEGER NOT NULL, messages INTEGER NOT NULL, skipped_outside_workspace INTEGER NOT NULL,
  skipped_no_cwd INTEGER NOT NULL, bad_lines INTEGER NOT NULL);`;

// Read every session file and rebuild the database in one transaction.
export function importLedger({ projectsDir = defaultProjectsDir(), dbPath = DEFAULT_DB, workspace = DEFAULT_WORKSPACE } = {}) {
  const units = [];
  let skippedOutside = 0;
  let skippedNoCwd = 0;
  let filesRead = 0;
  let badLines = 0;
  for (const name of fs.readdirSync(projectsDir).filter((f) => f.endsWith('.jsonl')).sort()) {
    const sessionId = name.slice(0, -'.jsonl'.length);
    const parsed = parseSessionFile(path.join(projectsDir, name), workspace);
    filesRead++;
    badLines += parsed.badLines;
    if (!parsed.firstCwd) { skippedNoCwd++; continue; }
    if (!isInside(workspace, parsed.firstCwd)) { skippedOutside++; continue; }
    const [job, jobSource] = pickJob(parsed);
    const session = { id: sessionId, parentId: null, kind: 'session', agentType: null, parsed, job, jobSource,
      skill: parsed.firstSkill ?? '(none)', skillSource: parsed.firstSkillSource };
    units.push(session);
    const subDir = path.join(projectsDir, sessionId, 'subagents');
    if (!fs.existsSync(subDir)) continue;
    const helpers = [];
    for (const h of fs.readdirSync(subDir).filter((f) => f.endsWith('.jsonl')).sort()) {
      const base = h.slice(0, -'.jsonl'.length);
      const metaPath = path.join(subDir, `${base}.meta.json`);
      let meta = {};
      try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch { /* helper without meta keeps nulls */ }
      const hp = parseSessionFile(path.join(subDir, h), workspace);
      filesRead++;
      badLines += hp.badLines;
      helpers.push({ id: `${sessionId}/${base}`, meta, parsed: hp });
    }
    // Launching tool calls can sit in the parent or in another helper (nested helpers).
    const launchSkill = new Map(parsed.toolUseSkill);
    for (const h of helpers) for (const [k, v] of h.parsed.toolUseSkill) if (!launchSkill.has(k)) launchSkill.set(k, v);
    for (const h of helpers) {
      const launcher = launchSkill.get(h.meta.toolUseId) ?? null;
      const parentId = h.meta.parentAgentId && helpers.some((x) => x.id === `${sessionId}/agent-${h.meta.parentAgentId}`)
        ? `${sessionId}/agent-${h.meta.parentAgentId}` : sessionId;
      units.push({ id: h.id, parentId, kind: 'helper', agentType: h.meta.agentType ?? null, parsed: h.parsed, job, jobSource: 'parent',
        skill: h.parsed.firstSkill ?? launcher ?? '(none)', skillSource: h.parsed.firstSkill ? h.parsed.firstSkillSource : launcher ? 'launcher' : 'none',
        launcher, metaModel: h.meta.model ?? null });
    }
  }

  // A message id counts once, in the file where it first appears: earliest start, then earliest end.
  units.sort((a, b) => (a.parsed.firstTs ?? '').localeCompare(b.parsed.firstTs ?? '')
    || (a.parsed.lastTs ?? '').localeCompare(b.parsed.lastTs ?? '') || a.id.localeCompare(b.id));
  const claimed = new Set();
  for (const u of units) {
    u.own = [];
    u.resumed = false;
    for (const m of u.parsed.messages.values()) {
      if (claimed.has(m.id)) { u.resumed = true; continue; }
      claimed.add(m.id);
      u.own.push(m);
    }
    // Zero-usage records (model "<synthetic>", local errors) are not a real first request.
    const first = u.own.filter((m) => m.tokens[0] + m.tokens[1] + m.tokens[2] > 0)
      .sort((a, b) => (a.ts ?? '').localeCompare(b.ts ?? ''))[0];
    u.firstPrompt = first ? first.tokens[0] + first.tokens[1] + first.tokens[2] : null;
  }

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  try {
    db.exec('BEGIN');
    db.exec(SCHEMA);
    const insS = db.prepare('INSERT INTO sessions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    const insM = db.prepare('INSERT INTO messages VALUES (?,?,?,?,?,?,?,?,?)');
    let messages = 0;
    for (const u of units) {
      insS.run(u.id, u.parentId, u.kind, u.agentType, u.parsed.model ?? u.metaModel ?? null, u.job, u.jobSource, u.skill, u.skillSource,
        u.parsed.firstTs, u.parsed.lastTs, u.resumed ? 1 : 0, u.firstPrompt, u.parsed.file);
      for (const m of u.own) {
        insM.run(m.id, u.id, m.ts, m.model, m.skill ?? u.launcher ?? '(none)', ...m.tokens);
        messages++;
      }
    }
    const sessions = units.filter((u) => u.kind === 'session').length;
    db.prepare('INSERT INTO import_runs VALUES (?,?,?,?,?,?,?,?,?)').run(new Date().toISOString(), projectsDir, filesRead, sessions,
      units.length - sessions, messages, skippedOutside, skippedNoCwd, badLines);
    db.exec('COMMIT');
    return { filesRead, sessions, helpers: units.length - sessions, messages, skippedOutside, skippedNoCwd, badLines };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.close();
  }
}

const TOK = 'SUM(input_tokens) i, SUM(cache_creation_input_tokens) cw, SUM(cache_read_input_tokens) cr, SUM(output_tokens) o';
const vec = (r) => [Number(r?.i) || 0, Number(r?.cw) || 0, Number(r?.cr) || 0, Number(r?.o) || 0];
const total = (t) => t.reduce((a, b) => a + b, 0);

function stats(values) {
  if (!values.length) return { n: 0, min: null, median: null, mean: null, max: null };
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  const median = s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
  return { n: s.length, min: s[0], median, mean: Math.round(total(s) / s.length), max: s[s.length - 1] };
}

// Read the database into plain numbers. Stable across re-imports (no import timestamp).
export function readReport(dbPath = DEFAULT_DB) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const own = new Map(db.prepare(`SELECT session_id id, ${TOK}, COUNT(*) n FROM messages GROUP BY session_id`).all().map((r) => [r.id, r]));
    const all = db.prepare('SELECT * FROM sessions ORDER BY id').all();
    const rootOf = (s) => { let cur = s; while (cur.parent_id) cur = all.find((x) => x.id === cur.parent_id) ?? { parent_id: null, id: cur.parent_id }; return cur.id; };
    const sessions = all.filter((s) => s.kind === 'session').map((s) => {
      const helpers = all.filter((h) => h.kind === 'helper' && rootOf(h) === s.id);
      const helperTokens = helpers.map((h) => vec(own.get(h.id))).reduce((a, t) => a.map((x, i) => x + t[i]), [0, 0, 0, 0]);
      const ownTokens = vec(own.get(s.id));
      return { id: s.id, job: s.job, skill: s.skill, startedAt: s.started_at, resumed: !!s.resumed, messages: Number(own.get(s.id)?.n) || 0,
        helperCount: helpers.length, own: ownTokens, helpers: helperTokens, total: total(ownTokens) + total(helperTokens) };
    }).sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));
    const bySkill = db.prepare(`SELECT skill, COUNT(*) n, ${TOK} FROM messages GROUP BY skill`).all()
      .map((r) => ({ skill: r.skill, messages: Number(r.n), tokens: vec(r), total: total(vec(r)) }))
      .sort((a, b) => b.total - a.total || a.skill.localeCompare(b.skill));
    const byJob = db.prepare(`SELECT s.job job, COUNT(DISTINCT CASE WHEN s.kind = 'session' THEN s.id END) n, ${TOK}
      FROM messages m JOIN sessions s ON s.id = m.session_id GROUP BY s.job`).all()
      .map((r) => ({ job: r.job, sessions: Number(r.n), tokens: vec(r), total: total(vec(r)) }))
      .sort((a, b) => b.total - a.total || a.job.localeCompare(b.job));
    const fresh = stats(all.filter((s) => s.kind === 'session' && !s.resumed && s.first_prompt_tokens != null).map((s) => Number(s.first_prompt_tokens)));
    const top = all.filter((s) => s.kind === 'session');
    const unassignedCount = top.filter((s) => s.job === 'unassigned').length;
    const t = vec(db.prepare(`SELECT ${TOK} FROM messages`).get());
    const range = db.prepare("SELECT MIN(started_at) a, MAX(ended_at) b FROM sessions WHERE kind = 'session'").get();
    return {
      sessions, bySkill, byJob, fresh,
      unassigned: { count: unassignedCount, total: top.length, share: top.length ? unassignedCount / top.length : 0 },
      baseline: {
        sessions: top.length, helpers: all.length - top.length, messages: Number(db.prepare('SELECT COUNT(*) n FROM messages').get().n),
        resumed: top.filter((s) => s.resumed).length, skillLabelled: top.filter((s) => s.skill !== '(none)').length,
        from: range.a, to: range.b, tokens: t, total: total(t),
      },
    };
  } finally {
    db.close();
  }
}

const fmt = (n) => (n == null ? '-' : Number(n).toLocaleString('en-GB'));
const pct = (x) => `${(x * 100).toFixed(1)}%`;

function table(headers, rows) {
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  const line = (cells) => cells.map((c, i) => (i === 0 ? String(c).padEnd(widths[i]) : String(c).padStart(widths[i]))).join('  ');
  return [line(headers), widths.map((w) => '-'.repeat(w)).join('  '), ...rows.map(line)].join('\n');
}

const TOKEN_HEADERS = ['input', 'cache write', 'cache read', 'output', 'total'];
const tokenCells = (t) => [...t.map(fmt), fmt(total(t))];

export function formatReport(r, { top = 15 } = {}) {
  const b = r.baseline;
  const out = [];
  out.push('TOKEN LEDGER — baseline (Claude Code sessions in this workspace)');
  out.push(`Sessions ${fmt(b.sessions)} (resumed ${fmt(b.resumed)}, with a skill label ${fmt(b.skillLabelled)}), helpers ${fmt(b.helpers)}, distinct messages ${fmt(b.messages)}`);
  out.push(`From ${b.from ?? '-'} to ${b.to ?? '-'}`);
  out.push('');
  out.push(table(['all tokens', ...TOKEN_HEADERS], [['total', ...tokenCells(b.tokens)]]));
  out.push('');
  out.push(`Unassigned sessions: ${fmt(r.unassigned.count)} of ${fmt(r.unassigned.total)} (${pct(r.unassigned.share)})`);
  const f = r.fresh;
  out.push(`Fresh-session cost (prompt size of the first message, ${fmt(f.n)} non-resumed sessions): median ${fmt(f.median)}, mean ${fmt(f.mean)}, min ${fmt(f.min)}, max ${fmt(f.max)}`);
  out.push('');
  out.push('Per skill (helpers count under the skill that launched them)');
  out.push(table(['skill', 'messages', ...TOKEN_HEADERS], r.bySkill.map((s) => [s.skill, fmt(s.messages), ...tokenCells(s.tokens)])));
  out.push('');
  out.push(`Per job (top ${top} of ${r.byJob.length}, helpers included)`);
  out.push(table(['job', 'sessions', ...TOKEN_HEADERS], r.byJob.slice(0, top).map((j) => [j.job, fmt(j.sessions), ...tokenCells(j.tokens)])));
  out.push('');
  out.push(`Per session (top ${top} of ${r.sessions.length}; own tokens plus helpers)`);
  out.push(table(['session', 'job', 'skill', 'helpers', 'own total', 'helper total', 'total'],
    r.sessions.slice(0, top).map((s) => [s.id, s.job, s.skill, fmt(s.helperCount), fmt(total(s.own)), fmt(total(s.helpers)), fmt(s.total)])));
  return out.join('\n');
}

export function formatSession(dbPath, id) {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const rows = db.prepare(`SELECT s.id, s.kind, s.agent_type, s.job, s.skill, s.resumed, s.source_path, COUNT(m.message_id) n,
      SUM(m.input_tokens) i, SUM(m.cache_creation_input_tokens) cw, SUM(m.cache_read_input_tokens) cr, SUM(m.output_tokens) o
      FROM sessions s LEFT JOIN messages m ON m.session_id = s.id WHERE s.id = ? OR s.id LIKE ? GROUP BY s.id ORDER BY s.kind DESC, s.id`)
      .all(id, `${id}/%`);
    if (!rows.length) return `No session ${id} in the ledger.`;
    const sumRow = rows.map(vec).reduce((a, t) => a.map((x, i) => x + t[i]), [0, 0, 0, 0]);
    const lines = [`Session ${id}: job ${rows[0].job}, skill ${rows[0].skill}${rows[0].resumed ? ', resumed' : ''}`, `Source: ${rows[0].source_path}`, ''];
    lines.push(table(['row', 'messages', ...TOKEN_HEADERS], [
      ...rows.map((r) => [r.kind === 'helper' ? `  helper ${r.id.split('/').pop()} (${r.agent_type ?? '?'})` : 'session', fmt(r.n), ...tokenCells(vec(r))]),
      ['total', fmt(rows.reduce((a, r) => a + Number(r.n), 0)), ...tokenCells(sumRow)],
    ]));
    return lines.join('\n');
  } finally {
    db.close();
  }
}

function arg(argv, name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const command = argv[0] ?? 'report';
  const dbPath = path.resolve(arg(argv, '--db') ?? DEFAULT_DB);
  if (command === 'import') {
    const workspace = path.resolve(arg(argv, '--workspace') ?? DEFAULT_WORKSPACE);
    const projectsDir = path.resolve(arg(argv, '--projects') ?? defaultProjectsDir(workspace));
    const res = importLedger({ projectsDir, dbPath, workspace });
    console.log(`Imported ${res.sessions} sessions and ${res.helpers} helpers (${res.messages} distinct messages) from ${res.filesRead} files into ${dbPath}.`);
    console.log(`Skipped: ${res.skippedOutside} outside the workspace, ${res.skippedNoCwd} with no working folder. Unreadable lines: ${res.badLines}.`);
  } else if (command === 'report') {
    if (!fs.existsSync(dbPath)) {
      console.error(`token-ledger: no database at ${dbPath}. Run: node scripts/token-ledger.mjs import`);
      process.exit(1);
    }
    const session = arg(argv, '--session');
    console.log(session ? formatSession(dbPath, session) : formatReport(readReport(dbPath), { top: Number(arg(argv, '--top')) || 15 }));
  } else {
    console.error('Usage: node scripts/token-ledger.mjs import|report [--db <file>] [--projects <dir>] [--workspace <dir>] [--top N] [--session <id>]');
    process.exit(2);
  }
}
