import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  CHAT_PROFILES,
  DEFAULT_CHAT_EFFORT,
  DEFAULT_CHAT_MODE,
  DEFAULT_CHAT_MODEL,
  IMAGE_LIMITS,
  READ_ONLY_SHELL,
  buildEngineOptions,
  chatEnv,
  createChatService,
  createSessionProfileStore,
  createSessionUsageStore,
  autoModeSupport,
  usageTotals,
  listTicketFolders,
  mapSdkMessage,
  profileAutoAllow,
  profileSummary,
  shellAllowed,
  validateProfile,
} from './chat-service.mjs';
import { createInputQueue, engineFromSdk, loadSdkEngine, NOT_INSTALLED, userMessage } from './chat-engine.mjs';
import { handleChatApi, listMentionFiles } from './chat-routes.mjs';
import { TOKEN_HEADER, checkRequest } from './request-guard.mjs';
import { assessCommand } from '../scripts/hooks/guard-shell.mjs';
import { assessWorkspaceWrite } from '../scripts/hooks/write-scope.mjs';

const SESSION = '924e1c85-1111-2222-3333-444455556666';
const BASH = 'C:\\Git\\bin\\bash.exe';

function fakeEngine({ sessions = [], messages = [], unavailable = null, context = null, rewindResult = null, models = null } = {}) {
  const opened = [];
  return {
    opened,
    unavailable: () => unavailable,
    open({ options, canUseTool, onMessage, onEnd }) {
      const handle = {
        options,
        canUseTool,
        onMessage,
        onEnd,
        sent: [],
        uuids: [],
        rewinds: [],
        interrupted: 0,
        closed: false,
        images: [],
        changes: [],
        send(text, images = [], uuid = null) {
          handle.sent.push(text);
          handle.images.push(images);
          handle.uuids.push(uuid);
        },
        ...(context ? { contextUsage: async () => context } : {}),
        ...(models ? { supportedModels: async () => models } : {}),
        async rewindFiles(uuid, opts = {}) {
          handle.rewinds.push([uuid, Boolean(opts.dryRun)]);
          return typeof rewindResult === 'function' ? rewindResult(uuid, opts) : rewindResult || { canRewind: true, filesChanged: [], insertions: 0, deletions: 0 };
        },
        async setModel(model) {
          handle.changes.push(['model', model]);
        },
        async setEffort(effort) {
          handle.changes.push(['effort', effort]);
        },
        async setPermissionMode(mode) {
          handle.changes.push(['permissionMode', mode]);
        },
        async interrupt() {
          handle.interrupted += 1;
        },
        close() {
          handle.closed = true;
        },
      };
      opened.push(handle);
      return handle;
    },
    listSessions: async () => sessions,
    readSession: async () => messages,
  };
}

let idCounter = 0;
function makeService(overrides = {}) {
  const engine = overrides.engine || fakeEngine();
  const events = [];
  const service = createChatService({
    engine,
    workspaceRoot: 'C:\\ws',
    gitBash: BASH,
    platform: 'win32',
    baseEnv: { PATH: 'x' },
    newId: () => `chat-${(++idCounter).toString(16).padStart(6, '0')}`,
    ...overrides,
  });
  service.subscribe((event) => events.push(event));
  return { service, engine, events };
}

const types = (events) => events.map((event) => event.type);

test('a chat streams its events in order and returns to idle on result', () => {
  const { service, engine, events } = makeService();
  const { chat, status } = service.start({ prompt: 'hello' });
  assert.equal(status, 201);
  const h = engine.opened[0];
  assert.deepEqual(h.sent, ['hello']);
  h.onMessage({ type: 'system', subtype: 'init', session_id: SESSION, model: 'claude-sonnet-5-5', slash_commands: ['bearings'], skills: ['bearings'] });
  h.onMessage({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hi' } }, parent_tool_use_id: null });
  h.onMessage({ type: 'assistant', message: { content: [{ type: 'text', text: 'Hi there' }, { type: 'tool_use', id: 'tu1', name: 'Read', input: { file_path: 'a.md' } }] } });
  h.onMessage({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'tu1', content: [{ type: 'text', text: 'body' }] }] } });
  h.onMessage({ type: 'result', subtype: 'success', is_error: false, result: 'done', total_cost_usd: 0.1, session_id: SESSION });
  assert.deepEqual(types(events), ['started', 'settings', 'user', 'state', 'init', 'text-delta', 'assistant-text', 'tool-use', 'tool-result', 'result', 'state']);
  assert.deepEqual(events.map((e) => e.seq), events.map((_, i) => i + 1));
  assert.ok(events.every((e) => e.chatId === chat.id));
  const after = service.get(chat.id);
  assert.equal(after.sessionId, SESSION);
  assert.equal(after.state, 'idle');
  assert.equal(after.model, 'claude-sonnet-5-5');
  assert.equal(service.replay(chat.id, 9).length, 2);
});

test('mapSdkMessage keeps subagent nesting, todos and task progress', () => {
  const nested = mapSdkMessage({
    type: 'assistant',
    parent_tool_use_id: 'agent-call-1',
    message: { content: [{ type: 'tool_use', id: 'tu9', name: 'TodoWrite', input: { todos: [{ content: 'x', status: 'pending' }] } }] },
  });
  assert.deepEqual(types(nested), ['tool-use', 'todos']);
  assert.ok(nested.every((e) => e.parentToolUseId === 'agent-call-1'));
  const task = mapSdkMessage({ type: 'system', subtype: 'task_started', task_id: 't1', tool_use_id: 'agent-call-1', description: 'Explore' });
  assert.deepEqual(task, [{
    type: 'subagent', phase: 'started', taskId: 't1', toolUseId: 'agent-call-1', description: 'Explore', summary: '', report: '', status: null, error: '',
    subagentType: '', taskType: '', background: null, prompt: '', usage: null, lastToolName: '', parentToolUseId: null,
  }]);
  assert.deepEqual(mapSdkMessage({ type: 'stream_event', event: { type: 'message_start' } }), []);
  assert.deepEqual(mapSdkMessage(null), []);
});

// Shapes copied from the live probe (.scratch/work/DASH-3/probe-subagents.out.txt, sdk-notes.md §10).
test('mapSdkMessage keeps every task field the dock needs (DASH-3 Phase 5)', () => {
  const [started] = mapSdkMessage({ type: 'system', subtype: 'task_started', task_id: 'a1', run_id: 'r', tool_use_id: 'toolu_A', description: 'List skill folders', subagent_type: 'general-purpose', is_backgrounded: true, spawn_depth: 1, task_type: 'local_agent', prompt: 'Use Glob and Read' });
  assert.equal(started.subagentType, 'general-purpose');
  assert.equal(started.taskType, 'local_agent');
  assert.equal(started.background, true);
  assert.equal(started.prompt, 'Use Glob and Read');
  assert.equal(started.description, 'List skill folders');

  const [progress] = mapSdkMessage({ type: 'system', subtype: 'task_progress', task_id: 'a1', tool_use_id: 'toolu_A', description: 'Finding .cursor/skills/*/SKILL.md', subagent_type: 'general-purpose', usage: { total_tokens: 38687, tool_uses: 1, duration_ms: 2634 }, last_tool_name: 'Glob', summary: 'Listing the skills' });
  assert.equal(progress.description, 'Finding .cursor/skills/*/SKILL.md');
  assert.equal(progress.summary, 'Listing the skills', 'the model summary stays apart from the activity line');
  assert.equal(progress.report, '');
  assert.deepEqual(progress.usage, { tokens: 38687, toolUses: 1, durationMs: 2634 });
  assert.equal(progress.lastToolName, 'Glob');

  const [updated] = mapSdkMessage({ type: 'system', subtype: 'task_updated', task_id: 'a1', patch: { status: 'completed', end_time: 1794832668623 } });
  assert.equal(updated.status, 'completed', 'task_updated keeps its status in patch');
  assert.equal(updated.toolUseId, null);
  assert.equal(updated.taskId, 'a1');
  const [failed] = mapSdkMessage({ type: 'system', subtype: 'task_updated', task_id: 'a1', patch: { status: 'failed', error: 'boom', is_backgrounded: false } });
  assert.equal(failed.error, 'boom');
  assert.equal(failed.background, false);

  const [note] = mapSdkMessage({ type: 'system', subtype: 'task_notification', task_id: 'a1', tool_use_id: 'toolu_A', status: 'completed', output_file: 'x', summary: 'mapSdkMessage is at line 502', usage: { total_tokens: 28272, tool_uses: 2, duration_ms: 10641 } });
  assert.equal(note.report, 'mapSdkMessage is at line 502', "a notification's summary is the final report");
  assert.equal(note.summary, '');
  assert.equal(note.description, '');
  assert.equal(note.status, 'completed');
  assert.equal(note.usage.durationMs, 10641);
});

test('an approval waits for an answer; allow returns the input, allow-session returns the suggestions', async () => {
  const { service, engine, events } = makeService();
  const { chat } = service.start();
  const h = engine.opened[0];
  const suggestions = [{ type: 'addRules', rules: [{ toolName: 'Edit' }], behavior: 'allow', destination: 'session' }];
  const first = h.canUseTool('Edit', { file_path: 'a.md' }, { requestId: 'r1', toolUseID: 'tu1', suggestions });
  assert.equal(service.get(chat.id).state, 'waiting');
  const asked = events.find((e) => e.type === 'approval');
  assert.equal(asked.toolName, 'Edit');
  assert.equal(asked.canAllowForSession, true);
  assert.equal(service.answer(chat.id, 'r1', { decision: 'allow' }).status, 200);
  assert.deepEqual(await first, { behavior: 'allow', updatedInput: { file_path: 'a.md' } });
  assert.equal(service.get(chat.id).state, 'running');

  const second = h.canUseTool('Edit', { file_path: 'b.md' }, { requestId: 'r2', suggestions });
  service.answer(chat.id, 'r2', { decision: 'allow-session' });
  assert.deepEqual((await second).updatedPermissions, suggestions);
  assert.equal(service.answer(chat.id, 'r2', { decision: 'allow' }).status, 410);

  const third = h.canUseTool('Bash', { command: 'ls' }, { requestId: 'r3' });
  assert.equal(service.answer(chat.id, 'r3', { decision: 'allow-session' }).status, 400);
  assert.equal(service.answer(chat.id, 'r3', { decision: 'maybe' }).status, 400);
  service.answer(chat.id, 'r3', { decision: 'deny', message: 'no' });
  assert.deepEqual(await third, { behavior: 'deny', message: 'no' });
});

test('an approval carries its risk, and allow-session is refused outside the workspace or after a guard asked (E3)', async () => {
  const { service, engine, events } = makeService();
  const { chat } = service.start();
  const h = engine.opened[0];
  const suggestions = [{ type: 'addRules', rules: [{ toolName: 'Edit' }], behavior: 'allow', destination: 'session' }];
  const cases = [
    ['o1', 'Edit', { file_path: 'C:\\repos\\brompton-vsf\\a.ts', old_string: 'a', new_string: 'b' }, {}, 'outside'],
    ['o2', 'Edit', { file_path: 'C:\\ws\\a.md' }, { blockedPath: 'C:\\other' }, 'outside'],
    ['g1', 'Edit', { file_path: 'C:\\ws\\scripts\\hooks\\guard-shell.mjs' }, {}, 'guard'],
    ['g2', 'Write', { file_path: 'notes.md', content: 'x' }, { decisionReason: 'guard-scope: shared with DevOps' }, 'guard'],
  ];
  const results = [];
  for (const [requestId, tool, input, extra, tier] of cases) {
    results.push(h.canUseTool(tool, input, { requestId, suggestions, ...extra }));
    const asked = events.filter((e) => e.type === 'approval').at(-1);
    assert.equal(asked.risk.tier, tier, requestId);
    assert.equal(asked.canAllowForSession, false, requestId);
    assert.equal(service.answer(chat.id, requestId, { decision: 'allow-session' }).status, 400, requestId);
    service.answer(chat.id, requestId, { decision: 'deny', message: `no ${requestId}` });
  }
  for (const [n, r] of (await Promise.all(results)).entries()) assert.deepEqual(r, { behavior: 'deny', message: `no ${cases[n][0]}` });

  const inside = h.canUseTool('Edit', { file_path: 'C:\\ws\\dashboard\\a.js', old_string: 'a', new_string: 'b' }, { requestId: 'p1', suggestions });
  const asked = events.filter((e) => e.type === 'approval').at(-1);
  assert.equal(asked.risk.tier, 'plain');
  assert.equal(asked.risk.target, 'dashboard/a.js');
  assert.equal(service.answer(chat.id, 'p1', { decision: 'allow-session' }).status, 200);
  assert.deepEqual((await inside).updatedPermissions, suggestions);
});

