// DASH-5 Phase 4: the helper link, auto-open, and show_panel.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { applyChatSubagent, linkChatEvent, createLiveState, hydrateState, ingestHook, projectAgents, serializeState, MAX_SESSIONS } from './session-model.mjs';
import { createChatService, profileAutoAllow, CHAT_PROFILES } from './chat-service.mjs';
import { handleChatApi } from './chat-routes.mjs';
import { SHOW_PANEL_TOOL, PANEL_LIMIT, TITLE_LIMIT, checkPanel, createPanelStore, isPanelId } from './office-panels.mjs';
import { engineFromSdk } from './chat-engine.mjs';
import {
  applyEvent, createTranscript, crewList, dockRows, liveStep, autoOpenIds, foldIds, DOCK_OPEN_MAX, FOLD_MS,
} from './public/office/chat-model.js';
import { parseKnowledgeLayout, openDecision, withClosed, withOpen, svgDataUrl, clampKnowledgeRect } from './public/office/knowledge-panels.js';

const T0 = 1_700_000_000_000;
const SID = 'sess-lead-1';

/** A state with one live panel-chat lead, made by the lead's own hook as it is in a real chat. */
function leadState(extra = {}) {
  const state = createLiveState();
  ingestHook(state, { eventName: 'beforeSubmitPrompt', conversationId: SID, ticketId: 'BS-3800', skillId: 'teach-me', ...extra }, T0);
  return state;
}
const started = (over = {}) => ({ leadId: SID, taskId: 'task-1', toolUseId: 'tu-1', phase: 'started', subagentType: 'colleague-teacher', description: 'Explain the flow', taskType: 'local_agent', ...over });
const helpers = (state) => state.sessions.filter((s) => s.parentId);

// ---------- helper link (session-model) ----------

test('a started helper becomes a child session with its parent id, subagent type and running state', () => {
  const state = leadState();
  assert.equal(applyChatSubagent(state, started(), T0 + 1), true);
  const [helper] = helpers(state);
  assert.equal(helper.parentId, SID);
  assert.equal(helper.subagentType, 'colleague-teacher');
  assert.equal(helper.runStatus, 'running');
  assert.equal(helper.id, 'helper-task-1');
  assert.equal(helper.ticketId, 'BS-3800');
  assert.equal(helper.ticketSource, 'parent');
  assert.equal(helper.message, 'Explain the flow');
  assert.match(helper.name, /helper$/);
  assert.equal(helper.zone, state.sessions[0].zone);
});

test('/api/agents lists the helper with its parent id and type, then its end state', () => {
  const state = leadState();
  applyChatSubagent(state, started(), T0 + 1);
  applyChatSubagent(state, started({ taskId: 'task-2', toolUseId: 'tu-2', subagentType: 'codebase-navigator' }), T0 + 2);
  const rows = projectAgents(state).filter((a) => a.parentId);
  assert.deepEqual(rows.map((r) => [r.parentId, r.subagentType, r.runStatus]), [[SID, 'colleague-teacher', 'running'], [SID, 'codebase-navigator', 'running']]);
  applyChatSubagent(state, { leadId: SID, taskId: 'task-1', phase: 'notification', status: 'completed' }, T0 + 3);
  assert.equal(projectAgents(state).find((a) => a.id === 'helper-task-1').runStatus, 'done');
  assert.equal(projectAgents(state).find((a) => a.id === 'helper-task-2').runStatus, 'running');
});

test('a helper ends done, error or stopped by the SDK status, and the first end wins', () => {
  for (const [status, run] of [['completed', 'done'], ['failed', 'error'], ['killed', 'stopped'], ['stopped', 'stopped']]) {
    const state = leadState();
    applyChatSubagent(state, started(), T0 + 1);
    assert.equal(applyChatSubagent(state, { leadId: SID, taskId: 'task-1', phase: 'notification', status }, T0 + 2), true);
    assert.equal(helpers(state)[0].runStatus, run, status);
    assert.ok(helpers(state)[0].parkedAt);
    assert.equal(applyChatSubagent(state, { leadId: SID, taskId: 'task-1', phase: 'notification', status: 'failed' }, T0 + 3), false, 'a later event changes nothing');
    assert.equal(helpers(state)[0].runStatus, run);
  }
});

