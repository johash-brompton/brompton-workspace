#!/usr/bin/env node
// beforeMCPExecution guard for every Cursor session, including IDE chats.
// Denies Atlassian writes and GitHub mutations. Reads stay allowed.
// Permission hooks block on invalid JSON, so this always prints a decision.

import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { assessMcpCall } from './mcp-policy.mjs';
import { decodeHookStdin } from './hook-stdin.mjs';

function emit(decision) {
  const out = { permission: decision.decision };
  if (decision.userMessage) out.user_message = decision.userMessage;
  if (decision.agentMessage) out.agent_message = decision.agentMessage;
  process.stdout.write(`${JSON.stringify(out)}\n`);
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
    emit(
      assessMcpCall({
        toolName: payload.tool_name,
        serverName: payload.mcp_server_name || payload.server_name || payload.server,
        input: payload.tool_input,
      })
    );
    process.exit(0);
  } catch {
    emit({
      decision: 'deny',
      userMessage: 'The MCP guard could not read this call, so it was blocked.',
      agentMessage: 'MCP guard failed closed. Retry the read, and do not mutate Jira or GitHub.',
    });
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