test('a question is answered with the chosen labels', async () => {
  const { service, engine, events } = makeService();
  const { chat } = service.start();
  const questions = [{ question: 'Colour?', options: [{ label: 'Blue' }, { label: 'Red' }] }];
  const pending = engine.opened[0].canUseTool('AskUserQuestion', { questions }, { requestId: 'q1' });
  assert.equal(events.at(-2).type, 'question');
  assert.equal(service.answer(chat.id, 'q1', { decision: 'allow' }).status, 400);
  service.answer(chat.id, 'q1', { decision: 'allow', answers: { 'Colour?': ['Blue'] } });
  assert.deepEqual(await pending, { behavior: 'allow', updatedInput: { questions, answers: { 'Colour?': 'Blue' } } });
});

test('an unanswered approval is denied when it times out', async () => {
  const { service, engine, events } = makeService({ approvalTimeoutMs: 15 });
  const { chat } = service.start();
  const result = await engine.opened[0].canUseTool('Write', { file_path: 'x' }, { requestId: 'r1' });
  assert.equal(result.behavior, 'deny');
  assert.match(result.message, /denied/);
  assert.equal(events.find((e) => e.type === 'approval-settled').reason, 'timeout');
  assert.equal(service.get(chat.id).pending.length, 0);
});

test('a hidden chat keeps its pending approval, and Stop denies it', async () => {
  const { service, engine } = makeService();
  const { chat } = service.start();
  const h = engine.opened[0];
  const pending = h.canUseTool('Edit', { file_path: 'a.md' }, { requestId: 'r1' });
  service.setHidden(chat.id, true);
  const hidden = service.get(chat.id);
  assert.equal(hidden.hidden, true);
  assert.equal(hidden.state, 'waiting');
  assert.equal(hidden.pending.length, 1);
  assert.equal(h.closed, false);
  service.stop(chat.id);
  assert.equal((await pending).behavior, 'deny');
  assert.equal(h.closed, true);
  assert.equal(service.get(chat.id).state, 'stopped');
  assert.equal(service.send(chat.id, 'more').status, 409);
  assert.equal((await h.canUseTool('Edit', {}, { requestId: 'late' })).behavior, 'deny');
});

test('interrupt denies parked requests, interrupts the engine, and the chat carries on', async () => {
  const { service, engine, events } = makeService();
  const { chat } = service.start({ prompt: 'go' });
  const h = engine.opened[0];
  const pending = h.canUseTool('Bash', { command: 'npm test' }, { requestId: 'r1' });
  assert.equal((await service.interrupt(chat.id)).status, 200);
  assert.deepEqual(await pending, { behavior: 'deny', message: 'Interrupted by the developer.', interrupt: true });
  assert.equal(h.interrupted, 1);
  assert.ok(types(events).includes('interrupted'));
  assert.equal(service.get(chat.id).state, 'idle');
  assert.equal(service.send(chat.id, 'continue').status, 200);
  assert.deepEqual(h.sent, ['go', 'continue']);
});

test('the engine ending denies parked requests and stops the chat', async () => {
  const { service, engine, events } = makeService();
  const { chat } = service.start();
  const h = engine.opened[0];
  const pending = h.canUseTool('Edit', {}, { requestId: 'r1' });
  h.onEnd(new Error('process exited'));
  assert.equal((await pending).behavior, 'deny');
  assert.equal(events.find((e) => e.type === 'error').message, 'process exited');
  assert.equal(service.get(chat.id).state, 'stopped');
});

test('resuming a session that is open here focuses it; one live elsewhere is refused (E5)', () => {
  const { service, engine } = makeService({ liveElsewhere: (id) => id === 'aaaaaaaa-0000-0000-0000-000000000000' });
  const first = service.start({ resume: SESSION });
  assert.equal(first.status, 201);
  assert.equal(engine.opened[0].options.resume, SESSION);
  service.setHidden(first.chat.id, true);
  const again = service.start({ resume: SESSION });
  assert.equal(again.status, 200);
  assert.equal(again.focus.id, first.chat.id);
  assert.equal(again.focus.hidden, false);
  assert.equal(engine.opened.length, 1);
  const elsewhere = service.start({ resume: 'aaaaaaaa-0000-0000-0000-000000000000' });
  assert.equal(elsewhere.status, 409);
  assert.equal(service.start({ resume: '../etc' }).status, 400);
  // A session first learned from init is focused too.
  const fresh = service.start();
  engine.opened[1].onMessage({ type: 'system', subtype: 'init', session_id: 'bbbbbbbb-0000-0000-0000-000000000000' });
  assert.equal(service.start({ resume: 'bbbbbbbb-0000-0000-0000-000000000000' }).focus.id, fresh.chat.id);
});

test('the soft limit warns with a count but does not stop a new chat (E7)', () => {
  const { service } = makeService({ softLimit: 2 });
  service.start();
  const second = service.start();
  assert.equal(second.overLimit, false);
  const third = service.start();
  assert.equal(third.status, 201);
  assert.equal(third.live, 3);
  assert.equal(third.overLimit, true);
  assert.deepEqual({ live: service.status().live, overLimit: service.status().overLimit }, { live: 3, overLimit: true });
  service.stop(third.chat.id);
  assert.equal(service.status().live, 2);
});

test('without Git Bash on Windows no chat starts, and the reason names Git Bash (E12)', () => {
  const { service, engine } = makeService({ gitBash: null });
  const result = service.start();
  assert.equal(result.status, 503);
  assert.match(result.error, /Git Bash/);
  assert.equal(engine.opened.length, 0);
  assert.equal(service.status().ready, false);
  assert.match(service.status().blocker, /CLAUDE_CODE_GIT_BASH_PATH/);
});

test('with Git Bash every chat gets CLAUDE_CODE_GIT_BASH_PATH; other platforms need none', () => {
  const { service, engine } = makeService();
  service.start();
  assert.equal(engine.opened[0].options.env.CLAUDE_CODE_GIT_BASH_PATH, BASH);
  const linux = makeService({ gitBash: null, platform: 'linux' });
  assert.equal(linux.service.start().status, 201);
  assert.equal('CLAUDE_CODE_GIT_BASH_PATH' in linux.engine.opened[0].options.env, false);
});

test('an engine that is not installed refuses chats with its own reason', () => {
  const { service } = makeService({ engine: fakeEngine({ unavailable: NOT_INSTALLED }) });
  const result = service.start();
  assert.equal(result.status, 503);
  assert.match(result.error, /chat:install/);
});

test('a profile cannot remove the settings hooks or switch to bypassPermissions (E11)', () => {
  assert.match(validateProfile({ permissionMode: 'bypassPermissions' }).error, /bypassPermissions/);
  // D13 (2026-11-16): auto is allowed on purpose; the hooks still run first (probe-auto-mode.mjs).
  assert.equal(validateProfile({ permissionMode: 'auto' }).error, undefined);
  assert.match(validateProfile({ settingSources: [] }).error, /settingSources/);
  assert.match(validateProfile({ hooks: {} }).error, /hooks/);
  assert.match(validateProfile({ allowDangerouslySkipPermissions: true }).error, /allowDangerouslySkipPermissions/);
  assert.match(validateProfile({ env: { BROMPTON_RUN_MODE: 'ship' } }).error, /env/);
  assert.match(validateProfile({ allowedTools: 'Bash' }).error, /list/);

  const { service, engine } = makeService();
  assert.equal(service.start({ profile: { permissionMode: 'bypassPermissions' } }).status, 400);
  assert.equal(engine.opened.length, 0);

  const strict = validateProfile({ id: 'scout', permissionMode: 'plan', disallowedTools: ['Write', 'Edit'], appendSystemPrompt: 'Read only.' }).profile;
  const options = buildEngineOptions({ profile: strict, workspaceRoot: 'C:\\ws', gitBash: BASH, baseEnv: { BROMPTON_RUN_MODE: 'ship' } });
  assert.deepEqual(options.settingSources, ['user', 'project', 'local']);
  assert.equal(options.cwd, 'C:\\ws');
  assert.equal(options.permissionMode, 'plan');
  assert.deepEqual(options.disallowedTools, ['Write', 'Edit']);
  assert.deepEqual(options.systemPrompt, { type: 'preset', preset: 'claude_code', append: 'Read only.' });
  assert.equal(options.allowDangerouslySkipPermissions, false);
  assert.equal('BROMPTON_RUN_MODE' in options.env, false);
  assert.equal('hooks' in options, false);
});

test('a profile cannot pre-approve a tool or accept edits, so every write asks (E11)', () => {
  assert.match(validateProfile({ allowedTools: ['Read'] }).error, /pre-approve/);
  assert.match(validateProfile({ allowedTools: ['Write'] }).error, /pre-approve/);
  assert.match(validateProfile({ permissionMode: 'acceptEdits' }).error, /acceptEdits/);
  for (const profile of Object.values(CHAT_PROFILES)) {
    const options = buildEngineOptions({ profile: validateProfile(profile).profile, workspaceRoot: 'C:\\ws', gitBash: BASH, baseEnv: {} });
    assert.deepEqual(options.allowedTools, [], profile.id);
  }
});