test('task_updated ends a helper too, and a status that is not an end changes nothing', () => {
  const state = leadState();
  applyChatSubagent(state, started(), T0 + 1);
  assert.equal(applyChatSubagent(state, { leadId: SID, taskId: 'task-1', phase: 'updated', status: 'running' }, T0 + 2), false);
  assert.equal(helpers(state)[0].runStatus, 'running');
  assert.equal(applyChatSubagent(state, { leadId: SID, taskId: 'task-1', phase: 'updated', status: 'completed' }, T0 + 3), true);
  assert.equal(helpers(state)[0].runStatus, 'done');
});

test('only a notification or update ends a helper: progress or a start carrying a status does not', () => {
  const state = leadState();
  applyChatSubagent(state, started(), T0 + 1);
  assert.equal(applyChatSubagent(state, { leadId: SID, taskId: 'task-1', phase: 'progress', status: 'completed', lastToolName: 'Read' }, T0 + 2), true);
  assert.equal(helpers(state)[0].runStatus, 'running');
  assert.equal(helpers(state)[0].parkedAt, null);
  assert.equal(applyChatSubagent(state, { leadId: SID, taskId: 'task-1', phase: 'started', status: 'completed' }, T0 + 3), false);
  assert.equal(helpers(state)[0].runStatus, 'running');
});

test('the bridge remembers a chat lead from its init event and links only that chat subagent events', () => {
  const state = leadState();
  const leads = new Map();
  assert.equal(linkChatEvent(state, leads, { type: 'subagent', chatId: 'chat-1', phase: 'started', toolUseId: 'tu', taskId: 'k', taskType: 'local_agent' }, T0), false, 'lead not known yet');
  assert.equal(linkChatEvent(state, leads, { type: 'init', chatId: 'chat-1', sessionId: SID }, T0), false, 'init changes no state');
  assert.equal(leads.get('chat-1'), SID);
  assert.equal(linkChatEvent(state, leads, { type: 'text-delta', chatId: 'chat-1' }, T0), false);
  assert.equal(linkChatEvent(state, leads, { type: 'subagent', chatId: 'chat-2', phase: 'started', toolUseId: 'tu', taskId: 'k', taskType: 'local_agent' }, T0), false, 'another chat');
  assert.equal(linkChatEvent(state, leads, { type: 'subagent', chatId: 'chat-1', phase: 'started', toolUseId: 'tu', taskId: 'k', taskType: 'local_agent', subagentType: 'Explore' }, T0 + 1), true);
  assert.equal(helpers(state)[0].parentId, SID);
  assert.equal(linkChatEvent(state, leads, { type: 'init', sessionId: 'x' }, T0), false, 'no chat id');
  assert.equal(linkChatEvent(state, leads, null, T0), false);
  linkChatEvent(state, leads, { type: 'init', chatId: 'chat-3' }, T0);
  assert.equal(leads.has('chat-3'), false, 'an init without a session id remembers nothing');
});

test('progress sets the helper action and keeps the SDK summary as its line', () => {
  const state = leadState();
  applyChatSubagent(state, started(), T0 + 1);
  assert.equal(applyChatSubagent(state, { leadId: SID, taskId: 'task-1', phase: 'progress', lastToolName: 'Read', summary: 'Reading the store finder' }, T0 + 2), true);
  const helper = helpers(state)[0];
  assert.equal(helper.action, 'reading');
  assert.equal(helper.message, 'Reading the store finder');
  applyChatSubagent(state, { leadId: SID, taskId: 'task-1', phase: 'progress', lastToolName: 'Grep' }, T0 + 3);
  assert.equal(helpers(state)[0].action, 'searching');
  assert.equal(helpers(state)[0].message, 'Reading the store finder', 'no summary keeps the last one');
});

test('the link refuses what is not a helper of a live lead', () => {
  const state = leadState();
  assert.equal(applyChatSubagent(state, started({ leadId: 'nobody' }), T0), false, 'unknown lead');
  assert.equal(applyChatSubagent(state, started({ taskId: '', toolUseId: '' }), T0), false, 'no id');
  assert.equal(applyChatSubagent(state, started({ leadId: '' }), T0), false, 'no lead id');
  assert.equal(applyChatSubagent(state, started({ parentToolUseId: 'tu-x' }), T0), false, 'a helper of a helper');
  assert.equal(applyChatSubagent(state, started({ taskType: 'local_bash' }), T0), false, 'a background shell');
  assert.equal(applyChatSubagent(state, { leadId: SID, taskId: 'task-9', phase: 'progress', lastToolName: 'Read' }, T0), false, 'progress for a helper never started');
  assert.equal(applyChatSubagent(state, { leadId: SID, taskId: 'task-9', phase: 'notification', status: 'completed' }, T0), false);
  assert.equal(helpers(state).length, 0);
  assert.equal(applyChatSubagent(null === state ? null : state, null, T0), false);
});

