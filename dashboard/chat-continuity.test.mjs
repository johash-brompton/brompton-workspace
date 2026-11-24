// DASH-5 Phase 3: chats keep their state. A past session comes back from the SDK's files on disk with its
// helper tabs, the open panels come back where they were, and History shows today's approval prompts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createChatService, historyEvents, historyWithHelpers, subagentEvents } from './chat-service.mjs';
import { engineFromSdk, loadSdkEngine } from './chat-engine.mjs';
import {
  createPanels, openPanel, closePanel, movePanel, serializePanels, restorePanels,
  createTranscript, applyEvent, crewList, dockRows, helperSteps, withEarlierHelpers, promptsLine,
} from './public/office/chat-model.js';

const SESSION = '924e1c85-1111-2222-3333-444455556666';
const BASH = 'C:\\Git\\bin\\bash.exe';
const VP = { w: 1400, h: 900 };

// ---------- A past session's messages, as the SDK returns them ----------

const AGENT_CALL = { type: 'tool_use', id: 'toolu_A', name: 'Agent', input: { subagent_type: 'codebase-navigator', description: 'Find the store finder', prompt: 'Find where the store finder filters shops.' } };
const mainMessages = () => [
  { type: 'user', message: { content: 'look at the store finder' } },
  { type: 'assistant', message: { content: [{ type: 'text', text: 'Starting a helper.' }, AGENT_CALL] } },
  { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_A', content: 'Async agent launched' }] } },
  { type: 'assistant', message: { content: [{ type: 'text', text: 'Waiting for it.' }] } },
];
// What getSubagentMessages returns: the helper's prompt first, then its own steps. parent_tool_use_id is null on disk.
const helperMessages = () => [
  { type: 'user', message: { content: 'Find where the store finder filters shops.' }, parent_tool_use_id: null },
  { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'toolu_R', name: 'Read', input: { file_path: 'composables/useStoreFinder/helpers/index.ts' } }] }, parent_tool_use_id: null },
  { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'toolu_R', content: 'export function getFilteredStores' }] }, parent_tool_use_id: null },
  { type: 'assistant', message: { content: [{ type: 'text', text: 'getFilteredStores filters by radius.' }] }, parent_tool_use_id: null },
];

test('a helper read from disk nests its steps under the lead\'s Agent call and skips its prompt', () => {
  const events = subagentEvents(helperMessages(), 'toolu_A');
  assert.deepEqual(events.map((e) => e.type), ['tool-use', 'tool-result', 'assistant-text']);
  assert.ok(events.every((e) => e.parentToolUseId === 'toolu_A'));
});

test('history rebuilds the helper: steps from its file, report from its last words, finished', () => {
  const events = historyWithHelpers(historyEvents(mainMessages()), [{ messages: helperMessages() }]);
  let t = events.reduce(applyEvent, createTranscript());
  const [tab] = crewList(t);
  assert.equal(tab.id, 'toolu_A');
  assert.equal(tab.label, 'codebase-navigator');
  assert.equal(tab.state, 'done', 'a helper in a past session is not still working');
  assert.equal(helperSteps(t, 'toolu_A').steps.filter((s) => s.kind === 'tool').length, 1);
  assert.equal(t.crew.toolu_A.report, 'getFilteredStores filters by radius.');
  // The report is the helper's final words, not an earlier remark.
  const chatty = [helperMessages()[0], { type: 'assistant', message: { content: [{ type: 'text', text: 'Looking now.' }] } }, ...helperMessages().slice(1)];
  const t2 = historyWithHelpers(historyEvents(mainMessages()), [{ messages: chatty }]).reduce(applyEvent, createTranscript());
  assert.equal(t2.crew.toolu_A.report, 'getFilteredStores filters by radius.');
  assert.equal(t.crew.toolu_A.background, true);
});

