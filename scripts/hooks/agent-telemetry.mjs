#!/usr/bin/env node
// Observes Cursor agent hooks and posts a structural summary to the local dashboard.
// It never forwards prompt text, thinking text, tool output, or file contents.
//
// preToolUse and subagentStart are permission hooks: invalid JSON blocks the
// action, so this script always prints a valid allow (or continue) and exits 0.
// A deny from guard-scope or guard-mcp still wins, because Cursor merges hook
// responses with deny over allow.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodeHookStdin } from './hook-stdin.mjs';

const WORKSPACE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEBUG_FLAG = path.join(WORKSPACE_ROOT, '.scratch', 'telemetry-debug');
const DEBUG_LOG = path.join(WORKSPACE_ROOT, '.scratch', 'telemetry-debug.log');

const PORT = Number(process.env.BROMPTON_DASHBOARD_PORT || 4321);
const POST_TIMEOUT_MS = 500;

function dashboardToken() {
  try {
    return fs.readFileSync(path.join(WORKSPACE_ROOT, '.scratch', `dashboard-token-${PORT}`), 'utf8').trim();
  } catch {
    return '';
  }
}

export function hookDecision(eventName) {
  if (eventName === 'preToolUse' || eventName === 'subagentStart') return { permission: 'allow' };
  if (eventName === 'beforeSubmitPrompt') return { continue: true };
  return {};
}

function debugEnabled() {
  if (process.env.BROMPTON_TELEMETRY_DEBUG === '1') return true;
  try {
    return fs.existsSync(DEBUG_FLAG);
  } catch {
    return false;
  }
}

function debug(line) {
  if (!debugEnabled()) return;
  try {
    fs.appendFileSync(DEBUG_LOG, `${new Date().toISOString()} ${line}\n`);
  } catch {
    // A debug log must never block or fail the hook.
  }
}

function stdinShape(buffer) {
  if (!buffer || buffer.length === 0) return 'empty';
  let bom = 'no-bom';
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) bom = 'utf8-bom';
  else if (buffer[0] === 0xff && buffer[1] === 0xfe) bom = 'utf16le-bom';
  else if (buffer[0] === 0xfe && buffer[1] === 0xff) bom = 'utf16be-bom';
  const sample = buffer.subarray(0, Math.min(buffer.length, 80));
  let nulls = 0;
  for (const byte of sample) if (byte === 0) nulls += 1;
  return `${bom} nulls=${nulls}/${sample.length} bytes=${buffer.length}`;
}

function postSummary(summary, token) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const body = JSON.stringify(summary);
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: PORT,
        path: '/api/agent-events',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          'X-Brommie-Token': token,
        },
      },
      (res) => {
        res.resume();
        finish(`status ${res.statusCode}`);
      }
    );
    req.setTimeout(POST_TIMEOUT_MS, () => {
      req.destroy();
      finish('timeout');
    });
    req.on('error', (err) => finish(`error ${err.message}`));
    req.end(body);
  });
}

async function main() {
  let rawBuffer = Buffer.alloc(0);
  let payload = {};
  let parseNote = 'ok';
  try {
    rawBuffer = fs.readFileSync(0);
  } catch (err) {
    parseNote = `read ${err.message}`;
  }
  try {
    const raw = decodeHookStdin(rawBuffer);
    payload = raw && raw.trim() ? JSON.parse(raw) : {};
    if (!raw || !raw.trim()) parseNote = 'empty';
  } catch (err) {
    payload = {};
    parseNote = `parse ${err.message}`;
  }
  const eventName = String(payload.hook_event_name || '');
  const conversationId = String(payload.conversation_id || payload.session_id || '');
  debug(`stdin ${stdinShape(rawBuffer)} ${parseNote} event=${eventName || '-'} conversation=${conversationId || '-'}`);
  // Key names only, never values, so the log shows which fields Cursor sends.
  debug(`keys ${Object.keys(payload).sort().join(',') || '-'}`);
  const ids = ['parent_conversation_id', 'subagent_id', 'child_conversation_id', 'tool_call_id', 'parent_tool_call_id']
    .filter((key) => payload[key])
    .map((key) => `${key}=${payload[key]}`);
  if (ids.length) debug(`ids ${ids.join(' ')}`);
  // Post before answering Cursor. Cursor treats the hook as finished once it
  // has the decision on stdout, and ending the process then drops a later POST.
  // No token file means no dashboard on this port: skip the 59 KB session model and the POST (audit F-14).
  const token = dashboardToken();
  try {
    if (!token) {
      debug('POST skipped (no dashboard token file)');
    } else {
      const { summariseHookPayload } = await import('../../dashboard/session-model.mjs');
      const summary = summariseHookPayload(payload);
      if (summary.conversationId || summary.eventName) {
        debug('POST started');
        debug(`POST ${await postSummary(summary, token)}`);
      } else {
        debug('POST skipped');
      }
    }
  } catch (err) {
    debug(`POST error ${err.message}`);
  }
  process.stdout.write(`${JSON.stringify(hookDecision(eventName))}\n`);
  process.exit(0);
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

if (isDirectRun()) main();
