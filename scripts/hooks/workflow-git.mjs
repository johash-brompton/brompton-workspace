// Workflow-repo git exemption for guard-shell.mjs.
//
// Product repositories (brompton-vsf, brompton-cornerstone, brompton-integrations)
// stay human-controlled. The workspace repository itself holds the workflow
// (AGENTS.md, rules, skills, hooks, wiki, ticket notes), and agents may commit
// there on a feature branch and push it. Commits on main, master, or a detached
// HEAD stay blocked. gh-policy.mjs rules on gh calls.
//
// The guard only sees a command string, so this module works out which repo each
// git call targets: the hook cwd, any leading `cd`, and any `git -C`. A git
// call counts as the workspace only when `git rev-parse --show-toplevel` for that
// directory is this workspace root or a linked worktree of it. Anything the parser cannot follow ($(...),
// backticks, escaped quotes, subshells, --git-dir, GIT_DIR=) gets no exemption,
// so the normal deny rules apply to it.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const WORKSPACE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const WORKFLOW_GIT_MODES = new Set(['ide', 'config']);

const PROTECTED_BRANCHES = new Set(['main', 'master']);
const PRODUCT_PATH = /^(?:\.[\\/])?brompton-(vsf|cornerstone|integrations)/i;
const SAFE_GIT_GLOBALS = new Set(['--no-pager', '-P', '--no-optional-locks', '--literal-pathspecs']);
const CD_COMMANDS = new Set(['cd', 'chdir', 'set-location', 'sl', 'pushd', 'push-location']);
// Workspace subcommands that need no extra check beyond the destructive-flag rules.
const PLAIN_WORKSPACE_SUBCOMMANDS = new Set([
  'merge', 'switch', 'checkout', 'branch', 'stash', 'restore', 'reset', 'pull', 'fetch',
  'status', 'log', 'diff', 'show',
]);
const SAFE_PUSH_FLAGS = new Set([
  '-u', '--set-upstream', '-n', '--dry-run', '-v', '--verbose', '-q', '--quiet', '--no-verify',
  '--verify', '--porcelain', '--progress', '--tags', '--follow-tags', '--no-follow-tags', '--atomic',
]);

const PUSH_DENY = {
  decision: 'deny',
  userMessage:
    'Blocked by Brompton Safety Guard: workflow changes are pushed to a feature branch. Pushing to main, force-pushing, and deleting remote branches stay blocked.',
  agentMessage:
    'WORKFLOW GIT BOUNDARY: Push workspace changes on a feature branch (git switch -c workflow/<slug>, then git push -u origin workflow/<slug>) and open a PR with gh pr create. Never push to main or master, and never use --force, --force-with-lease, --mirror, --all, --delete, or a +refspec.',
};
const COMMIT_ON_MAIN_DENY = {
  decision: 'deny',
  userMessage:
    'Blocked by Brompton Safety Guard: workspace commits go on a workflow/<slug> branch, never on main, master, or a detached HEAD.',
  agentMessage:
    'WORKFLOW GIT BOUNDARY: Create a branch first (git switch -c workflow/<slug>), then commit. A commit on local main makes it diverge from origin/main after the next squash merge. If the guard cannot tell which branch a switch lands on, run the switch as its own command.',
};
const DESTRUCTIVE_DENY = {
  decision: 'deny',
  userMessage:
    'Blocked by Brompton Safety Guard: destructive git commands (reset --hard, clean -f, forced checkout, branch -D, stash drop, rebase --exec) stay blocked in every repository.',
  agentMessage:
    'HARD SAFETY BOUNDARY: Do not discard work or rewrite history with destructive git flags, even in the workspace repo. Ask the developer to run it.',
};
const PRODUCT_PATH_DENY = {
  decision: 'deny',
  userMessage:
    'Blocked by Brompton Safety Guard: a workspace commit cannot include product repository folders (brompton-vsf*, brompton-cornerstone*, brompton-integrations*).',
  agentMessage:
    'WORKFLOW GIT BOUNDARY: Product repositories are separate repos and stay human-controlled. Unstage them (git restore --staged <path>) and stage only workflow paths by name.',
};
// Claude Code commits with -m "$(cat <<'EOF' ... EOF)". The quoted delimiter means
// the body is never expanded, so it is safe to swap the whole thing for a literal.
export function stripQuotedHeredocs(command) {
  return command.replace(
    /"\$\(cat\s*<<-?\s*'([A-Za-z_][A-Za-z0-9_]*)'\r?\n[\s\S]*?\r?\n[ \t]*\1[ \t]*\r?\n[ \t]*\)"/g,
    "'heredoc-message'"
  );
}

