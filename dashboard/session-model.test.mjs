import assert from 'node:assert/strict';
import test from 'node:test';
import { assessWorkspaceWrite } from '../scripts/hooks/write-scope.mjs';
import { assessMcpCall } from '../scripts/hooks/mcp-policy.mjs';
import {
  CELEBRATE_MS,
  CLAIM_WINDOW_MS,
  HOOK_FRESH_MS,
  MAX_SESSIONS,
  PARKED_CURSOR_TTL_MS,
  PARKED_HELPER_TTL_MS,
  SUBAGENT_HOLD_MS,
  WAITING_CURSOR_TTL_MS,
  activityFromRelativePath,
  applyFallbackActivity,
  bubblePath,
  claimChat,
  createBotSession,
  createLiveState,
  detailForTool,
  dismissSession,
  hydrateState,
  ingestHook,
  serializeState,
  interpretStreamLine,
  noteStream,
  parseBotQuestion,
  projectAgents,
  summariseHookPayload,
  sweep,
} from './session-model.mjs';

test('hook summary keeps the slash command and drops the prompt body', () => {
  const summary = summariseHookPayload({
    hook_event_name: 'beforeSubmitPrompt',
    conversation_id: 'conv-1',
    prompt: 'please refine /refine-story BS-3799 and ignore the secret token hunter2',
  });
  assert.equal(summary.skillId, 'refine-story');
  assert.equal(summary.ticketId, 'BS-3799');
  assert.equal(JSON.stringify(summary).includes('hunter2'), false);
  assert.equal(JSON.stringify(summary).includes('please refine'), false);
});

test('a read moves the cursor session to scanning and a write moves it to coding', () => {
  const state = createLiveState();
  ingestHook(
    state,
    summariseHookPayload({
      hook_event_name: 'beforeSubmitPrompt',
      conversation_id: 'conv-1',
      prompt: '/refine-story BS-3799',
    }),
    1_000
  );
  ingestHook(
    state,
    summariseHookPayload({
      hook_event_name: 'preToolUse',
      conversation_id: 'conv-1',
      tool_name: 'Read',
      tool_input: { path: 'c:/work/brompton-vsf/composables/useStoreFinder/index.ts' },
    }),
    2_000
  );
  assert.equal(state.sessions[0].activityState, 'scanning');
  assert.match(state.sessions[0].message, /useStoreFinder/);
  ingestHook(
    state,
    summariseHookPayload({
      hook_event_name: 'preToolUse',
      conversation_id: 'conv-1',
      tool_name: 'StrReplace',
      tool_input: { path: '.scratch/work/BS-3799/brief.md' },
    }),
    3_000
  );
  assert.equal(state.sessions[0].activityState, 'coding');
  assert.equal(state.sessions[0].zone, 'refinement-studio');
});

test('thinking is refining, AskQuestion waits, and a later stop stays waiting', () => {
  const state = createLiveState();
  const base = { conversation_id: 'conv-2' };
  ingestHook(state, summariseHookPayload({ ...base, hook_event_name: 'afterAgentThought', text: 'secret thought' }), 1_000);
  assert.equal(state.sessions[0].activityState, 'refining');
  assert.equal(JSON.stringify(state.sessions[0]).includes('secret thought'), false);
  ingestHook(
    state,
    summariseHookPayload({ ...base, hook_event_name: 'preToolUse', tool_name: 'AskQuestion', tool_input: {} }),
    2_000
  );
  assert.equal(state.sessions[0].activityState, 'blocked');
  assert.equal(state.sessions[0].runStatus, 'waiting');
  ingestHook(state, summariseHookPayload({ ...base, hook_event_name: 'stop', status: 'completed' }), 3_000);
  assert.equal(state.sessions[0].runStatus, 'waiting');
  assert.match(state.sessions[0].message, /Waiting for you/);
});

test('a normal stop celebrates, then the cursor robot is removed after it parks', () => {
  const state = createLiveState();
  ingestHook(state, summariseHookPayload({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'conv-3', prompt: 'hi' }), 900);
  ingestHook(state, summariseHookPayload({ hook_event_name: 'stop', conversation_id: 'conv-3', status: 'completed' }), 1_000);
  assert.equal(state.sessions[0].activityState, 'celebrating');
  sweep(state, 1_000 + CELEBRATE_MS + 50);
  assert.equal(state.sessions[0].activityState, 'idle');
  const parkedAt = state.sessions[0].parkedAt;
  sweep(state, parkedAt + 61_000);
  assert.equal(state.sessions.length, 0);
});

test('a bot run claims the chat id so the hook does not create a second robot', () => {
  const state = createLiveState();
  createBotSession(state, { id: 'run-1', skillId: 'refine-story', ticketId: 'BS-3799', slashCommand: '/refine-story BS-3799', runMode: 'scout' }, 1_000);
  ingestHook(state, { eventName: 'preToolUse', conversationId: 'chat-9', toolName: 'Read', filePath: 'a.ts' }, 1_100);
  assert.equal(state.sessions.length, 1);
  assert.equal(state.pending.length, 1);
  claimChat(state, 'run-1', 'chat-9');
  assert.equal(state.pending.length, 0);
  sweep(state, 1_100 + CLAIM_WINDOW_MS + 50);
  assert.equal(state.sessions.length, 1);
  assert.equal(state.sessions[0].source, 'bot');
});

