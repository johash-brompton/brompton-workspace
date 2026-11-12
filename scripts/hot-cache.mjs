#!/usr/bin/env node
// Writes .scratch/hot.md, a short "where we left off" page that a new chat can read
// instead of rebuilding the picture from every manifest. /bearings and /daily-update
// refresh it at the end of their run, and the opt-in SessionStart hook
// (scripts/hooks/session-hot-cache.mjs) prints it as session context.
//
// The page is deterministic and capped at MAX_LINES. It reads ticket manifests and
// dashboard todos through the same helpers /daily-update uses, the last Jira auto-sync
// run, and optionally the /daily-update facts file (--facts) for open chat asks and
// branches with uncommitted work. It writes only the --out file (default .scratch/hot.md),
// which is git-ignored and belongs to one developer.
//
// Usage: node scripts/hot-cache.mjs [--facts FILE] [--out FILE] [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORKSPACE, computeWindows, gatherTickets, gatherTodos, ymd } from './daily-update-gather.mjs';

export const MAX_LINES = 40;
export const HOT_FILE = path.join(WORKSPACE, '.scratch', 'hot.md');
const ACTIVE = ['IN_REVIEW', 'READY_TO_IMPLEMENT', 'READY_FOR_TECH_SPEC', 'REFINING', 'BLOCKED_ON_PO'];
const LIMITS = { tickets: 10, blockers: 8, today: 6, next: 3 };

function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return null; }
}
function clip(s, n) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}
function capped(lines, limit, noun) {
  if (lines.length <= limit) return lines;
  return [...lines.slice(0, limit - 1), `- …and ${lines.length - limit + 1} more ${noun}`];
}
const byRecent = (a, b) => String(b.lastUpdated || '').localeCompare(String(a.lastUpdated || '')) || a.id.localeCompare(b.id);

/** The command that moves a ticket forward from its stage, or null when it waits on someone else. */
export function nextCommandFor(t) {
  if (t.jiraStale || t.siblingStale) return `/sync-ticket ${t.id}`;
  const bug = /bug|security/i.test(t.type || '') || /^SEC-/.test(t.id);
  switch (t.stage) {
    case 'REFINING': return bug ? `/triage-bug ${t.id}${/^SEC-/.test(t.id) ? ' --advisory' : ''}` : `/refine-story ${t.id}`;
    case 'READY_FOR_TECH_SPEC': return `/technical-analysis ${t.id}`;
    case 'READY_TO_IMPLEMENT': return t.devopsAwaitingApproval ? null : `/implement-ticket ${t.id}`;
    case 'IN_REVIEW': return `/senior-review ${t.id}`;
    default: return null;
  }
}

/**
 * Builds the page text from plain facts so the test can drive it without a workspace.
 * facts: { tickets, todos, autoSync, daily } where daily is the optional /daily-update facts JSON.
 */