test('a second started event for the same task adds no second helper, and a helper cannot lead', () => {
  const state = leadState();
  applyChatSubagent(state, started(), T0 + 1);
  assert.equal(applyChatSubagent(state, started(), T0 + 2), false);
  assert.equal(helpers(state).length, 1);
  assert.equal(applyChatSubagent(state, started({ leadId: 'helper-task-1', taskId: 'task-3' }), T0 + 3), false, 'a helper is never a parent');
});

test('the lead is found by its session id or its chat id, and an unsafe task id is cleaned', () => {
  const state = leadState();
  state.sessions[0].chatId = 'chat-abc123';
  assert.equal(applyChatSubagent(state, started({ leadId: 'chat-abc123', taskId: 'a/../b c' }), T0), true);
  assert.equal(helpers(state)[0].id, 'helper-abc');
});

test('a helper takes the lead ticket and zone, and a blocked lead does not make it blocked', () => {
  const state = leadState();
  state.sessions[0].activityState = 'blocked';
  applyChatSubagent(state, started(), T0);
  assert.equal(helpers(state)[0].activityState, 'scanning');
  const calm = leadState();
  calm.sessions[0].activityState = 'reviewing';
  applyChatSubagent(calm, started(), T0);
  assert.equal(helpers(calm)[0].activityState, 'reviewing');
});

test('a full office makes no room for a helper', () => {
  const state = createLiveState();
  for (let i = 0; i < MAX_SESSIONS; i += 1) ingestHook(state, { eventName: 'beforeSubmitPrompt', conversationId: `s${i}` }, T0 + i);
  assert.equal(applyChatSubagent(state, started({ leadId: 's0' }), T0 + 50), false);
});

test('a bot-owned lead keeps its own behaviour: hooks of an aliased chat still create no child', () => {
  const state = createLiveState();
  state.aliases['chat-1'] = 'agent-run-1';
  assert.equal(ingestHook(state, { eventName: 'subagentStart', conversationId: 'chat-1', subagentId: 'x', subagentType: 'Explore' }, T0), true);
  assert.equal(state.sessions.length, 0);
});

test('the zone is named general, and a saved idle-lounge session loads as general', () => {
  const state = leadState();
  assert.equal(state.fallback, null);
  const saved = serializeState(state);
  saved.sessions[0].zone = 'idle-lounge';
  saved.sessions[0].runStatus = 'done';
  saved.sessions[0].parkedAt = T0;
  assert.equal(hydrateState(saved, T0 + 5).sessions[0].zone, 'general');
  const live = serializeState(state);
  assert.equal(hydrateState(live, T0 + 5).sessions[0].zone, 'general', 'a restart parks a live robot in the General room');
  const idle = projectAgents(createLiveState())[0];
  assert.equal(idle.zone, 'general');
});

test('the server and runner name no idle-lounge zone', () => {
  for (const f of ['server.mjs', 'agent-runner.mjs', 'session-model.mjs']) {
    const text = fs.readFileSync(new URL(`./${f}`, import.meta.url), 'utf8').replace(/'idle-lounge'\) return \{ \.\.\.session, zone: 'general' \}[^\n]*/, '');
    assert.ok(!/idle-lounge/.test(text.replace(/\/\/[^\n]*idle-lounge[^\n]*/g, '')), f);
  }
});

// ---------- auto-open (chat-model) ----------

function crewOf(...specs) {
  let t = createTranscript();
  for (const [id, status = 'working'] of specs) {
    t = applyEvent(t, { type: 'subagent', phase: 'started', toolUseId: id, taskId: `task-${id}`, subagentType: 'Explore', description: id, taskType: 'local_agent' });
    if (status !== 'working') t = applyEvent(t, { type: 'subagent', phase: 'notification', toolUseId: id, taskId: `task-${id}`, status: status === 'done' ? 'completed' : 'failed', report: 'r' });
  }
  return t;
}