test('stream deltas collapse into one reply and a bot-question ends the turn waiting', () => {
  const state = createLiveState();
  createBotSession(state, { id: 'run-2', skillId: 'refine-story', ticketId: 'BS-3800', slashCommand: '/refine-story BS-3800', runMode: 'scout' }, 1_000);
  noteStream(state, 'run-2', interpretStreamLine('{"type":"system","subtype":"init","session_id":"chat-2"}'), 1_100);
  noteStream(state, 'run-2', interpretStreamLine('{"type":"assistant","message":{"content":[{"type":"text","text":"Hel"}]}}'), 1_200);
  noteStream(state, 'run-2', interpretStreamLine('{"type":"assistant","message":{"content":[{"type":"text","text":"Hello"}]}}'), 1_300);
  const replies = state.sessions[0].messages.filter((message) => message.role === 'assistant');
  assert.equal(replies.length, 1);
  assert.equal(replies[0].text, 'Hello');
  noteStream(
    state,
    'run-2',
    interpretStreamLine(
      '{"type":"result","subtype":"success","session_id":"chat-2","result":"Hello\\n```bot-question\\n{\\"question\\":\\"Which copy?\\",\\"options\\":[\\"A\\",\\"B\\"]}\\n```"}'
    ),
    1_400
  );
  assert.equal(state.sessions[0].runStatus, 'waiting');
  assert.equal(state.sessions[0].pendingQuestion.question, 'Which copy?');
  assert.equal(state.sessions[0].pendingQuestion.options.length, 2);
  assert.equal(state.sessions[0].messages.some((message) => String(message.text).includes('bot-question')), false);
  assert.equal(parseBotQuestion('no fence'), null);
});

test('a subagent becomes a helper of its parent chat, using the ids Cursor really sends', () => {
  const state = createLiveState();
  const hook = (payload, at) => ingestHook(state, summariseHookPayload(payload), at);
  hook({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'parent', prompt: '/refine-story BS-3799' }, 1_000);
  hook(
    {
      hook_event_name: 'subagentStart',
      conversation_id: 'parent',
      parent_conversation_id: 'parent',
      subagent_id: 'toolu_1',
      tool_call_id: 'toolu_1',
      subagent_type: 'explore',
    },
    1_100
  );
  // The child's first thought arrives before it names its parent tool call.
  hook({ hook_event_name: 'afterAgentThought', conversation_id: 'child' }, 1_200);
  assert.equal(state.sessions.some((session) => session.id === 'child'), false);
  hook(
    { hook_event_name: 'preToolUse', conversation_id: 'child', parent_tool_call_id: 'toolu_1', tool_name: 'Read', tool_input: { path: 'package.json' } },
    1_300
  );
  const child = state.sessions.find((session) => session.id === 'child');
  assert.equal(child.parentId, 'parent');
  assert.equal(child.name, 'Navigator helper');
  assert.ok(child.timeline.some((step) => step.label === 'Thinking'));
  assert.equal(projectAgents(state).find((agent) => agent.id === 'child').parentId, 'parent');
  hook(
    {
      hook_event_name: 'subagentStop',
      conversation_id: 'parent',
      parent_conversation_id: 'parent',
      subagent_id: 'toolu_1',
      child_conversation_id: 'child',
      status: 'completed',
    },
    1_400
  );
  assert.equal(child.runStatus, 'done');
  assert.equal(state.sessions.find((session) => session.id === 'parent').runStatus, 'running');
});

test('held events of an unrelated new chat are applied once the hold expires', () => {
  const state = createLiveState();
  ingestHook(state, summariseHookPayload({ hook_event_name: 'subagentStart', conversation_id: 'p', subagent_id: 't1', subagent_type: 'explore' }), 1_000);
  ingestHook(state, summariseHookPayload({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'other', prompt: 'hi' }), 1_500);
  assert.equal(state.sessions.some((session) => session.id === 'other'), false);
  sweep(state, 1_500 + SUBAGENT_HOLD_MS);
  const other = state.sessions.find((session) => session.id === 'other');
  assert.ok(other);
  assert.equal(other.parentId, null);
});

test('a dashboard restart parks Cursor robots so they age out, and keeps the hook clock', () => {
  const state = createLiveState();
  ingestHook(state, summariseHookPayload({ hook_event_name: 'preToolUse', conversation_id: 'c1', tool_name: 'Read' }), 1_000);
  createBotSession(state, { id: 'run-h', skillId: 'bearings', slashCommand: '/bearings', runMode: 'scout' }, 1_000);
  state.sessions.find((session) => session.id === 'run-h').pid = 4242;
  const restored = hydrateState(JSON.parse(JSON.stringify(serializeState(state))), 2_000);
  const cursor = restored.sessions.find((session) => session.id === 'c1');
  assert.equal(cursor.runStatus, 'done');
  assert.equal(cursor.parkedAt, 2_000);
  assert.equal(restored.lastHookEventAt, 1_000);
  assert.equal(restored.sessions.find((session) => session.id === 'run-h').orphanPid, 4242);
  sweep(restored, 2_000 + PARKED_CURSOR_TTL_MS + 1);
  assert.equal(restored.sessions.some((session) => session.id === 'c1'), false);
});

