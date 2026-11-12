#!/usr/bin/env node
// Collects read-only facts for /daily-update: what happened "yesterday" (since the last
// stand-up note) and "today" (local midnight to now). It reads ticket manifests,
// .wiki/LOG.md, dashboard todos, git history, GitHub PRs, and Claude Code / Cursor
// session transcripts. It never writes outside --out and never calls Jira (the skill
// reads Jira through the read-only MCP).
//
// Usage: node scripts/daily-update-gather.mjs [--date YYYY-MM-DD] [--vault DIR]
//          [--folder Stand-ups] [--out FILE] [--no-gh] [--home DIR]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const WORKSPACE = path.resolve(__dirname, '..');
const DAY = 86_400_000;
const MAX_LOOKBACK_DAYS = 14;

// ---------- dates (always local time: the developer's stand-up day) ----------
export function ymd(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function localMidnight(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function previousWorkingDay(dateStr) {
  const d = localMidnight(dateStr);
  do d.setDate(d.getDate() - 1); while (d.getDay() === 0 || d.getDay() === 6);
  return d;
}
function dayLabel(d) {
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Yesterday starts the day after the newest earlier note, else on the previous working day. */
export function computeWindows(dateStr, noteDates, now = new Date()) {
  const todayStart = localMidnight(dateStr);
  const todayEnd = new Date(Math.min(todayStart.getTime() + DAY, Math.max(now.getTime(), todayStart.getTime())));
  const earlier = noteDates.filter((d) => d < dateStr).sort();
  let yStart;
  let basis;
  if (earlier.length) {
    yStart = localMidnight(earlier[earlier.length - 1]);
    yStart.setDate(yStart.getDate() + 1);
    basis = `day after last note (${earlier[earlier.length - 1]})`;
  } else {
    yStart = previousWorkingDay(dateStr);
    basis = 'previous working day (no earlier note)';
  }
  const floor = new Date(todayStart.getTime() - MAX_LOOKBACK_DAYS * DAY);
  if (yStart < floor) { yStart = floor; basis += `, capped at ${MAX_LOOKBACK_DAYS} days`; }
  if (yStart >= todayStart) { yStart = previousWorkingDay(dateStr); basis = 'previous working day'; }
  const lastDay = new Date(todayStart.getTime() - DAY);
  const label = ymd(yStart) === ymd(lastDay) ? dayLabel(yStart) : `${dayLabel(yStart)} to ${dayLabel(lastDay)}`;
  return {
    yesterday: { start: yStart.toISOString(), end: todayStart.toISOString(), label, basis },
    today: { start: todayStart.toISOString(), end: todayEnd.toISOString(), label: dayLabel(todayStart) },
  };
}
export function bucketOf(ts, windows) {
  const t = new Date(ts).getTime();
  if (Number.isNaN(t)) return null;
  for (const k of ['yesterday', 'today']) {
    if (t >= Date.parse(windows[k].start) && t < Date.parse(windows[k].end)) return k;
  }
  return null;
}

// ---------- vault ----------
export function findVault(home = os.homedir()) {
  if (process.env.DAILY_UPDATE_VAULT) return process.env.DAILY_UPDATE_VAULT;
  const bases = [];
  // OneDrive folders are often reparse points, so Dirent.isDirectory() is false; probe by name.
  try {
    for (const n of fs.readdirSync(home)) {
      if (/^OneDrive/i.test(n)) bases.push(path.join(home, n, 'Documents'), path.join(home, n));
    }
  } catch { /* no home listing */ }
  bases.push(path.join(home, 'Documents'), home);
  for (const base of bases) {
    let names = [];
    try { names = fs.readdirSync(base); } catch { continue; }
    for (const n of names) {
      if (fs.existsSync(path.join(base, n, '.obsidian'))) return path.join(base, n);
    }
  }
  return null;
}

// ---------- ticket ids ----------
export function ticketPrefixes(workDir) {
  const set = new Set(['BS']);
  try {
    for (const n of fs.readdirSync(workDir)) {
      const m = /^([A-Z]+)-/.exec(n);
      if (m) set.add(m[1]);
    }
  } catch { /* no work dir */ }
  return [...set];
}
export function ticketRegex(prefixes) {
  return new RegExp(`\\b(?:${prefixes.join('|')})-(?:CVE-\\d{4}-\\d+|\\d+)\\b`, 'g');
}
function idsIn(text, re) {
  return [...new Set((String(text).match(re) || []))];
}
function clip(s, n = 240) {
  const t = String(s).replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

// ---------- workspace sources ----------
function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return null; }
}
export function gatherTickets(workDir, windows) {
  const tickets = [];
  let names = [];
  try { names = fs.readdirSync(workDir); } catch { return tickets; }
  for (const name of names) {
    if (name.startsWith('_') || !/^[A-Z]+-/.test(name)) continue;
    const dir = path.join(workDir, name);
    const m = readJson(path.join(dir, 'manifest.json'));
    if (!m) continue;
    tickets.push({
      id: m.ticketId || name,
      title: m.title || '',
      type: m.ticketType || '',
      stage: m.workflowStage || '',
      openPoQuestions: m.openPoQuestionsCount ?? null,
      red: m.requirementsSummary?.red ?? null,
      workingFallback: m.workingFallbackAvailable ?? null,
      shippedTo: m.shippedTo || null,
      devopsAwaitingApproval: Boolean(m.devops && m.devops.owned && !m.devops.approvedBy),
      jiraStale: Boolean(m.jiraSync?.stale),
      siblingStale: Boolean(m.siblingSync?.stale),
      // Date-only, written by the skills; file mtimes are not used because a git checkout resets them all.
      lastUpdated: m.lastUpdated || null,
      lastUpdatedIn: m.lastUpdated ? bucketOf(localMidnight(m.lastUpdated).getTime() + 12 * 3_600_000, windows) : null,
    });
  }
  return tickets;
}

export function parseLog(text, windows, re) {
  const out = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const h = /^## \[(\d{4}-\d{2}-\d{2})\] ([\w-]+) \| (.+)$/.exec(lines[i]);
    if (!h) continue;
    const b = bucketOf(localMidnight(h[1]).getTime() + 12 * 3_600_000, windows);
    if (!b) continue;
    out.push({ bucket: b, date: h[1], kind: h[2], summary: clip(h[3], 200), tickets: idsIn(h[3], re) });
  }
  return out;
}

export function gatherTodos(file, windows, dateStr) {
  const data = readJson(file);
  const out = { done: [], planned: [], open: [] };
  for (const t of data?.tasks || []) {
    const item = { title: clip(t.title, 160), status: t.status, plannedFor: t.plannedFor || '', notes: clip(t.notes || '', 160) };
    const b = t.completedAt ? bucketOf(t.completedAt, windows) : null;
    if (t.status === 'done' && b) out.done.push({ ...item, bucket: b, at: t.completedAt });
    else if (t.status !== 'done' && t.plannedFor && t.plannedFor <= dateStr) out.planned.push(item);
    else if (t.status !== 'done') out.open.push(item);
  }
  out.open = out.open.slice(0, 15);
  return out;
}

// ---------- git ----------
function git(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20_000 }).trim();
}
export function gitRepos(workspace) {
  const repos = [{ name: 'brompton-workspace', dir: workspace }];
  for (const e of fs.readdirSync(workspace, { withFileTypes: true })) {
    if (e.isDirectory() && e.name.startsWith('brompton-') && fs.existsSync(path.join(workspace, e.name, '.git'))) {
      repos.push({ name: e.name, dir: path.join(workspace, e.name) });
    }
  }
  return repos;
}
export function gatherGit(workspace, windows, gaps) {
  const out = [];
  for (const repo of gitRepos(workspace)) {
    try {
      const email = git(repo.dir, ['config', 'user.email']);
      const log = git(repo.dir, ['log', '--all', `--author=${email}`, `--since=${windows.yesterday.start}`,
        `--until=${windows.today.end}`, '--no-merges', '--format=%h%x09%aI%x09%s']);
      const commits = log ? log.split('\n').map((l) => {
        const [sha, at, subject] = l.split('\t');
        return { sha, at, bucket: bucketOf(at, windows), subject: clip(subject, 160) };
      }).filter((c) => c.bucket) : [];
      const branch = git(repo.dir, ['branch', '--show-current']) || '(detached)';
      const dirty = git(repo.dir, ['status', '--porcelain']).split('\n').filter(Boolean).length;
      if (commits.length || dirty || repo.name !== 'brompton-workspace') out.push({ repo: repo.name, branch, uncommittedFiles: dirty, commits });
    } catch (e) {
      gaps.push(`git read failed in ${repo.name}: ${clip(e.message, 120)}`);
    }
  }
  return out;
}
export function gatherPrs(windows, gaps) {
  try {
    const since = ymd(new Date(windows.yesterday.start));
    const raw = execFileSync('gh', ['search', 'prs', '--author=@me', `--updated=>=${since}`, '--limit', '30',
      '--json', 'repository,number,title,state,url,updatedAt,isDraft'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30_000 });
    return JSON.parse(raw).map((p) => ({
      repo: p.repository?.nameWithOwner || p.repository?.name, number: p.number, title: clip(p.title, 140),
      state: p.state, draft: p.isDraft, url: p.url, updatedAt: p.updatedAt, bucket: bucketOf(p.updatedAt, windows),
    }));
  } catch (e) {
    gaps.push(`GitHub PR search unavailable (gh): ${clip(e.message, 100)}`);
    return [];
  }
}