test('auto-open offers working helpers in start order, two at most, once each', () => {
  const t = crewOf(['a'], ['b'], ['c']);
  assert.equal(DOCK_OPEN_MAX, 2);
  assert.deepEqual(autoOpenIds(t, {}), ['a', 'b']);
  assert.deepEqual(autoOpenIds(t, { open: ['a'] }), ['b']);
  assert.deepEqual(autoOpenIds(t, { open: ['a', 'b'] }), []);
  assert.deepEqual(autoOpenIds(t, { seen: ['a'], open: [] }), ['b', 'c']);
  assert.deepEqual(autoOpenIds(t, { auto: false }), [], 'the tray switch is off');
  assert.deepEqual(autoOpenIds(crewOf(['a', 'done'], ['b', 'error']), {}), [], 'a finished helper does not open');
  assert.deepEqual(autoOpenIds(t, { open: ['c'], max: 3 }), ['a', 'b']);
});

test('a helper held back by the limit opens when a place frees up', () => {
  const t = crewOf(['a'], ['b'], ['c']);
  const first = autoOpenIds(t, {});
  assert.deepEqual(autoOpenIds(t, { open: [], seen: first.concat([]) , }), ['c']);
  assert.deepEqual(autoOpenIds(t, { open: ['b'], seen: ['a', 'b'] }), ['c']);
});

test('a helper folds 5 s after it finished, unless it was not opened by itself, is pinned, or still works', () => {
  assert.equal(FOLD_MS, 5000);
  const base = { open: ['a'], autoIds: ['a'], pinned: [], finishedAt: { a: 1000 }, now: 6000 };
  assert.deepEqual(foldIds(base), ['a']);
  assert.deepEqual(foldIds({ ...base, now: 5999 }), [], 'not yet');
  assert.deepEqual(foldIds({ ...base, pinned: ['a'] }), [], 'pinned');
  assert.deepEqual(foldIds({ ...base, autoIds: [] }), [], 'opened by hand');
  assert.deepEqual(foldIds({ ...base, finishedAt: {} }), [], 'not finished');
  assert.deepEqual(foldIds({ ...base, working: ['a'] }), [], 'working');
  assert.deepEqual(foldIds({ ...base, open: [] }), [], 'not open');
});

test('the helper header shows the live step until the summary arrives', () => {
  let t = crewOf(['a']);
  assert.equal(crewList(t)[0].now, 'Starting');
  t = applyEvent(t, { type: 'tool-use', toolUseId: 'r1', name: 'Read', input: { file_path: 'C:\\ws\\dashboard\\chat-service.mjs' }, parentToolUseId: 'a' });
  assert.equal(crewList(t)[0].now, 'Reading chat-service.mjs');
  t = applyEvent(t, { type: 'tool-use', toolUseId: 'g1', name: 'Grep', input: { pattern: 'foo' }, parentToolUseId: 'a' });
  assert.equal(crewList(t)[0].now, 'Searching foo');
  t = applyEvent(t, { type: 'subagent', phase: 'progress', toolUseId: 'a', summary: 'Mapping the callers', lastToolName: 'Grep' });
  assert.equal(crewList(t)[0].now, 'Mapping the callers', 'the SDK summary replaces the live step');
});

test('liveStep names the latest tool call and is empty before one', () => {
  assert.equal(liveStep([]), '');
  assert.equal(liveStep([{ kind: 'text' }]), '');
  assert.equal(liveStep([{ kind: 'tool', name: 'Edit', input: { file_path: 'a/b/c.js' } }]), 'Editing c.js');
  assert.equal(liveStep([{ kind: 'tool', name: 'Bash', input: { command: 'git status\nmore' } }]), 'Running git status');
  assert.equal(liveStep([{ kind: 'tool', name: 'Read', input: { file_path: 'x.md' } }, { kind: 'text' }]), 'Reading x.md');
  assert.equal(liveStep([{ kind: 'tool', name: 'Mystery', input: {} }]), 'Using Mystery');
  assert.equal(liveStep([{ kind: 'tool', name: 'Grep', input: { pattern: 'x'.repeat(200) } }]), `Searching ${'x'.repeat(60)}`);
  assert.equal(liveStep([{ kind: 'tool', name: 'Read', input: { file_path: 'x.md' } }, { kind: 'tool', name: 'Write', input: { file_path: 'y.md' } }]), 'Writing y.md');
});