test('a ninth live session is refused instead of pushed past the cap', () => {
  const state = createLiveState();
  for (let i = 0; i < MAX_SESSIONS; i += 1) {
    ingestHook(state, summariseHookPayload({ hook_event_name: 'preToolUse', conversation_id: `c${i}`, tool_name: 'Read' }), 1_000 + i);
  }
  assert.equal(createBotSession(state, { id: 'run-9', skillId: 'bearings', slashCommand: '/bearings' }, 2_000), null);
  ingestHook(state, summariseHookPayload({ hook_event_name: 'preToolUse', conversation_id: 'c9', tool_name: 'Read' }), 2_000);
  assert.equal(state.sessions.length, MAX_SESSIONS);
});

test('a plain-text question followed by a tool call pauses the run instead of letting it answer itself', () => {
  const state = createLiveState();
  createBotSession(state, { id: 'run-q', skillId: 'bearings', slashCommand: '/bearings', runMode: 'scout' }, 1_000);
  const delta = (text) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  noteStream(state, 'run-q', interpretStreamLine(delta('Which one should I focus on next?'), { partial: true }), 1_100);
  noteStream(state, 'run-q', interpretStreamLine('{"type":"thinking","subtype":"delta","text":"pick one"}', { partial: true }), 1_150);
  const tool = JSON.stringify({ type: 'tool_call', subtype: 'started', tool_call: { readToolCall: { args: { path: 'x.md' } } } });
  const outcome = noteStream(state, 'run-q', interpretStreamLine(tool, { partial: true }), 1_200);
  assert.equal(outcome.inlineQuestion, true);
  assert.equal(state.sessions[0].runStatus, 'waiting');
  assert.equal(state.sessions[0].pendingQuestion.question, 'Which one should I focus on next?');
  assert.equal(summariseHookPayload({ tool_name: 'Read', tool_input: { path: 'C:/Users/me/Brompton Workspace/brompton-vsf' } }).filePath, 'brompton-vsf');
});

test('a question, a thought, then a self-answer pauses before the self-answer is kept', () => {
  const state = createLiveState();
  createBotSession(state, { id: 'run-s', skillId: 'bearings', slashCommand: '/bearings', runMode: 'scout' }, 1_000);
  const delta = (text) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  noteStream(state, 'run-s', interpretStreamLine(delta('Which ticket should I focus on next?'), { partial: true }), 1_100);
  noteStream(state, 'run-s', interpretStreamLine('{"type":"thinking","subtype":"delta","text":"BS-3799"}', { partial: true }), 1_150);
  const outcome = noteStream(state, 'run-s', interpretStreamLine(delta('BS-3799 is the one to build.'), { partial: true }), 1_200);
  assert.equal(outcome.inlineQuestion, true);
  assert.equal(state.sessions[0].runStatus, 'waiting');
  assert.equal(state.sessions[0].messages.some((message) => message.text.includes('BS-3799 is the one')), false);
});

test('a bot-question fence in the middle of a turn pauses with its options before the agent continues', () => {
  const state = createLiveState();
  createBotSession(state, { id: 'run-f', skillId: 'bearings', slashCommand: '/bearings', runMode: 'scout' }, 1_000);
  const delta = (text) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  const fence = 'Which ticket?\n\n```bot-question\n{"question":"Which ticket?","options":["BS-3799","BS-3800"]}\n```';
  noteStream(state, 'run-f', interpretStreamLine(delta(fence), { partial: true }), 1_100);
  noteStream(state, 'run-f', interpretStreamLine('{"type":"thinking","subtype":"delta","text":"go"}', { partial: true }), 1_150);
  const outcome = noteStream(state, 'run-f', interpretStreamLine(delta('BS-3799 it is.'), { partial: true }), 1_200);
  assert.equal(outcome.inlineQuestion, true);
  const session = state.sessions[0];
  assert.deepEqual(session.pendingQuestion.options.map((opt) => opt.label), ['BS-3799', 'BS-3800']);
  assert.equal(session.messages.filter((m) => m.role === 'assistant').map((m) => m.text).join('|'), 'Which ticket?');
});

test('word-sized deltas from --stream-partial-output join into one reply', () => {
  const state = createLiveState();
  createBotSession(state, { id: 'run-d', skillId: 'bearings', slashCommand: '/bearings', runMode: 'scout' }, 1_000);
  const delta = (text) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
  let at = 1_100;
  for (const word of ['Fold', 'ing', ' bikes', ' fold', '.']) {
    noteStream(state, 'run-d', interpretStreamLine(delta(word), { partial: true }), (at += 1));
  }
  const replies = state.sessions[0].messages.filter((message) => message.role === 'assistant');
  assert.equal(replies.length, 1);
  assert.equal(replies[0].text, 'Folding bikes fold.');
});

