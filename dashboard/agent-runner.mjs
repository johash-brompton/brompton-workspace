// Runs a Cursor CLI print session for the dashboard bot and folds its
// stream-json output into the shared session model.
//
// `agent -p` already has write and shell access. `--force` is added only for
// ship runs, after the dashboard has recorded an explicit authorisation.
// Scout and config runs do not pass `--force`. guard-scope blocks writes
// outside the allowed folders when the CLI loads project hooks. This runner
// checks the same writes on the stream and kills the process if a hook did
// not, which covers a CLI build that never loads hooks.json.

import fsp from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { spawnAgentProcess } from './cursor-cli.mjs';
import { assessCommand } from '../scripts/hooks/guard-shell.mjs';
import { assessMcpCall, bareToolName } from '../scripts/hooks/mcp-policy.mjs';
import { assessWorkspaceWrite, toWorkspaceRelative } from '../scripts/hooks/write-scope.mjs';
import {
  BOT_TURN_INSTRUCTION,
  FOLLOWUP_REMINDER,
  beginFollowUp,
  createBotSession,
  interpretStreamLine,
  markSession,
  noteStream,
} from './session-model.mjs';

const WRITE_TOOLS = new Set(['Write', 'StrReplace', 'EditNotebook', 'Delete', 'ApplyPatch']);
const RUN_TIMEOUT_MS = 30 * 60 * 1000;
const MODEL_SLUG = /^[a-z0-9][a-z0-9.\-[\]=,]*$/i;

function safeId(sessionId) {
  return String(sessionId || '').replace(/[^a-zA-Z0-9-]/g, '');
}

/** Parses `agent --list-models` lines such as "grok-4.7-medium - Grok 4.7 Medium". */
export function parseModelList(text) {
  const models = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const match = line.trim().match(/^([a-z0-9][a-z0-9.\-]*)\s+-\s+(.+)$/i);
    if (match) models.push({ id: match[1], label: match[2].replace(/[\u200b\u200c\u200d]/g, '').trim() });
  }
  return models;
}

/** The last stderr line that explains the failure, without PowerShell's location noise. */
export function explainStderr(stderr) {
  const lines = String(stderr || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^(At |\+ |CategoryInfo|FullyQualifiedErrorId)/.test(line));
  const errorLine = [...lines].reverse().find((line) => /error/i.test(line));
  return (errorLine || lines[lines.length - 1] || '').slice(0, 300);
}

/** Ends the CLI and everything it started. On Windows a plain kill leaves shell tools running. */
export function killTree(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32' && child.pid) {
    const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    killer.on('error', () => child.kill());
    return;
  }
  child.kill('SIGTERM');
}