test('dockRows keeps every open helper in view when given a list', () => {
  const t = crewOf(['a'], ['b'], ['c'], ['d'], ['e', 'done'], ['f', 'done']);
  const rows = dockRows(t, { open: ['f', 'e'] }).rows.map((r) => r.id);
  assert.ok(rows.includes('e') && rows.includes('f'));
  assert.ok(dockRows(t, { open: 'f' }).rows.some((r) => r.id === 'f'));
});

test('a panel event adds the panel to the transcript once', () => {
  let t = createTranscript();
  const panel = { id: 'p-1700000000000-abc123', title: 'Flow', kind: 'mermaid', content: 'graph TD;A-->B' };
  t = applyEvent(t, { type: 'panel', panel });
  t = applyEvent(t, { type: 'panel', panel });
  assert.equal(t.panels.length, 1);
  assert.equal(applyEvent(t, { type: 'panel', panel: {} }), t);
});

// ---------- knowledge panel data ----------

test('checkPanel accepts markdown, mermaid and code, and says what is wrong otherwise', () => {
  assert.deepEqual(checkPanel({ title: ' Flow ', kind: 'mermaid', content: 'graph TD;A-->B' }).panel, { title: 'Flow', kind: 'mermaid', content: 'graph TD;A-->B', language: '' });
  assert.equal(checkPanel({ title: 't', kind: 'code', content: 'x', language: 'ts' }).panel.language, 'ts');
  assert.equal(checkPanel({ title: 't', kind: 'markdown', content: 'x', language: 'ts' }).panel.language, '', 'language is for code only');
  assert.equal(checkPanel({ title: 't', kind: 'code', content: 'x', language: '<b>' }).panel.language, '');
  for (const bad of [null, {}, { title: '', kind: 'markdown', content: 'x' }, { title: 't', kind: 'html', content: '<b>' }, { title: 't', kind: 'script', content: 'x' }, { title: 't', kind: 'markdown', content: '   ' }, { title: 't', kind: 'markdown', content: 5 }]) {
    assert.ok(checkPanel(bad).error, JSON.stringify(bad));
  }
  assert.ok(checkPanel({ title: 'x'.repeat(TITLE_LIMIT + 1), kind: 'markdown', content: 'x' }).error);
  assert.ok(checkPanel({ title: 'x'.repeat(TITLE_LIMIT), kind: 'markdown', content: 'x' }).panel);
  assert.ok(checkPanel({ title: 't', kind: 'markdown', content: 'x'.repeat(PANEL_LIMIT + 1) }).error);
  assert.ok(checkPanel({ title: 't', kind: 'markdown', content: 'x'.repeat(PANEL_LIMIT) }).panel);
});

function tmpStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-panels-'));
  let n = 0;
  return { dir, store: createPanelStore({ dir: path.join(dir, 'panels'), now: () => T0 + n * 1000, rand: () => (++n).toString(16).padStart(6, '0') }) };
}

test('the panel store saves, reads and lists newest first, and refuses an id that is not one of its own', () => {
  const { dir, store } = tmpStore();
  const a = store.save({ chatId: 'chat-1', sessionId: 's1', panel: checkPanel({ title: 'One', kind: 'markdown', content: 'a' }).panel });
  const b = store.save({ chatId: 'chat-1', sessionId: 's1', panel: checkPanel({ title: 'Two', kind: 'code', content: 'b', language: 'js' }).panel });
  assert.ok(isPanelId(a.id));
  const twin = createPanelStore({ dir: path.join(dir, 'twin'), now: () => T0, rand: () => 'aaaaaa' });
  twin.save({ panel: checkPanel({ title: 'x', kind: 'markdown', content: 'x' }).panel });
  assert.throws(() => twin.save({ panel: checkPanel({ title: 'y', kind: 'markdown', content: 'y' }).panel }), /EEXIST/, 'a saved panel is never overwritten');
  assert.equal(store.get(a.id).content, 'a');
  assert.equal(store.get(b.id).language, 'js');
  assert.deepEqual(store.list().map((p) => p.title), ['Two', 'One']);
  assert.equal(store.list({ limit: 1 }).length, 1);
  assert.ok(!('content' in store.list()[0]), 'a listing carries no content');
  for (const bad of ['../x', '..\\x', 'p-1', a.id + '/..', '', null, 'p-1700000000000-ZZZZZZ']) assert.equal(store.get(bad), null, String(bad));
  assert.equal(isPanelId(a.id), true);
  assert.equal(isPanelId('p-1700000000000-abc12'), false);
  fs.writeFileSync(path.join(dir, 'panels', 'p-1700000009999-abcdef.json'), '{not json');
  assert.equal(store.get('p-1700000009999-abcdef'), null, 'a damaged file reads as missing');
  assert.equal(store.list().length, 2);
  assert.equal(createPanelStore({ dir: path.join(dir, 'none') }).list().length, 0, 'no folder yet');
});