test('Scout switches off the file-editing tools and says what it allows', () => {
  const scout = validateProfile(CHAT_PROFILES.scout).profile;
  const options = buildEngineOptions({ profile: scout, workspaceRoot: 'C:\\ws', gitBash: BASH, baseEnv: {} });
  assert.deepEqual(options.disallowedTools, ['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
  assert.equal(options.permissionMode, 'auto');
  assert.match(options.systemPrompt.append, /read-only/);
  assert.match(profileSummary(CHAT_PROFILES.default).allows, /^Every tool. Auto mode: .*still asks you.$/);
  const { service, engine } = makeService();
  assert.equal(service.start({ profile: CHAT_PROFILES.scout }).status, 201);
  assert.deepEqual(engine.opened[0].options.disallowedTools, ['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
});

test('the switcher changes model, effort and mode on a live chat, and refuses a looser mode', async () => {
  const { service, engine, events } = makeService();
  const { chat } = service.start({ model: 'sonnet', effort: 'low', permissionMode: 'plan' });
  const h = engine.opened[0];
  assert.equal(h.options.model, 'sonnet');
  assert.equal(h.options.effort, 'low');
  assert.equal(h.options.permissionMode, 'plan');
  const changed = await service.configure(chat.id, { model: 'opus', effort: 'high', permissionMode: 'default' });
  assert.equal(changed.status, 200);
  assert.deepEqual(h.changes, [['model', 'opus'], ['effort', 'high'], ['permissionMode', 'default']]);
  assert.deepEqual(
    events.filter((e) => e.type === 'settings').at(-1),
    { ...events.filter((e) => e.type === 'settings').at(-1), model: 'opus', effort: 'high', permissionMode: 'default' },
  );
  assert.equal((await service.configure(chat.id, { effort: null })).chat.effort, null);
  assert.deepEqual(h.changes.at(-1), ['effort', null]);
  for (const mode of ['acceptEdits', 'bypassPermissions', 'dontAsk']) {
    assert.equal((await service.configure(chat.id, { permissionMode: mode })).status, 400, mode);
  }
  assert.equal((await service.configure(chat.id, { model: 'x; rm' })).status, 400);
  assert.equal(h.changes.length, 4);
  assert.equal(service.start({ permissionMode: 'acceptEdits' }).status, 400);
  h.onMessage({ type: 'system', subtype: 'init', session_id: SESSION, model: 'claude-opus-5-5', permissionMode: 'plan', effort: 'max' });
  assert.equal(service.get(chat.id).permissionMode, 'plan');
  assert.equal(service.get(chat.id).effort, 'max');
  // D13: Auto is a switcher mode now.
  assert.equal((await service.configure(chat.id, { permissionMode: 'auto' })).status, 200);
  assert.deepEqual(h.changes.at(-1), ['permissionMode', 'auto']);
});

test('an approved plan returns the chat to Ask mode; a rejected plan stays in Plan', async () => {
  const { service, engine } = makeService();
  const { chat } = service.start({ permissionMode: 'plan' });
  const h = engine.opened[0];
  const rejected = h.canUseTool('ExitPlanMode', { plan: '1. Do it' }, { requestId: 'p1' });
  service.answer(chat.id, 'p1', { decision: 'deny', message: 'Smaller, please' });
  assert.equal((await rejected).behavior, 'deny');
  assert.equal(service.get(chat.id).permissionMode, 'plan');
  assert.equal(h.changes.length, 0);
  const approved = h.canUseTool('ExitPlanMode', { plan: '1. Do less' }, { requestId: 'p2' });
  service.answer(chat.id, 'p2', { decision: 'allow' });
  assert.equal((await approved).behavior, 'allow');
  assert.equal(service.get(chat.id).permissionMode, 'default');
  assert.deepEqual(h.changes, [['permissionMode', 'default']]);
});

test('pasted images reach the engine; the event log keeps only the count', () => {
  const { service, engine, events } = makeService();
  const png = { mediaType: 'image/png', data: 'iVBORw0KGgo=' };
  const { chat } = service.start({ prompt: 'what is this', images: [png] });
  const h = engine.opened[0];
  assert.deepEqual(h.images[0], [png]);
  const user = events.find((e) => e.type === 'user');
  assert.equal(user.images, 1);
  assert.equal(JSON.stringify(events).includes('iVBOR'), false);
  assert.equal(service.send(chat.id, '', [png]).status, 200);
  assert.equal(service.send(chat.id, 'x', [{ mediaType: 'image/svg+xml', data: 'PHN2Zz4=' }]).status, 400);
  assert.equal(service.send(chat.id, 'x', [{ mediaType: 'image/png', data: 'not base64!' }]).status, 400);
  assert.equal(service.send(chat.id, 'x', Array(IMAGE_LIMITS.count + 1).fill(png)).status, 400);
  assert.equal(service.send(chat.id, 'x', [{ mediaType: 'image/png', data: 'A'.repeat(IMAGE_LIMITS.base64Chars + 4) }]).status, 400);
  assert.deepEqual(userMessage('hi', [png]).message.content, [
    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'iVBORw0KGgo=' } },
    { type: 'text', text: 'hi' },
  ]);
  assert.equal(userMessage('hi').message.content, 'hi');
});

test('mention files list the workspace and each product checkout, relative and cached', () => {
  const calls = [];
  const run = (cwd) => {
    calls.push(cwd);
    return cwd.endsWith('brompton-vsf') ? ['pages/a.vue', ''] : ['AGENTS.md', 'dashboard/x.mjs'];
  };
  const fsRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mention-'));
  fs.mkdirSync(path.join(fsRoot, 'brompton-vsf', '.git'), { recursive: true });
  fs.mkdirSync(path.join(fsRoot, 'notes'));
  const files = listMentionFiles(fsRoot, { now: 1000, run });
  assert.deepEqual(files, ['AGENTS.md', 'dashboard/x.mjs', 'brompton-vsf/pages/a.vue']);
  assert.equal(listMentionFiles(fsRoot, { now: 2000, run }), files);
  assert.equal(calls.length, 2);
  fs.rmSync(fsRoot, { recursive: true, force: true });
});

test('Default is an ordinary chat', () => {
  // DASH-3 Phase 3 (D1): Default and Scout, then one task profile per scout skill and /evolve-workflow.
  // DASH-5 D2 added one per daily skill: bearings, daily-update, sparring, senior-review, ship-workspace.
  assert.deepEqual(Object.keys(CHAT_PROFILES), ['default', 'scout', 'refine-story', 'triage-bug', 'technical-analysis', 'teach-me', 'stow-knowledge', 'bearings', 'daily-update', 'sparring', 'senior-review', 'ship-workspace', 'evolve-workflow']);
  const options = buildEngineOptions({ profile: validateProfile(CHAT_PROFILES.default).profile, workspaceRoot: 'C:\\ws', gitBash: BASH, baseEnv: {} });
  // D12 and D13: Sonnet 5.5 at medium, in auto mode.
  assert.equal(options.permissionMode, 'auto');
  assert.equal(options.model, 'claude-sonnet-5-5');
  assert.equal(options.effort, 'medium');
  // Only the delegation rule (DASH-5 D3) is appended; Default has no task text.
  assert.equal(options.systemPrompt.preset, 'claude_code');
  assert.match(options.systemPrompt.append, /^Delegation:/);
});

test('chatEnv strips a parent session and bot-run variables but keeps the rest', () => {
  const env = chatEnv(
    { PATH: 'p', CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'desktop', CLAUDE_CODE_GIT_BASH_PATH: 'old', BROMPTON_RUN_MODE: 'scout', BROMPTON_TICKET: 'BS-1', HOME: 'h' },
    BASH
  );
  // The task-list tools are switched on so the panel's todo strip has something to show (Phase 6).
  // No panel marker any more: guard-shell treats panel and IDE chats alike (DASH-5 D1).
  assert.deepEqual(env, { PATH: 'p', HOME: 'h', CLAUDE_CODE_GIT_BASH_PATH: BASH, CLAUDE_CODE_ENABLE_TODO_TOOLS: 'true' });
});

test('chatEnv lets the developer turn subagent progress summaries off (DASH-3 D6)', () => {
  const env = chatEnv({ PATH: 'p', CLAUDE_CODE_DISABLE_AGENT_PROGRESS_SUMMARIES: '1', CLAUDE_CODE_DISABLE_OTHER: '1' }, BASH);
  assert.equal(env.CLAUDE_CODE_DISABLE_AGENT_PROGRESS_SUMMARIES, '1');
  assert.equal(env.CLAUDE_CODE_DISABLE_OTHER, undefined);
});

test('history lists this workspace, searches text, and marks open and live sessions', async () => {
  const sessions = [
    { sessionId: SESSION, summary: 'Refine BS-3800 store finder', lastModified: 2, gitBranch: 'main' },
    { sessionId: 'bbbbbbbb-0000-0000-0000-000000000000', firstPrompt: '/bearings', lastModified: 3 },
    { sessionId: 'cccccccc-0000-0000-0000-000000000000', customTitle: 'Office lighting', lastModified: 1 },
  ];
  const engine = fakeEngine({
    sessions,
    messages: [
      { type: 'user', message: { content: 'check the store finder' } },
      { type: 'user', isMeta: true, message: { content: 'meta caveat' } },
      { type: 'user', message: { content: '<command-name>/bearings</command-name><command-args></command-args>' } },
      { type: 'user', message: { content: '<local-command-stdout>out</local-command-stdout>' } },
      { type: 'assistant', message: { content: [{ type: 'text', text: 'old reply' }] } },
      { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] } },
    ],
  });
  const { service } = makeService({ engine, liveElsewhere: (id) => id.startsWith('cccc') });
  const open = service.start({ resume: SESSION });
  const all = await service.history();
  assert.deepEqual(all.map((s) => s.sessionId.slice(0, 4)), ['bbbb', '924e', 'cccc']);
  assert.equal(all[1].openChatId, open.chat.id);
  assert.equal(all[2].liveElsewhere, true);
  assert.equal(all[2].title, 'Office lighting');
  assert.deepEqual((await service.history({ query: 'store bs-3800' })).map((s) => s.sessionId), [SESSION]);
  const read = await service.readHistory(SESSION);
  assert.deepEqual(read.events, [
    { type: 'user', text: 'check the store finder' },
    { type: 'user', text: '/bearings' },
    { type: 'assistant-text', text: 'old reply', parentToolUseId: null },
    { type: 'tool-result', toolUseId: 't1', isError: false, text: 'ok', parentToolUseId: null },
  ]);
  assert.equal((await service.readHistory('nope')).status, 400);
});

test('engineFromSdk feeds messages through a queue and forwards the query output', async () => {
  const seen = [];
  let closed = false;
  const sdk = {
    query({ prompt, options }) {
      assert.equal(typeof options.canUseTool, 'function');
      const it = (async function* () {
        for await (const message of prompt) {
          seen.push(message);
          yield { type: 'result', subtype: 'success', result: `echo ${message.message.content}` };
        }
      })();
      it.interrupt = async () => {};
      it.close = () => {
        closed = true;
      };
      return it;
    },
    listSessions: async ({ dir }) => [{ sessionId: dir }],
    getSessionMessages: async (id) => [{ id }],
  };
  const engine = engineFromSdk(sdk);
  const out = [];
  let ended = false;
  const handle = engine.open({ options: {}, canUseTool: () => {}, onMessage: (m) => out.push(m), onEnd: () => (ended = true) });
  handle.send('one');
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(seen, [{ type: 'user', message: { role: 'user', content: 'one' }, parent_tool_use_id: null }]);
  assert.equal(out[0].result, 'echo one');
  handle.close();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(closed, true);
  assert.equal(ended, true);
  assert.deepEqual(await engine.listSessions({ dir: 'C:\\ws' }), [{ sessionId: 'C:\\ws' }]);
});

test('loadSdkEngine explains how to install when the sub-package is missing', async () => {
  const engine = await loadSdkEngine({ entry: 'C:\\nowhere\\sdk.mjs' });
  assert.equal(engine.unavailable(), NOT_INSTALLED);
  assert.throws(() => engine.open({}), /chat:install/);
});

test('createInputQueue yields pushed items in order and stops after end', async () => {
  const q = createInputQueue();
  q.push(1);
  q.push(2);
  setTimeout(() => {
    q.push(3);
    q.end();
  }, 5);
  const got = [];
  for await (const item of q) got.push(item);
  assert.deepEqual(got, [1, 2, 3]);
  assert.equal(q.push(4), false);
});

// --- HTTP: the routes behind the same checkRequest() as server.mjs -------------------------------

const TOKEN = 'a'.repeat(48);

async function withServer(service, fn) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const sendJson = (r, status, data) => {
      r.writeHead(status, { 'Content-Type': 'application/json' });
      r.end(JSON.stringify(data));
    };
    const verdict = checkRequest({ method: req.method, pathname: url.pathname, headers: req.headers, port, token: TOKEN, remoteAddress: req.socket.remoteAddress });
    if (!verdict.ok) return sendJson(res, verdict.status, { error: verdict.error });
    const readJsonBody = (r) =>
      new Promise((resolve) => {
        let body = '';
        r.on('data', (c) => (body += c));
        r.on('end', () => resolve(body ? JSON.parse(body) : {}));
      });
    if (!(await handleChatApi(req, res, { service, url, sendJson, readJsonBody }))) sendJson(res, 404, {});
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  const post = (path, body, headers = {}) =>
    fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: base, [TOKEN_HEADER]: TOKEN, ...headers },
      body: JSON.stringify(body || {}),
    });
  try {
    await fn({ base, post });
  } finally {
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  }
}

test('every mutating chat route needs the token, a loopback origin and JSON', async () => {
  const { service, engine } = makeService();
  await withServer(service, async ({ post }) => {
    const missing = await post('/api/chats', {}, { [TOKEN_HEADER]: '' });
    assert.equal(missing.status, 403);
    const forged = await post('/api/chats', {}, { origin: 'https://evil.example' });
    assert.equal(forged.status, 403);
    const text = await post('/api/chats', {}, { 'content-type': 'text/plain' });
    assert.equal(text.status, 415);
    assert.equal(engine.opened.length, 0);

    const created = await post('/api/chats', { prompt: 'hi' });
    assert.equal(created.status, 201);
    const { chat } = await created.json();
    for (const action of ['message', 'interrupt', 'stop', 'hide', 'show', 'rewind', 'rewind/preview']) {
      assert.equal((await post(`/api/chats/${chat.id}/${action}`, { text: 'x' }, { [TOKEN_HEADER]: 'wrong' })).status, 403, action);
    }
    assert.equal((await post(`/api/chats/${chat.id}/approvals/r1`, { decision: 'allow' }, { origin: 'http://evil.example' })).status, 403);
    assert.equal((await post('/api/chats', { profileId: 'nope' })).status, 400);
    assert.equal((await post('/api/chats', { effort: 'extreme' })).status, 400);
    assert.equal((await post('/api/chats', { permissionMode: 'acceptEdits' })).status, 400);
    assert.equal((await post(`/api/chats/${chat.id}/settings`, { permissionMode: 'plan' }, { [TOKEN_HEADER]: 'wrong' })).status, 403);
    assert.equal((await post(`/api/chats/${chat.id}/settings`, { permissionMode: 'bypassPermissions' })).status, 400);
    assert.equal((await post('/api/chats', { model: 'x; rm -rf /' })).status, 400);
    assert.equal(engine.opened.length, 1);
  });
});

test('a script can start a chat, stream it, answer an approval, interrupt and resume over HTTP', async () => {
  const { service, engine } = makeService();
  await withServer(service, async ({ base, post }) => {
    const listed = await (await fetch(`${base}/api/chats`)).json();
    assert.equal(listed.status.ready, true);
    assert.deepEqual(listed.profiles.map((p) => p.id), Object.keys(CHAT_PROFILES));
    assert.ok(Array.isArray(listed.tickets), 'the picker gets ticket suggestions');
    assert.match(listed.profiles[1].allows, /except Write, Edit, MultiEdit, NotebookEdit/);

    const { chat } = await (await post('/api/chats', { prompt: 'edit a file' })).json();
    const h = engine.opened[0];
    h.onMessage({ type: 'system', subtype: 'init', session_id: SESSION });
    const approval = h.canUseTool('Edit', { file_path: 'a.md' }, { requestId: 'r1' });

    const stream = await fetch(`${base}/api/chats/stream?chat=${chat.id}&after=0`);
    assert.equal(stream.headers.get('content-type'), 'text/event-stream');
    const reader = stream.body.getReader();
    let text = '';
    while (!text.includes('"type":"approval"')) text += new TextDecoder().decode((await reader.read()).value);
    assert.match(text, /"type":"init"/);
    await reader.cancel();

    assert.equal((await post(`/api/chats/${chat.id}/approvals/r1`, { decision: 'allow' })).status, 200);
    assert.equal((await approval).behavior, 'allow');
    assert.equal((await post(`/api/chats/${chat.id}/approvals/r1`, { decision: 'allow' })).status, 410);

    assert.equal((await post(`/api/chats/${chat.id}/interrupt`)).status, 200);
    assert.equal(h.interrupted, 1);
    assert.equal((await post(`/api/chats/${chat.id}/stop`)).status, 200);

    const resumed = await post('/api/chats', { resume: SESSION });
    assert.equal(resumed.status, 201);
    assert.equal(engine.opened[1].options.resume, SESSION);
    const again = await (await post('/api/chats', { resume: SESSION })).json();
    assert.ok(again.focus);

    const replay = await (await fetch(`${base}/api/chats/${chat.id}/events?after=0`)).json();
    assert.ok(replay.events.some((e) => e.type === 'approval-settled'));
    assert.equal((await fetch(`${base}/api/chats/chat-ffffff/events`)).status, 404);
  });
});