export function createAgentRunner({
  workspaceRoot,
  getState,
  onChange,
  resolveAgentBin,
  resolveDefaultModel = () => '',
  port = 4321,
}) {
  const children = new Map();
  const buffers = new Map();
  let modelCache = null;

  function changed() {
    onChange();
  }

  // One write queue, so records land in the order they happened.
  let transcriptQueue = Promise.resolve();

  function appendTranscript(sessionId, record) {
    const id = safeId(sessionId);
    if (!id) return;
    const dir = path.join(workspaceRoot, '.scratch', 'agent-runs');
    const line = `${JSON.stringify(record)}\n`;
    transcriptQueue = transcriptQueue
      .then(() => fsp.mkdir(dir, { recursive: true }))
      .then(() => fsp.appendFile(path.join(dir, `${id}.jsonl`), line, 'utf8'))
      .catch(() => {});
  }

  /** Writes each reply once, as a whole message, after it stops streaming. */
  function logClosedReplies(sessionId) {
    const session = getState().sessions.find((item) => item.id === sessionId);
    if (!session) return;
    for (const message of session.messages) {
      if (message.role !== 'assistant' || message.streaming || message.logged || !message.text) continue;
      message.logged = true;
      appendTranscript(sessionId, { type: 'assistant', text: message.text, at: message.at });
    }
  }

  function violationReason(session, tool) {
    if (!tool) return '';
    const name = bareToolName(tool.toolName);
    if (name === 'Shell') {
      const decision = assessCommand(
        tool.input?.command || '',
        session.runMode || 'scout',
        tool.input?.workingDirectory || workspaceRoot
      );
      if (decision.decision === 'deny') return decision.userMessage;
    }
    if (WRITE_TOOLS.has(name)) {
      const raw = tool.input?.path || tool.input?.file_path || tool.filePath || '';
      const rel = toWorkspaceRelative(raw, workspaceRoot);
      if (!rel) return 'This run tried to write a file the dashboard could not place inside the workspace.';
      const verdict = assessWorkspaceWrite(rel, session.runMode || 'scout');
      if (!verdict.allowed) return verdict.reason;
    }
    const mcp = assessMcpCall({
      toolName: name,
      serverName: tool.input?.providerIdentifier || tool.input?.serverName || tool.input?.server || '',
      input: name === 'CallDynamicTool' ? tool.input : tool.input?.args,
    });
    if (mcp.decision === 'deny') return mcp.userMessage;
    return '';
  }

  // Runs the dashboard has stopped. The CLI keeps printing until it dies, and
  // those lines must not flip the session back to running.
  const halted = new Set();

  function stopChild(sessionId) {
    const child = children.get(sessionId);
    if (!child) return false;
    halted.add(sessionId);
    killTree(child);
    return true;
  }

  function consume(sessionId, chunk) {
    const state = getState();
    const text = `${buffers.get(sessionId) || ''}${chunk.toString('utf8')}`;
    const lines = text.split(/\r?\n/);
    buffers.set(sessionId, lines.pop() || '');
    let dirty = false;
    for (const line of lines) {
      if (halted.has(sessionId)) break;
      const item = interpretStreamLine(line, { partial: true });
      if (!item) continue;
      const { session, tool, inlineQuestion } = noteStream(state, sessionId, item, Date.now());
      logClosedReplies(sessionId);
      if (inlineQuestion) {
        appendTranscript(sessionId, { type: 'question', text: session.pendingQuestion.question, at: new Date().toISOString() });
        stopChild(sessionId);
        dirty = true;
        break;
      }
      dirty = true;
      if (item.kind === 'tool' || item.kind === 'connection') {
        appendTranscript(sessionId, {
          type: item.kind,
          text: item.state || item.commandSummary || item.filePath || item.toolName || '',
          at: new Date().toISOString(),
        });
      } else if (item.kind === 'result') {
        appendTranscript(sessionId, { type: 'result', text: item.isError ? 'error' : 'finished', at: new Date().toISOString() });
      }
      if (session && tool) {
        const reason = violationReason(session, tool);
        if (reason) {
          markSession(state, sessionId, { runStatus: 'error', activityState: 'blocked', message: reason });
          appendTranscript(sessionId, { type: 'blocked', text: reason, at: new Date().toISOString() });
          stopChild(sessionId);
        }
      }
    }
    if (dirty) changed();
  }

  function spawnRun(session, prompt) {
    const agentBin = resolveAgentBin();
    if (!agentBin) {
      markSession(getState(), session.id, {
        runStatus: 'error',
        activityState: 'blocked',
        message: 'Cursor CLI (agent) was not found. Install it, then restart the dashboard.',
      });
      changed();
      return;
    }
    const args = [
      '-p',
      '--output-format',
      'stream-json',
      '--stream-partial-output',
      '--trust',
      '--approve-mcps',
      '--sandbox',
      'disabled',
      '--workspace',
      workspaceRoot,
    ];
    if (session.runMode === 'ship') args.push('--force');
    if (session.model) args.push('--model', session.model);
    if (session.chatId) args.push('--resume', session.chatId);
    args.push(prompt);

    let child;
    try {
      child = spawnAgentProcess(agentBin, args, {
        cwd: workspaceRoot,
        env: {
          ...process.env,
          BROMPTON_RUN_MODE: session.runMode || 'scout',
          // The ship scope hook limits writes to this ticket's target repositories (DASH-3 D3).
          ...(session.runMode === 'ship' && session.ticketId ? { BROMPTON_TICKET: session.ticketId } : {}),
          BROMPTON_DASHBOARD_PORT: String(port),
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      markSession(getState(), session.id, {
        runStatus: 'error',
        activityState: 'blocked',
        message: `The Cursor CLI failed to start: ${err.message}`,
      });
      changed();
      return;
    }
    const previous = children.get(session.id);
    if (previous) killTree(previous);
    children.set(session.id, child);
    halted.delete(session.id);
    session.pid = child.pid || null;
    buffers.set(session.id, '');
    let stderr = '';
    // A follow-up can start before the previous CLI has exited; ignore that one.
    const current = () => children.get(session.id) === child;
    const timer = setTimeout(() => {
      markSession(getState(), session.id, {
        runStatus: 'error',
        activityState: 'blocked',
        message: 'This run was stopped after 30 minutes.',
      });
      stopChild(session.id);
      changed();
    }, RUN_TIMEOUT_MS);
    if (typeof timer.unref === 'function') timer.unref();

    child.stdout.on('data', (chunk) => {
      if (current()) consume(session.id, chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr = `${stderr}${chunk.toString('utf8')}`.slice(-800);
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      if (!current()) return;
      children.delete(session.id);
      markSession(getState(), session.id, {
        runStatus: 'error',
        activityState: 'blocked',
        message: `The Cursor CLI failed to start: ${err.message}`,
      });
      changed();
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (!current()) return;
      const pending = buffers.get(session.id) || '';
      if (pending.trim()) consume(session.id, '\n');
      logClosedReplies(session.id);
      children.delete(session.id);
      buffers.delete(session.id);
      halted.delete(session.id);
      const live = getState().sessions.find((item) => item.id === session.id);
      if (live) live.pid = null;
      if (!live || live.runStatus !== 'running') {
        changed();
        return;
      }
      const reason = explainStderr(stderr);
      markSession(getState(), session.id, {
        runStatus: code === 0 ? 'done' : 'error',
        activityState: code === 0 ? 'celebrating' : 'blocked',
        zone: code === 0 ? 'idle-lounge' : live.zone,
        message:
          code === 0
            ? 'Finished'
            : `The Cursor CLI stopped without finishing (exit ${code})${reason ? `: ${reason}` : ''}. Send a follow-up to retry.`,
      });
      changed();
    });
  }

  function loadModels() {
    if (modelCache) return Promise.resolve(modelCache);
    const agentBin = resolveAgentBin();
    if (!agentBin) return Promise.resolve([]);
    return new Promise((resolve) => {
      let out = '';
      let child;
      try {
        child = spawnAgentProcess(agentBin, ['--list-models'], { cwd: workspaceRoot, stdio: ['ignore', 'pipe', 'ignore'] });
      } catch {
        resolve([]);
        return;
      }
      const timer = setTimeout(() => killTree(child), 30_000);
      child.stdout.on('data', (chunk) => {
        out += chunk.toString('utf8');
      });
      child.on('error', () => resolve([]));
      child.on('close', () => {
        clearTimeout(timer);
        const models = parseModelList(out);
        if (models.length) modelCache = models;
        resolve(models);
      });
    });
  }

  return {
    listModels: loadModels,
    /** Picks the request's model, then BROMPTON_BOT_MODEL, then the CLI default (null). */
    resolveModel(requested) {
      const wanted = String(requested || '').trim() || String(resolveDefaultModel() || '').trim();
      if (!wanted) return { model: null };
      if (!MODEL_SLUG.test(wanted)) return { error: `"${wanted}" is not a model name.` };
      if (modelCache && !modelCache.some((item) => item.id === wanted)) {
        return { error: `The Cursor CLI does not offer "${wanted}". Pick one from the list.` };
      }
      return { model: wanted };
    },
    start({ id, skillId, ticketId, slashCommand, runMode, authorisedAt, model }) {
      const session = createBotSession(
        getState(),
        { id, skillId, ticketId, slashCommand, runMode, authorisedAt, model },
        Date.now()
      );
      if (!session) throw new Error('Eight sessions are already live. Stop or remove one first.');
      changed();
      appendTranscript(session.id, { type: 'user', text: slashCommand, at: new Date().toISOString() });
      spawnRun(session, `${slashCommand}\n\n${BOT_TURN_INSTRUCTION}`);
      return session;
    },
    message(id, text) {
      const state = getState();
      const existing = state.sessions.find((item) => item.id === id);
      if (!existing) return { error: 'That run does not exist.', status: 404 };
      if (existing.runStatus === 'running' && children.has(id)) {
        return { error: 'This run is still going. Stop it before sending a follow-up.', status: 409 };
      }
      if (!existing.chatId) {
        return { error: 'This run never received a chat id, so it cannot be resumed. Start a new run.', status: 400 };
      }
      const session = beginFollowUp(state, id, text, Date.now());
      changed();
      appendTranscript(session.id, { type: 'user', text, at: new Date().toISOString() });
      spawnRun(session, `${text}\n\n${FOLLOWUP_REMINDER}`);
      return { session };
    },
    stop(id) {
      const killed = stopChild(id);
      if (getState().sessions.some((item) => item.id === id)) {
        markSession(getState(), id, {
          runStatus: 'stopped',
          activityState: 'idle',
          zone: 'idle-lounge',
          message: 'Stopped',
        });
        changed();
      }
      return killed;
    },
    isActive(id) {
      return children.has(id);
    },
  };
}
