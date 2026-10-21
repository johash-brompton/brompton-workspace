#!/usr/bin/env node
// Brompton Agentic Engineering Workflow - Runtime Shell Safety Guard (Cross-Platform Node.js)
// Blocks git commit/push/merge/rebase, gh pr mutations, and mutating Jira CLI/API calls.
//
// Host-blind: the same script serves every agent tool. It reads the hook payload from stdin
// and answers in whichever schema the payload implies:
//   - Payload with tool_input.command (PreToolUse style) -> answers with hookSpecificOutput
//   - Payload with a top-level command (beforeShellExecution style) -> answers with permission/user_message/agent_message

import fs from 'node:fs';

let usesToolInputSchema = false;

function writeGuardDecision(decision, userMessage = '', agentMessage = '') {
  let out;
  if (usesToolInputSchema) {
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

try {
  let rawInput = '';
  try {
    rawInput = fs.readFileSync(0, 'utf8');
  } catch {
    rawInput = '';
  }

  if (!rawInput || !rawInput.trim()) {
    writeGuardDecision('allow');
    process.exit(0);
  }

  const payload = JSON.parse(rawInput);
  let cmd = '';
  if (payload && typeof payload === 'object') {
    if (payload.tool_input !== undefined && payload.tool_input !== null) {
      usesToolInputSchema = true;
      if (payload.tool_input.command !== undefined && payload.tool_input.command !== null) {
        cmd = String(payload.tool_input.command);
      }
    } else if (payload.command !== undefined && payload.command !== null) {
      cmd = String(payload.command);
    }
  }

  // 1. Block mutating Git commands (commit, push, merge, rebase, reset --hard, clean -f) and commands that
  //    wipe uncommitted work (checkout --, checkout -f, restore, stash drop/clear, branch -D).
  //    Global flags such as `git -C <repo> commit` or `git -c k=v push` sit between `git` and the subcommand,
  //    so the pattern allows any number of them first.
  const gitGlobalFlag = '(?:\\s+(?:-[Cc]\\s+(?:"[^"]*"|\'[^\']*\'|\\S+)|--[a-z][a-z-]*(?:=\\S+)?))*';
  const gitMutations =
    'commit|push|merge|rebase|cherry-pick|am|apply|tag\\s+-[a-z]*a|reset\\s+--hard|clean\\s+-[a-z]*f|checkout\\s+(?:--|-f\\b|--force\\b)|restore(?!\\s+--staged\\b)|stash\\s+(?:drop|clear)|branch\\s+-D\\b';
  const gitRegex = new RegExp(`\\bgit${gitGlobalFlag}\\s+(${gitMutations})`, 'i');

  if (gitRegex.test(cmd)) {
    writeGuardDecision(
      'deny',
      'Blocked by Brompton Safety Guard: Agents are not allowed to run git commit, push, merge, rebase, or destructive resets. You remain in full control of all commits and pushes.',
      'HARD SAFETY BOUNDARY: Do not run mutating git commands (commit, push, merge, rebase, reset --hard). Leave changes staged/unstaged locally and write the PR summary to .scratch/work/<TICKET-ID>/pr-and-qa-handover.md.'
    );
    process.exit(0);
  }

  // 2. Block GitHub CLI PR/Issue creation or mutation
  const ghRegex = /\bgh\s+(pr|issue|release)\s+(create|merge|close|reopen|edit|comment|review|ready)/i;
  if (ghRegex.test(cmd)) {
    writeGuardDecision(
      'deny',
      'Blocked by Brompton Safety Guard: Agents cannot create or mutate GitHub PRs or issues directly.',
      'HARD SAFETY BOUNDARY: Do not create or modify PRs via gh CLI. Write copy-ready PR descriptions into .scratch/work/<TICKET-ID>/pr-and-qa-handover.md.'
    );
    process.exit(0);
  }

  // 3. Block mutating Jira CLI or REST API calls
  const jiraCliRegex = /\bjira\s+(issue|epic|sprint)\s+(create|edit|update|assign|move|transition|comment|delete|link|worklog)/i;
  const jiraTargetRegex = /(atlassian\.net|\/rest\/api\/[23]\/)/i;
  const jiraMethodRegex =
    /(-X\s*(POST|PUT|DELETE|PATCH)|--request\s*(POST|PUT|DELETE|PATCH)|(Invoke-RestMethod|Invoke-WebRequest).*-Method\s+(Post|Put|Delete|Patch)|\s(-d|--data|--data-raw|--data-binary|--data-urlencode|--json|-F|--form)(\s|=)|fetch\(.*method\s*:\s*['"](POST|PUT|DELETE|PATCH)['"])/i;

  if (jiraCliRegex.test(cmd) || (jiraTargetRegex.test(cmd) && jiraMethodRegex.test(cmd))) {
    writeGuardDecision(
      'deny',
      'Blocked by Brompton Safety Guard: Jira access is strictly Read-Only. Agents cannot create, edit, transition, or comment on Jira tickets.',
      'HARD SAFETY BOUNDARY: Jira is strictly READ-ONLY. Never mutate Jira issues or post comments via API/CLI. Output copy-ready PO questions to po-questions.md and Technical Analysis to jira-tech-analysis.md.'
    );
    process.exit(0);
  }

  writeGuardDecision('allow');
  process.exit(0);
} catch {
  writeGuardDecision(
    'ask',
    'Brompton Safety Guard could not parse command payload. Please review command manually.',
    'Hook parser warning; awaiting user confirmation.'
  );
  process.exit(0);
}