export function buildHotCache({ tickets = [], todos = { planned: [], open: [] }, autoSync = null, daily = null }, now = new Date()) {
  const date = ymd(now);
  const p = (n) => String(n).padStart(2, '0');
  const stamp = `${date} ${p(now.getHours())}:${p(now.getMinutes())}`;
  const active = tickets.filter((t) => ACTIVE.includes(t.stage)).sort(byRecent);

  const ticketLines = active.map((t) => {
    const extra = [];
    if (t.openPoQuestions) extra.push(`${t.openPoQuestions} open PO question${t.openPoQuestions === 1 ? '' : 's'}`);
    if (t.red) extra.push(`${t.red} RED`);
    if (t.lastUpdated) extra.push(`touched ${t.lastUpdated}`);
    return `- ${t.id} \`${t.stage}\`: ${clip(t.title, 70)}${extra.length ? ` (${extra.join(', ')})` : ''}`;
  });

  const blockers = [];
  for (const t of active.filter((x) => x.jiraStale || x.siblingStale)) {
    blockers.push(`- ${t.id}: ${t.jiraStale ? 'Jira changed' : 'a sibling contract changed'} since the last sync, so run \`/sync-ticket ${t.id}\` first.`);
  }
  const onDevops = active.filter((x) => x.devopsAwaitingApproval);
  if (onDevops.length) blockers.push(`- Waiting on DevOps sign-off for owned or shared paths: ${onDevops.map((t) => t.id).join(', ')}.`);
  const onPo = active.filter((x) => x.stage === 'BLOCKED_ON_PO' && x.openPoQuestions);
  if (onPo.length) blockers.push(`- Waiting on the PO: ${onPo.map((t) => `${t.id} (${t.openPoQuestions})`).join(', ')}.`);
  const syncDay = autoSync?.finishedAt ? ymd(new Date(autoSync.finishedAt)) : null;
  if (autoSync && (autoSync.state !== 'done' || !syncDay || syncDay < date)) {
    blockers.push(`- Jira auto-sync last ${autoSync.state === 'done' ? `finished ${syncDay || 'at an unknown time'}` : `ended as "${autoSync.state}"`}, so click **Sync now** in the dashboard bell.`);
  }
  for (const s of daily?.sessions || []) {
    if (s.bucket === 'today' && s.pendingAsk) blockers.push(`- A chat is waiting on you: ${clip(s.pendingAsk, 110)}`);
  }

  const today = [];
  for (const t of todos.planned || []) today.push(`- To-do: ${clip(t.title, 100)}`);
  for (const r of daily?.git || []) {
    if (r.uncommittedFiles) today.push(`- ${r.repo} on \`${r.branch}\` has ${r.uncommittedFiles} uncommitted file${r.uncommittedFiles === 1 ? '' : 's'}.`);
  }
  if (!today.length) for (const t of (todos.open || []).slice(0, 3)) today.push(`- Open to-do: ${clip(t.title, 100)}`);

  const next = [];
  for (const t of [...active.filter((x) => x.jiraStale || x.siblingStale), ...active]) {
    const cmd = nextCommandFor(t);
    if (cmd && !next.includes(cmd)) next.push(cmd);
    if (next.length >= LIMITS.next) break;
  }

  const lines = [
    '# Where we left off',
    '',
    `_Built ${stamp} by \`scripts/hot-cache.mjs\` from ticket manifests and dashboard to-dos. /bearings and /daily-update rebuild it, so do not edit it. Open the files before relying on a line._`,
    '',
    '## Tickets in flight',
    ...(ticketLines.length ? capped(ticketLines, LIMITS.tickets, 'tickets') : ['- None']),
    '',
    '## Blockers and open asks',
    ...(blockers.length ? capped(blockers, LIMITS.blockers, 'items') : ['- None']),
    '',
    "## Today's next steps",
    ...(today.length ? capped(today, LIMITS.today, 'items') : ['- Nothing planned']),
    '',
    '## Next command',
    ...(next.length ? next.map((c) => `- \`${c}\``) : ['- `/bearings`']),
  ];
  // The section caps keep the page under MAX_LINES; this is the last guard if they change.
  const out = lines.length > MAX_LINES ? [...lines.slice(0, MAX_LINES - 1), '- …cut to stay within the line cap'] : lines;
  return `${out.join('\n')}\n`;
}

export function collect(workspace = WORKSPACE, factsFile = null, now = new Date()) {
  const date = ymd(now);
  const windows = computeWindows(date, [], now);
  return {
    tickets: gatherTickets(path.join(workspace, '.scratch', 'work'), windows),
    todos: gatherTodos(path.join(workspace, '.scratch', 'todos', 'tasks.json'), windows, date),
    autoSync: readJson(path.join(workspace, '.scratch', 'work', '_auto-sync.json')),
    daily: factsFile ? readJson(factsFile) : null,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log('Usage: node scripts/hot-cache.mjs [--facts FILE] [--out FILE] [--dry-run]\nWrites the "where we left off" page (default .scratch/hot.md).');
    process.exit(0);
  }
  const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const out = arg('--out') || HOT_FILE;
  const text = buildHotCache(collect(WORKSPACE, arg('--facts')));
  if (argv.includes('--dry-run')) process.stdout.write(text);
  else {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, text, 'utf8');
    console.log(`Wrote ${path.relative(WORKSPACE, out) || out} (${text.trimEnd().split('\n').length}/${MAX_LINES} lines)`);
  }
}