test('allow-for-session keeps only allow rules, pinned to the session, never a settings file or a mode (Phase 7)', async () => {
  const { sessionRules } = await import('./chat-service.mjs');
  const rules = [{ toolName: 'Bash', ruleContent: 'npm run:*' }];
  const out = sessionRules([
    { type: 'addRules', rules, behavior: 'allow', destination: 'localSettings' },
    { type: 'addRules', rules, behavior: 'allow', destination: 'userSettings' },
    { type: 'setMode', mode: 'acceptEdits', destination: 'session' },
    { type: 'addDirectories', directories: ['C:/'], destination: 'session' },
    { type: 'addRules', rules, behavior: 'deny', destination: 'session' },
    { type: 'addRules', rules: [], behavior: 'allow', destination: 'session' },
    null,
  ]);
  assert.deepEqual(out, [
    { type: 'addRules', rules, behavior: 'allow', destination: 'session' },
    { type: 'addRules', rules, behavior: 'allow', destination: 'session' },
  ]);
  assert.deepEqual(sessionRules(undefined), []);

  // Through the service: a localSettings suggestion comes back pinned to the session, and a request
  // whose only suggestion is a mode change is not offered allow-for-session at all.
  const { service, engine } = makeService();
  const { chat } = service.start();
  const h = engine.opened[0];
  const lasting = h.canUseTool('Edit', { file_path: 'a.md' }, { requestId: 's1', suggestions: [{ type: 'addRules', rules, behavior: 'allow', destination: 'projectSettings' }] });
  assert.equal(service.answer(chat.id, 's1', { decision: 'allow-session' }).status, 200);
  assert.deepEqual((await lasting).updatedPermissions, [{ type: 'addRules', rules, behavior: 'allow', destination: 'session' }]);
  const modeOnly = h.canUseTool('Edit', { file_path: 'b.md' }, { requestId: 's2', suggestions: [{ type: 'setMode', mode: 'acceptEdits', destination: 'session' }] });
  assert.equal(service.answer(chat.id, 's2', { decision: 'allow-session' }).status, 400);
  service.answer(chat.id, 's2', { decision: 'deny' });
  await modeOnly;
});

test('a logged tool input keeps at most 20,000 characters per string; the approval still runs the full input', async () => {
  const { clipInput, INPUT_TEXT_LIMIT } = await import('./chat-service.mjs');
  const big = 'x'.repeat(INPUT_TEXT_LIMIT + 500);
  const clipped = clipInput({ file_path: 'a.md', content: big, edits: [{ old_string: big, new_string: 'y' }], n: 3 });
  assert.equal(clipped.file_path, 'a.md');
  assert.equal(clipped.n, 3);
  assert.ok(clipped.content.startsWith('x'.repeat(INPUT_TEXT_LIMIT)));
  assert.match(clipped.content, /500 more characters not kept/);
  assert.match(clipped.edits[0].old_string, /500 more characters not kept/);
  assert.equal(clipped.edits[0].new_string, 'y');

  const { service, engine, events } = makeService({ approvalTimeoutMs: 50, stoppedTtlMs: 10 });
  const { chat } = service.start();
  const h = engine.opened[0];
  h.onMessage({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'tu1', name: 'Write', input: { file_path: 'a.md', content: big } }] } });
  const pending = h.canUseTool('Write', { file_path: 'a.md', content: big }, { requestId: 'r1' });
  // Answer before asserting, so a failure cannot leave the approval timer holding the test open.
  service.answer(chat.id, 'r1', { decision: 'allow' });
  assert.equal((await pending).updatedInput.content, big, 'the engine runs what was asked, not the clipped copy');
  const log = service.replay(chat.id, 0);
  service.stop(chat.id);
  for (const type of ['tool-use', 'approval']) {
    assert.ok(events.find((e) => e.type === type).input.content.length < big.length, `${type} event is clipped`);
    assert.ok(log.find((e) => e.type === type).input.content.length < big.length, `${type} log entry is clipped`);
  }
});

test('a stopped chat is freed after its grace period; a live one is kept', async () => {
  const { service } = makeService({ stoppedTtlMs: 20 });
  const a = service.start().chat;
  const b = service.start().chat;
  service.stop(a.id);
  assert.equal(service.get(a.id).state, 'stopped', 'still there for the panel to catch up');
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(service.get(a.id), null);
  assert.equal(service.replay(a.id, 0), null);
  assert.ok(service.get(b.id), 'the live chat stays');
});

// ---------- Later tier (Phase 8) ----------

const tick = () => new Promise((r) => setTimeout(r, 5));
const GUARD_DENY = JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'Blocked by Brompton Safety Guard: Terraform changes belong to DevOps.' } });

test('every chat reports hook output and keeps file checkpoints; resume-at needs a resume (Phase 8)', () => {
  const profile = validateProfile(CHAT_PROFILES.default).profile;
  const plain = buildEngineOptions({ profile, workspaceRoot: 'C:\\ws', gitBash: BASH, baseEnv: {} });
  assert.equal(plain.includeHookEvents, true);
  assert.equal(plain.enableFileCheckpointing, true);
  // DASH-3 D6: every panel chat, every profile.
  assert.equal(plain.agentProgressSummaries, true);
  const scout = buildEngineOptions({ profile: validateProfile(CHAT_PROFILES['refine-story']).profile, workspaceRoot: 'C:\\ws', gitBash: BASH, baseEnv: {} });
  assert.equal(scout.agentProgressSummaries, true);
  assert.equal('resumeSessionAt' in plain, false);
  assert.equal('resumeSessionAt' in buildEngineOptions({ profile, workspaceRoot: 'C:\\ws', gitBash: BASH, baseEnv: {}, resumeAt: 'e1' }), false);
  const at = buildEngineOptions({ profile, workspaceRoot: 'C:\\ws', gitBash: BASH, baseEnv: {}, resume: SESSION, resumeAt: 'e1' });
  assert.equal(at.resume, SESSION);
  assert.equal(at.resumeSessionAt, 'e1');
  // The hooks still load from every settings file.
  assert.deepEqual(at.settingSources, ['user', 'project', 'local']);
});

test('mapSdkMessage turns a guard deny into a hook event, drops silent hooks, and maps compaction and cache', () => {
  const hook = (over) => ({ type: 'system', subtype: 'hook_response', hook_id: 'h', hook_name: 'PreToolUse:Bash', hook_event: 'PreToolUse', output: '', stdout: '', stderr: '', exit_code: 0, outcome: 'success', ...over });
  assert.deepEqual(mapSdkMessage(hook({ output: GUARD_DENY })), [
    { type: 'hook', hookEvent: 'PreToolUse', toolName: 'Bash', decision: 'deny', text: 'Blocked by Brompton Safety Guard: Terraform changes belong to DevOps.', parentToolUseId: null },
  ]);
  assert.deepEqual(mapSdkMessage(hook({ output: '{}\n' })), [], 'telemetry says nothing');
  assert.deepEqual(mapSdkMessage(hook({ output: '' })), []);
  assert.deepEqual(mapSdkMessage(hook({ hook_name: 'SessionStart:startup', hook_event: 'SessionStart', output: 'hello' })), [], 'not a tool hook');
  assert.equal(mapSdkMessage(hook({ hook_name: 'PreToolUse:mcp__atlassian__getJiraIssue', exit_code: 2, stderr: 'Jira is read-only.' }))[0].toolName, 'mcp__atlassian__getJiraIssue');
  assert.deepEqual(mapSdkMessage({ type: 'system', subtype: 'compact_boundary', compact_metadata: { trigger: 'auto', pre_tokens: 188000 } }), [{ type: 'compact', trigger: 'auto', preTokens: 188000 }]);
  const [result] = mapSdkMessage({ type: 'result', subtype: 'success', usage: { input_tokens: 2, cache_creation_input_tokens: 18, cache_read_input_tokens: 80 } });
  assert.equal(result.cache, 80);
});

test('a sent message carries a uuid to the engine, and each reply is followed by a context reading', async () => {
  const context = { totalTokens: 53483, rawMaxTokens: 1000000, maxTokens: 1000000, percentage: 5, autoCompactThreshold: 967000, isAutoCompactEnabled: true, categories: [{ id: 'messages', tokens: 17951, kind: 'used' }] };
  const { service, engine, events } = makeService({ engine: fakeEngine({ context }) });
  service.start({ prompt: 'hello' });
  const h = engine.opened[0];
  const user = events.find((e) => e.type === 'user');
  assert.match(user.uuid, /^[0-9a-f-]{36}$/);
  assert.deepEqual(h.uuids, [user.uuid]);
  h.onMessage({ type: 'result', subtype: 'success', session_id: SESSION });
  await tick();
  const ctx = events.find((e) => e.type === 'context');
  assert.equal(ctx.context.used, 53483);
  assert.equal(ctx.context.compactAt, 967000);
  assert.ok(events.indexOf(ctx) > events.findIndex((e) => e.type === 'result'));
});

/** A chat with two finished turns; `disk` is the session on disk, filled in with the real uuids. */
function twoTurns(engineOptions = {}) {
  const disk = [];
  const made = makeService({ engine: fakeEngine({ messages: disk, ...engineOptions }) });
  const { service, engine, events } = made;
  const { chat } = service.start({ prompt: 'one' });
  const h = engine.opened[0];
  h.onMessage({ type: 'system', subtype: 'init', session_id: SESSION });
  h.onMessage({ type: 'assistant', uuid: 'a1', message: { content: [{ type: 'text', text: 'ok' }] } });
  h.onMessage({ type: 'result', subtype: 'success', session_id: SESSION });
  service.send(chat.id, 'two');
  h.onMessage({ type: 'assistant', uuid: 'a2', message: { content: [{ type: 'text', text: 'ok' }] } });
  h.onMessage({ type: 'result', subtype: 'success', session_id: SESSION });
  const [u1, u2] = events.filter((e) => e.type === 'user').map((e) => e.uuid);
  disk.push({ type: 'user', uuid: u1 }, { type: 'assistant', uuid: 'a1' }, { type: 'user', uuid: u2 }, { type: 'assistant', uuid: 'a2' });
  return { ...made, chat, h, u1, u2, disk };
}

test('rewinding the conversation resumes at the entry before the message and leaves files alone', async () => {
  const { service, engine, events, chat, h, u2 } = twoTurns();
  const out = await service.rewind(chat.id, { uuid: u2 });
  assert.equal(out.status, 200);
  assert.equal(out.text, 'two');
  assert.equal(out.files, null);
  assert.deepEqual(h.rewinds, [], 'no file was touched');
  assert.equal(h.closed, true);
  const next = engine.opened[1];
  assert.equal(next.options.resume, SESSION);
  assert.equal(next.options.resumeSessionAt, 'a1');
  const last = events.at(-1);
  assert.deepEqual([last.type, last.uuid, last.files], ['rewound', u2, null]);
  // The closed query ending must not stop the chat.
  h.onEnd(null);
  assert.equal(service.get(chat.id).state, 'idle');
  // The rewound message cannot be rewound to again; the next message goes to the new query.
  assert.equal((await service.rewind(chat.id, { uuid: u2 })).status, 400);
  service.send(chat.id, 'two again');
  assert.deepEqual(next.sent, ['two again']);
});

test('without the session on disk, rewind falls back to the entry tracked when the message was sent', async () => {
  const { service, engine, chat, u2, disk } = twoTurns();
  disk.length = 0;
  assert.equal((await service.rewind(chat.id, { uuid: u2 })).status, 200);
  assert.equal(engine.opened[1].options.resumeSessionAt, 'a1');
});

test('rewinding files too runs a dry run, then the real rewind, and reports the count', async () => {
  const rewindResult = (uuid, opts) => (opts.dryRun ? { canRewind: true, filesChanged: ['C:\\ws\\a.txt', 'C:\\ws\\b.txt'], insertions: 3, deletions: 1 } : { canRewind: true, skippedLinks: 0 });
  const { service, chat, h, u2 } = twoTurns({ rewindResult });
  const preview = await service.rewindPreview(chat.id, u2);
  assert.deepEqual(preview.preview, { canRewind: true, files: ['a.txt', 'b.txt'], insertions: 3, deletions: 1, error: null });
  assert.deepEqual(h.rewinds, [[u2, true]], 'the preview changes nothing');
  const out = await service.rewind(chat.id, { uuid: u2, files: true });
  assert.equal(out.files, 2);
  assert.deepEqual(h.rewinds, [[u2, true], [u2, true], [u2, false]]);
});