// Splits on ; | & and newlines outside quotes. Returns null for anything whose
// meaning differs between bash and PowerShell or that runs nested commands.
export function splitSegments(command) {
  if (command.includes('`') || /\\["']/.test(command)) return null;
  const segments = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i];
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if ('(){}<'.includes(ch)) return null;
    if (ch === '&' && (command[i - 1] === '>' || command[i + 1] === '>')) {
      current += ch;
      continue;
    }
    if (';|&\n\r'.includes(ch)) {
      segments.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  if (quote) return null;
  segments.push(current);
  return segments.map((s) => s.trim()).filter(Boolean);
}

// Words with quotes removed. `dynamic` marks a word the shell would expand.
function tokenize(segment) {
  const tokens = [];
  let token = null;
  let quote = null;
  const begin = () => (token ||= { text: '', dynamic: false, quoted: false });
  for (const ch of segment) {
    if (quote) {
      if (ch === quote) quote = null;
      else {
        if (quote === '"' && ch === '$') token.dynamic = true;
        token.text += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      begin().quoted = true;
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (token) tokens.push(token);
      token = null;
      continue;
    }
    if ('$*?['.includes(ch)) begin().dynamic = true;
    begin().text += ch;
  }
  if (token) tokens.push(token);
  const words = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (!t.quoted && /^(\d*>>?|&>)$/.test(t.text)) i += 1;
    else if (!t.quoted && /^(\d*>>?|&>)/.test(t.text)) continue;
    else words.push(t);
  }
  return words;
}

export function resolveDir(base, raw) {
  let p = raw;
  if (p === '~' || /^~[\\/]/.test(p)) p = path.join(os.homedir(), p.slice(1));
  const msysDrive = /^\/([a-zA-Z])(?=\/|$)/.exec(p);
  if (process.platform === 'win32' && msysDrive) p = `${msysDrive[1]}:${p.slice(2) || '/'}`;
  return path.resolve(base, p);
}

function canonical(p) {
  let out = p;
  try {
    out = fs.realpathSync.native(p);
  } catch {
    out = path.resolve(p);
  }
  out = out.replace(/\\/g, '/').replace(/\/+$/, '');
  return process.platform === 'win32' ? out.toLowerCase() : out;
}

function gitOut(dir, args) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR)$/.test(k)));
  return execFileSync('git', ['-C', dir, ...args], {
    encoding: 'utf8',
    env,
    timeout: 5000,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

// A linked worktree of this repository (for example a parallel agent session under
// .claude/worktrees/) shares its git common dir, so it counts as the workspace too.
// A product repo, even one nested inside the workspace folder, has its own common dir.
const commonDir = (dir) => canonical(gitOut(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir']));

export function isWorkspaceRepo(dir) {
  try {
    if (canonical(gitOut(dir, ['rev-parse', '--show-toplevel'])) === canonical(WORKSPACE_ROOT)) return true;
    return commonDir(dir) === commonDir(WORKSPACE_ROOT);
  } catch {
    return false;
  }
}

export function repoSlug(value) {
  return String(value || '')
    .trim()
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/^git@/i, '')
    .replace(/^github\.com[:/]/i, '')
    .replace(/\.git$/i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

export function workspaceSlug() {
  try {
    return repoSlug(gitOut(WORKSPACE_ROOT, ['remote', 'get-url', 'origin']));
  } catch {
    return '';
  }
}

function branchName(ref) {
  return String(ref || '').replace(/^refs\/heads\//, '').toLowerCase();
}

function assessPush(rest, dir) {
  const positional = [];
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i].text;
    if (arg === '-o' || arg === '--push-option') {
      i += 1;
      continue;
    }
    if (arg.startsWith('--push-option=')) continue;
    if (arg.startsWith('-')) {
      if (SAFE_PUSH_FLAGS.has(arg)) continue;
      if (/^-[a-z]+$/i.test(arg) && [...arg.slice(1)].every((c) => 'unvq'.includes(c))) continue;
      return PUSH_DENY;
    }
    positional.push(arg);
  }
  let current;
  try {
    current = gitOut(dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
  } catch {
    return PUSH_DENY;
  }
  const refspecs = positional.slice(1);
  if (refspecs.length === 0) {
    if (current === 'HEAD' || PROTECTED_BRANCHES.has(branchName(current))) return PUSH_DENY;
    try {
      const upstream = gitOut(dir, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}']);
      if (PROTECTED_BRANCHES.has(branchName(upstream.replace(/^[^/]+\//, '')))) return PUSH_DENY;
    } catch {
      // No upstream yet: git push uses the branch's own name.
    }
    return null;
  }
  for (const spec of refspecs) {
    if (spec.startsWith('+')) return PUSH_DENY;
    const [src, dst] = spec.includes(':') ? spec.split(':') : [spec, spec];
    if (!src) return PUSH_DENY;
    const target = dst === 'HEAD' || dst === '@' ? current : dst;
    if (target === 'HEAD' || PROTECTED_BRANCHES.has(branchName(target))) return PUSH_DENY;
  }
  return null;
}

function currentBranch(dir) {
  try {
    return gitOut(dir, ['rev-parse', '--abbrev-ref', 'HEAD']);
  } catch {
    return '';
  }
}

// The branch a workspace switch or checkout leaves HEAD on, so a later commit in
// the same command is judged on that branch. 'HEAD' means detached, '' unknown.
function branchAfterSwitch(sub, rest, dir) {
  const args = rest.map((t) => t.text);
  if (args.includes('--detach') || (sub === 'switch' && args.includes('-d'))) return 'HEAD';
  const createFlags = sub === 'switch' ? ['-c', '--create'] : ['-b', '-B'];
  const at = args.findIndex((a) => createFlags.includes(a));
  if (at !== -1) return args[at + 1] || '';
  const name = args.find((a) => !a.startsWith('-'));
  if (!name) return '';
  for (const ref of [`refs/heads/${name}`, `refs/remotes/origin/${name}`]) {
    try {
      gitOut(dir, ['show-ref', '--verify', '--quiet', ref]);
      return name;
    } catch {
      // Not this ref; try the next one.
    }
  }
  return '';
}

function assessCommitBranch(branch) {
  if (!branch || branch === 'HEAD' || PROTECTED_BRANCHES.has(branchName(branch))) return COMMIT_ON_MAIN_DENY;
  return null;
}

function assessStagedPaths(dir) {
  let raw;
  try {
    raw = gitOut(dir, ['diff', '--cached', '--raw', '--no-renames']);
  } catch {
    return PRODUCT_PATH_DENY;
  }
  for (const line of raw.split(/\r?\n/).filter(Boolean)) {
    const [meta, file = ''] = line.split('\t');
    const newMode = meta.split(' ')[1];
    if (newMode === '160000' || PRODUCT_PATH.test(file)) return PRODUCT_PATH_DENY;
  }
  return null;
}

function isDestructive(sub, rest) {
  const args = rest.map((t) => t.text);
  if (sub === 'reset') return args.some((a) => ['--hard', '--merge', '--keep'].includes(a));
  if (sub === 'checkout') return args.some((a) => a === '--' || a === '-f' || a === '--force' || a === '.');
  if (sub === 'restore') return !args.includes('--staged') || args.some((a) => a === '--worktree' || a === '-W');
  if (sub === 'stash') return ['drop', 'clear'].includes(args[0]);
  if (sub === 'branch') return args.some((a) => ['-D', '-f', '--force', '-M', '-C'].includes(a));
  if (sub === 'switch') return args.some((a) => ['-f', '--force', '--discard-changes', '-C', '--force-create'].includes(a));
  if (sub === 'rebase') return args.some((a) => a === '-x' || a.startsWith('--exec') || a === '-i' || a === '--interactive');
  if (sub === 'pull') return args.some((a) => a === '-f' || a === '--force');
  return false;
}

// Returns { exempt: true } when the segment is a workspace git call that may run,
// { deny } when it targets the workspace but breaks a workflow rule, and null when
// the normal guard rules should decide it. `state.branch` carries the branch an
// earlier switch in the same command moved to.
function assessGit(args, dir, state) {
  let target = dir;
  let i = 0;
  while (i < args.length && args[i].text.startsWith('-')) {
    const flag = args[i].text;
    if (flag === '-C') {
      const value = args[i + 1];
      if (!value) return null;
      target = resolveDir(target, value.text);
      i += 2;
      continue;
    }
    if (!SAFE_GIT_GLOBALS.has(flag)) return null;
    i += 1;
  }
  const sub = args[i]?.text.toLowerCase();
  const rest = args.slice(i + 1);
  if (!sub || !isWorkspaceRepo(target)) return null;

  if (isDestructive(sub, rest)) return { deny: DESTRUCTIVE_DENY };
  if (sub === 'push') {
    const deny = assessPush(rest, target);
    return deny ? { deny } : { exempt: true };
  }
  if (sub === 'commit') {
    const deny = assessCommitBranch(state.branch ?? currentBranch(target)) || assessStagedPaths(target);
    return deny ? { deny } : { exempt: true };
  }
  if (sub === 'switch' || sub === 'checkout') {
    state.branch = branchAfterSwitch(sub, rest, target);
    return { exempt: true };
  }
  if (sub === 'add' || sub === 'rm' || sub === 'mv') {
    if (rest.some((t) => !t.text.startsWith('-') && PRODUCT_PATH.test(t.text))) return { deny: PRODUCT_PATH_DENY };
    return { exempt: true };
  }
  if (sub === 'rebase' || PLAIN_WORKSPACE_SUBCOMMANDS.has(sub)) return { exempt: true };
  return null;
}

/**
 * Splits a command into simple calls and tracks the directory each one runs in.
 * Returns null when the command cannot be followed. Each entry holds the raw
 * segment, the command name (basename, lower case, no .exe), its argument words,
 * the directory, and whether a GIT_* or GH_* variable was set inline.
 */
export function walkSegments(command, cwd = process.cwd()) {
  const segments = splitSegments(stripQuotedHeredocs(String(command || '')));
  if (!segments) return null;
  let dir = resolveDir(process.cwd(), cwd || process.cwd());
  const calls = [];
  for (const segment of segments) {
    let words = tokenize(segment);
    let tainted = false;
    while (words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[0].text)) {
      if (/^(GIT|GH)_/i.test(words[0].text)) tainted = true;
      words = words.slice(1);
    }
    const name = path.basename((words[0]?.text || '').replace(/\\/g, '/')).toLowerCase().replace(/\.exe$/, '');
    const args = words.slice(1);
    if (CD_COMMANDS.has(name)) {
      const targets = args.filter((t) => !/^(\/d|-path|-literalpath)$/i.test(t.text));
      if (targets.length !== 1 || targets[0].dynamic) return null;
      dir = resolveDir(dir, targets[0].text);
    }
    calls.push({ segment, name, args, dir, tainted });
  }
  return calls;
}

/**
 * Looks for git calls that target the workspace repo.
 * Returns null when the command cannot be followed, { denial } when a workspace
 * call breaks a workflow rule, or { remainder } holding every segment that was not
 * exempted, for the normal guard rules to check. gh calls are dropped from the
 * remainder because gh-policy.mjs has already ruled on every one of them.
 */
export function assessWorkflowGit(command, cwd = process.cwd()) {
  const calls = walkSegments(command, cwd);
  if (!calls) return null;
  const remainder = [];
  const state = {};
  let exempted = 0;
  for (const { segment, name, args, dir, tainted } of calls) {
    if (name === 'gh') {
      exempted += 1;
      continue;
    }
    const verdict = name === 'git' && !tainted && !args.some((t) => t.dynamic) ? assessGit(args, dir, state) : null;
    if (verdict?.deny) return { denial: verdict.deny };
    if (verdict?.exempt) exempted += 1;
    else remainder.push(segment);
  }
  if (exempted === 0) return null;
  return { remainder: remainder.join('\n') };
}
