#!/usr/bin/env node
// Groups the workspace's uncommitted changes into commit batches for /ship-workspace.
//
// Usage:
//   node scripts/workspace-batches.mjs            JSON plan on stdout
//   node scripts/workspace-batches.mjs --markdown  the same plan as a table for the developer
//
// The plan is a proposal. The agent reads each batch's diff, writes the commit message, and may
// merge two batches that are one change (a skill edit plus the README line that registers it).
// It never stages a file the plan lists under `blocked` or `excluded`.

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WORKSPACE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Product repositories are separate git repos and stay human-controlled (AGENTS.md §5).
const PRODUCT_PATH = /^brompton-(vsf|cornerstone|integrations)/i;
// Files that hold secrets or per-machine config. Never committed by this skill.
const SECRET_PATH = /(^|\/)(\.env(\..*)?|\.mcp\.json|mcp\.json|.*\.(pem|key|p12|pfx))$/i;
const TICKET_DIR = /^\.scratch\/work\/((?:BS|SEC)-[^/]+)\//;
const UNDERSCORE_DIR = /^\.scratch\/work\/(_[^/]+)\//;

/** Parses `git status --porcelain=v1 -z --untracked-files=all` output into [{ path, status }]. */
export function parsePorcelain(raw) {
  const out = [];
  const parts = raw.split('\0');
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i];
    if (!entry) continue;
    const xy = entry.slice(0, 2);
    const file = entry.slice(3);
    // A rename or copy is followed by its source path in the next field.
    if (xy[0] === 'R' || xy[0] === 'C') {
      out.push({ path: file, status: 'renamed', from: parts[i + 1] });
      i++;
      continue;
    }
    let status = 'modified';
    if (xy === '??') status = 'new';
    else if (xy.includes('D')) status = 'deleted';
    else if (xy.includes('A')) status = 'new';
    out.push({ path: file, status });
  }
  return out;
}

/** The batch key and kind for one path. */
export function classify(file) {
  const p = file.replace(/\\/g, '/');
  if (PRODUCT_PATH.test(p)) return { key: null, kind: 'excluded' };
  if (SECRET_PATH.test(p)) return { key: null, kind: 'blocked' };

  const ticket = TICKET_DIR.exec(p);
  if (ticket) return { key: `ticket:${ticket[1]}`, kind: 'ticket', ticket: ticket[1] };

  if (p.startsWith('.scratch/work/_templates/')) return { key: 'workflow:templates', kind: 'workflow' };
  const underscore = UNDERSCORE_DIR.exec(p);
  if (underscore) return { key: `notes:${underscore[1]}`, kind: 'notes' };
  if (p.startsWith('.scratch/')) return { key: 'notes:scratch', kind: 'notes' };

  if (p.startsWith('.wiki/')) return { key: 'wiki', kind: 'wiki' };

  const skill = /^\.(cursor|claude)\/skills\/([^/]+)\//.exec(p);
  if (skill) return { key: `workflow:skill:${skill[2]}`, kind: 'workflow' };
  if (/^\.(cursor|claude)\/agents\//.test(p)) return { key: 'workflow:agents', kind: 'workflow' };
  if (p.startsWith('.cursor/rules/') || p === 'AGENTS.md' || p === 'CLAUDE.md') return { key: 'workflow:rules', kind: 'workflow' };
  if (p.startsWith('scripts/hooks/') || p === '.claude/settings.json' || p === '.cursor/hooks.json') return { key: 'workflow:hooks', kind: 'workflow' };
  if (p.startsWith('scripts/')) return { key: 'workflow:scripts', kind: 'workflow' };
  if (p.startsWith('dashboard/')) return { key: 'workflow:dashboard', kind: 'workflow' };
  if (p === 'README.md' || p === 'USAGE_GUIDE.md') return { key: 'workflow:docs', kind: 'workflow' };
  return { key: 'other', kind: 'other' };
}

const KIND_ORDER = ['workflow', 'wiki', 'ticket', 'sync', 'notes', 'other'];

/**
 * Turns parsed entries into { batches, blocked, excluded }. A ticket whose only change is an
 * edited manifest.json is Jira or sibling sync bookkeeping, so those tickets share one batch.
 */
export function planBatches(entries) {
  const groups = new Map();
  const blocked = [];
  const excluded = [];
  for (const entry of entries) {
    const c = classify(entry.path);
    if (c.kind === 'blocked') { blocked.push(entry); continue; }
    if (c.kind === 'excluded') { excluded.push(entry); continue; }
    if (!groups.has(c.key)) groups.set(c.key, { id: c.key, kind: c.kind, ticket: c.ticket, files: [] });
    groups.get(c.key).files.push(entry);
  }

  const batches = [];
  const syncOnly = [];
  for (const g of groups.values()) {
    const manifestOnly = g.kind === 'ticket'
      && g.files.length === 1
      && g.files[0].status === 'modified'
      && g.files[0].path.endsWith('/manifest.json');
    if (manifestOnly) syncOnly.push(g);
    else batches.push(g);
  }
  if (syncOnly.length) {
    batches.push({
      id: 'sync:manifests',
      kind: 'sync',
      tickets: syncOnly.map((g) => g.ticket).sort(),
      files: syncOnly.flatMap((g) => g.files),
    });
  }

  batches.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.id.localeCompare(b.id));
  for (const b of batches) b.files.sort((x, y) => x.path.localeCompare(y.path));
  return { batches, blocked, excluded };
}

function git(args) {
  return execFileSync('git', ['-C', WORKSPACE, ...args], { encoding: 'utf8' });
}

export function readPlan() {
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
  const raw = git(['status', '--porcelain=v1', '-z', '--untracked-files=all']);
  return { branch, ...planBatches(parsePorcelain(raw)) };
}

export function toMarkdown(plan) {
  const lines = [`Branch: \`${plan.branch}\``, '', '| # | Batch | Files | Paths |', '| :-- | :-- | :-- | :-- |'];
  plan.batches.forEach((b, i) => {
    const label = b.kind === 'sync' ? `sync bookkeeping (${b.tickets.join(', ')})` : b.id;
    const shown = b.files.slice(0, 4).map((f) => `\`${f.path}\`${f.status === 'modified' ? '' : ` (${f.status})`}`);
    if (b.files.length > 4) shown.push(`+${b.files.length - 4} more`);
    lines.push(`| ${i + 1} | ${label} | ${b.files.length} | ${shown.join('<br>')} |`);
  });
  if (plan.blocked.length) lines.push('', `Never committed (secrets or machine config): ${plan.blocked.map((f) => `\`${f.path}\``).join(', ')}`);
  if (plan.excluded.length) lines.push('', `Left alone (product repositories): ${plan.excluded.map((f) => `\`${f.path}\``).join(', ')}`);
  return lines.join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const plan = readPlan();
  process.stdout.write(process.argv.includes('--markdown') ? `${toMarkdown(plan)}\n` : `${JSON.stringify(plan, null, 2)}\n`);
}