test('a file rewind that cannot run changes nothing, and files move only on an explicit true', async () => {
  const { service, engine, chat, h, u2 } = twoTurns({ rewindResult: () => ({ canRewind: false, error: 'No file checkpoint for this message' }) });
  const out = await service.rewind(chat.id, { uuid: u2, files: true });
  assert.equal(out.status, 409);
  assert.match(out.error, /nothing was changed/);
  assert.equal(engine.opened.length, 1, 'the conversation was not rewound either');
  assert.deepEqual(h.rewinds, [[u2, true]], 'only the dry run');
  await service.rewind(chat.id, { uuid: u2, files: 'yes' });
  assert.deepEqual(h.rewinds, [[u2, true]], 'a truthy value that is not true leaves files alone');
});

test('rewind waits for an idle chat, and rewinding to the first message starts afresh', async () => {
  const { service, engine, chat, u1 } = twoTurns();
  service.send(chat.id, 'three');
  assert.equal((await service.rewind(chat.id, { uuid: u1 })).status, 409, 'a reply is running');
  engine.opened[0].onMessage({ type: 'result', subtype: 'success', session_id: SESSION });
  const out = await service.rewind(chat.id, { uuid: u1 });
  assert.equal(out.status, 200);
  assert.equal('resume' in engine.opened[1].options, false);
  assert.equal(service.get(chat.id).sessionId, null);
  assert.equal((await service.rewind(chat.id, { uuid: crypto.randomUUID() })).status, 400);
});

// ---------- DASH-3 Phase 2: task profiles (run mode, write roots, read-only shell list) ----------

// The profile tests are written with Windows paths, which are not absolute on Linux CI. win() keeps
// them on Windows and maps them to POSIX elsewhere: C:\ws -> /ws, any other drive -> /<letter>.
const win = (p) => (process.platform === 'win32' ? p
  : p.replace(/^C:\\ws(?=\\|$)/i, '/ws').replace(/^([A-Z]):\\/i, (_, d) => `/${d.toLowerCase()}/`).replace(/\\/g, '/'));

const WS = win('C:\\ws');
const scoutProfile = () => validateProfile({ id: 'notes', label: 'Notes', runMode: 'scout', writeRoots: ['.wiki/', '.scratch/work/'], shellAllow: READ_ONLY_SHELL }).profile;
const write = (file) => ['Write', { file_path: file, content: 'x' }];

test('mode and ticket come only from the chat, never inherited; the old panel marker is dropped (DASH-3, DASH-5 D1)', () => {
  const inherited = chatEnv({ PATH: 'p', BROMPTON_RUN_MODE: 'ship', BROMPTON_TICKET: 'BS-9', BROMPTON_CHAT_PANEL: '1' }, BASH);
  assert.equal('BROMPTON_CHAT_PANEL' in inherited, false);
  assert.equal('BROMPTON_RUN_MODE' in inherited, false);
  assert.equal('BROMPTON_TICKET' in inherited, false);
  const scoped = chatEnv({ PATH: 'p' }, BASH, { runMode: 'scout', ticket: 'BS-1' });
  assert.equal(scoped.BROMPTON_RUN_MODE, 'scout');
  assert.equal(scoped.BROMPTON_TICKET, 'BS-1');
});

test('the validator keeps auto-approval out of ide chats and inside what the hooks allow (DASH-3)', () => {
  assert.match(validateProfile({ runMode: 'ide', writeRoots: ['.wiki/'] }).error, /ide/);
  assert.match(validateProfile({ runMode: 'root' }).error, /run mode/);
  assert.match(validateProfile({ writeRoots: ['.wiki/'] }).error, /run mode/);
  assert.match(validateProfile({ shellAllow: ['git status'] }).error, /run mode/);
  for (const root of ['../brompton-vsf/', '/etc/', 'C:/ws/', '.wiki', '.scratch/../dashboard/', 'a\\b/']) {
    assert.ok(validateProfile({ runMode: 'scout', writeRoots: [root] }).error, root);
  }
  // A root the scope hook would refuse in that mode is refused here too.
  assert.match(validateProfile({ runMode: 'scout', writeRoots: ['dashboard/'] }).error, /hook/);
  assert.match(validateProfile({ runMode: 'scout', writeRoots: ['.wiki/raw/'] }).error, /hook/);
  assert.equal(validateProfile({ runMode: 'config', writeRoots: ['.cursor/'] }).error, undefined);
  // Ship roots come from the ticket (Phase 4), never from a fixed list.
  assert.match(validateProfile({ runMode: 'ship', writeRoots: ['.wiki/'] }).error, /ticket/);
  assert.match(validateProfile({ runMode: 'scout', shellAllow: ['rm -rf'] }).error, /read-only/);
  assert.match(validateProfile({ runMode: 'scout', allowedTools: ['Write'] }).error, /pre-approve/);
  assert.match(validateProfile({ runMode: 'scout', permissionMode: 'acceptEdits' }).error, /acceptEdits/);
});

test('profile subagents cannot carry their own permission mode or MCP servers (DASH-3, sdk-notes §6)', () => {
  const agent = { description: 'Reads one thing', prompt: 'Read it.' };
  assert.match(validateProfile({ agents: { r: { ...agent, permissionMode: 'acceptEdits' } } }).error, /permissionMode/);
  assert.match(validateProfile({ agents: { r: { ...agent, mcpServers: ['x'] } } }).error, /mcpServers/);
  assert.match(validateProfile({ agents: { r: { description: 'no prompt' } } }).error, /prompt/);
  assert.match(validateProfile({ agents: { 'Bad Name': agent } }).error, /name/);
  const ok = validateProfile({ agents: { reader: { ...agent, model: 'sonnet', tools: ['Read'] } } }).profile;
  const options = buildEngineOptions({ profile: ok, workspaceRoot: WS, gitBash: BASH, baseEnv: {} });
  assert.deepEqual(options.agents.reader, { ...agent, model: 'sonnet', tools: ['Read'] });
  assert.deepEqual(options.allowedTools, []);
  // DASH-5 D4: every chat also gets the built-in helpers on Sonnet 5.5 at medium.
  assert.deepEqual(Object.keys(buildEngineOptions({ profile: validateProfile(CHAT_PROFILES.default).profile, workspaceRoot: WS, gitBash: BASH, baseEnv: {} }).agents).sort(), ['Explore', 'general-purpose']);
});

test('a write inside a profile root is allowed; one folder outside, a .. path or another drive asks (DASH-3)', () => {
  const p = scoutProfile();
  const ctx = { root: WS, permissionMode: 'default' };
  assert.ok(profileAutoAllow(p, ...write(win('C:\\ws\\.scratch\\work\\BS-1\\brief.md')), {}, ctx));
  assert.ok(profileAutoAllow(p, ...write('.wiki/domain/x.md'), {}, ctx));
  assert.ok(profileAutoAllow(p, 'Edit', { file_path: win('C:\\ws\\.wiki\\INDEX.md') }, {}, ctx));
  assert.ok(profileAutoAllow(p, 'NotebookEdit', { notebook_path: win('C:\\ws\\.scratch\\work\\n.ipynb') }, {}, ctx));
  assert.equal(profileAutoAllow(p, ...write(win('C:\\ws\\.scratch\\hot.md')), {}, ctx), null);
  assert.equal(profileAutoAllow(p, ...write(win('C:\\ws\\dashboard\\server.mjs')), {}, ctx), null);
  assert.equal(profileAutoAllow(p, ...write(win('C:\\ws\\.scratch\\work\\..\\..\\dashboard\\x.mjs')), {}, ctx), null);
  assert.equal(profileAutoAllow(p, ...write(win('C:\\brompton-vsf\\pages\\index.vue')), {}, ctx), null);
  assert.equal(profileAutoAllow(p, ...write(win('D:\\.wiki\\x.md')), {}, ctx), null);
  assert.equal(profileAutoAllow(p, ...write(win('C:\\ws\\.wiki\\raw\\x.md')), {}, ctx), null);
  assert.equal(profileAutoAllow(p, 'Write', { content: 'x' }, {}, ctx), null);
  assert.equal(profileAutoAllow(p, 'Read', { file_path: win('C:\\ws\\.wiki\\x.md') }, {}, ctx), null);
});

test('a hook, rule or safety ask, a blocked path and Plan mode always reach the developer (DASH-3, sdk-notes §2, §3, §9)', () => {
  const p = scoutProfile();
  const ctx = { root: WS, permissionMode: 'default' };
  const inside = write(win('C:\\ws\\.wiki\\x.md'));
  assert.ok(profileAutoAllow(p, ...inside, { decisionReasonType: 'other' }, ctx));
  assert.equal(profileAutoAllow(p, ...inside, { decisionReasonType: 'hook', decisionReason: 'shared DevOps path' }, ctx), null);
  assert.equal(profileAutoAllow(p, ...inside, { decisionReasonType: 'safetyCheck' }, ctx), null);
  assert.equal(profileAutoAllow(p, ...inside, { matchedAskRule: { source: 'userSettings', toolName: 'Write' } }, ctx), null);
  assert.equal(profileAutoAllow(p, ...inside, { blockedPath: win('C:\\ws\\.wiki') }, ctx), null);
  assert.equal(profileAutoAllow(p, ...inside, {}, { root: WS, permissionMode: 'plan' }), null);
  // An ide chat (no run mode) never auto-allows, even inside the usual note folders, and even when an
  // unchecked profile object names roots and a shell list.
  assert.equal(profileAutoAllow(validateProfile(CHAT_PROFILES.default).profile, ...inside, {}, ctx), null);
  const unchecked = { id: 'x', runMode: null, writeRoots: ['.wiki/'], shellAllow: READ_ONLY_SHELL };
  assert.equal(profileAutoAllow(unchecked, ...inside, {}, ctx), null);
  assert.equal(profileAutoAllow(unchecked, 'Bash', { command: 'git status' }, {}, ctx), null);
});

test('a root narrower than its run mode limits the auto-allow to that root (DASH-3, Phase 6 sparring shape)', () => {
  const narrow = validateProfile({ id: 'sparring', runMode: 'scout', writeRoots: ['.scratch/work/_discussions/'] }).profile;
  const ctx = { root: WS, permissionMode: 'default' };
  assert.ok(profileAutoAllow(narrow, ...write(win('C:\\ws\\.scratch\\work\\_discussions\\idea\\notes.md')), {}, ctx));
  // The scope hook allows these in scout mode, but they sit outside the profile's root, so they ask.
  assert.equal(profileAutoAllow(narrow, ...write(win('C:\\ws\\.scratch\\work\\BS-1234\\brief.md')), {}, ctx), null);
  assert.equal(profileAutoAllow(narrow, ...write(win('C:\\ws\\.wiki\\x.md')), {}, ctx), null);
  assert.equal(profileAutoAllow(narrow, 'Bash', { command: 'git status' }, {}, ctx), null, 'no shell list, no shell auto-allow');
});

test('only the read-only shell list passes, one plain command at a time (DASH-3 D4)', () => {
  for (const cmd of ['git status', 'git diff --stat', 'git log --oneline -5', 'git show origin/dev:a.ts', 'git fetch --all --prune', 'npm test', 'node scripts/check-wiki-frontmatter.mjs', 'node scripts/check-contracts.mjs BS-1']) {
    assert.ok(shellAllowed(cmd, READ_ONLY_SHELL), cmd);
  }
  for (const cmd of ['git statusx', 'git push origin x', 'npm testing', 'npm install', 'git status; rm -rf .', 'git status && curl x', 'git log | sh', 'git diff > out.txt', 'git log $(whoami)', 'git log `id`',
    'git status\nrm x', 'git diff --output=x.txt', 'git log --output x', 'git fetch --upload-pack=evil', 'git -c core.pager=evil log', 'node scripts/check-../../x.mjs', 'node scripts/check-x.js', 'node scripts/other.mjs', '']) {
    assert.equal(shellAllowed(cmd, READ_ONLY_SHELL), null, JSON.stringify(cmd));
  }
  assert.equal(shellAllowed('git status', []), null);
  const p = scoutProfile();
  const ctx = { root: WS, permissionMode: 'default' };
  assert.ok(profileAutoAllow(p, 'Bash', { command: 'git status' }, {}, ctx));
  assert.ok(profileAutoAllow(p, 'PowerShell', { command: 'npm test' }, {}, ctx));
  assert.equal(profileAutoAllow(p, 'Bash', { command: 'npm install' }, {}, ctx), null);
});