test('a helper with no file on disk still gets its tab, finished, and a file for another prompt is ignored', () => {
  const stray = [{ messages: [{ type: 'user', message: { content: 'some other prompt' }, parent_tool_use_id: null }, ...helperMessages().slice(1)] }];
  const events = historyWithHelpers(historyEvents(mainMessages()), stray);
  const t = events.reduce(applyEvent, createTranscript());
  assert.equal(crewList(t)[0].state, 'done');
  assert.equal(helperSteps(t, 'toolu_A').steps.length, 0, 'the stray file belongs to no Agent call');
});

test('two Agent calls with the same prompt take their files in order, one each', () => {
  const second = { ...AGENT_CALL, id: 'toolu_B' };
  const main = [...mainMessages(), { type: 'assistant', message: { content: [second] } }];
  const one = helperMessages();
  const two = helperMessages().map((m, i) => (i === 1 ? { ...m, message: { content: [{ type: 'tool_use', id: 'toolu_S', name: 'Grep', input: { pattern: 'x' } }] } } : m));
  const events = historyWithHelpers(historyEvents(main), [{ messages: one }, { messages: two }]);
  const t = events.reduce(applyEvent, createTranscript());
  assert.deepEqual(helperSteps(t, 'toolu_A').steps.filter((s) => s.kind === 'tool').map((s) => s.name), ['Read']);
  assert.deepEqual(helperSteps(t, 'toolu_B').steps.filter((s) => s.kind === 'tool').map((s) => s.name), ['Grep']);
});

test('a helper started through the older Task tool name is rebuilt the same way', () => {
  const main = mainMessages();
  main[1] = { type: 'assistant', message: { content: [{ ...AGENT_CALL, name: 'Task' }] } };
  const t = historyWithHelpers(historyEvents(main), [{ messages: helperMessages() }]).reduce(applyEvent, createTranscript());
  assert.equal(helperSteps(t, 'toolu_A').steps.length, 2);
  assert.equal(crewList(t)[0].state, 'done');
});

// ---------- The service ----------

function engineWith({ messages = mainMessages(), subagents = ['a1'], read = async () => helperMessages(), list = async () => subagents } = {}) {
  return {
    unavailable: () => null,
    open: () => ({ send() {}, interrupt() {}, close() {} }),
    listSessions: async () => [],
    readSession: async () => messages,
    listSubagents: list,
    readSubagent: read,
  };
}
const service = (engine) => createChatService({ engine, workspaceRoot: 'C:\\ws', gitBash: BASH, platform: 'win32', baseEnv: { PATH: 'x' }, newId: () => 'chat-000001' });

test('readHistory returns the helpers\' steps along with the conversation', async () => {
  const read = await service(engineWith()).readHistory(SESSION);
  assert.equal(read.status, 200);
  assert.ok(read.events.some((e) => e.type === 'tool-use' && e.name === 'Read' && e.parentToolUseId === 'toolu_A'));
  assert.deepEqual(read.warnings, undefined);
});

test('a helper file that cannot be read does not lose the conversation, and says so', async () => {
  const read = await service(engineWith({ read: async () => { throw new Error('bad shape'); } })).readHistory(SESSION);
  assert.equal(read.status, 200);
  assert.ok(read.events.some((e) => e.type === 'user' && e.text === 'look at the store finder'));
  assert.match(read.warnings[0], /helper/i);
  assert.match(read.warnings[0], /bad shape/);
  const t = read.events.reduce(applyEvent, createTranscript());
  assert.equal(crewList(t)[0].state, 'done', 'without the files the tab still ends, it does not spin forever');
});

test('an engine with no helper support reads the conversation alone', async () => {
  const { listSubagents, readSubagent, ...bare } = engineWith();
  const read = await service(bare).readHistory(SESSION);
  assert.deepEqual(read.events, historyEvents(mainMessages()));
});