test('a saved file that holds HTML-like kinds is not served', () => {
  const { dir, store } = tmpStore();
  fs.mkdirSync(path.join(dir, 'panels'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'panels', 'p-1700000000001-aaaaaa.json'), JSON.stringify({ id: 'p-1700000000001-aaaaaa', title: 't', kind: 'html', content: '<script>1</script>' }));
  assert.equal(store.get('p-1700000000001-aaaaaa'), null);
  fs.writeFileSync(path.join(dir, 'panels', 'p-1700000000002-bbbbbb.json'), JSON.stringify({ id: 'p-1700000000002-cccccc', title: 't', kind: 'markdown', content: 'x' }));
  assert.equal(store.get('p-1700000000002-bbbbbb'), null, 'an id that does not match its file name');
});

// ---------- show_panel in the chat service ----------

function fakeEngine(withTool = true) {
  const opened = [];
  const servers = [];
  return {
    opened, servers,
    unavailable: () => null,
    open({ options, canUseTool, onMessage, onEnd }) {
      const h = { options, canUseTool, onMessage, onEnd, sent: [], send(t) { h.sent.push(t); }, close() {} };
      opened.push(h);
      return h;
    },
    ...(withTool ? { showPanelServer: (handler) => { const s = { name: 'office', handler }; servers.push(s); return s; } } : {}),
    listSessions: async () => [], readSession: async () => [],
  };
}

function service(over = {}) {
  const engine = over.engine || fakeEngine();
  const events = [];
  const { dir, store } = tmpStore();
  const svc = createChatService({ engine, workspaceRoot: 'C:\\ws', gitBash: 'C:\\Git\\bin\\bash.exe', platform: 'win32', baseEnv: { PATH: 'x' }, panels: store, ...over });
  svc.subscribe((e) => events.push(e));
  return { svc, engine, events, store, dir };
}

test('every panel chat is given the office show_panel server, and its handler saves and announces a panel', () => {
  const { svc, engine, events, store } = service();
  const { chat } = svc.start({ prompt: 'hi' });
  assert.equal(engine.servers.length, 1);
  assert.equal(engine.opened[0].options.mcpServers.office, engine.servers[0]);
  engine.opened[0].onMessage({ type: 'system', subtype: 'init', session_id: 'sess-9' });
  const out = engine.servers[0].handler({ title: 'Flow', kind: 'mermaid', content: 'graph TD;A-->B' });
  assert.equal(out.ok, true);
  assert.match(out.text, /Flow/);
  const ev = events.find((e) => e.type === 'panel');
  assert.equal(ev.chatId, chat.id);
  assert.equal(ev.panel.kind, 'mermaid');
  assert.equal(ev.panel.sessionId, 'sess-9');
  assert.equal(store.get(ev.panel.id).content, 'graph TD;A-->B');
});

test('show_panel refuses HTML, an empty panel and a save that fails, and announces nothing', () => {
  const { svc, engine, events } = service({ panels: { save() { throw new Error('disk'); } } });
  svc.start({ prompt: 'hi' });
  const handler = engine.servers[0].handler;
  const bad = handler({ title: 'x', kind: 'html', content: '<b>' });
  assert.equal(bad.ok, false);
  assert.doesNotMatch(bad.text, /could not be saved/, 'refused before any save');
  assert.equal(handler({ title: '', kind: 'markdown', content: 'x' }).ok, false);
  const lost = handler({ title: 'x', kind: 'markdown', content: 'x' });
  assert.equal(lost.ok, false);
  assert.match(lost.text, /could not be saved/);
  assert.ok(!events.some((e) => e.type === 'panel'));
});