test('a profiled chat allows an in-root write without parking it and logs that the profile allowed it (DASH-3)', async (t) => {
  const { service, engine, events } = makeService({ workspaceRoot: WS });
  // Stopping settles the parked requests, so their approval timers cannot hold the run open even when
  // an assertion fails first (a failure here once held Linux CI for the full 15-minute timeout).
  t.after(() => service.stopAll());
  const started = service.start({ profile: scoutProfile(), ticket: 'BS-1' });
  assert.equal(started.status, 201);
  const h = engine.opened[0];
  assert.equal(h.options.env.BROMPTON_RUN_MODE, 'scout');
  assert.equal(h.options.env.BROMPTON_TICKET, 'BS-1');
  const result = await h.canUseTool('Write', { file_path: win('C:\\ws\\.wiki\\x.md'), content: 'x' }, { requestId: 'w1', toolUseID: 't1' });
  assert.equal(result.behavior, 'allow');
  assert.deepEqual(result.updatedInput, { file_path: win('C:\\ws\\.wiki\\x.md'), content: 'x' });
  assert.equal('updatedPermissions' in result, false, 'nothing outlives the call');
  const auto = events.find((e) => e.type === 'auto-approved');
  assert.equal(auto.toolUseId, 't1');
  assert.match(auto.reason, /\.wiki\//);
  assert.equal(events.some((e) => e.type === 'approval'), false);
  // Outside the roots it parks as before.
  h.canUseTool('Write', { file_path: win('C:\\ws\\dashboard\\x.mjs'), content: 'x' }, { requestId: 'w2' });
  assert.equal(service.get(started.chat.id).pending.length, 1);
  // The Default profile parks even a note write.
  const plain = makeService({ workspaceRoot: WS });
  t.after(() => plain.service.stopAll());
  plain.service.start();
  plain.engine.opened[0].canUseTool('Write', { file_path: win('C:\\ws\\.wiki\\x.md'), content: 'x' }, { requestId: 'w3' });
  assert.equal(plain.events.filter((e) => e.type === 'approval').length, 1);
});

test('a ticket is checked: ship needs one, an ide chat cannot take one, and the shape is validated (DASH-3)', () => {
  const { service } = makeService();
  const ship = validateProfile({ id: 'implement', runMode: 'ship' }).profile;
  assert.equal(service.start({ profile: ship }).status, 400);
  assert.equal(service.start({ profile: CHAT_PROFILES.default, ticket: 'BS-1' }).status, 400);
  assert.equal(service.start({ profile: scoutProfile(), ticket: 'BS-1; rm' }).status, 400);
  assert.equal(service.start({ profile: scoutProfile() }).status, 201, 'a scout ticket is optional (D2)');
  assert.equal(service.start({ profile: ship, ticket: 'BS-3800' }).status, 201);
});

test('a session keeps its profile and ticket: a resume under another one is refused (DASH-3, sdk-notes §7)', () => {
  const store = createSessionProfileStore();
  const { service, engine } = makeService({ sessionProfiles: store });
  const first = service.start({ profile: scoutProfile(), ticket: 'BS-1' });
  engine.opened[0].onMessage({ type: 'system', subtype: 'init', session_id: SESSION });
  assert.deepEqual(store.get(SESSION), { profile: 'notes', ticket: 'BS-1' });
  service.stop(first.chat.id);
  assert.equal(service.start({ resume: SESSION }).status, 409);
  assert.equal(service.start({ resume: SESSION, profile: scoutProfile(), ticket: 'BS-2' }).status, 409);
  const again = service.start({ resume: SESSION, profile: scoutProfile(), ticket: 'BS-1' });
  assert.equal(again.status, 201);
  assert.equal(engine.opened.at(-1).options.env.BROMPTON_RUN_MODE, 'scout');
  // A session with no record was an ordinary chat, so it reopens only as one.
  const other = 'cccccccc-0000-0000-0000-000000000000';
  assert.equal(service.start({ resume: other, profile: scoutProfile() }).status, 409);
  assert.equal(service.start({ resume: other }).status, 201);
});

test('the session-profile store survives a dashboard restart and ignores a broken file (DASH-3)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-profiles-'));
  const file = path.join(dir, 'chat-session-profiles.json');
  createSessionProfileStore({ file }).set(SESSION, { profile: 'notes', ticket: null });
  assert.deepEqual(createSessionProfileStore({ file }).get(SESSION), { profile: 'notes', ticket: null });
  fs.writeFileSync(file, '{ not json');
  assert.equal(createSessionProfileStore({ file }).get(SESSION), null);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a rewind keeps the profile run mode and ticket (DASH-3)', async () => {
  const disk = [];
  const { service, engine, events } = makeService({ engine: fakeEngine({ messages: disk }) });
  const { chat } = service.start({ profile: scoutProfile(), ticket: 'BS-1', prompt: 'one' });
  const h = engine.opened[0];
  h.onMessage({ type: 'system', subtype: 'init', session_id: SESSION });
  h.onMessage({ type: 'assistant', uuid: 'a1', message: { content: [{ type: 'text', text: 'ok' }] } });
  h.onMessage({ type: 'result', subtype: 'success', session_id: SESSION });
  service.send(chat.id, 'two');
  h.onMessage({ type: 'result', subtype: 'success', session_id: SESSION });
  const [u1, u2] = events.filter((e) => e.type === 'user').map((e) => e.uuid);
  disk.push({ type: 'user', uuid: u1 }, { type: 'assistant', uuid: 'a1' }, { type: 'user', uuid: u2 });
  assert.equal((await service.rewind(chat.id, { uuid: u2 })).status, 200);
  assert.equal(engine.opened[1].options.env.BROMPTON_RUN_MODE, 'scout');
  assert.equal(engine.opened[1].options.env.BROMPTON_TICKET, 'BS-1');
});

// ---------- DASH-3 Phase 3: the shipped task profiles ----------

const NOTE_SKILLS = ['refine-story', 'triage-bug', 'technical-analysis', 'teach-me', 'stow-knowledge'];

test('each shipped task profile is valid, runs in its mode, pre-approves nothing and uses only the D4 shell list (DASH-3 D1)', () => {
  for (const id of [...NOTE_SKILLS, 'evolve-workflow']) {
    const checked = validateProfile(CHAT_PROFILES[id]);
    assert.equal(checked.error, undefined, id);
    const p = checked.profile;
    assert.equal(p.runMode, id === 'evolve-workflow' ? 'config' : 'scout', id);
    assert.deepEqual(p.writeRoots, id === 'evolve-workflow' ? ['.cursor/', '.wiki/', '.scratch/'] : ['.wiki/', '.scratch/work/'], id);
    assert.deepEqual(p.shellAllow, READ_ONLY_SHELL, id);
    assert.equal(p.permissionMode, 'auto', id);
    assert.equal(p.agents, null, id);
    const options = buildEngineOptions({ profile: p, workspaceRoot: WS, gitBash: BASH, baseEnv: {}, ticket: 'BS-1' });
    assert.deepEqual(options.allowedTools, [], id);
    assert.equal(options.env.BROMPTON_RUN_MODE, p.runMode, id);
    assert.equal(options.env.BROMPTON_TICKET, 'BS-1', id);
    assert.match(options.systemPrompt.append, new RegExp(CHAT_PROFILES[id].command), id);
    // Picker text never reaches the engine.
    for (const key of ['group', 'command', 'hint']) assert.equal(key in options, false, `${id} ${key}`);
  }
});