test('a resumed chat tells the panel which session to read its earlier part from', () => {
  const svc = service(engineWith());
  const { chat } = svc.start({ resume: SESSION });
  assert.equal(chat.resumedFrom, SESSION);
  assert.equal(svc.list()[0].resumedFrom, SESSION);
  const fresh = createChatService({ engine: engineWith(), workspaceRoot: 'C:\\ws', gitBash: BASH, platform: 'win32', baseEnv: { PATH: 'x' }, newId: () => 'chat-000002' });
  assert.equal(fresh.start({ prompt: 'hi' }).chat.resumedFrom, null);
});

test('the earlier part of a resumed chat stops where its own first message begins, so a reload does not show its live turns twice', async () => {
  // A resumed chat carries on in the same session file, so by reload the file holds the live turns as well.
  const onDisk = [...mainMessages(), { type: 'user', uuid: '11111111-aaaa-bbbb-cccc-000000000001', message: { content: 'hello again' } }, { type: 'assistant', uuid: '11111111-aaaa-bbbb-cccc-000000000002', message: { content: [{ type: 'text', text: 'hi' }] } }];
  const svc = service(engineWith({ messages: onDisk, subagents: [] }));
  const cut = await svc.readHistory(SESSION, { until: '11111111-aaaa-bbbb-cccc-000000000001' });
  assert.deepEqual(cut.events, historyWithHelpers(historyEvents(mainMessages()), []));
  const all = await svc.readHistory(SESSION);
  assert.ok(all.events.some((e) => e.text === 'hello again'));
  const unknown = await svc.readHistory(SESSION, { until: '22222222-aaaa-bbbb-cccc-000000000009' });
  assert.deepEqual(unknown.events, all.events, 'a message the file does not hold cuts nothing');
  assert.equal((await svc.readHistory(SESSION, { until: 'bad id!' })).status, 400);
});

test('a chat names its first own message, once it has sent one', () => {
  const svc = service(engineWith());
  const { chat } = svc.start({ resume: SESSION });
  assert.equal(svc.list()[0].earlierUntil, null, 'nothing sent yet: the whole session is earlier');
  svc.send(chat.id, 'first words');
  svc.send(chat.id, 'second words');
  const first = svc.list()[0].earlierUntil;
  assert.match(first, /^[0-9a-f-]{36}$/);
  const events = svc.replay(chat.id, 0);
  assert.equal(events.filter((e) => e.type === 'user')[0].uuid, first, 'it is the uuid the first message was sent with');
});

test('the SDK passes the three session reads through the engine', async () => {
  const calls = [];
  const sdk = {
    listSessions: (o) => { calls.push(['listSessions', o]); return []; },
    getSessionMessages: (id, o) => { calls.push(['getSessionMessages', id, o]); return []; },
    listSubagents: (id, o) => { calls.push(['listSubagents', id, o]); return ['a1']; },
    getSubagentMessages: (id, agent, o) => { calls.push(['getSubagentMessages', id, agent, o]); return []; },
  };
  const engine = engineFromSdk(sdk);
  await engine.listSubagents('s', { dir: 'd' });
  await engine.readSubagent('s', 'a1', { dir: 'd' });
  assert.deepEqual(calls, [['listSubagents', 's', { dir: 'd' }], ['getSubagentMessages', 's', 'a1', { dir: 'd' }]]);
});

// ---------- The pinned SDK's file shape (fails loudly when an upgrade changes it) ----------

const SDK_ENTRY = path.join(path.dirname(fileURLToPath(import.meta.url)), 'chat-engine', 'node_modules', '@anthropic-ai', 'claude-agent-sdk', 'sdk.mjs');
const PINNED = JSON.parse(fs.readFileSync(new URL('./chat-engine/package.json', import.meta.url), 'utf8')).dependencies['@anthropic-ai/claude-agent-sdk'];

