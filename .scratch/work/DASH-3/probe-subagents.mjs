// DASH-3 Phase 5 live check: what a foreground and a background subagent send into a panel chat.
// Taps the raw SDK messages under the real chat service (engine wrapper), then prints the task_*
// messages with every field, the mapped panel events, and which assistant/tool messages carry a
// parent_tool_use_id. Optional: --summaries turns on agentProgressSummaries (D6) for this probe only.
// Usage: node .scratch/work/DASH-3/probe-subagents.mjs [--summaries] > .scratch/work/DASH-3/probe-subagents.out.txt
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const svc = await import(pathToFileURL(path.join(ROOT, 'dashboard/chat-service.mjs')).href);
const { loadSdkEngine } = await import(pathToFileURL(path.join(ROOT, 'dashboard/chat-engine.mjs')).href);
const summaries = process.argv.includes('--summaries');

const raw = [];
const base = await loadSdkEngine();
if (base.unavailable()) throw new Error(base.unavailable());
const engine = {
  ...base,
  open(args) {
    const options = summaries ? { ...args.options, agentProgressSummaries: true } : args.options;
    return base.open({ ...args, options, onMessage: (m) => { raw.push({ t: Date.now(), m }); args.onMessage(m); } });
  },
};

const service = svc.createChatService({ engine, workspaceRoot: ROOT });
const asked = [];
const mapped = [];
// The lead's turn can end (result) while background subagents still run, so finish only on a
// result that comes after every started task has sent its task_notification.
const running = new Set();
let ended = 0;
const done = new Promise((resolve) => {
  service.subscribe((e) => {
    if (e.type === 'subagent') {
      mapped.push(e);
      if (e.phase === 'started') running.add(e.taskId);
      if (e.phase === 'notification') { running.delete(e.taskId); ended += 1; }
    }
    if (e.type === 'result' && (running.size || !ended)) return;
    if (e.type === 'approval') {
      asked.push({ tool: e.toolName, agentID: e.agentID ?? e.agentId ?? null, input: JSON.stringify(e.input).slice(0, 120), keys: Object.keys(e) });
      service.answer(e.chatId, e.requestId, { decision: 'deny', message: 'Probe: denied on purpose. Carry on.' });
    }
    if (e.type === 'result' || e.type === 'error' || (e.type === 'state' && e.state === 'stopped')) resolve(e);
  });
});

const PROMPT = [
  'This is a subagent streaming test. Do exactly this:',
  '1. Start a BACKGROUND subagent (Agent tool, subagent_type "general-purpose", run_in_background: true) with the task:',
  '   "Use Glob and Read to list the skill folders under .cursor/skills/ and read the first 5 lines of three SKILL.md files, then reply with the three skill names."',
  '2. While it runs, start a FOREGROUND subagent (Agent tool, subagent_type "Explore", run_in_background: false) with the task:',
  '   "Use Grep to find where mapSdkMessage is defined in dashboard/ and read 20 lines around it. Report the file and line."',
  '3. When both have reported, reply DONE with one line from each.',
].join('\n');

const t0 = Date.now();
const started = service.start({ profile: svc.CHAT_PROFILES['refine-story'], ticket: 'DASH-3', prompt: PROMPT, model: 'claude-haiku-5-5' });
if (started.error) throw new Error(started.error);
const timeout = new Promise((r) => setTimeout(() => r({ type: 'timeout' }), 6 * 60 * 1000));
const end = await Promise.race([done, timeout]);
service.stopAll();

const rel = (t) => `+${((t - t0) / 1000).toFixed(1)}s`;
console.log(`agentProgressSummaries: ${summaries}\nended with: ${end.type} ${end.message || ''}\n`);
console.log('== raw task_* messages ==');
for (const { t, m } of raw) {
  if (m.type === 'system' && /^task_/.test(m.subtype || '')) {
    const { uuid, session_id, ...rest } = m;
    if (rest.prompt) rest.prompt = rest.prompt.slice(0, 80) + '…';
    console.log(rel(t), JSON.stringify(rest));
  }
}
console.log('\n== other system subtypes seen ==');
console.log([...new Set(raw.filter(({ m }) => m.type === 'system').map(({ m }) => m.subtype))].join(', '));
console.log('\n== messages with parent_tool_use_id (by parent, type) ==');
const byParent = {};
for (const { m } of raw) {
  if (!m.parent_tool_use_id) continue;
  const k = `${m.parent_tool_use_id} ${m.type}`;
  byParent[k] = (byParent[k] || 0) + 1;
}
console.log(JSON.stringify(byParent, null, 1));
console.log('\n== lead Agent tool_use blocks ==');
for (const { t, m } of raw) {
  if (m.type !== 'assistant' || m.parent_tool_use_id) continue;
  for (const b of m.message?.content || []) if (b.type === 'tool_use' && b.name === 'Agent') console.log(rel(t), b.id, JSON.stringify(b.input).slice(0, 200));
}
console.log('\n== lead tool_result for Agent calls (first 200 chars) ==');
for (const { t, m } of raw) {
  if (m.type !== 'user' || m.parent_tool_use_id) continue;
  for (const b of m.message?.content || []) if (b.type === 'tool_result') console.log(rel(t), b.tool_use_id, JSON.stringify(b.content).slice(0, 200));
}
console.log('\n== subagent message shapes (first 3 per parent) ==');
const shown = {};
for (const { t, m } of raw) {
  if (!m.parent_tool_use_id) continue;
  shown[m.parent_tool_use_id] = (shown[m.parent_tool_use_id] || 0) + 1;
  if (shown[m.parent_tool_use_id] > 3) continue;
  const blocks = (m.message?.content || []).map((b) => b.type + (b.name ? `:${b.name}` : ''));
  console.log(rel(t), m.parent_tool_use_id.slice(-6), m.type, JSON.stringify(blocks));
}
console.log('\n== mapped panel subagent events ==');
for (const e of mapped) console.log(JSON.stringify(e));
console.log('\n== approvals asked ==');
for (const a of asked) console.log(JSON.stringify(a));
process.exit(0);