// ---------- session transcripts ----------
function textOf(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter((c) => c && c.type === 'text').map((c) => c.text).join('\n');
}
const NOISE = /^(<local-command|<command-message>|<system-reminder>|Caveat:|\[Request interrupted)/;

/** Digest one Claude Code session file into per-bucket summaries. */
export async function digestClaudeSession(file, windows, re, project) {
  const per = {};
  const get = (b) => (per[b] ??= { prompts: [], skills: new Set(), tickets: new Set(), recaps: [], asks: [], first: null, last: null });
  let cwd = null;
  let title = null;
  const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: 'utf8' }), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.includes('"timestamp"') && !line.includes('"ai-title"') && !line.includes('"summary"')) continue;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'summary' && e.summary) title = clip(e.summary, 120);
    if (e.type === 'ai-title' && (e.title || e.aiTitle)) title = clip(e.title || e.aiTitle, 120);
    if (e.cwd) cwd = e.cwd;
    if (e.isSidechain || !e.timestamp) continue;
    const b = bucketOf(e.timestamp, windows);
    if (!b) continue;
    const s = get(b);
    s.first ??= e.timestamp;
    s.last = e.timestamp;
    if (e.type === 'user' && !e.isMeta && e.message) {
      const t = textOf(e.message.content);
      const cmd = /<command-name>\/?([^<]+)<\/command-name>/.exec(t);
      if (cmd) s.skills.add(cmd[1].trim());
      for (const id of idsIn(t, re)) s.tickets.add(id);
      if (t && !NOISE.test(t.trim()) && !cmd && s.prompts.length < 4) s.prompts.push(clip(t, 240));
      if (cmd) { const args = /<command-args>([\s\S]*?)<\/command-args>/.exec(t); if (args && args[1].trim() && s.prompts.length < 4) s.prompts.push(clip(`/${cmd[1].trim()} ${args[1]}`, 240)); }
    }
    if (e.type === 'assistant' && Array.isArray(e.message?.content)) {
      for (const c of e.message.content) {
        if (c.type === 'tool_use' && c.name === 'Skill' && c.input?.skill) s.skills.add(c.input.skill);
        if (c.type === 'tool_use' && /wrap_up$/.test(c.name || '') && c.input) {
          if (c.input.recap) s.recaps.push(clip(c.input.recap, 320));
          if (c.input.ask) s.asks.push(clip(c.input.ask, 160));
          for (const id of idsIn(`${c.input.recap || ''} ${c.input.ask || ''}`, re)) s.tickets.add(id);
        }
      }
    }
  }
  return Object.entries(per).map(([bucket, s]) => ({
    tool: 'claude-code', project, cwd, title, bucket, first: s.first, last: s.last,
    skills: [...s.skills], tickets: [...s.tickets], prompts: s.prompts,
    recaps: s.recaps.slice(-3), pendingAsk: s.asks.at(-1) || null,
  }));
}