test('the SDK still reads a session and its subagent files in the shape the panel rebuilds from', async (t) => {
  if (!fs.existsSync(SDK_ENTRY)) { t.skip('the chat engine is not installed (npm run chat:install); this check runs where it is'); return; }
  const installed = JSON.parse(fs.readFileSync(path.join(path.dirname(SDK_ENTRY), 'package.json'), 'utf8')).version;
  assert.equal(installed, PINNED, `the installed SDK (${installed}) is not the pinned one (${PINNED}): re-check session reading in dashboard/chat-service.mjs, then update the pin and this test together`);
  const sdk = await import(pathToFileURL(SDK_ENTRY).href);
  for (const name of ['listSessions', 'getSessionMessages', 'listSubagents', 'getSubagentMessages']) assert.equal(typeof sdk[name], 'function', `the SDK no longer exports ${name}`);

  // A session written the way Claude Code writes it, in a throwaway config dir.
  const config = fs.mkdtempSync(path.join(os.tmpdir(), 'dash5-sdk-'));
  fs.mkdirSync(path.join(config, 'ws'), { recursive: true });
  // The SDK names the project folder from the long form of the path, so a Windows 8.3 temp name must be resolved.
  const cwd = fs.realpathSync.native(path.join(config, 'ws'));
  const prevConfig = process.env.CLAUDE_CONFIG_DIR;
  process.env.CLAUDE_CONFIG_DIR = config;
  try {
    const sid = '11111111-2222-3333-4444-555555555555';
    const dirName = cwd.replace(/[^a-zA-Z0-9]/g, '-');
    const projectDir = path.join(config, 'projects', dirName);
    const line = (o) => JSON.stringify({ isSidechain: false, sessionId: sid, cwd, timestamp: '2026-11-24T10:00:00.000Z', userType: 'external', version: '0.0.0', ...o });
    const u1 = '00000000-0000-0000-0000-000000000001';
    const a1 = '00000000-0000-0000-0000-000000000002';
    const r1 = '00000000-0000-0000-0000-000000000003';
    fs.mkdirSync(path.join(projectDir, sid, 'subagents'), { recursive: true });
    fs.writeFileSync(path.join(projectDir, `${sid}.jsonl`), [
      line({ type: 'user', uuid: u1, parentUuid: null, message: { role: 'user', content: 'hello' } }),
      line({ type: 'assistant', uuid: a1, parentUuid: u1, message: { role: 'assistant', content: [AGENT_CALL] } }),
      line({ type: 'user', uuid: r1, parentUuid: a1, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_A', content: 'ok' }] } }),
    ].join('\n') + '\n');
    const sub = (o) => JSON.stringify({ isSidechain: true, agentId: 'abc123', sessionId: sid, cwd, timestamp: '2026-11-24T10:00:01.000Z', version: '0.0.0', ...o });
    fs.writeFileSync(path.join(projectDir, sid, 'subagents', 'agent-abc123.jsonl'), [
      sub({ type: 'user', uuid: 's1', parentUuid: null, message: { role: 'user', content: AGENT_CALL.input.prompt } }),
      sub({ type: 'assistant', uuid: 's2', parentUuid: 's1', message: { role: 'assistant', content: [{ type: 'text', text: 'done it' }] } }),
    ].join('\n') + '\n');
    fs.writeFileSync(path.join(projectDir, sid, 'subagents', 'agent-abc123.meta.json'), JSON.stringify({ agentType: 'codebase-navigator', toolUseId: 'toolu_A' }));

    const main = await sdk.getSessionMessages(sid, { dir: cwd });
    assert.deepEqual(main.map((m) => m.type), ['user', 'assistant', 'user'], 'the main session no longer reads as user, assistant, user');
    for (const m of main) for (const key of ['type', 'uuid', 'session_id', 'message', 'parent_tool_use_id']) assert.ok(key in m, `a session message lost its ${key}`);
    assert.deepEqual(await sdk.listSubagents(sid, { dir: cwd }), ['abc123'], 'listSubagents no longer returns the agent id from agent-<id>.jsonl');
    const helper = await sdk.getSubagentMessages(sid, 'abc123', { dir: cwd });
    assert.equal(helper.length, 2, 'a subagent file no longer reads as its own conversation');
    assert.equal(helper[0].message.content, AGENT_CALL.input.prompt, 'the helper\'s first message is no longer the Agent call\'s prompt');

    // And the service joins them into the same tab the live chat would have drawn.
    const engine = engineFromSdk(sdk);
    const read = await createChatService({ engine, workspaceRoot: cwd, gitBash: BASH, platform: 'win32', baseEnv: { PATH: 'x' } }).readHistory(sid);
    const tr = read.events.reduce(applyEvent, createTranscript());
    assert.equal(crewList(tr)[0].label, 'codebase-navigator');
    assert.equal(tr.crew.toolu_A.report, 'done it');
  } finally {
    if (prevConfig === undefined) delete process.env.CLAUDE_CONFIG_DIR; else process.env.CLAUDE_CONFIG_DIR = prevConfig;
    fs.rmSync(config, { recursive: true, force: true });
  }
});

test('loadSdkEngine wires the helper reads when the SDK is installed', async (t) => {
  if (!fs.existsSync(SDK_ENTRY)) { t.skip('the chat engine is not installed'); return; }
  const engine = await loadSdkEngine();
  assert.equal(typeof engine.listSubagents, 'function');
  assert.equal(typeof engine.readSubagent, 'function');
});

// ---------- The panel: earlier part, saved layout, prompt count ----------

test('a reloaded resumed chat gets the helpers of its earlier part, folded as done after its next turn', () => {
  const history = historyWithHelpers(historyEvents(mainMessages()), [{ messages: helperMessages() }]).reduce(applyEvent, createTranscript());
  let live = applyEvent(createTranscript(), { type: 'started', profile: null, ticket: null, seq: 1 });
  live = withEarlierHelpers(live, history);
  assert.equal(crewList(live)[0].id, 'toolu_A');
  assert.equal(helperSteps(live, 'toolu_A').steps.length, 2);
  assert.equal(dockRows(live).rows.length, 1, 'before the next turn the finished helper is a tab');
  live = applyEvent(live, { type: 'user', text: 'and now?', seq: 2 });
  const rows = dockRows(live);
  assert.equal(rows.rows.length, 0);
  assert.equal(rows.done, 1, 'after the developer\'s next message it folds into "1 done"');
});

test('merging earlier helpers never changes the live chat\'s own items or helpers', () => {
  const history = historyWithHelpers(historyEvents(mainMessages()), [{ messages: helperMessages() }]).reduce(applyEvent, createTranscript());
  let live = applyEvent(createTranscript(), { type: 'user', text: 'now', seq: 1 });
  live = applyEvent(live, { type: 'tool-use', toolUseId: 'toolu_N', name: 'Agent', input: { subagent_type: 'Explore', description: 'new' }, seq: 2 });
  const merged = withEarlierHelpers(live, history);
  assert.deepEqual(merged.crewOrder, ['toolu_A', 'toolu_N']);
  assert.equal(merged.crew.toolu_N.description, 'new');
  assert.deepEqual(merged.items.slice(0, live.items.length), live.items);
  assert.equal(merged.items[merged.tools.toolu_N].id, 'toolu_N');
  assert.equal(withEarlierHelpers(live, createTranscript()), live, 'nothing earlier, nothing changes');
  // The same call id on both sides: the live helper is kept as it is.
  const clash = applyEvent(createTranscript(), { type: 'tool-use', toolUseId: 'toolu_A', name: 'Agent', input: { subagent_type: 'Explore', description: 'live one' }, seq: 1 });
  const kept = withEarlierHelpers(clash, history);
  assert.equal(kept.crew.toolu_A.description, 'live one');
  assert.deepEqual(kept.crewOrder, ['toolu_A']);
});

test('open panels, their places and their order come back after a reload; chats that are gone do not', () => {
  let p = createPanels();
  p = openPanel(p, 'chat-1', { title: 'One', viewport: VP });
  p = openPanel(p, 'chat-2', { title: 'Two', viewport: VP });
  p = openPanel(p, 'draft-1', { viewport: VP });
  p = openPanel(p, 'history', { viewport: VP });
  p = movePanel(p, 'chat-1', { x: 100, y: 120, w: 500, h: 400 }, VP);
  p = closePanel(p, 'chat-2');
  const saved = JSON.parse(JSON.stringify(serializePanels(p)));
  assert.deepEqual(Object.keys(saved.panels).sort(), ['chat-1', 'chat-2'], 'drafts and History are not saved');

  // After the reload the server reports chat-1, chat-2 and two new chats (chat-4 opened last); chat-9 was saved but is gone.
  saved.panels['chat-9'] = { rect: { x: 1, y: 1, w: 400, h: 300 }, open: true, z: 9 };
  let fresh = createPanels();
  for (const id of ['chat-3', 'chat-2', 'chat-1', 'chat-4']) fresh = openPanel(fresh, id, { viewport: VP });
  const restored = restorePanels(fresh, saved, VP);
  assert.deepEqual(restored.panels['chat-1'].rect, { x: 100, y: 120, w: 500, h: 400 });
  assert.equal(restored.panels['chat-1'].open, true);
  assert.equal(restored.panels['chat-2'].open, false, 'a panel the developer had closed stays in the tray');
  assert.equal(restored.panels['chat-9'], undefined);
  assert.ok(restored.panels['chat-3'].open, 'a chat the layout never saw keeps its new panel');
  assert.equal(restored.front, 'chat-1', 'the panel that was in front is in front again, not the newest chat');
  assert.deepEqual(restored.order, ['chat-1', 'chat-2', 'chat-3', 'chat-4'], 'the saved tray order wins, new chats go after it');
});

test('a saved layout from a bigger screen is pulled back on screen, and junk is ignored', () => {
  let fresh = openPanel(createPanels(), 'chat-1', { viewport: VP });
  const small = { w: 800, h: 500 };
  const far = restorePanels(fresh, { v: 1, front: 'chat-1', order: ['chat-1'], panels: { 'chat-1': { rect: { x: 3000, y: 2000, w: 5000, h: 5000 }, open: true, z: 1 } } }, small);
  const r = far.panels['chat-1'].rect;
  assert.ok(r.x < small.w && r.y < small.h && r.w <= small.w && r.h <= small.h);
  for (const junk of [null, 'x', 7, { v: 2 }, { v: 2, panels: { 'chat-1': { rect: { x: 1, y: 1, w: 400, h: 300 }, open: false, z: 1 } } }, { v: 1, panels: 'no' }, { v: 1, panels: { 'chat-1': { rect: 'no' } } }, { v: 1, panels: { 'chat-1': { rect: { x: 'a', y: 1, w: 1, h: 1 } } } }]) {
    assert.equal(restorePanels(fresh, junk, VP), fresh, `ignored: ${JSON.stringify(junk)}`);
  }
});

test('History says how many approval prompts today needed the developer', () => {
  assert.equal(promptsLine(null), '');
  assert.equal(promptsLine({ day: '2026-11-24', prompts: 0, hookAsks: 0 }), 'No approval prompts today.');
  assert.equal(promptsLine({ day: '2026-11-24', prompts: 1, hookAsks: 0 }), '1 approval prompt today.');
  assert.equal(promptsLine({ day: '2026-11-24', prompts: 7, hookAsks: 2 }), '7 approval prompts today, plus 2 from hook asks.');
  assert.equal(promptsLine({ day: '2026-11-24', prompts: 0, hookAsks: 1 }), 'No approval prompts today, plus 1 from hook asks.');
});