test('a note profile writes notes without asking, and asks about everything the hook would refuse (DASH-3)', () => {
  const p = validateProfile(CHAT_PROFILES['refine-story']).profile;
  const ctx = { root: WS, permissionMode: 'default' };
  assert.match(profileAutoAllow(p, ...write(win('C:\\ws\\.scratch\\work\\BS-3800\\brief.md')), {}, ctx), /\.scratch\/work\//);
  assert.match(profileAutoAllow(p, ...write(win('C:\\ws\\.wiki\\domain\\store-finder.md')), {}, ctx), /\.wiki\//);
  for (const file of [win('C:\\ws\\dashboard\\server.mjs'), win('C:\\ws\\scripts\\hooks\\guard-scope.mjs'), win('C:\\ws\\.cursor\\rules\\x.mdc'), win('C:\\ws\\.wiki\\raw\\x.md'), win('C:\\brompton-vsf\\a.ts'), win('C:\\ws\\AGENTS.md')]) {
    assert.equal(profileAutoAllow(p, ...write(file), {}, ctx), null, file);
  }
});

test('the workflow profile writes workflow folders without asking; root files, scripts and dashboard ask (DASH-3 D10)', () => {
  const p = validateProfile(CHAT_PROFILES['evolve-workflow']).profile;
  const ctx = { root: WS, permissionMode: 'default' };
  assert.ok(profileAutoAllow(p, ...write(win('C:\\ws\\.cursor\\skills\\x\\SKILL.md')), {}, ctx));
  assert.ok(profileAutoAllow(p, ...write(win('C:\\ws\\.scratch\\work\\_evolve\\notes.md')), {}, ctx));
  for (const file of [win('C:\\ws\\AGENTS.md'), win('C:\\ws\\scripts\\x.mjs'), win('C:\\ws\\dashboard\\x.mjs'), win('C:\\ws\\.claude\\skills\\x\\SKILL.md'), win('C:\\ws\\.wiki\\raw\\x.md')]) {
    assert.equal(profileAutoAllow(p, ...write(file), {}, ctx), null, file);
  }
});

test('the picker summary names each profile group, command, ticket rule and three-tier boundary (DASH-3)', () => {
  const plain = profileSummary(CHAT_PROFILES.default);
  assert.equal(plain.group, 'chat');
  assert.equal(plain.ticket, 'none');
  assert.equal(plain.boundary, null);
  assert.equal(profileSummary(CHAT_PROFILES.scout).boundary, null, 'read-only Scout has no run mode');
  const refine = profileSummary(CHAT_PROFILES['refine-story']);
  assert.equal(refine.group, 'notes');
  assert.equal(refine.command, '/refine-story');
  assert.equal(refine.ticket, 'optional');
  assert.deepEqual(refine.boundary.roots, ['.wiki/', '.scratch/work/']);
  assert.deepEqual(refine.boundary.shell, [...READ_ONLY_SHELL]);
  assert.match(refine.boundary.refuses, /dashboard\//);
  const evolve = profileSummary(CHAT_PROFILES['evolve-workflow']);
  assert.equal(evolve.group, 'workflow');
  assert.match(evolve.boundary.asks, /AGENTS\.md/);
  assert.match(evolve.boundary.refuses, /scripts\//);
  assert.equal(profileSummary(validateProfile({ id: 'ship', runMode: 'ship' }).profile).ticket, 'required');
});

test('the ticket box lists ticket folders only, newest first (DASH-3)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-tickets-'));
  const work = path.join(root, '.scratch', 'work');
  for (const name of ['BS-3800', 'DASH-3', '_templates', '_discussions', 'not a ticket']) fs.mkdirSync(path.join(work, name), { recursive: true });
  fs.writeFileSync(path.join(work, 'BS-9999'), 'a file, not a folder');
  fs.utimesSync(path.join(work, 'BS-3800'), new Date(1000), new Date(1000));
  fs.utimesSync(path.join(work, 'DASH-3'), new Date(2000), new Date(2000));
  assert.deepEqual(listTicketFolders(root), ['DASH-3', 'BS-3800']);
  assert.deepEqual(listTicketFolders(path.join(root, 'missing')), []);
  fs.rmSync(root, { recursive: true, force: true });
});

test('History hands back each session profile and ticket so a profiled chat resumes (DASH-3)', async () => {
  const store = createSessionProfileStore();
  const engine = fakeEngine({ sessions: [{ sessionId: SESSION, summary: 'Refine', lastModified: 2 }, { sessionId: 'bbbbbbbb-0000-0000-0000-000000000000', summary: 'Plain', lastModified: 1 }] });
  const { service } = makeService({ engine, sessionProfiles: store });
  store.set(SESSION, { profile: 'refine-story', ticket: 'BS-3800' });
  const [refine, plain] = await service.history();
  assert.deepEqual([refine.profile, refine.ticket], ['refine-story', 'BS-3800']);
  assert.deepEqual([plain.profile, plain.ticket], ['default', null]);
  assert.equal(service.start({ resume: SESSION, profile: CHAT_PROFILES['refine-story'], ticket: 'BS-3800' }).status, 201);
});


// ---------- DASH-3 D12 to D14: default model and effort, auto mode, cost per chat ----------

test('D12: every panel chat starts on Sonnet 5.5 at medium unless the profile or switcher says otherwise', () => {
  assert.equal(DEFAULT_CHAT_MODEL, 'claude-sonnet-5-5');
  assert.equal(DEFAULT_CHAT_EFFORT, 'medium');
  for (const profile of Object.values(CHAT_PROFILES)) {
    const p = validateProfile(profile).profile;
    const options = buildEngineOptions({ profile: p, workspaceRoot: WS, gitBash: BASH, baseEnv: {} });
    assert.equal(options.model, 'claude-sonnet-5-5', profile.id);
    assert.equal(options.effort, 'medium', profile.id);
    const summary = profileSummary(profile);
    assert.deepEqual([summary.model, summary.effort], ['claude-sonnet-5-5', 'medium'], profile.id);
  }
  // A custom profile with no model or effort still gets the defaults, and its own when it names them.
  const bare = validateProfile({ id: 'x' }).profile;
  assert.deepEqual([bare.model, bare.effort], [null, null]);
  const o1 = buildEngineOptions({ profile: bare, workspaceRoot: WS, gitBash: BASH, baseEnv: {} });
  assert.deepEqual([o1.model, o1.effort], ['claude-sonnet-5-5', 'medium']);
  const own = validateProfile({ id: 'y', model: 'opus', effort: 'high' }).profile;
  const o2 = buildEngineOptions({ profile: own, workspaceRoot: WS, gitBash: BASH, baseEnv: {} });
  assert.deepEqual([o2.model, o2.effort], ['opus', 'high']);
  const o3 = buildEngineOptions({ profile: own, workspaceRoot: WS, gitBash: BASH, baseEnv: {}, model: 'haiku', effort: 'low' });
  assert.deepEqual([o3.model, o3.effort], ['haiku', 'low']);
  assert.match(validateProfile({ effort: 'huge' }).error, /Effort/);
});

test('D12: a new chat reports its real model, effort and mode in its first settings event, never null', () => {
  const { service, events } = makeService();
  const { chat } = service.start();
  const first = events.find((e) => e.type === 'settings');
  assert.deepEqual([first.model, first.effort, first.permissionMode], ['claude-sonnet-5-5', 'medium', 'auto']);
  assert.deepEqual([chat.model, chat.effort, chat.permissionMode], ['claude-sonnet-5-5', 'medium', 'auto']);
  const picked = service.start({ model: 'opus', effort: 'high', permissionMode: 'default' }).chat;
  assert.deepEqual([picked.model, picked.effort, picked.permissionMode], ['opus', 'high', 'default']);
  // A profile that names no model or effort still shows the defaults, not null.
  const bare = service.start({ profile: { id: 'bare', permissionMode: 'auto' } }).chat;
  assert.deepEqual([bare.model, bare.effort], ['claude-sonnet-5-5', 'medium']);
});

test('D13: auto is the default for Default and every task profile; ship and bypass stay refused', async () => {
  assert.equal(DEFAULT_CHAT_MODE, 'auto');
  for (const profile of Object.values(CHAT_PROFILES)) assert.equal(profile.permissionMode, 'auto', profile.id);
  const { service, engine } = makeService();
  service.start({ profile: CHAT_PROFILES['refine-story'] });
  assert.equal(engine.opened[0].options.permissionMode, 'auto');
  assert.match(validateProfile({ runMode: 'ship', permissionMode: 'auto' }).error, /ship/);
  assert.equal(validateProfile({ runMode: 'ship', permissionMode: 'default' }).error, undefined);
  for (const mode of ['bypassPermissions', 'acceptEdits']) {
    assert.match(validateProfile({ permissionMode: mode }).error, new RegExp(mode));
    assert.equal(service.start({ permissionMode: mode }).status, 400, mode);
  }
});

test('D13: a ship chat cannot be started in or switched to auto', async () => {
  const { service, engine } = makeService();
  const ship = { id: 'ship-x', runMode: 'ship', permissionMode: 'default' };
  assert.match(service.start({ profile: ship, ticket: 'BS-1', permissionMode: 'auto' }).error, /ship/);
  const { chat } = service.start({ profile: ship, ticket: 'BS-1' });
  const h = engine.opened.at(-1);
  assert.equal(h.options.permissionMode, 'default');
  const r = await service.configure(chat.id, { permissionMode: 'auto' });
  assert.equal(r.status, 400);
  assert.equal(h.changes.length, 0);
});

test('D13 (a): auto on a model the SDK says cannot run it falls back to Ask and says why', async () => {
  const models = [{ value: 'claude-sonnet-5-5', supportsAutoMode: true }, { value: 'old-model', supportsAutoMode: false }];
  assert.equal(autoModeSupport(models, 'claude-sonnet-5-5'), true);
  assert.equal(autoModeSupport(models, 'old-model'), false);
  assert.equal(autoModeSupport([{ value: 'x' }], 'x'), false);
  assert.equal(autoModeSupport(models, 'unlisted'), null);
  assert.equal(autoModeSupport(null, 'x'), null);

  const { service, engine, events } = makeService({ engine: fakeEngine({ models }) });
  const ok = service.start();
  await new Promise((r) => setImmediate(r));
  assert.equal(service.get(ok.chat.id).permissionMode, 'auto');
  assert.equal(service.get(ok.chat.id).modeNote, null);

  const old = service.start({ model: 'old-model' });
  await new Promise((r) => setImmediate(r));
  const now = service.get(old.chat.id);
  assert.equal(now.permissionMode, 'default');
  assert.match(now.modeNote, /Auto mode is not available on old-model/);
  assert.deepEqual(engine.opened.at(-1).changes, [['permissionMode', 'default']]);
  const last = events.filter((e) => e.type === 'settings' && e.chatId === old.chat.id).at(-1);
  assert.equal(last.permissionMode, 'default');
  assert.match(last.modeNote, /asks instead/);
  // Choosing a mode by hand clears the note.
  await service.configure(old.chat.id, { permissionMode: 'plan' });
  assert.equal(service.get(old.chat.id).modeNote, null);
});

test('D13 (a): an init message in another mode than the auto asked for also falls back', () => {
  const { service, engine } = makeService();
  const { chat } = service.start();
  const h = engine.opened[0];
  h.onMessage({ type: 'system', subtype: 'init', session_id: SESSION, model: 'claude-x', permissionMode: 'default' });
  assert.equal(service.get(chat.id).permissionMode, 'default');
  assert.match(service.get(chat.id).modeNote, /claude-x/);
  // An init that confirms auto changes nothing.
  const two = service.start();
  engine.opened[1].onMessage({ type: 'system', subtype: 'init', session_id: SESSION.replace('1111', '9999'), model: 'claude-sonnet-5-5', permissionMode: 'auto' });
  assert.equal(service.get(two.chat.id).permissionMode, 'auto');
  assert.equal(service.get(two.chat.id).modeNote, null);
});

test('D13: an approved plan returns the chat to the mode it was in before Plan', async () => {
  const { service, engine } = makeService();
  const { chat } = service.start();
  const h = engine.opened[0];
  await service.configure(chat.id, { permissionMode: 'plan' });
  const approved = h.canUseTool('ExitPlanMode', { plan: '1. Do it' }, { requestId: 'p9' });
  service.answer(chat.id, 'p9', { decision: 'allow' });
  await approved;
  assert.equal(service.get(chat.id).permissionMode, 'auto');
  assert.deepEqual(h.changes, [['permissionMode', 'plan'], ['permissionMode', 'auto']]);
});

test('D14: a result carries cost and token totals, kept per chat and per session for History', async () => {
  assert.deepEqual(usageTotals({
    'claude-sonnet-5-5': { inputTokens: 8, outputTokens: 470, cacheReadInputTokens: 1000, cacheCreationInputTokens: 300 },
    'claude-haiku-5-5': { inputTokens: 2, outputTokens: 30 },
  }), { input: 10, output: 500, cacheRead: 1000, cacheWrite: 300, total: 1810 });
  assert.equal(usageTotals(undefined), null);
  const [ev] = mapSdkMessage({ type: 'result', subtype: 'success', total_cost_usd: 0.16, modelUsage: { m: { inputTokens: 1, outputTokens: 2, cacheReadInputTokens: 3, cacheCreationInputTokens: 4 } } });
  assert.equal(ev.costUsd, 0.16);
  assert.deepEqual(ev.tokens, { input: 1, output: 2, cacheRead: 3, cacheWrite: 4, total: 10 });

  const usage = createSessionUsageStore();
  const { service, engine } = makeService({ sessionUsage: usage, engine: fakeEngine({ sessions: [{ sessionId: SESSION, summary: 't', lastModified: 1 }] }) });
  const { chat } = service.start({ prompt: 'hi' });
  const h = engine.opened[0];
  h.onMessage({ type: 'system', subtype: 'init', session_id: SESSION, model: 'claude-sonnet-5-5', permissionMode: 'auto' });
  h.onMessage({ type: 'result', subtype: 'success', session_id: SESSION, total_cost_usd: 0.1, modelUsage: { m: { inputTokens: 10, outputTokens: 5, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 } } });
  // Cumulative: the second result replaces the first, it is not added to it.
  h.onMessage({ type: 'result', subtype: 'success', session_id: SESSION, total_cost_usd: 0.25, modelUsage: { m: { inputTokens: 20, outputTokens: 9, cacheReadInputTokens: 1, cacheCreationInputTokens: 0 } } });
  assert.equal(service.get(chat.id).usage.costUsd, 0.25);
  assert.equal(service.get(chat.id).usage.tokens.total, 30);
  assert.equal(usage.get(SESSION).costUsd, 0.25);
  const [row] = await service.history();
  assert.equal(row.usage.costUsd, 0.25);
  assert.equal(row.usage.tokens.total, 30);
});

test('D14: the usage store survives a restart through its file', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-'));
  const file = path.join(dir, 'u.json');
  createSessionUsageStore({ file }).set('s1', { costUsd: 1.5, tokens: { total: 9 } });
  assert.deepEqual(createSessionUsageStore({ file }).get('s1'), { costUsd: 1.5, tokens: { total: 9 } });
  assert.equal(createSessionUsageStore({ file }).get('nope'), null);
  fs.rmSync(dir, { recursive: true, force: true });
});

// ---- DASH-5 Phase 1: Desktop-level permissions, profiles, delegation, subagent model, prompt counter ----

const REAL_ROOT = path.resolve(import.meta.dirname, '..');
const DASH5_PROFILES = ['bearings', 'daily-update', 'sparring', 'senior-review', 'ship-workspace'];
const TASK_IDS = [...NOTE_SKILLS, 'evolve-workflow', ...DASH5_PROFILES];

test('panel chats pass Atlassian reads, Graphify, workspace subagents and Skill without asking; writes and strangers still ask (DASH-5 D1)', () => {
  const ctx = { root: REAL_ROOT, permissionMode: 'default' };
  const yes = [
    ['mcp__atlassian__getJiraIssue', {}], ['mcp__atlassian__searchJiraIssuesUsingJql', {}], ['mcp__atlassian__executeRead', {}],
    ['mcp__claude_ai_Atlassian__getConfluenceContent', {}], ['mcp__graphify__query_graph', {}], ['mcp__graphify__get_pr_impact', {}],
    ['Skill', { skill: 'refine-story' }], ['Agent', { subagent_type: 'codebase-navigator' }], ['Agent', { subagent_type: 'blast-radius-auditor' }],
    ['Agent', { subagent_type: 'Explore' }], ['Agent', {}], ['Task', { subagent_type: 'general-purpose' }],
  ];
  const no = [
    ['mcp__atlassian__executeWrite', {}], ['mcp__atlassian__createJiraIssue', {}], ['mcp__atlassian__executeDestructive', {}],
    ['mcp__github__create_pull_request', {}], ['mcp__unknown__run', {}], ['Agent', { subagent_type: 'not-a-workspace-agent' }],
    ['WebFetch', { url: 'https://example.com' }], ['Bash', { command: 'curl https://example.com' }],
  ];
  for (const profile of [CHAT_PROFILES.default, CHAT_PROFILES.scout, validateProfile(CHAT_PROFILES['refine-story']).profile]) {
    for (const [tool, input] of yes) assert.ok(profileAutoAllow(profile, tool, input, {}, ctx), `${profile.id} ${tool}`);
    for (const [tool, input] of no) assert.equal(profileAutoAllow(profile, tool, input, {}, ctx), null, `${profile.id} ${tool}`);
  }
  // A hook ask, a rule ask, an outside path and Plan mode still reach the developer.
  const p = CHAT_PROFILES.default;
  assert.equal(profileAutoAllow(p, 'Skill', {}, { decisionReasonType: 'hook' }, ctx), null);
  assert.equal(profileAutoAllow(p, 'Skill', {}, { decisionReasonType: 'rule' }, ctx), null);
  assert.equal(profileAutoAllow(p, 'Skill', {}, { blockedPath: 'C:\\x' }, ctx), null);
  assert.equal(profileAutoAllow(p, 'Skill', {}, { matchedAskRule: 'Skill(x)' }, ctx), null);
  assert.equal(profileAutoAllow(p, 'Skill', {}, {}, { ...ctx, permissionMode: 'plan' }), null);
  assert.ok(profileAutoAllow(p, 'Skill', {}, { decisionReasonType: 'other' }, ctx));
});

