// DASH-3 Phase 5 mutant check (subagent dock): each mutant removes or flips one new line in the server profiles or
// the transcript model; that file's test suite must fail with it, and every file is always restored.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SERVICE = ['dashboard/chat-service.mjs', 'dashboard/chat-service.test.mjs'];
const MODEL = ['dashboard/public/office/chat-model.js', 'dashboard/chat-panels.test.mjs'];
const DOCK = ['dashboard/public/office/chat-dock.js', 'dashboard/chat-panels.test.mjs'];
const TAGS = ['dashboard/public/office/chat-crew-tags.js', 'dashboard/chat-panels.test.mjs'];

const MUTANTS = [
  [SERVICE, 'progress summaries on', 'agentProgressSummaries: true,', 'agentProgressSummaries: false,'],
  [SERVICE, 'off switch passes through', '|DISABLE_AGENT_PROGRESS_SUMMARIES$', ''],
  [SERVICE, 'summary only on progress', "summary: phase === 'progress' ? str(msg.summary) : '',", 'summary: str(msg.summary),'],
  [SERVICE, 'report only on notification', "report: phase === 'notification' ? str(msg.summary, 20000) : '',", 'report: str(msg.summary, 20000),'],
  [SERVICE, 'status from patch', 'status: msg.status || msg.patch?.status || null,', 'status: msg.status || null,'],
  [SERVICE, 'background kept', "background: typeof (msg.is_backgrounded ?? msg.patch?.is_backgrounded) === 'boolean'", "background: typeof msg.nothing === 'boolean'"],
  [SERVICE, 'usage mapped', 'durationMs: Number(msg.usage.duration_ms) || 0', 'durationMs: 0'],
  [MODEL, 'join through task id', 'const id = ev.toolUseId || (ev.taskId ? t.taskIndex[ev.taskId] : null);', 'const id = ev.toolUseId;'],
  [MODEL, 'no tab for a shell task', "if (ev.phase !== 'started' || (ev.taskType && ev.taskType !== 'local_agent')) return t;", "if (ev.phase !== 'started') return t;"],
  [MODEL, 'first end wins', "if (ended && cur.status === 'working') patch.status = ended;", 'if (ended) patch.status = ended;'],
  [MODEL, 'async launch is not a report', 'if (ASYNC_LAUNCH.test(text)) return', 'if (false) return'],
  [MODEL, 'summary wins over activity', 'else now = k.summary || k.activity ||', 'else now = k.activity || k.summary ||'],
  [MODEL, 'helper asks leave the main panel', 'return t.pending.filter((p) => !requestOwner(t, p));', 'return t.pending;'],
  [MODEL, 'waiting state', "const state = asks.length ? 'waiting' : k.status;", 'const state = k.status;'],
  [MODEL, 'helpers keep the chat at work', "if (t.crewOrder?.length && crewWorking(t)) return 'run';", ''],
  [MODEL, 'subagent steps leave the main transcript', 'if (raw.parent) continue;', ''],
  [MODEL, 'Agent line knows its helper', "const item = helper ? { ...raw, helper: { status: helper.status, label: helperLabel(helper.type) } } : raw;", 'const item = raw;'],
  [MODEL, 'done folds after the next turn', 'k.turnDone != null && k.turnDone < turns', 'k.turnDone != null && k.turnDone <= turns'],
  [MODEL, 'denied call touched nothing', "if (p && s.status !== 'denied')", 'if (p)'],
  [MODEL, 'a write wins over a read', "files.get(p) === 'write' || WRITE_NAMES.has(s.name)", 'WRITE_NAMES.has(s.name)'],
  [MODEL, 'asked once', "return t.crewOrder.filter((id) => !t.crew[id].asked && helperPending(t, id).length);", 'return t.crewOrder.filter((id) => helperPending(t, id).length);'],
  [MODEL, 'rewind drops later helpers', 'const crewOrder = t.crewOrder.filter((cid) => cid in tools);', 'const crewOrder = t.crewOrder;'],
  [MODEL, 'stopped chat stops helpers', "if (t.crew[id].status === 'working') t = withHelper(t, id, { status: 'stopped' });", ''],
  [DOCK, 'flip when the left has no room', 'const flip = left < DOCK.closedW && right > left;', 'const flip = false;'],
  [DOCK, 'bridge overlaps the border', 'viewport.w - rect.x - 1,', 'viewport.w - rect.x,'],
  [DOCK, 'open width fits the screen', 'Math.min(DOCK.openW, flip ? right : left)', 'DOCK.openW'],
  [DOCK, 'mirror when flipped', 'const x = (v) => (flip ? X - v : v);', 'const x = (v) => v;'],
  [TAGS, 'finished tag lingers', 'if (was === \'live\') seen.set(key, now);', ''],
  [TAGS, 'no tick after a reload', 'else if (was == null) seen.set(key, -Infinity);', 'else if (was == null) seen.set(key, now);'],
];
const originals = new Map();
let survived = 0;
try {
  for (const [[file, spec], name, from, to] of MUTANTS) {
    const abs = path.join(ROOT, file);
    if (!originals.has(abs)) originals.set(abs, fs.readFileSync(abs, 'utf8'));
    const original = originals.get(abs);
    if (!original.includes(from)) {
      console.log(`?? ${name}: pattern not found`);
      survived += 1;
      continue;
    }
    fs.writeFileSync(abs, original.replace(from, to));
    const run = spawnSync(process.execPath, ['--test', '--test-timeout=20000', spec], { cwd: ROOT, encoding: 'utf8', timeout: 150000 });
    fs.writeFileSync(abs, original);
    const failed = /# fail [1-9]/.test(run.stdout) || run.status !== 0;
    if (!failed) survived += 1;
    console.log(`${failed ? 'killed  ' : 'SURVIVED'} ${name}`);
  }
} finally {
  for (const [abs, text] of originals) fs.writeFileSync(abs, text);
}
console.log(survived ? `${survived} mutant(s) survived` : 'all mutants killed');
