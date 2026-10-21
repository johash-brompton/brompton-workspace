#!/usr/bin/env node
// Safe one-command updater for teammates pulling workflow, .wiki/, and BS-* ticket updates from GitHub.
//
// What it does:
//   1. Checks that this workspace is a Git repository with a remote (`origin`).
//   2. Records the pre-pull HEAD commit SHA.
//   3. Runs `git pull --rebase --autostash` so local uncommitted edits in .scratch/work/BS-*/
//      or .wiki/ are stashed, rebased onto the latest remote commit, and restored cleanly.
//   4. Runs `node scripts/setup-workspace.mjs` to sync .claude/ mirrors, .cursor/hooks.json, and MCP paths.
//   5. Prints a summary of updated files (skills/rules, .wiki/, tickets, or dashboard server).

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE = path.resolve(__dirname, '..');

function runGit(args, options = {}) {
  return spawnSync('git', args, {
    cwd: WORKSPACE,
    encoding: 'utf8',
    stdio: options.inherit ? 'inherit' : 'pipe',
  });
}

console.log('== Brompton Workspace Updater');

if (!fs.existsSync(path.join(WORKSPACE, '.git'))) {
  console.warn('[warn] This folder is not a Git repository yet (.git/ not found).');
  console.log('Running local workspace setup sync instead...');
  spawnSync(process.execPath, [path.join(__dirname, 'setup-workspace.mjs')], { stdio: 'inherit' });
  process.exit(0);
}

const remoteCheck = runGit(['remote']);
const remotes = (remoteCheck.stdout || '')
  .split(/\r?\n/)
  .map((s) => s.trim())
  .filter(Boolean);

if (remotes.length === 0) {
  console.warn('[warn] No Git remote is configured yet. Add `origin` first, then run `npm run update`.');
  spawnSync(process.execPath, [path.join(__dirname, 'setup-workspace.mjs')], { stdio: 'inherit' });
  process.exit(0);
}

const beforeRev = (runGit(['rev-parse', 'HEAD']).stdout || '').trim();

console.log('\n== Pulling latest changes (with --rebase --autostash)');
const pullRes = runGit(['pull', '--rebase', '--autostash'], { inherit: true });
if (pullRes.status !== 0) {
  console.error('\n[error] git pull --rebase --autostash failed. Resolve any reported conflict and re-run `npm run setup`.');
  process.exit(pullRes.status ?? 1);
}

const afterRev = (runGit(['rev-parse', 'HEAD']).stdout || '').trim();

console.log('\n== Syncing skills, subagents, and safety hooks');
const setupRes = spawnSync(process.execPath, [path.join(__dirname, 'setup-workspace.mjs')], {
  stdio: 'inherit',
});
if (setupRes.status !== 0) {
  process.exit(setupRes.status ?? 1);
}

if (beforeRev && afterRev && beforeRev !== afterRev) {
  const diffRes = runGit(['diff', '--name-only', beforeRev, afterRev]);
  const changedFiles = (diffRes.stdout || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const buckets = {
    layer3: changedFiles.filter((f) => f === 'AGENTS.md' || f === 'CLAUDE.md' || f.startsWith('.cursor/')),
    wiki: changedFiles.filter((f) => f.startsWith('.wiki/')),
    tickets: changedFiles.filter((f) => f.startsWith('.scratch/work/')),
    dashboardServer: changedFiles.filter((f) => f === 'dashboard/server.mjs' || f === 'dashboard/jira-sync.mjs'),
    dashboardUi: changedFiles.filter((f) => f.startsWith('dashboard/public/')),
  };

  console.log(`\n== Update Summary (${changedFiles.length} file(s) updated)`);
  if (buckets.layer3.length > 0) {
    console.log(`  - Workflow rules/skills/agents: ${buckets.layer3.length} file(s) synced to Cursor & Claude Code`);
  }
  if (buckets.wiki.length > 0) {
    console.log(`  - Knowledge Base (.wiki/):      ${buckets.wiki.length} file(s) updated`);
  }
  if (buckets.tickets.length > 0) {
    console.log(`  - Shared ticket specs:          ${buckets.tickets.length} file(s) updated`);
  }
  if (buckets.dashboardUi.length > 0) {
    console.log(`  - Dashboard UI:                 ${buckets.dashboardUi.length} file(s) (live-reloaded via SSE)`);
  }
  if (buckets.dashboardServer.length > 0) {
    console.log(
      '  - [Action] dashboard/server.mjs changed. If your local dashboard is running, restart it (`npm run dashboard`).'
    );
  }
} else {
  console.log('\nWorkspace is already up to date with the remote branch.');
}