/** Cursor agent transcripts carry no per-line timestamps; use <timestamp> tags, else file mtime. */
export function digestCursorSession(file, windows, re, project) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
  const mtime = fs.statSync(file).mtime;
  const prompts = [];
  const tickets = new Set();
  let lastAssistant = '';
  let stamp = null;
  for (const l of lines) {
    let e;
    try { e = JSON.parse(l); } catch { continue; }
    const t = textOf(e.message?.content);
    if (e.role === 'user') {
      const ts = /<timestamp>([^<]+)<\/timestamp>/.exec(t);
      if (ts) { const d = new Date(ts[1].replace(/ \(UTC[^)]*\)/, '').replace(/^\w+, /, '')); if (!Number.isNaN(d.getTime())) stamp = d; }
      const q = /<user_query>([\s\S]*?)<\/user_query>/.exec(t);
      const text = q ? q[1] : t;
      if (prompts.length < 4 && text.trim()) prompts.push(clip(text, 240));
    } else if (e.role === 'assistant' && t) lastAssistant = t;
    for (const id of idsIn(t, re)) tickets.add(id);
  }
  const bucket = bucketOf(mtime, windows) || (stamp && bucketOf(stamp, windows));
  if (!bucket) return [];
  return [{ tool: 'cursor', project, bucket, first: stamp ? stamp.toISOString() : null, last: mtime.toISOString(),
    skills: [], tickets: [...tickets], prompts, recaps: lastAssistant ? [clip(lastAssistant, 320)] : [], pendingAsk: null }];
}