test('without a panel store, or an engine without the tool, no server is offered', () => {
  const none = service({ panels: null });
  none.svc.start({ prompt: 'hi' });
  assert.equal(none.engine.opened[0].options.mcpServers, undefined);
  const noTool = service({ engine: fakeEngine(false) });
  noTool.svc.start({ prompt: 'hi' });
  assert.equal(noTool.engine.opened[0].options.mcpServers, undefined);
  const nullServer = service({ engine: { ...fakeEngine(), showPanelServer: () => null } });
  nullServer.svc.start({ prompt: 'hi' });
  assert.equal(nullServer.engine.opened[0].options.mcpServers, undefined);
});

test('show_panel needs no approval in any profile, and a look-alike tool name still asks', () => {
  for (const profile of Object.values(CHAT_PROFILES)) {
    assert.match(profileAutoAllow(profile, SHOW_PANEL_TOOL, {}, {}, { root: 'C:\\ws', permissionMode: 'default' }) || '', /text panel/, profile.id);
  }
  assert.equal(profileAutoAllow(CHAT_PROFILES.default, 'mcp__office__other', {}, {}, { root: 'C:\\ws', permissionMode: 'default' }), null);
  assert.equal(profileAutoAllow(CHAT_PROFILES.default, SHOW_PANEL_TOOL, {}, {}, { root: 'C:\\ws', permissionMode: 'plan' }), null);
});

test('the engine builds the show_panel tool from the SDK, with a schema for title, kind, content and language', async () => {
  const seen = {};
  const chain = (name) => ({ describe: () => chain(name), optional: () => chain(`${name}?`), name });
  const z = { string: () => ({ max: () => chain('string') }), enum: (v) => ({ describe: () => chain(`enum:${v.join('|')}`) }) };
  const sdk = {
    tool: (name, help, shape, fn) => { Object.assign(seen, { name, help, shape, fn }); return { name }; },
    createSdkMcpServer: (o) => ({ ...o, built: true }),
  };
  assert.equal(engineFromSdk(sdk).showPanelServer(() => ({ ok: true, text: '' })), null, 'no zod, no tool');
  assert.equal(engineFromSdk({ createSdkMcpServer: sdk.createSdkMcpServer }, { z }).showPanelServer(() => ({})), null);
  assert.equal(engineFromSdk({ tool: sdk.tool }, { z }).showPanelServer(() => ({})), null);
  const server = engineFromSdk(sdk, { z }).showPanelServer((args) => ({ ok: args.title === 'ok', text: 'said' }));
  assert.equal(server.name, 'office');
  assert.equal(seen.name, 'show_panel');
  assert.deepEqual(Object.keys(seen.shape), ['title', 'kind', 'content', 'language']);
  assert.equal(seen.shape.kind.name, 'enum:markdown|mermaid|code');
  assert.match(seen.help, /never as HTML or script/);
  assert.deepEqual(await seen.fn({ title: 'ok' }), { content: [{ type: 'text', text: 'said' }], isError: false });
  assert.equal((await seen.fn({ title: 'no' })).isError, true);
});

test('the panel routes list and read saved panels, and refuse anything else', async () => {
  const { store } = tmpStore();
  const rec = store.save({ panel: checkPanel({ title: 'One', kind: 'markdown', content: 'a' }).panel });
  const call = async (pathname, panels = store) => {
    let sent = null;
    const handled = await handleChatApi({ method: 'GET' }, {}, { service: {}, url: { pathname, searchParams: new URLSearchParams() }, sendJson: (res, status, body) => { sent = { status, body }; }, readJsonBody: async () => ({}), panels });
    return { handled, sent };
  };
  assert.deepEqual((await call('/api/chats/panels')).sent.body.panels.map((p) => p.id), [rec.id]);
  assert.equal((await call(`/api/chats/panels/${rec.id}`)).sent.body.panel.content, 'a');
  assert.equal((await call('/api/chats/panels/..%2Fx')).sent.status, 404);
  const anything = { get: (id) => ({ id, title: 't', kind: 'markdown', content: 'leak' }), list: () => [] };
  assert.equal((await call('/api/chats/panels/..%2Fsecret', anything)).sent.status, 404, 'the route checks the id before the store');
  assert.equal((await call('/api/chats/panels/p-1700000000000-abcdef')).sent.status, 404);
  assert.equal((await call(`/api/chats/panels/${rec.id}`, null)).sent.status, 404);
  assert.deepEqual((await call('/api/chats/panels', null)).sent.body.panels, []);
});

