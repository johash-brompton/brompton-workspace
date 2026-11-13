// GitHub CLI policy for guard-shell.mjs. Deny unless known.
//
// Every gh call is either a known read (allowed on any repo), a workspace write
// (allowed only on the brompton-workspace repo, and only in IDE chats and
// /evolve-workflow runs), or denied. New gh subcommands, aliases, extensions,
// gh auth changes, and gh api writes are denied, so a product repository can
// never be changed through gh. A command the parser cannot follow is denied
// whenever it mentions gh at all.

import { WORKFLOW_GIT_MODES, isWorkspaceRepo, repoSlug, walkSegments, workspaceSlug } from './workflow-git.mjs';

// Reads on any repo. A command listed with null allows every action under it.
const READS = {
  pr: new Set(['view', 'list', 'status', 'diff', 'checks']),
  issue: new Set(['view', 'list', 'status']),
  run: new Set(['view', 'list', 'watch', 'download']),
  workflow: new Set(['view', 'list']),
  release: new Set(['view', 'list', 'download']),
  repo: new Set(['view', 'list']),
  secret: new Set(['list']),
  variable: new Set(['list', 'get']),
  label: new Set(['list']),
  ruleset: new Set(['view', 'list', 'check']),
  cache: new Set(['list']),
  gist: new Set(['view', 'list']),
  auth: new Set(['status']),
  search: null,
  status: null,
  browse: null,
  version: null,
};
// Writes allowed only when the target repo is the workspace.
const WORKSPACE_WRITES = {
  pr: new Set(['create', 'merge', 'edit', 'comment', 'ready', 'close', 'reopen']),
  workflow: new Set(['run', 'enable', 'disable']),
  run: new Set(['rerun', 'cancel', 'delete']),
};
// gh api flags that send a request body, which turns the default GET into a POST.
const API_BODY_FLAGS = /^(-f|-F|--field|--raw-field|--input)(=|$)|^-[fF]./;
const GITHUB_URL = /github\.com[/:]([^/\s]+\/[^/\s#?]+)/i;

const DENY = {
  decision: 'deny',
  userMessage:
    'Blocked by Brompton Safety Guard: this gh command is not on the read-only list, and product repositories stay human-controlled on GitHub.',
  agentMessage:
    'HARD SAFETY BOUNDARY: gh is deny-by-default. Reads (view, list, status, diff, checks, search, gh api GET) are allowed. On the brompton-workspace repo only, IDE chats and /evolve-workflow runs may also use gh pr create|merge|edit|comment|ready|close|reopen, gh workflow run|enable|disable, and gh run rerun|cancel|delete. Never gh api writes, gh pr review, releases, repo settings, secrets, aliases, extensions, or auth changes. For product repos, write copy-ready text to .scratch/work/<TICKET-ID>/pr-and-qa-handover.md.',
};
const ADMIN_MERGE_DENY = {
  decision: 'deny',
  userMessage: 'Blocked by Brompton Safety Guard: gh pr merge --admin bypasses branch protection.',
  agentMessage: 'WORKFLOW GIT BOUNDARY: Merge workspace PRs without --admin. If checks block the merge, report that to the developer.',
};

const MENTIONS_GH = /(^|[\s;&|(`'"=])gh(\.exe)?\s+[a-z-]/i;
const isHelp = (args) => args.some((t) => t.text === '--help' || t.text === '-h');

function isApiRead(rest) {
  let method = 'GET';
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i].text;
    if (arg === '-X' || arg === '--method') method = String(rest[i + 1]?.text || '').toUpperCase();
    else if (arg.startsWith('--method=')) method = arg.slice('--method='.length).toUpperCase();
    else if (/^-X./.test(arg)) method = arg.slice(2).toUpperCase();
  }
  const endpoint = rest.find((t) => !t.text.startsWith('-'))?.text || '';
  // GraphQL always POSTs, and a mutation cannot be told from a query reliably.
  if (/^graphql$/i.test(endpoint)) return false;
  if (method !== 'GET') return false;
  // With an explicit -X GET, fields become query parameters, so they stay a read.
  const explicitGet = rest.some((t) => /^(-X|--method)/.test(t.text));
  return explicitGet || !rest.some((t) => API_BODY_FLAGS.test(t.text));
}

function targetsWorkspace(rest, dir) {
  const slug = workspaceSlug();
  let repo = null;
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i].text;
    if (arg === '-R' || arg === '--repo') repo = rest[i + 1]?.text ?? '';
    else if (arg.startsWith('--repo=')) repo = arg.slice('--repo='.length);
    else if (/^-R./.test(arg)) repo = arg.slice(2);
    // A PR or run URL argument overrides -R and the current directory.
    const url = GITHUB_URL.exec(arg);
    if (url && (!slug || repoSlug(url[1]) !== slug)) return false;
  }
  if (repo !== null) return Boolean(slug) && repoSlug(repo) === slug;
  return isWorkspaceRepo(dir);
}

function assessCall(args, dir, mode) {
  const command = args[0]?.text.toLowerCase() || '';
  const action = args[1]?.text.toLowerCase() || '';
  const rest = args.slice(2);
  if (!command || command === '--version' || isHelp(args)) return null;
  if (command === 'api') return isApiRead(args.slice(1)) ? null : DENY;
  // `gh auth status --show-token` (or -t) prints the token, so it is treated like `gh auth token`.
  if (command === 'auth' && rest.some((t) => /^(-t|--show-token)(=|$)/i.test(t.text))) return DENY;
  if (Object.hasOwn(READS, command) && (READS[command] === null || READS[command].has(action))) return null;
  if (WORKSPACE_WRITES[command]?.has(action)) {
    if (!WORKFLOW_GIT_MODES.has(mode) || !targetsWorkspace(rest, dir)) return DENY;
    if (command === 'pr' && action === 'merge' && rest.some((t) => t.text === '--admin')) return ADMIN_MERGE_DENY;
    return null;
  }
  return DENY;
}

/**
 * Rules on every gh call in a shell command. Returns a deny decision, or null when
 * every gh call (if any) may run.
 */
export function assessGhCommand(command, mode, cwd = process.cwd()) {
  const text = String(command || '');
  if (!MENTIONS_GH.test(text)) return null;
  const calls = walkSegments(text, cwd);
  if (!calls) return DENY;
  for (const { name, args, dir, tainted } of calls) {
    if (name === 'gh') {
      if (tainted || args.some((t) => t.dynamic)) return DENY;
      const verdict = assessCall(args, dir, mode);
      if (verdict) return verdict;
      continue;
    }
    // gh passed to another program (xargs gh, bash -c "gh ...", env gh) cannot be
    // checked. git arguments are messages and refs, not commands, so they are skipped.
    if (name !== 'git' && MENTIONS_GH.test(args.map((t) => t.text).join(' '))) return DENY;
  }
  return null;
}