export async function gatherSessions(home, windows, re, gaps) {
  const out = [];
  const since = Date.parse(windows.yesterday.start);
  const claudeRoot = path.join(home, '.claude', 'projects');
  for (const proj of safeDirs(claudeRoot)) {
    for (const f of safeFiles(path.join(claudeRoot, proj), '.jsonl')) {
      if (fs.statSync(f).mtimeMs < since) continue;
      try { out.push(...await digestClaudeSession(f, windows, re, proj)); } catch (e) { gaps.push(`Claude transcript unreadable: ${path.basename(f)}`); }
    }
  }
  const cursorRoot = path.join(home, '.cursor', 'projects');
  for (const proj of safeDirs(cursorRoot)) {
    const tr = path.join(cursorRoot, proj, 'agent-transcripts');
    for (const sub of safeDirs(tr)) {
      for (const f of safeFiles(path.join(tr, sub), '.jsonl')) {
        if (fs.statSync(f).mtimeMs < since) continue;
        try { out.push(...digestCursorSession(f, windows, re, proj)); } catch { gaps.push(`Cursor transcript unreadable: ${path.basename(f)}`); }
      }
    }
  }
  // Drop sessions that only ran /daily-update itself.
  return out.filter((s) => !(s.skills.length && s.skills.every((k) => /daily-update/.test(k)) && !s.tickets.length))
    .sort((a, b) => String(a.first || a.last).localeCompare(String(b.first || b.last)));
}
function safeDirs(d) {
  try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { return []; }
}
function safeFiles(d, ext) {
  try { return fs.readdirSync(d).filter((n) => n.endsWith(ext)).map((n) => path.join(d, n)); } catch { return []; }
}