test('a malformed bot-question fence waits for a free-text answer instead of finishing', () => {
  const state = createLiveState();
  createBotSession(state, { id: 'run-m', skillId: 'bearings', slashCommand: '/bearings', runMode: 'scout' }, 1_000);
  const result = JSON.stringify({ type: 'result', subtype: 'success', result: 'Hi\n```bot-question\n{question:Pick}\n```' });
  noteStream(state, 'run-m', interpretStreamLine(result, { partial: true }), 1_200);
  assert.equal(state.sessions[0].runStatus, 'waiting');
  assert.equal(state.sessions[0].pendingQuestion.malformed, true);
  assert.equal(state.sessions[0].pendingQuestion.options.length, 0);
});

test('shell tests review, and a write tool is visible on the timeline', () => {
  const state = createLiveState();
  createBotSession(state, { id: 'run-3', skillId: 'implement-ticket', ticketId: 'BS-3810', slashCommand: '/implement-ticket BS-3810', runMode: 'ship' }, 1_000);
  const line = JSON.stringify({
    type: 'tool_call',
    subtype: 'started',
    tool_call: { shellToolCall: { args: { command: 'npm test -- watch' } } },
  });
  noteStream(state, 'run-3', interpretStreamLine(line), 1_200);
  assert.equal(state.sessions[0].activityState, 'reviewing');
  assert.match(state.sessions[0].timeline.map((step) => step.label).join(' '), /running tests/);
});

test('a blueprint edit puts the lead in the Spec Forge', () => {
  const activity = activityFromRelativePath('.scratch/work/BS-3799/implementation-plan.json');
  assert.deepEqual(
    { zone: activity?.zone, activityState: activity?.activityState },
    { zone: 'spec-forge', activityState: 'coding' }
  );
});

test('file fallback is ignored while hooks are fresh and used once they go quiet', () => {
  const state = createLiveState();
  state.lastHookEventAt = 10_000;
  const activity = activityFromRelativePath('.scratch/work/BS-3799/brief.md');
  assert.equal(applyFallbackActivity(state, activity, 10_000 + 1000), false);
  assert.equal(applyFallbackActivity(state, activity, 10_000 + HOOK_FRESH_MS + 1), true);
  assert.equal(projectAgents(state)[0].id, 'agent-lead');
  assert.equal(projectAgents(state)[0].activityState, 'refining');
});

test('tool calls map to robot actions, and a finished run clears the action', () => {
  const state = createLiveState();
  const base = { conversation_id: 'conv-act', prompt: '/refine-story BS-3799' };
  const at = { t: 1_000 };
  const hook = (payload) => {
    at.t += 100;
    ingestHook(state, summariseHookPayload({ ...base, ...payload }), at.t);
  };
  hook({ hook_event_name: 'beforeSubmitPrompt' });
  assert.equal(state.sessions[0].action, 'thinking');

  hook({ hook_event_name: 'preToolUse', tool_name: 'Read', tool_input: { path: '.scratch/work/BS-3799/brief.md' } });
  assert.equal(state.sessions[0].action, 'reading');
  assert.equal(state.sessions[0].actionLabel, 'brief.md');
  assert.equal(projectAgents(state).find((agent) => agent.id === 'conv-act').action, 'reading');

  hook({ hook_event_name: 'preToolUse', tool_name: 'Grep', tool_input: { path: 'brompton-vsf/composables' } });
  assert.equal(state.sessions[0].action, 'searching');
  hook({ hook_event_name: 'preToolUse', tool_name: 'WebSearch', tool_input: {} });
  assert.equal(state.sessions[0].action, 'searching');
  hook({ hook_event_name: 'preToolUse', tool_name: 'StrReplace', tool_input: { path: '.scratch/work/BS-3799/brief.md' } });
  assert.equal(state.sessions[0].action, 'editing');
  assert.equal(state.sessions[0].actionLabel, 'brief.md');

  hook({ hook_event_name: 'preToolUse', tool_name: 'Shell', tool_input: { command: 'npm test -- watch' } });
  assert.equal(state.sessions[0].action, 'testing');
  hook({ hook_event_name: 'preToolUse', tool_name: 'Shell', tool_input: { command: 'git status' } });
  assert.equal(state.sessions[0].action, 'terminal');
  assert.equal(state.sessions[0].actionLabel, 'git status');

  hook({ hook_event_name: 'preToolUse', tool_name: 'MCP:getJiraIssue', tool_input: {} });
  assert.equal(state.sessions[0].action, 'consulting');
  assert.equal(state.sessions[0].actionLabel, 'getJiraIssue');
  hook({ hook_event_name: 'preToolUse', tool_name: 'Task', tool_input: {} });
  assert.equal(state.sessions[0].action, 'delegating');
  hook({ hook_event_name: 'subagentStart', subagent_type: 'codebase-navigator' });
  assert.equal(state.sessions[0].action, 'delegating');
  assert.equal(state.sessions[0].actionLabel, 'codebase-navigator');

  hook({ hook_event_name: 'afterAgentThought' });
  assert.equal(state.sessions[0].action, 'thinking');
  assert.equal(JSON.stringify(state.sessions[0]).includes('secret'), false);
  hook({ hook_event_name: 'afterAgentResponse' });
  assert.equal(state.sessions[0].action, 'replying');
  hook({ hook_event_name: 'preToolUse', tool_name: 'AskQuestion', tool_input: {} });
  assert.equal(state.sessions[0].action, 'waiting');
  hook({ hook_event_name: 'stop', status: 'completed' });
  assert.equal(state.sessions[0].runStatus, 'waiting');
  assert.equal(state.sessions[0].action, 'waiting');

  hook({ hook_event_name: 'preToolUse', tool_name: 'Read', tool_input: { path: 'brompton-vsf/pages/index.vue' } });
  hook({ hook_event_name: 'stop', status: 'completed' });
  assert.equal(state.sessions[0].activityState, 'celebrating');
  assert.equal(state.sessions[0].action, null);
  assert.equal(state.sessions[0].actionLabel, '');
});