test('the dashboard ignores the saved panels folder and loads Mermaid from a pinned vendored copy', () => {
  const root = new URL('../', import.meta.url);
  assert.match(fs.readFileSync(new URL('.gitignore', root), 'utf8'), /^\/\.scratch\/office-panels\/\r?$/m);
  const src = fs.readFileSync(new URL('./public/office/knowledge-panels.js', import.meta.url), 'utf8');
  const file = /MERMAID_SRC = '\/vendor\/(mermaid-\d+\.\d+\.\d+\.min\.js)'/.exec(src)?.[1];
  assert.ok(file, 'the source names a version');
  assert.ok(fs.existsSync(new URL(`./public/vendor/${file}`, import.meta.url)));
  assert.ok(fs.existsSync(new URL('./public/vendor/mermaid-LICENSE.txt', import.meta.url)));
  assert.match(src, /securityLevel: 'strict'/);
  assert.match(src, /htmlLabels: false/);
  assert.ok(!/innerHTML\s*=\s*(svg|panel\.content)/.test(src), 'diagram and content never go in as HTML');
});

// ---------- knowledge panel layout ----------

test('the saved layout reads back, and anything that is not a layout reads as empty', () => {
  const empty = { v: 1, open: {}, closed: [] };
  for (const bad of [null, '', 'x', '{}', '{"v":2}', { v: 1 }, '{"v":1,"open":[],"closed":{}}']) assert.deepEqual(parseKnowledgeLayout(bad), empty, String(bad));
  assert.deepEqual(parseKnowledgeLayout({ v: 2, open: { a: { x: 1, y: 2, w: 300, h: 200 } }, closed: ['z'] }), empty, 'a layout of another version');
  assert.equal(parseKnowledgeLayout({ v: 1, open: {}, closed: Array.from({ length: 150 }, (_, i) => `p${i}`) }).closed.length, 100);
  const ok = parseKnowledgeLayout(JSON.stringify({ v: 1, open: { a: { x: 1, y: 2, w: 300, h: 200 }, b: { x: 'no' } }, closed: ['c', 4] }));
  assert.deepEqual(ok, { v: 1, open: { a: { x: 1, y: 2, w: 300, h: 200 } }, closed: ['c', '4'] });
});

test('a panel opens unless the developer closed it, at its saved place or a cascading default', () => {
  const layout = parseKnowledgeLayout(JSON.stringify({ v: 1, open: { a: { x: 50, y: 60, w: 400, h: 300 } }, closed: ['b'] }));
  assert.deepEqual(openDecision(layout, 'a'), { open: true, rect: { x: 50, y: 60, w: 400, h: 300 } });
  assert.deepEqual(openDecision(layout, 'b'), { open: false });
  const d0 = openDecision(layout, 'c', 0).rect;
  const d1 = openDecision(layout, 'd', 1).rect;
  assert.equal(d1.x - d0.x, 28);
  assert.equal(d1.y - d0.y, 28);
  assert.deepEqual(clampKnowledgeRect({ x: 5000, y: 5000, w: 9999, h: 10 }, { w: 1000, h: 700 }), { x: 920, y: 656, w: 984, h: 200 });
  assert.deepEqual(clampKnowledgeRect({ x: -50, y: -9, w: 10, h: 9999 }, { w: 1000, h: 700 }), { x: 0, y: 0, w: 320, h: 684 });
});

test('closing and opening move a panel between the lists, and the closed list is capped', () => {
  let l = withOpen({ v: 1, open: {}, closed: ['a'] }, 'a', { x: 1, y: 2, w: 3, h: 4, extra: 9 });
  assert.deepEqual(l, { v: 1, open: { a: { x: 1, y: 2, w: 3, h: 4 } }, closed: [] });
  l = withClosed(l, 'a');
  assert.deepEqual(l, { v: 1, open: {}, closed: ['a'] });
  l = withClosed(l, 'a');
  assert.deepEqual(l.closed, ['a']);
  for (let i = 0; i < 120; i += 1) l = withClosed(l, `p${i}`);
  assert.equal(l.closed.length, 100);
  assert.equal(l.closed.at(-1), 'p119');
});

test('a diagram is shown through an image source, so no script in it can run', () => {
  const url = svgDataUrl('<svg><script>alert(1)</script></svg>');
  assert.ok(url.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.ok(!url.includes('<'));
  assert.equal(decodeURIComponent(url.split(',')[1]), '<svg><script>alert(1)</script></svg>');
});
