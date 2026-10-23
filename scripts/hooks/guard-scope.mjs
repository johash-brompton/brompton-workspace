#!/usr/bin/env node
// preToolUse write scope for dashboard bot runs.
// Cursor's preToolUse payload includes tool_input and expects { permission },
// so this file does not use the Claude hookSpecificOutput shape (that heuristic
// belongs to guard-shell, which serves both hosts).
//
// BROMPTON_RUN_MODE=scout|config|ship is set by the dashboard runner. A normal
// Cursor chat has no such variable and is treated as "ide": product edits stay
// allowed, and .wiki/raw stays blocked. Invalid output would block the tool,
// so every path prints JSON and exits 0.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodeHookStdin } from './hook-stdin.mjs';
import { assessMcpCall } from './mcp-policy.mjs';
import { assessWorkspaceWrite, toWorkspaceRelative } from './write-scope.mjs';

const WORKSPACE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WRITE_TOOLS = new Set(['Write', 'StrReplace', 'EditNotebook', 'Delete', 'ApplyPatch']);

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

export function decideScope(payload, env = process.env) {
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
  if (!WRITE_TOOLS.has(tool)) return { permission: 'allow' };

  const raw = String(filePathOf(input) || '');
  const root = payload?.cwd || env.CURSOR_PROJECT_DIR || WORKSPACE;

  if ((mode === 'scout' || mode === 'config') && !raw) {
    return deny('This run cannot write because the file path was missing.');
  }

  const rel = raw ? toWorkspaceRelative(raw, root) : '';
  if (!rel) return { permission: 'allow' };
  const verdict = assessWorkspaceWrite(rel, mode);
  if (!verdict.allowed) return deny(verdict.reason);
  return { permission: 'allow' };
}

function emit(decision) {
  process.stdout.write(`${JSON.stringify(decision)}\n`);
}

function runCli() {
  try {
    let raw = '';
    try {
      raw = decodeHookStdin(fs.readFileSync(0));
    } catch {
      raw = '';
    }
    const payload = raw && raw.trim() ? JSON.parse(raw) : {};
    emit(decideScope(payload));
    process.exit(0);
  } catch {
    const mode = process.env.BROMPTON_RUN_MODE || 'ide';
    if (mode === 'scout' || mode === 'config') {
      emit(deny('The scope guard could not read this write, so it was blocked.'));
    } else {
      emit({ permission: 'allow' });
    }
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