test('a bot stream sets thinking and editing actions, then a result clears them', () => {
  const state = createLiveState();
  createBotSession(
    state,
    { id: 'run-act', skillId: 'implement-ticket', ticketId: 'BS-3810', slashCommand: '/implement-ticket BS-3810', runMode: 'ship' },
    1_000
  );
  noteStream(state, 'run-act', interpretStreamLine('{"type":"thinking","subtype":"thinking","text":"private chain of thought"}'), 1_100);
  assert.equal(state.sessions[0].action, 'thinking');
  assert.equal(JSON.stringify(projectAgents(state)).includes('private chain'), false);

  const edit = JSON.stringify({
    type: 'tool_call',
    tool_call: { writeToolCall: { args: { path: 'brompton-vsf/pages/index.vue' } } },
  });
  noteStream(state, 'run-act', interpretStreamLine(edit), 1_200);
  assert.equal(state.sessions[0].action, 'editing');
  assert.equal(state.sessions[0].actionLabel, 'index.vue');

  const remote = JSON.stringify({
    type: 'tool_call',
    tool_call: { mcpToolCall: { toolName: 'getJiraIssue', args: {} } },
  });
  noteStream(state, 'run-act', interpretStreamLine(remote), 1_300);
  assert.equal(state.sessions[0].action, 'consulting');

  noteStream(
    state,
    'run-act',
    interpretStreamLine('{"type":"assistant","message":{"content":[{"type":"text","text":"The page now sorts nearest first."}]}}'),
    1_400
  );
  assert.equal(state.sessions[0].action, 'replying');
  noteStream(
    state,
    'run-act',
    interpretStreamLine('{"type":"result","subtype":"success","result":"The page now sorts nearest first."}'),
    1_500
  );
  assert.equal(state.sessions[0].action, null);
  assert.equal(state.sessions[0].runStatus, 'done');
});

test('the robot infers thinking between a prompt and the next tool, and after the last tool finishes', () => {
  const state = createLiveState();
  const base = { conversation_id: 'conv-think' };
  const at = { t: 1_000 };
  const hook = (payload) => {
    at.t += 100;
    ingestHook(state, summariseHookPayload({ ...base, ...payload }), at.t);
  };
  const session = () => state.sessions[0];

  hook({ hook_event_name: 'beforeSubmitPrompt', prompt: '/refine-story BS-3804' });
  assert.equal(session().action, 'thinking');
  assert.equal(session().actionLabel, '');
  assert.equal(session().timeline.some((step) => step.label === 'Thinking'), false);

  hook({ hook_event_name: 'preToolUse', tool_name: 'Read', tool_input: { path: 'dashboard/session-model.mjs' } });
  assert.equal(session().action, 'reading');
  hook({ hook_event_name: 'postToolUse', tool_name: 'Read', tool_input: { path: 'dashboard/session-model.mjs' } });
  assert.equal(session().action, 'thinking');
  assert.equal(session().toolsInFlight, 0);
  assert.notEqual(session().timeline[session().timeline.length - 1].label, 'Thinking');

  hook({ hook_event_name: 'preToolUse', tool_name: 'Read', tool_input: { path: 'dashboard/session-model.mjs' } });
  hook({ hook_event_name: 'preToolUse', tool_name: 'Grep', tool_input: { path: 'dashboard' } });
  assert.equal(session().action, 'searching');
  assert.equal(session().toolsInFlight, 2);
  hook({ hook_event_name: 'postToolUse', tool_name: 'Read', tool_input: { path: 'dashboard/session-model.mjs' } });
  assert.equal(session().toolsInFlight, 1);
  assert.equal(session().action, 'searching');
  hook({ hook_event_name: 'postToolUse', tool_name: 'Grep', tool_input: { path: 'dashboard' } });
  assert.equal(session().action, 'thinking');
  assert.equal(session().toolsInFlight, 0);

  hook({ hook_event_name: 'preToolUse', tool_name: 'Shell', tool_input: { command: 'npm test' } });
  hook({ hook_event_name: 'postToolUseFailure', tool_name: 'Shell', tool_input: { command: 'npm test' } });
  assert.equal(session().action, 'thinking');
  assert.equal(session().runStatus, 'running');

  hook({ hook_event_name: 'preToolUse', tool_name: 'AskQuestion', tool_input: {} });
  assert.equal(session().action, 'waiting');
  assert.equal(session().runStatus, 'waiting');
  hook({ hook_event_name: 'postToolUse', tool_name: 'AskQuestion', tool_input: {} });
  assert.equal(session().runStatus, 'waiting');
  assert.equal(session().action, 'waiting');

  hook({ hook_event_name: 'afterAgentResponse' });
  assert.equal(session().action, 'replying');
  hook({ hook_event_name: 'stop', status: 'completed' });
  assert.equal(session().runStatus, 'waiting');
  assert.equal(session().action, 'waiting');
  assert.equal(session().toolsInFlight, 0);
});

