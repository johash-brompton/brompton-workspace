#!/usr/bin/env node
// Safe one-command updater for teammates pulling workflow, .wiki/, and BS-* ticket updates from GitHub.
//
// What it does:
//   1. Checks that this workspace is a Git repository with a remote (`origin`).
//   2. Records the pre-pull HEAD commit SHA and fetches origin.
//   3. On main, runs `git pull --ff-only --autostash` so local uncommitted edits in .scratch/work/BS-*/
//      or .wiki/ are stashed, main fast-forwards to origin/main, and the edits are restored.
//      If local main has commits origin/main does not, it stops: PRs are squash-merged, so those
//      commits would conflict with their own squashed copy. On any other branch it pulls nothing.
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

console.log('\n== Fetching origin');
const fetchRes = runGit(['fetch', '--prune', 'origin'], { inherit: true });
if (fetchRes.status !== 0) {
  console.error('\n[error] git fetch origin failed. Check your network or GitHub access and re-run `npm run update`.');
  process.exit(fetchRes.status ?? 1);
}

const branch = (runGit(['rev-parse', '--abbrev-ref', 'HEAD']).stdout || '').trim();
if (branch === 'main') {
  const counts = (runGit(['rev-list', '--left-right', '--count', 'main...origin/main']).stdout || '').trim();
  const [ahead = 0, behind = 0] = counts.split(/\s+/).map(Number);
  if (ahead > 0) {
    console.error(
      `\n[error] Local main has ${ahead} commit(s) that origin/main does not (and is ${behind} behind). Nothing was pulled.` +
        '\n  Workspace changes reach main only through a squash-merged PR, so pulling would conflict with their squashed copy.' +
        '\n  1. Run `git log --oneline origin/main..main` and check each commit is already in origin/main.' +
        '\n  2. Keep anything that is not on a branch first: `git branch workflow/<slug>`.' +
        '\n  3. Then run `git reset --hard origin/main` yourself (agents cannot) and re-run `npm run update`.'
    );
    process.exit(1);
  }
  console.log('\n== Fast-forwarding main to origin/main (with --autostash)');
  const pullRes = runGit(['pull', '--ff-only', '--autostash', 'origin', 'main'], { inherit: true });
  if (pullRes.status !== 0) {
    console.error('\n[error] git pull --ff-only --autostash failed. Resolve any reported stash conflict and re-run `npm run update`.');
    process.exit(pullRes.status ?? 1);
  }
} else {
  const label = branch === 'HEAD' ? 'a detached HEAD' : `branch ${branch}`;
  console.log(
    `\n[info] You are on ${label}, so nothing was pulled. Only main is updated.` +
      '\n  Run `git switch main` and re-run `npm run update`, or bring main into this branch with `git merge origin/main`.'
  );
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
  console.log(branch === 'main' ? '\nWorkspace is already up to date with origin/main.' : '\nNo commits were pulled.');
}

// Report only: the company sec-baseline skill lives outside this repo, and updating it runs
// code fetched from GitHub, so the developer runs the printed command themselves.
console.log('\n== Security scanner (sec-baseline)');
spawnSync(process.execPath, [path.join(__dirname, 'sec-baseline.mjs'), 'status'], { stdio: 'inherit' });
