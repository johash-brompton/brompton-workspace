#!/usr/bin/env node
// Brompton Agentic Engineering Workflow - Runtime Shell Safety Guard (Cross-Platform Node.js)
// Blocks git commit/push/merge/rebase, gh writes, AWS writes, and mutating Jira CLI/API calls.
// The workspace repo itself is the exception: workflow-git.mjs lets IDE chats and
// /evolve-workflow runs commit there and push a feature branch, and gh-policy.mjs
// (deny unless known) lets them open, update, and merge its PRs and rerun its CI.
// Product repositories stay human-controlled.
//
// Host-blind: the same script serves every agent tool. It reads the hook payload from stdin
// and answers in whichever schema the event uses:
//   - Claude PreToolUse (hook_event_name "PreToolUse", or a tool_input payload with no Cursor event name) -> hookSpecificOutput
//   - Cursor preToolUse and beforeShellExecution -> permission / user_message / agent_message
// Cursor on Windows prefixes the payload with a UTF-8 byte-order mark. That mark is stripped
// before parsing, including when the command lives at tool_input.command.

import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { decodeHookStdin } from './hook-stdin.mjs';
import { blockUnreadablePayload } from './hook-output.mjs';
import { WORKFLOW_GIT_MODES, assessWorkflowGit } from './workflow-git.mjs';
import { assessGhCommand } from './gh-policy.mjs';
import { assessAwsCommand } from './aws-policy.mjs';

let usesToolInputSchema = false;