test('write scope and MCP policy match the bot rules', () => {
  assert.equal(assessWorkspaceWrite('brompton-vsf/pages/index.vue', 'scout').allowed, false);
  assert.equal(assessWorkspaceWrite('.wiki/domain/find-a-store.md', 'scout').allowed, true);
  assert.equal(assessWorkspaceWrite('.scratch/work/BS-3799/brief.md', 'scout').allowed, true);
  assert.equal(assessWorkspaceWrite('.wiki/raw/notes.md', 'ship').allowed, false);
  assert.equal(assessWorkspaceWrite('AGENTS.md', 'config').allowed, true);
  assert.equal(assessWorkspaceWrite('brompton-vsf/pages/index.vue', 'ship').allowed, true);
  assert.equal(assessMcpCall({ toolName: 'executeWrite' }).decision, 'deny');
  assert.equal(assessMcpCall({ toolName: 'executeRead' }).decision, 'allow');
  assert.equal(assessMcpCall({ toolName: 'create_pull_request' }).decision, 'deny');
  assert.equal(assessMcpCall({ toolName: 'MCP:get_file_contents' }).decision, 'allow');
});

function squad() {
  const state = createLiveState();
  const hook = (payload, at) => ingestHook(state, summariseHookPayload(payload), at);
  hook({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'parent', prompt: '/technical-analysis BS-1461' }, 1_000);
  hook({ hook_event_name: 'subagentStart', conversation_id: 'parent', subagent_id: 'toolu_1', subagent_type: 'explore' }, 1_100);
  hook(
    { hook_event_name: 'preToolUse', conversation_id: 'child', parent_tool_call_id: 'toolu_1', tool_name: 'Read', tool_input: { path: 'package.json' } },
    1_200
  );
  const find = (id) => state.sessions.find((session) => session.id === id);
  return { state, hook, find };
}

test('a helper that stops with an error never turns into a waiting robot, and leaves soon after', () => {
  const { state, hook, find } = squad();
  hook({ hook_event_name: 'stop', conversation_id: 'child', status: 'error' }, 1_300);
  assert.equal(find('child').runStatus, 'error');
  hook({ hook_event_name: 'stop', conversation_id: 'child', status: 'completed' }, 1_400);
  hook({ hook_event_name: 'postToolUse', conversation_id: 'child', tool_name: 'Read', tool_input: { path: 'package.json' } }, 1_500);
  hook({ hook_event_name: 'sessionEnd', conversation_id: 'child' }, 1_600);
  assert.equal(find('child').runStatus, 'error');
  assert.doesNotMatch(find('child').message, /Waiting for you/);
  const parkedAt = find('child').parkedAt;
  sweep(state, parkedAt + PARKED_HELPER_TTL_MS - 1);
  assert.ok(find('child'));
  sweep(state, parkedAt + PARKED_HELPER_TTL_MS + 1);
  assert.equal(find('child'), undefined);
  assert.equal(find('parent').runStatus, 'running');
});

test('a helper never waits for the developer, and a helper whose parent is gone is parked', () => {
  const { state, hook, find } = squad();
  hook({ hook_event_name: 'preToolUse', conversation_id: 'child', parent_tool_call_id: 'toolu_1', tool_name: 'AskQuestion', tool_input: {} }, 1_300);
  assert.equal(find('child').runStatus, 'running');
  find('child').runStatus = 'waiting';
  state.sessions = state.sessions.filter((session) => session.id !== 'parent');
  assert.equal(sweep(state, 1_400), true);
  assert.equal(find('child').runStatus, 'done');
});

test('closing a run also removes its helpers and their subagent slots', () => {
  const { state, find } = squad();
  assert.equal(dismissSession(state, 'parent'), true);
  assert.equal(find('child'), undefined);
  assert.deepEqual(state.subagentSlots, {});
});

test('closing, stopping, or a late tool result for an unknown chat does not summon a robot', () => {
  const state = createLiveState();
  const hook = (payload, at) => ingestHook(state, summariseHookPayload(payload), at);
  hook({ hook_event_name: 'sessionEnd', conversation_id: 'gone-1' }, 1_000);
  hook({ hook_event_name: 'stop', conversation_id: 'gone-2', status: 'completed' }, 1_000);
  hook({ hook_event_name: 'postToolUse', conversation_id: 'gone-3', tool_name: 'Read' }, 1_000);
  hook({ hook_event_name: 'afterAgentResponse', conversation_id: 'gone-4' }, 1_000);
  hook({ hook_event_name: 'sessionStart', conversation_id: 'gone-5' }, 1_000);
  assert.equal(state.sessions.length, 0);
  hook({ hook_event_name: 'subagentStart', conversation_id: 'p', subagent_id: 't1', subagent_type: 'explore' }, 2_000);
  hook({ hook_event_name: 'sessionEnd', conversation_id: 'gone-6' }, 2_100);
  assert.equal(state.held.length, 0);
  sweep(state, 2_100 + SUBAGENT_HOLD_MS + 1);
  assert.equal(state.sessions.some((session) => session.id === 'gone-6'), false);
  hook({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'new-chat', prompt: 'hi' }, 30_000);
  assert.ok(state.sessions.some((session) => session.id === 'new-chat'));
});

