// DASH-5 Phase 3 mutant check (AGENTS.md section 2 rule 4): flip one changed logic line at a time and
// confirm the tests fail, then restore it. Run from the workspace root: node .scratch/work/DASH-5/mutants-phase3.mjs
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const SVC = 'dashboard/chat-service.mjs';
const ENG = 'dashboard/chat-engine.mjs';
const ROUTES = 'dashboard/chat-routes.mjs';
const MODEL = 'dashboard/public/office/chat-model.js';
const TESTS = ['dashboard/chat-continuity.test.mjs', 'dashboard/chat-service.test.mjs', 'dashboard/chat-panels.test.mjs'];

const MUTANTS = [
  [SVC, 'Task no longer a helper call', "new Set(['Agent', 'Task'])", "new Set(['Agent'])"],
  [SVC, 'helper steps lose the lead call id', 'mapSdkMessage({ ...msg, parent_tool_use_id: toolUseId })', 'mapSdkMessage({ ...msg })'],
  [SVC, 'prompt read from an assistant message', "(messages || []).find((m) => m?.type === 'user')", "(messages || []).find((m) => m?.type === 'assistant')"],
  [SVC, 'report from the first words, not the last', "for (let i = (messages || []).length - 1; i >= 0; i -= 1) {", "for (let i = 0; i < (messages || []).length; i += 1) {"],
  [SVC, 'report from a non-assistant message', "if (m?.type !== 'assistant') continue;", "if (m?.type === 'assistant') continue;"],
  [SVC, 'a file can be used twice', '!f.used && firstPrompt', 'firstPrompt'],
  [SVC, 'a used file is not marked', '      file.used = true;\n', ''],
  [SVC, 'a file with no matching prompt still matches', 'firstPrompt(f.messages) === prompt', 'true'],
  [SVC, 'helpers never end', "status: 'completed', report:", "status: 'working', report:"],
  [SVC, 'helper steps never added', '      out.push(...subagentEvents(file.messages, ev.toolUseId));\n', ''],
  [SVC, 'engine without helpers still reads them', "typeof engine.listSubagents !== 'function' || typeof engine.readSubagent !== 'function'", 'false'],
  [SVC, 'read failure loses the conversation', "warnings: [`The helpers' steps could not be read: ${err.message}`], status: 200", "warnings: [], status: 200"],
  [SVC, 'read failure keeps no helper tabs', 'events: historyWithHelpers(events, []), warnings', 'events, warnings'],
  [SVC, 'summary hides earlierUntil', 'earlierUntil: chat.turns[0]?.uuid || null,', 'earlierUntil: null,'],
  [SVC, 'earlierUntil is the last message', 'earlierUntil: chat.turns[0]?.uuid', 'earlierUntil: chat.turns.at(-1)?.uuid'],
  [SVC, 'history never cut', 'const messages = cut >= 0 ? all.slice(0, cut) : all;', 'const messages = all;'],
  [SVC, 'history cut includes the first live message', 'all.slice(0, cut)', 'all.slice(0, cut + 1)'],
  [SVC, 'history cut at a missing message', 'const messages = cut >= 0 ?', 'const messages = cut >= -1 ?'],
  [SVC, 'until id not validated', "if (until && !/^[0-9a-f-]{8,64}$/i.test(String(until)))", 'if (false)'],
  [ROUTES, 'route drops until', "{ until: url.searchParams.get('until') }", '{}'],
  [SVC, 'summary hides resumedFrom', 'resumedFrom: chat.resumedFrom || null,', 'resumedFrom: null,'],
  [ENG, 'listSubagents wired wrong', 'sdk.listSubagents(sessionId, { dir })', 'sdk.listSubagents(sessionId)'],
  [ENG, 'readSubagent wired wrong', 'sdk.getSubagentMessages(sessionId, agentId, { dir })', 'sdk.getSubagentMessages(agentId, sessionId, { dir })'],
  [ROUTES, 'history route drops the count', 'sendJson(res, 200, { sessions, promptsToday: service.status().promptsToday });', 'sendJson(res, 200, { sessions });'],
  [MODEL, 'drafts and History saved', "if (!p || id === 'history' || id.startsWith('draft-')) continue;", 'if (!p) continue;'],
  [MODEL, 'History saved', "id === 'history' || id.startsWith('draft-')", "id.startsWith('draft-')"],
  [MODEL, 'open flag not saved', 'open: p.open === true, z: p.z', 'open: true, z: p.z'],
  [MODEL, 'front is a closed panel', "front: saved[state.front]?.open ? state.front : openIds[0] || null", 'front: state.front'],
  [MODEL, 'layout version not checked', 'saved.v !== 1 || ', ''],
  [MODEL, 'bad rect accepted', 'if (!s || !validRect(s.rect)) continue;', 'if (!s) continue;'],
  [MODEL, 'rect not pulled on screen', 'rect: clampRect(s.rect, viewport), open: s.open === true', 'rect: s.rect, open: s.open === true'],
  [MODEL, 'closed panel restored open', 'open: s.open === true, z: zi', 'open: true, z: zi'],
  [MODEL, 'nothing restored still changes state', 'if (!changed) return state;', ''],
  [MODEL, 'saved order ignored', "const first = Array.isArray(saved.order) ? saved.order.filter((id) => panels[id]) : [];", 'const first = [];'],
  [MODEL, 'gone chat resurrected', 'for (const id of Object.keys(panels)) {\n    const s = saved.panels[id];', 'for (const id of Object.keys(saved.panels)) {\n    const s = saved.panels[id];'],
  [MODEL, 'saved front ignored', 'const front = panels[saved.front]?.open ? saved.front :', 'const front = false ? saved.front :'],
  [MODEL, 'earlier helpers replace live ones', "earlier.crewOrder.filter((id) => !t.crew[id])", 'earlier.crewOrder'],
  [MODEL, 'earlier helpers never fold', 'turnDone: 0 }', 'turnDone: null }'],
  [MODEL, 'earlier helpers fold at once', 'turnDone: 0 }', 'turnDone: 99 }'],
  [MODEL, 'earlier steps not carried', '.filter((item) => item.parent)', '.filter(() => false)'],
  [MODEL, 'earlier main items copied into the live chat', '.filter((item) => item.parent)', '.filter(() => true)'],
  [MODEL, 'earlier helpers listed last', 'crewOrder: [...ids, ...t.crewOrder]', 'crewOrder: [...t.crewOrder, ...ids]'],
  [MODEL, 'prompt line plural', "n === 1 ? '' : 's'", "n === 1 ? 's' : ''"],
  [MODEL, 'prompt line drops hook asks', "${hooks ? `, plus ${hooks} from hook asks` : ''}", ''],
  [MODEL, 'prompt line says none for some', "n ? `${n} approval prompt", "false ? `${n} approval prompt"],
];

const survived = [];
for (const [file, name, from, to] of MUTANTS) {
  const original = fs.readFileSync(file, 'utf8');
  if (!original.includes(from)) { console.log(`SKIP (pattern missing) ${name}`); survived.push(`${name} (pattern missing)`); continue; }
  if (from === to) { console.log(`SKIP (no-op) ${name}`); continue; }
  fs.writeFileSync(file, original.replace(from, () => to));
  let result;
  try {
    result = spawnSync(process.execPath, ['--test', ...TESTS], { encoding: 'utf8' });
  } finally {
    fs.writeFileSync(file, original);
  }
  const killed = result.status !== 0;
  console.log(`${killed ? 'killed  ' : 'SURVIVED'} ${name}`);
  if (!killed) survived.push(name);
}
console.log(survived.length ? `\nSurvivors: ${survived.join('; ')}` : '\nAll mutants killed.');
process.exit(survived.length ? 1 : 0);