// Scout and config bot runs write notes only. The write-scope hook covers the
// edit tools, and this list covers the shell commands that change a repository
// or install packages. A shell can always find another way to write a file, so
// this is a guard for honest mistakes, and product edits belong to ship runs.
// Read-only git stays allowed in scout mode: git fetch, git log, git show
// (including git show origin/dev:<path>), git diff, and git branch --show-current.
const SCOUT_SHELL_WRITES = [
  /\bgit(?:\.exe)?(?:\s+-C\s+(?:"[^"]*"|'[^']*'|\S+))?\s+(checkout|switch|stash|add|rm|mv|restore|reset|clean|init|clone|pull|worktree|apply|am|cherry-pick|revert|tag)\b/i,
  /\bgit(?:\.exe)?(?:\s+-C\s+(?:"[^"]*"|'[^']*'|\S+))?\s+branch\s+(?!--show-current\b|--list\b|-[alrv]+\b|--contains\b|$)\S/i,
  /\b(npm|pnpm|yarn)(?:\.cmd)?\s+(install|i|add|remove|uninstall|ci|update|upgrade|link)\b/i,
  /\b(Set-Content|Add-Content|Out-File|New-Item|Remove-Item|Move-Item|Copy-Item|Rename-Item|del|erase|rmdir|rm|mv|cp|touch|tee)\b[^|;&]*\bbrompton-(vsf|cornerstone|integrations)\b/i,
  />>?\s*["']?[^\s|;&]*brompton-(vsf|cornerstone|integrations)\b/i,
];

// The dashboard token file signs hook events, and the dashboard API can edit the wiki and start
// bot runs. Hooks read the token themselves; an agent's shell has no reason to (audit F-02, F-03).
// Like every rule here, this stops honest mistakes: a script file or a glob such as dash* gets past it.
// The file name must start a path segment, so a folder such as audit-dashboard-token-x does not match.
const DASHBOARD_TOKEN_FILE = /(?:^|[\\/\s"'=(])dashboard-token-[\w*?[{$%]/i;

function dashboardPorts() {
  return new Set(['4321', String(process.env.BROMPTON_DASHBOARD_PORT || '4321')]);
}

function assessDashboardAccess(command, mode) {
  if (DASHBOARD_TOKEN_FILE.test(command)) {
    return {
      decision: 'deny',
      userMessage: 'Blocked by Brompton Safety Guard: agents never read the dashboard token file (.scratch/dashboard-token-<port>).',
      agentMessage:
        'DASHBOARD BOUNDARY: Do not read, print, or copy .scratch/dashboard-token-*. The telemetry hook reads it on its own. If you only need to search code that names it, search for "dashboard-token" without the trailing dash.',
    };
  }
  const ports = dashboardPorts();
  const urls = command.matchAll(/(?:127\.0\.0\.1|localhost|\[::1\]):(\d+)(?!\d)/gi);
  if (![...urls].some((m) => ports.has(m[1]))) return null;
  const botRun = mode === 'scout' || mode === 'config' || mode === 'ship';
  return {
    decision: botRun ? 'deny' : 'ask',
    userMessage: botRun
      ? 'Blocked by Brompton Safety Guard: bot runs never call the local dashboard API from the shell.'
      : 'This shell command calls the local dashboard API, which can edit the wiki and authorise ship runs. Allow it only if you asked for it.',
    agentMessage:
      'DASHBOARD BOUNDARY: Do not call the dashboard on 127.0.0.1/localhost from the shell. Read workspace files directly, and use the browser pane if the developer asked you to look at the dashboard.',
  };
}

export function assessCommand(cmd, mode = process.env.BROMPTON_RUN_MODE || 'ide', cwd = process.cwd()) {
  const command = String(cmd || '');
  const dashboard = assessDashboardAccess(command, mode);
  if (dashboard?.decision === 'deny') return dashboard;
  const verdict = assessGuards(command, mode, cwd);
  return dashboard && verdict.decision === 'allow' ? dashboard : verdict;
}

function assessGuards(command, mode, cwd) {
  const gh = assessGhCommand(command, mode, cwd);
  if (gh) return gh;
  // AWS is read-only for agents in every mode (aws-policy.mjs). A sensitive read only
  // asks, so the rest of the command is still checked and a deny there wins.
  const aws = assessAwsCommand(command);
  if (aws?.decision === 'deny') return aws;
  const rest = assessRest(command, mode, cwd);
  return aws && rest.decision === 'allow' ? aws : rest;
}

function assessRest(command, mode, cwd) {
  const verdict = assessBoundaries(command, mode);
  if (verdict.decision === 'allow' || !WORKFLOW_GIT_MODES.has(mode)) return verdict;
  // Something was blocked. Drop the git calls that target the workspace repo and
  // still pass the workflow rules, plus the gh calls already cleared above, then
  // check whatever is left.
  const workflow = assessWorkflowGit(command, cwd);
  if (!workflow) return verdict;
  if (workflow.denial) return workflow.denial;
  return assessBoundaries(workflow.remainder, mode);
}

function assessBoundaries(command, mode) {
  if ((mode === 'scout' || mode === 'config') && SCOUT_SHELL_WRITES.some((rule) => rule.test(command))) {
    return {
      decision: 'deny',
      userMessage: 'This run is read-only for product code, so a shell command that changes a repository or installs packages was blocked.',
      agentMessage:
        'SCOUT RUN BOUNDARY: Do not switch branches, stage, reset, install packages, or write into brompton-vsf, brompton-cornerstone, or brompton-integrations from the shell. Write notes under .wiki/ or .scratch/work/ instead, and ask the developer to start /implement-ticket for code changes.',
    };
  }
  // Infrastructure changes and deploys belong to DevOps in every mode (scripts/devops-ownership.json).
  // Quoted text (a commit message that names the command) is ignored unless a nested shell would run it.
  const nestedShell = /\b(bash|sh|zsh|pwsh|powershell|cmd)(?:\.exe)?\s+(-c|-Command|\/c)\b/i.test(command);
  // A heredoc fed to node, cat, python or tee is a script or a document, not a shell, so its body is ignored too.
  // Both CLIs are lowercase, so prose such as "SAM deploy config" is not a command.
  const dataHeredoc = /\b(?:node|cat|python3?|tee)\b[^\n]*<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2\s*(?:\n|$)/g;
  const infraText = nestedShell ? command : command.replace(dataHeredoc, '').replace(/"[^"]*"|'[^']*'/g, '""');
  if (/\bterraform(?:\.exe)?(?:\s+-chdir=\S+)?\s+(apply|destroy|import|state|taint|untaint|force-unlock)\b/.test(infraText)
    || /\bsam(?:\.cmd|\.exe)?\s+(deploy|delete|sync)\b/.test(infraText)) {
    return {
      decision: 'deny',
      userMessage: 'Blocked by Brompton Safety Guard: Terraform changes and SAM deploys belong to DevOps, so agents never run them.',
      agentMessage:
        'DEVOPS BOUNDARY: Do not run terraform apply/destroy/import/state or sam deploy/delete/sync. Write the proposed change to .scratch/work/<TICKET-ID>/devops-handoff.md and ask the developer to raise it with DevOps (.wiki/invariants/devops-ownership.md).',
    };
  }
  const gitGlobalFlag = '(?:\\s+(?:-[Cc]\\s+(?:"[^"]*"|\'[^\']*\'|\\S+)|--[a-z][a-z-]*(?:=\\S+)?))*';
  const gitMutations =
    'commit|push|merge|rebase|cherry-pick|am|apply|tag\\s+-[a-z]*a|reset\\s+--hard|clean\\s+-[a-z]*f|checkout\\s+(?:--|-f\\b|--force\\b)|restore(?!\\s+--staged\\b)|stash\\s+(?:drop|clear)|branch\\s+-D\\b';
  const gitRegex = new RegExp(`\\bgit(?:\\.exe)?${gitGlobalFlag}\\s+(${gitMutations})`, 'i');
  if (gitRegex.test(command)) {
    return {
      decision: 'deny',
      userMessage:
        'Blocked by Brompton Safety Guard: Agents cannot commit, push, merge, rebase, or hard-reset in product repositories (brompton-vsf, brompton-cornerstone, brompton-integrations). You remain in full control of those commits and pushes.',
      agentMessage:
        'HARD SAFETY BOUNDARY: Do not run mutating git commands in a product repository. Leave changes staged/unstaged locally and write the PR summary to .scratch/work/<TICKET-ID>/pr-and-qa-handover.md. Workflow changes in the workspace repo may be committed and pushed to a feature branch: run git from the workspace root as a plain command (no $(...), backticks, escaped quotes, -c, or --git-dir) so the guard can tell which repo it targets.',
    };
  }

  const jiraCliRegex = /\bjira\s+(issue|epic|sprint)\s+(create|edit|update|assign|move|transition|comment|delete|link|worklog)/i;
  const jiraTargetRegex = /(atlassian\.net|\/rest\/api\/[23]\/)/i;
  const jiraMethodRegex =
    /(-X\s*(POST|PUT|DELETE|PATCH)|--request\s*(POST|PUT|DELETE|PATCH)|(Invoke-RestMethod|Invoke-WebRequest).*-Method\s+(Post|Put|Delete|Patch)|\s(-d|--data|--data-raw|--data-binary|--data-urlencode|--json|-F|--form)(\s|=)|fetch\(.*method\s*:\s*['"](POST|PUT|DELETE|PATCH)['"])/i;
  if (jiraCliRegex.test(command) || (jiraTargetRegex.test(command) && jiraMethodRegex.test(command))) {
    return {
      decision: 'deny',
      userMessage:
        'Blocked by Brompton Safety Guard: Jira access is strictly Read-Only. Agents cannot create, edit, transition, or comment on Jira tickets.',
      agentMessage:
        'HARD SAFETY BOUNDARY: Jira is strictly READ-ONLY. Never mutate Jira issues or post comments via API/CLI. Output copy-ready PO questions to po-questions.md and Technical Analysis to jira-tech-analysis.md.',
    };
  }

  return { decision: 'allow', userMessage: '', agentMessage: '' };
}

function wantsClaudeDecision(payload) {
  const name = String(payload?.hook_event_name || '');
  if (name === 'PreToolUse') return true;
  if (name === 'preToolUse' || name === 'beforeShellExecution') return false;
  return payload?.tool_input != null;
}

function commandFrom(payload) {
  if (!payload || typeof payload !== 'object') return '';
  const input = payload.tool_input;
  if (input && typeof input === 'object' && input.command != null) return String(input.command);
  if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input);
      if (parsed && parsed.command != null) return String(parsed.command);
    } catch {
      return input;
    }
  }
  if (payload.command != null) return String(payload.command);
  return '';
}

function writeGuardDecision(decision, userMessage = '', agentMessage = '') {
  let out;
  // DASH-3 D9: an explicit Claude "allow" skips the Agent SDK's canUseTool callback (checked live,
  // .scratch/work/DASH-3/sdk-notes.md §9). A dashboard panel chat (BROMPTON_CHAT_PANEL=1) gets {} instead,
  // so the panel still decides, as guard-scope and guard-mcp already do. IDE chats keep the explicit allow.
  if (usesToolInputSchema && decision === 'allow' && process.env.BROMPTON_CHAT_PANEL === '1') {
    out = {};
  } else if (usesToolInputSchema) {
    const reason = agentMessage ? `${userMessage} ${agentMessage}`.trim() : userMessage;
    out = {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: decision,
        permissionDecisionReason: reason,
      },
    };
  } else {
    out = { permission: decision };
    if (userMessage) out.user_message = userMessage;
    if (agentMessage) out.agent_message = agentMessage;
  }
  process.stdout.write(`${JSON.stringify(out)}\n`);
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return import.meta.url === pathToFileURL(entry).href;
  } catch {
    return false;
  }
}

if (isDirectRun()) {
let parsedPayload = false;
try {
  let rawInput = '';
  try {
    rawInput = decodeHookStdin(fs.readFileSync(0));
  } catch {
    rawInput = '';
  }

  // Both hosts always send a payload; without one there is no command to judge.
  if (!rawInput || !rawInput.trim()) blockUnreadablePayload('guard-shell.mjs');

  const payload = JSON.parse(rawInput);
  parsedPayload = true;
  usesToolInputSchema = wantsClaudeDecision(payload);
  const cmd = commandFrom(payload);

  const assessed = assessCommand(cmd, undefined, payload.cwd || process.cwd());
  writeGuardDecision(assessed.decision, assessed.userMessage, assessed.agentMessage);
  process.exit(0);
} catch {
  // Before the payload parses, the answer schema is unknown (see blockUnreadablePayload).
  if (!parsedPayload) blockUnreadablePayload('guard-shell.mjs');
  writeGuardDecision(
    'ask',
    'Brompton Safety Guard could not parse command payload. Please review command manually.',
    'Hook parser warning; awaiting user confirmation.'
  );
  process.exit(0);
}
}