test('a subagentStop without ids still parks the helper it can only mean', () => {
  const { state, hook, find } = squad();
  hook({ hook_event_name: 'subagentStop', conversation_id: 'parent', subagent_type: 'explore', status: 'completed' }, 1_300);
  assert.equal(find('child').runStatus, 'done');
  assert.deepEqual(state.subagentSlots, {});
  sweep(state, 1_300 + PARKED_HELPER_TTL_MS + 1);
  assert.equal(find('child'), undefined);
});

test('a prompt ticket survives reading another ticket, a path ticket lasts one prompt, and helpers inherit', () => {
  const { hook, find } = squad();
  assert.equal(find('child').ticketId, 'BS-1461');
  hook({ hook_event_name: 'preToolUse', conversation_id: 'parent', tool_name: 'Read', tool_input: { path: '.scratch/work/BS-3803/brief.md' } }, 1_300);
  hook({ hook_event_name: 'preToolUse', conversation_id: 'child', parent_tool_call_id: 'toolu_1', tool_name: 'Read', tool_input: { path: '.scratch/work/BS-3803/brief.md' } }, 1_300);
  assert.equal(find('parent').ticketId, 'BS-1461');
  assert.equal(find('child').ticketId, 'BS-1461');
  assert.match(find('parent').message, /^Scanning BS-1461: reading BS-3803\/brief\.md$/);

  hook({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'solo', prompt: 'look around' }, 2_000);
  hook({ hook_event_name: 'preToolUse', conversation_id: 'solo', tool_name: 'Read', tool_input: { path: '.scratch/work/BS-3803/brief.md' } }, 2_100);
  assert.equal(find('solo').ticketId, 'BS-3803');
  hook({ hook_event_name: 'preToolUse', conversation_id: 'solo', tool_name: 'Read', tool_input: { path: '.scratch/work/BS-3800/brief.md' } }, 2_200);
  assert.equal(find('solo').ticketId, 'BS-3803');
  hook({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'solo', prompt: 'something else' }, 2_300);
  assert.equal(find('solo').ticketId, null);
});

test('a failed tool keeps the bubble on the work and notes the error on the timeline', () => {
  const { hook, find } = squad();
  hook({ hook_event_name: 'preToolUse', conversation_id: 'parent', tool_name: 'Shell', tool_input: { command: 'git status' } }, 1_300);
  hook({ hook_event_name: 'postToolUseFailure', conversation_id: 'parent', tool_name: 'Shell', tool_input: { command: 'git status' } }, 1_400);
  const parent = find('parent');
  assert.equal(parent.message, 'Scanning BS-1461: git status');
  assert.doesNotMatch(parent.message, /failed/);
  assert.ok(parent.timeline.some((step) => step.label === 'Shell returned an error'));
  assert.equal(parent.action, 'thinking');
});

test('bubbles name a file by its last two path segments', () => {
  assert.equal(bubblePath('brompton-vsf/components/brompton/molecules/StoreFinderBTR.vue'), 'molecules/StoreFinderBTR.vue');
  assert.equal(bubblePath('C:\\work\\index.ts'), 'work/index.ts');
  assert.equal(
    detailForTool({ toolName: 'Read', filePath: 'brompton-vsf/components/brompton/molecules/StoreFinderBTR.vue' }),
    'reading molecules/StoreFinderBTR.vue'
  );
  assert.equal(detailForTool({ toolName: 'StrReplace', filePath: 'dashboard/public/styles.css' }), 'editing public/styles.css');
});

test('a lead left waiting on a question parks once nobody answers', () => {
  const state = createLiveState();
  const hook = (payload, at) => ingestHook(state, summariseHookPayload(payload), at);
  hook({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'asker', prompt: 'hi' }, 1_000);
  hook({ hook_event_name: 'preToolUse', conversation_id: 'asker', tool_name: 'AskQuestion', tool_input: {} }, 1_100);
  assert.equal(state.sessions[0].runStatus, 'waiting');
  sweep(state, 1_100 + WAITING_CURSOR_TTL_MS - 1);
  assert.equal(state.sessions[0].runStatus, 'waiting');
  sweep(state, 1_100 + WAITING_CURSOR_TTL_MS + 1);
  assert.equal(state.sessions[0].runStatus, 'done');
  assert.match(state.sessions[0].message, /No answer came back/);
  sweep(state, 1_100 + WAITING_CURSOR_TTL_MS + PARKED_CURSOR_TTL_MS + 2);
  assert.equal(state.sessions.length, 0);
});