// ---------- main ----------
function parseArgs(argv) {
  const a = { folder: process.env.DAILY_UPDATE_FOLDER || 'Stand-ups', gh: true };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--date') a.date = argv[++i];
    else if (k === '--vault') a.vault = argv[++i];
    else if (k === '--folder') a.folder = argv[++i];
    else if (k === '--out') a.out = argv[++i];
    else if (k === '--home') a.home = argv[++i];
    else if (k === '--workspace') a.workspace = argv[++i];
    else if (k === '--no-gh') a.gh = false;
  }
  return a;
}

export async function gather(opts = {}) {
  const now = opts.now || new Date();
  const date = opts.date || ymd(now);
  const home = opts.home || os.homedir();
  const workspace = opts.workspace || WORKSPACE;
  const gaps = [];
  const vault = opts.vault || findVault(home);
  const folder = opts.folder || 'Stand-ups';
  const notesDir = vault ? path.join(vault, folder) : null;
  const noteDates = notesDir ? safeFiles(notesDir, '.md').map((f) => path.basename(f, '.md')).filter((n) => /^\d{4}-\d{2}-\d{2}$/.test(n)) : [];
  if (!vault) gaps.push('No Obsidian vault found. Set DAILY_UPDATE_VAULT or pass --vault.');
  const windows = computeWindows(date, noteDates, now);
  const workDir = path.join(workspace, '.scratch', 'work');
  const re = ticketRegex(ticketPrefixes(workDir));
  const notePath = notesDir ? path.join(notesDir, `${date}.md`) : null;
  const previous = noteDates.filter((d) => d < date).sort().at(-1) || null;
  let log = [];
  try { log = parseLog(fs.readFileSync(path.join(workspace, '.wiki', 'LOG.md'), 'utf8'), windows, re); } catch { gaps.push('.wiki/LOG.md not readable'); }
  return {
    date,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    generatedAt: now.toISOString(),
    windows,
    vault: { dir: vault, folder, notePath, noteExists: Boolean(notePath && fs.existsSync(notePath)), previousNote: previous ? path.join(notesDir, `${previous}.md`) : null },
    tickets: gatherTickets(workDir, windows),
    log,
    todos: gatherTodos(path.join(workspace, '.scratch', 'todos', 'tasks.json'), windows, date),
    git: opts.git === false ? [] : gatherGit(workspace, windows, gaps),
    prs: opts.gh === false ? [] : gatherPrs(windows, gaps),
    sessions: await gatherSessions(home, windows, re, gaps),
    gaps,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log('Usage: node scripts/daily-update-gather.mjs [--date YYYY-MM-DD] [--vault DIR] [--folder Stand-ups] [--out FILE] [--no-gh]\nReads everything read-only and writes the facts JSON to --out (or stdout).');
    process.exit(0);
  }
  const a = parseArgs(process.argv.slice(2));
  const result = await gather({ date: a.date, vault: a.vault, folder: a.folder, home: a.home, workspace: a.workspace, gh: a.gh });
  const json = JSON.stringify(result, null, 2);
  if (a.out) {
    fs.mkdirSync(path.dirname(path.resolve(a.out)), { recursive: true });
    fs.writeFileSync(a.out, json);
    const s = result.sessions;
    console.log(`Wrote ${a.out}: yesterday=${result.windows.yesterday.label}, ${s.length} sessions, ${result.git.reduce((n, r) => n + r.commits.length, 0)} commits, ${result.log.length} log entries, note ${result.vault.noteExists ? 'exists' : 'new'}${result.gaps.length ? `, ${result.gaps.length} gaps` : ''}`);
  } else console.log(json);
}