test('every daily skill has a valid profile in the right run mode with the right roots (DASH-5 D2)', () => {
  for (const id of DASH5_PROFILES) {
    const checked = validateProfile(CHAT_PROFILES[id]);
    assert.equal(checked.error, undefined, id);
    assert.equal(checked.profile.permissionMode, 'auto', id);
    assert.equal(CHAT_PROFILES[id].command, `/${id}`, id);
  }
  const modes = Object.fromEntries(DASH5_PROFILES.map((id) => [id, CHAT_PROFILES[id].runMode]));
  // /daily-update writes .scratch/tmp-daily-update*.json, which a scout run refuses, so it runs in config mode.
  assert.deepEqual(modes, { bearings: 'scout', 'daily-update': 'config', sparring: 'scout', 'senior-review': 'scout', 'ship-workspace': 'config' });
  assert.deepEqual(CHAT_PROFILES['daily-update'].writeRoots, ['.scratch/']);
  assert.ok(assessWorkspaceWrite('.scratch/tmp-daily-update-items.json', 'config').allowed);
  assert.deepEqual(CHAT_PROFILES.sparring.writeRoots, ['.scratch/work/_discussions/']);
  assert.deepEqual(CHAT_PROFILES['senior-review'].writeRoots, ['.scratch/work/']);
  assert.deepEqual(CHAT_PROFILES['ship-workspace'].writeRoots, []);
  assert.match(CHAT_PROFILES['ship-workspace'].appendSystemPrompt, /workspace/i);
  assert.match(CHAT_PROFILES.sparring.appendSystemPrompt, /web/i);
});

// What each skill's SKILL.md runs, in the profile's run mode. After D1 the hooks are the only wall,
// so every one of these must get an allow from guard-shell, or the agent is "blind".
const SKILL_COMMANDS = {
  'refine-story': ['cd "C:/ws" && git -C brompton-vsf fetch --all --prune', 'git -C brompton-vsf show origin/dev:package.json', 'node scripts/audit-po-questions.mjs BS-1', 'node scripts/devops-ownership.mjs check brompton-vsf nuxt.config.js', 'node dashboard/jira-sync.mjs check BS-1'],
  'triage-bug': ['git -C brompton-cornerstone fetch --all --prune', 'node scripts/devops-ownership.mjs check brompton-vsf a.ts'],
  'technical-analysis': ['git -C brompton-vsf fetch --all --prune', 'node scripts/audit-implementation-blueprint.mjs BS-1', 'node scripts/check-contracts.mjs'],
  'teach-me': ['git -C brompton-vsf fetch --all --prune', 'git -C brompton-vsf log --oneline -5'],
  'stow-knowledge': ['npm run wiki:concepts', 'npm run wiki:check', 'gh pr view 12 --json state,mergedAt', 'powershell -File scripts/graphify-sync.ps1'],
  bearings: ['node scripts/hot-cache.mjs', 'git status -sb', 'node scripts/check-contracts.mjs'],
  'daily-update': ['node scripts/daily-update-gather.mjs --out .scratch/tmp-daily-update.json', 'node scripts/hot-cache.mjs --facts .scratch/tmp-daily-update.json', 'node scripts/daily-update-note.mjs', 'git log --since=yesterday --oneline', 'gh pr list --author @me'],
  sparring: ['git -C brompton-vsf fetch --all --prune', 'git -C brompton-vsf show origin/dev:nuxt.config.js'],
  'senior-review': ['git -C brompton-vsf diff', 'git -C brompton-vsf status', 'node scripts/audit-implementation-blueprint.mjs BS-1', 'node scripts/check-contracts.mjs'],
  'ship-workspace': ['git rev-parse --abbrev-ref HEAD', 'git fetch --prune origin', 'git status -sb', 'git pull --ff-only', 'node scripts/workspace-batches.mjs', 'git switch -c workflow/workspace-sync-2026-11-24', 'git add -- .wiki/LOG.md .scratch/work/BS-1/brief.md', 'npm test', 'gh pr create --base main --title t --body b', 'gh pr checks 5', 'gh pr merge 5 --squash --delete-branch', 'git switch main'],
};

test('after D1 no daily skill is blocked from the commands its SKILL.md runs in its own run mode (DASH-5 D2)', () => {
  for (const [id, commands] of Object.entries(SKILL_COMMANDS)) {
    const mode = CHAT_PROFILES[id].runMode;
    for (const command of commands) {
      const verdict = assessCommand(command, mode, REAL_ROOT);
      assert.equal(verdict.decision, 'allow', `${id} (${mode}): ${command} -> ${verdict.decision} ${verdict.userMessage}`);
    }
  }
});

test('every profile carries the delegation rule, and each task profile names its skill\'s subagents (DASH-5 D3)', () => {
  const named = {
    'refine-story': ['ba-refinement-analyst', 'codebase-navigator'], 'triage-bug': ['ba-refinement-analyst', 'codebase-navigator'],
    'technical-analysis': ['blast-radius-auditor', 'codebase-navigator'], 'teach-me': ['colleague-teacher', 'codebase-navigator'],
    'stow-knowledge': ['wiki-cartographer'], sparring: ['sparring-researcher', 'codebase-navigator'], 'senior-review': ['blast-radius-auditor', 'spec-reviewer'],
  };
  for (const [id, profile] of Object.entries(CHAT_PROFILES)) {
    const text = profile.appendSystemPrompt;
    assert.match(text, /codebase-navigator/, id);
    assert.match(text, /Explore/, id);
    assert.match(text, /in parallel/, id);
    assert.match(text, /blast-radius-auditor/, id);
    assert.match(text, /colleague-teacher/, id);
    assert.match(text, /wiki-cartographer/, id);
    for (const agent of named[id] || []) assert.match(text, new RegExp(`Your skill's own subagents:[^.]*${agent}`), `${id} ${agent}`);
  }
});

test('Office chats run every subagent on Sonnet 5.5 at medium, except the two /senior-review reviewers; shared agent files stay inherit (DASH-5 D4)', () => {
  const agentNames = fs.readdirSync(path.join(REAL_ROOT, '.claude', 'agents')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''));
  assert.ok(agentNames.length >= 7);
  const opts = (id) => buildEngineOptions({ profile: validateProfile(CHAT_PROFILES[id]).profile, workspaceRoot: REAL_ROOT, gitBash: BASH, baseEnv: {} });
  for (const id of ['default', 'refine-story', 'sparring']) {
    const { agents } = opts(id);
    for (const name of [...agentNames, 'Explore', 'general-purpose']) {
      assert.equal(agents[name]?.model, 'claude-sonnet-5-5', `${id} ${name}`);
      assert.equal(agents[name]?.effort, 'medium', `${id} ${name}`);
      assert.ok(agents[name].description && agents[name].prompt, `${id} ${name} has a description and prompt`);
    }
  }
  const review = opts('senior-review').agents;
  for (const name of ['blast-radius-auditor', 'spec-reviewer']) {
    assert.equal(review[name].model, 'inherit', name);
    assert.equal('effort' in review[name], false, name);
  }
  assert.equal(review['codebase-navigator'].model, 'claude-sonnet-5-5');
  // A read-only agent stays without write tools; a tools line is kept; the shared files are untouched.
  // spec-reviewer and blast-radius-auditor carry a read-only `tools` allowlist, which the loader prefers over `readonly`.
  for (const name of ['spec-reviewer', 'blast-radius-auditor']) assert.deepEqual(review[name].tools, ['Read', 'Grep', 'Glob', 'Bash'], name);
  // ba-refinement-analyst and the three write-capable helpers now carry an allowlist too (Q7); the loader prefers `tools`, so the BA analyst stays read-only by having no Write or Edit in it.
  const baTools = review['ba-refinement-analyst'].tools;
  assert.ok(baTools.includes('mcp__atlassian__executeRead') && !baTools.some((t) => /^(Write|Edit|MultiEdit|NotebookEdit)$|execute(Write|Destructive)/.test(t)), 'ba-refinement-analyst allowlist is read-only');
  for (const name of ['codebase-navigator', 'colleague-teacher', 'wiki-cartographer']) assert.deepEqual(review[name].tools, ['Read', 'Grep', 'Glob', 'Bash', 'ToolSearch', 'Edit', 'Write', 'mcp__graphify__*'], name);
  assert.deepEqual(opts('default').agents['sparring-researcher'].tools, ['Read', 'Grep', 'Glob', 'Bash', 'WebFetch', 'WebSearch', 'Write']);
  for (const name of agentNames) assert.doesNotMatch(fs.readFileSync(path.join(REAL_ROOT, '.cursor', 'agents', `${name}.md`), 'utf8'), /effort:/);
  // A profile's own subagent of the same name wins.
  const own = validateProfile({ id: 'x', agents: { 'codebase-navigator': { description: 'd', prompt: 'p', model: 'haiku' } } }).profile;
  assert.equal(buildEngineOptions({ profile: own, workspaceRoot: REAL_ROOT, gitBash: BASH, baseEnv: {} }).agents['codebase-navigator'].model, 'haiku');
});

test('each approval prompt is counted by tool and reason, hook asks apart; auto-approved calls and questions are not (DASH-5 D9)', async (t) => {
  const store = createSessionUsageStore();
  let clock = new Date(2026, 10, 24, 10, 0, 0).getTime();
  const { service, engine } = makeService({ sessionUsage: store, now: () => clock, workspaceRoot: WS });
  t.after(() => service.stopAll());
  service.start({ profile: scoutProfile(), ticket: 'BS-1' });
  const h = engine.opened[0];
  h.canUseTool('Write', { file_path: win('C:\\ws\\dashboard\\x.mjs'), content: 'x' }, { requestId: 'p1' }); // outside the roots: asks
  h.canUseTool('Bash', { command: 'npm install' }, { requestId: 'p2', decisionReasonType: 'other' });
  h.canUseTool('Bash', { command: 'curl http://127.0.0.1:4321/x' }, { requestId: 'p3', decisionReasonType: 'hook' });
  h.canUseTool('AskUserQuestion', { questions: [] }, { requestId: 'q1' });
  await h.canUseTool('Write', { file_path: win('C:\\ws\\.wiki\\x.md'), content: 'x' }, { requestId: 'a1' }); // profile allows: no prompt
  assert.deepEqual(store.promptsOn('2026-11-24'), { prompts: 2, hookAsks: 1, byTool: { Write: 1, Bash: 2 }, byReason: { other: 2, hook: 1 } });
  assert.deepEqual(service.status().promptsToday, { day: '2026-11-24', prompts: 2, hookAsks: 1, byTool: { Write: 1, Bash: 2 }, byReason: { other: 2, hook: 1 } });
  clock = new Date(2026, 10, 25, 9, 0, 0).getTime();
  assert.equal(service.status().promptsToday.prompts, 0, 'a new day starts at zero');
  assert.equal(store.promptsOn('2026-11-24').prompts, 2);
});

test('the prompt counts live in the usage file beside the session records and survive a restart (DASH-5 D9)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prompts-'));
  const file = path.join(dir, 'u.json');
  const first = createSessionUsageStore({ file });
  first.set('s1', { costUsd: 1, tokens: null });
  first.countPrompt({ day: '2026-11-24', tool: 'Bash', reason: 'other' });
  first.countPrompt({ day: '2026-11-24', tool: 'Bash', reason: 'hook' });
  const again = createSessionUsageStore({ file });
  assert.deepEqual(again.promptsOn('2026-11-24'), { prompts: 1, hookAsks: 1, byTool: { Bash: 2 }, byReason: { other: 1, hook: 1 } });
  assert.deepEqual(again.get('s1'), { costUsd: 1, tokens: null });
  assert.equal(again.get('_prompts'), null, 'the counts are not a session record');
  assert.deepEqual(again.promptsOn('2026-01-01'), { prompts: 0, hookAsks: 0, byTool: {}, byReason: {} });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the history route carries today\'s approval prompt count for the History panel', async () => {
  const usage = createSessionUsageStore();
  const day = new Date(Date.now()).toLocaleDateString('en-CA');
  usage.countPrompt({ day, tool: 'Write', reason: 'other' });
  usage.countPrompt({ day, tool: 'Write', reason: 'hook' });
  const { service } = makeService({ sessionUsage: usage, now: () => Date.now() });
  await withServer(service, async ({ base }) => {
    const res = await fetch(`${base}/api/chats/history`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.promptsToday.day, day);
    assert.equal(body.promptsToday.prompts, 1);
    assert.equal(body.promptsToday.hookAsks, 1);
  });
});

test('the history route passes `until` on, so a reload reads only the earlier part of a resumed chat', async () => {
  const first = '11111111-aaaa-bbbb-cccc-000000000001';
  const engine = fakeEngine({ messages: [
    { type: 'user', uuid: '00000000-aaaa-bbbb-cccc-000000000000', message: { content: 'old question' } },
    { type: 'user', uuid: first, message: { content: 'live question' } },
  ] });
  const { service } = makeService({ engine });
  await withServer(service, async ({ base }) => {
    const whole = await (await fetch(`${base}/api/chats/history/${SESSION}`)).json();
    assert.deepEqual(whole.events.map((e) => e.text), ['old question', 'live question']);
    const cut = await (await fetch(`${base}/api/chats/history/${SESSION}?until=${first}`)).json();
    assert.deepEqual(cut.events.map((e) => e.text), ['old question']);
    assert.equal((await fetch(`${base}/api/chats/history/${SESSION}?until=bad%20id`)).status, 400);
  });
});