test('Claude Code hook events and tool names drive the same session as Cursor ones', () => {
  const state = createLiveState();
  const base = { session_id: 'claude-1' };
  const prompt = summariseHookPayload({ ...base, hook_event_name: 'UserPromptSubmit', prompt: '/refine-story BS-3799 secret hunter2' });
  assert.equal(prompt.eventName, 'beforeSubmitPrompt');
  assert.equal(prompt.conversationId, 'claude-1');
  assert.equal(JSON.stringify(prompt).includes('hunter2'), false);
  ingestHook(state, prompt, 1_000);
  ingestHook(
    state,
    summariseHookPayload({ ...base, hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: 'C:/ws/.scratch/work/BS-3799/brief.md' } }),
    2_000
  );
  assert.equal(state.sessions.length, 1);
  assert.equal(state.sessions[0].activityState, 'coding');
  const shell = summariseHookPayload({ ...base, hook_event_name: 'PreToolUse', tool_name: 'PowerShell', tool_input: { command: 'yarn test' } });
  assert.equal(shell.toolName, 'Shell');
  assert.equal(shell.commandSummary, 'running tests');
  assert.equal(summariseHookPayload({ ...base, hook_event_name: 'PreToolUse', tool_name: 'mcp__atlassian__getJiraIssue' }).toolName, 'MCP:getJiraIssue');
  const sub = summariseHookPayload({ ...base, hook_event_name: 'SubagentStop', agent_type: 'codebase-navigator', agent_id: 'a1' });
  assert.equal(sub.eventName, 'subagentStop');
  assert.equal(sub.subagentType, 'codebase-navigator');
  assert.equal(sub.subagentId, 'a1');
  assert.equal(summariseHookPayload({ ...base, hook_event_name: 'Stop' }).eventName, 'stop');
});

// DASH-1 Phase 6: the Office rooms are the zones, made visible.
test('implement, review, workflow and security skills each get their own zone', async () => {
  const { SKILL_AGENT_PROFILE, WATCH_ONLY_SKILL_PROFILE, skillProfile } = await import('./session-model.mjs');
  assert.equal(SKILL_AGENT_PROFILE['implement-ticket'].zone, 'workshop');
  assert.equal(SKILL_AGENT_PROFILE['senior-review'].zone, 'review-room');
  assert.equal(SKILL_AGENT_PROFILE['evolve-workflow'].zone, 'workflow-lab');
  assert.equal(skillProfile('security-scan').zone, 'security-lab');
  assert.equal(skillProfile('ship-workspace').zone, 'workflow-lab');
  assert.equal(skillProfile('nope'), null);
  // IDE-only skills are recognised but never become bot-launchable.
  for (const id of Object.keys(WATCH_ONLY_SKILL_PROFILE)) assert.equal(SKILL_AGENT_PROFILE[id], undefined, id);
  const zones = new Set([...Object.values(SKILL_AGENT_PROFILE), ...Object.values(WATCH_ONLY_SKILL_PROFILE)].map((p) => p.zone));
  assert.equal(zones.has('test-arena'), false);
});

test('a watch-only skill in an IDE prompt sets the zone and role', () => {
  const state = createLiveState();
  ingestHook(state, summariseHookPayload({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'c-sec', prompt: '/security-scan brompton-vsf' }), 1_000);
  assert.equal(state.sessions[0].skillId, 'security-scan');
  assert.equal(state.sessions[0].zone, 'security-lab');
  assert.equal(state.sessions[0].role, 'codebase-navigator');
});

test('the current file path is public while a tool runs and clears on the next prompt', () => {
  const state = createLiveState();
  ingestHook(state, summariseHookPayload({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'c-p', prompt: '/refine-story BS-3800' }), 1_000);
  ingestHook(state, summariseHookPayload({ hook_event_name: 'preToolUse', conversation_id: 'c-p', tool_name: 'Read', tool_input: { file_path: 'C:/ws/.wiki/INDEX.md' } }), 2_000);
  assert.equal(projectAgents(state).find((a) => a.id === state.sessions[0].id).filePath, '.wiki/INDEX.md');
  ingestHook(state, summariseHookPayload({ hook_event_name: 'preToolUse', conversation_id: 'c-p', tool_name: 'Bash', tool_input: { command: 'git status' } }), 3_000);
  assert.equal(state.sessions[0].filePath, '');
  ingestHook(state, summariseHookPayload({ hook_event_name: 'preToolUse', conversation_id: 'c-p', tool_name: 'Read', tool_input: { file_path: 'C:/ws/.wiki/LOG.md' } }), 4_000);
  ingestHook(state, summariseHookPayload({ hook_event_name: 'beforeSubmitPrompt', conversation_id: 'c-p', prompt: 'thanks' }), 5_000);
  assert.equal(state.sessions[0].filePath, '');
});

test('a review or implement manifest stage lands in its own room', () => {
  assert.equal(activityFromRelativePath('.scratch/work/BS-1/manifest.json', 'IN_REVIEW').zone, 'review-room');
  assert.equal(activityFromRelativePath('.scratch/work/BS-1/manifest.json', 'READY_TO_IMPLEMENT').zone, 'workshop');
  assert.equal(activityFromRelativePath('.scratch/work/BS-1/pr-and-qa-handover.md').zone, 'review-room');
});

test('a saved test-arena session restores into the Workshop or Review Room', () => {
  const saved = { version: 2, sessions: [
    { id: 'b1', source: 'bot', runStatus: 'done', zone: 'test-arena', activityState: 'reviewing' },
    { id: 'b2', source: 'bot', runStatus: 'done', zone: 'test-arena', activityState: 'coding' },
  ] };
  const state = hydrateState(saved, 10_000);
  assert.deepEqual(state.sessions.map((s) => s.zone), ['review-room', 'workshop']);
});
