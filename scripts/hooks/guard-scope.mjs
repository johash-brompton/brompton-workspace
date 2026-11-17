#!/usr/bin/env node
// Write scope for dashboard bot runs, in Cursor (preToolUse) and Claude Code (PreToolUse).
// decideScope() returns the Cursor shape ({ permission, ... }). runCli() prints it
// as Claude's hookSpecificOutput when the payload's event is "PreToolUse".
//
// BROMPTON_RUN_MODE=scout|config|ship is set by the dashboard runner. A normal
// Cursor chat has no such variable and is treated as "ide": product edits stay
// allowed, and .wiki/raw stays blocked. In every mode, a write to a path the
// DevOps ownership map owns is denied until the ticket's manifest records
// approval, and a shared path asks first (devops-scope.mjs). A parsed payload always gets a
// JSON answer and exit 0; a missing or unparseable payload exits 2 (blockUnreadablePayload).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodeHookStdin } from './hook-stdin.mjs';
import { blockUnreadablePayload, formatDecision, isClaudePayload } from './hook-output.mjs';
import { assessMcpCall } from './mcp-policy.mjs';
import { assessWorkspaceWrite, toWorkspaceRelative } from './write-scope.mjs';
import { assessDevopsWrite } from './devops-scope.mjs';
import { assessShipWrite } from './ship-scope.mjs';

const WORKSPACE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// Cursor: Write, StrReplace, EditNotebook, Delete, ApplyPatch. Claude Code: Write, Edit, MultiEdit, NotebookEdit.
const WRITE_TOOLS = new Set(['Write', 'StrReplace', 'EditNotebook', 'Delete', 'ApplyPatch', 'Edit', 'MultiEdit', 'NotebookEdit']);

function asObject(value) {
  if (value && typeof value === 'object') return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

function filePathOf(input) {
  return input.path || input.file_path || input.target_file || input.notebook_path || input.target_notebook || '';
}

function deny(reason) {
  return { permission: 'deny', user_message: reason, agent_message: reason };
}

export function decideScope(payload, env = process.env, { workspace = WORKSPACE } = {}) {
  const mode = env.BROMPTON_RUN_MODE || 'ide';
  const tool = String(payload?.tool_name || '');
  const input = asObject(payload?.tool_input);
  // CallDynamicTool reaches MCP servers without a beforeMCPExecution event.
  if (tool === 'CallDynamicTool') {
    const verdict = assessMcpCall({ toolName: tool, input });
    return verdict.decision === 'deny'
      ? { permission: 'deny', user_message: verdict.userMessage, agent_message: verdict.agentMessage }
      : { permission: 'allow' };
  }
  // No agent tool opens the dashboard token file; the telemetry hook reads it itself (audit F-02, F-03).
  const named = [filePathOf(input), input.glob_pattern, input.glob];
  if (named.some((value) => /(?:^|[\\/])dashboard-token-/i.test(String(value || '')))) {
    return deny('Agents never read the dashboard token file (.scratch/dashboard-token-<port>). The telemetry hook reads it on its own.');
  }
  if (!WRITE_TOOLS.has(tool)) return { permission: 'allow' };

  const raw = String(filePathOf(input) || '');
  // Claude's cwd follows the agent's last cd and its file paths are absolute,
  // so resolve against the project root rather than the shell's folder.
  const root = isClaudePayload(payload)
    ? env.CLAUDE_PROJECT_DIR || WORKSPACE
    : payload?.cwd || env.CURSOR_PROJECT_DIR || WORKSPACE;

  if ((mode === 'scout' || mode === 'config') && !raw) {
    return deny('This run cannot write because the file path was missing.');
  }

  const rel = raw ? toWorkspaceRelative(raw, root) : '';
  if (!rel) return { permission: 'allow' };
  const verdict = assessWorkspaceWrite(rel, mode);
  if (!verdict.allowed) return deny(verdict.reason);
  // DASH-3 D3: a ship run edits only the repositories its ticket targets.
  if (mode === 'ship') {
    const shipped = assessShipWrite(path.resolve(root, raw), { env, workspace });
    if (shipped && !shipped.allowed) return deny(shipped.reason);
  }
  const devops = assessDevopsWrite(path.resolve(root, raw), { mode, env });
  if (devops?.permission === 'deny') return deny(devops.reason);
  if (devops?.permission === 'ask') return { permission: 'ask', user_message: devops.reason, agent_message: devops.reason };
  if (devops?.warning) return { permission: 'allow', agent_message: devops.warning };
  return { permission: 'allow' };
}

let claude = false;

function emit(decision) {
  const out = formatDecision(claude, decision.permission, decision.user_message, decision.agent_message);
  process.stdout.write(`${JSON.stringify(out)}\n`);
}

// An error after the payload parsed (for example a broken DevOps ownership map) still has a
// known host, so it answers in that schema: a bot run is denied, an IDE chat asks the developer.
export function scopeErrorDecision(mode) {
  if (mode === 'scout' || mode === 'config') return deny('The scope guard could not read this write, so it was blocked.');
  const reason = 'The scope guard hit an error, so it could not check the write scope or the DevOps ownership map. Review this write before allowing it.';
  return { permission: 'ask', user_message: reason, agent_message: reason };
}

function runCli() {
  let parsed = false;
  try {
    let raw = '';
    try {
      raw = decodeHookStdin(fs.readFileSync(0));
    } catch {
      raw = '';
    }
    if (!raw || !raw.trim()) blockUnreadablePayload('guard-scope.mjs');
    const payload = JSON.parse(raw);
    parsed = true;
    claude = isClaudePayload(payload);
    emit(decideScope(payload));
    process.exit(0);
  } catch {
    if (!parsed) blockUnreadablePayload('guard-scope.mjs');
    emit(scopeErrorDecision(process.env.BROMPTON_RUN_MODE || 'ide'));
    process.exit(0);
  }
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

if (isDirectRun()) runCli();
