// DASH-5 Phase 4 mutant check (AGENTS.md section 2 rule 4): flip one changed logic line at a time and confirm the
// tests fail, then restore it. Run from the workspace (or worktree) root:
//   node .scratch/work/DASH-5/mutants-phase4.mjs
// chat-dock.js, chat-panels.js and the DOM half of knowledge-panels.js hold DOM code that node tests cannot import;
// they are checked live in the browser pane (see the plan's Session log). Patterns stay on one line so a CRLF
// checkout does not hide them.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const SM = 'dashboard/session-model.mjs';
const MODEL = 'dashboard/public/office/chat-model.js';
const KP = 'dashboard/public/office/knowledge-panels.js';
const PAN = 'dashboard/office-panels.mjs';
const SVC = 'dashboard/chat-service.mjs';
const ENG = 'dashboard/chat-engine.mjs';
const RT = 'dashboard/chat-routes.mjs';
const SRV = 'dashboard/server.mjs';
const TESTS = ['dashboard/office-phase4.test.mjs', 'dashboard/session-model.test.mjs', 'dashboard/chat-panels.test.mjs'];

const MUTANTS = [
  // session-model.mjs: the helper link
  [SM, 'no key is accepted', "if (!key || ev.parentToolUseId) return false;", "if (ev.parentToolUseId) return false;"],
  [SM, 'a helper of a helper is linked', "if (!key || ev.parentToolUseId) return false;", "if (!key) return false;"],
  [SM, 'background shells are helpers', "if (ev.taskType && ev.taskType !== 'local_agent') return false;", "if (false) return false;"],
  [SM, 'task id unsafe characters kept', "const HELPER_ID_SAFE = /[^A-Za-z0-9_-]/g;", "const HELPER_ID_SAFE = /[^]/g;"],
  [SM, 'lead found by session id only', "(s) => s.id === ev.leadId || s.chatId === ev.leadId", "(s) => s.id === ev.leadId"],
  [SM, 'lead found by chat id only', "(s) => s.id === ev.leadId || s.chatId === ev.leadId", "(s) => s.chatId === ev.leadId"],
  [SM, 'a helper can lead', "if (!parent || parent.parentId) return false;", "if (!parent) return false;"],
  [SM, 'no parent is accepted', "if (!parent || parent.parentId) return false;", "if (parent?.parentId) return false;"],
  [SM, 'progress creates a helper', "if (ev.phase !== 'started' || !makeRoom(state)) return false;", "if (!makeRoom(state)) return false;"],
  [SM, 'no room is checked', "if (ev.phase !== 'started' || !makeRoom(state)) return false;", "if (ev.phase !== 'started') return false;"],
  [SM, 'helper gets no parent id', "helper.parentId = parent.id;", "helper.parentId = null;"],
  [SM, 'helper gets no type', "helper.subagentType = String(ev.subagentType || '').slice(0, 100);", "helper.subagentType = '';"],
  [SM, 'helper keeps its own zone', "helper.zone = parent.zone;", "helper.zone = 'workshop';"],
  [SM, 'blocked lead blocks the helper', "parent.activityState === 'blocked' ? 'scanning' : parent.activityState;", "parent.activityState;"],
  [SM, 'helper activity ignores the lead', "parent.activityState === 'blocked' ? 'scanning' : parent.activityState;", "'scanning';"],
  [SM, 'helper ignores the ticket', "if (parent.ticketId) {", "if (false) {"],
  [SM, 'helper ticket source not parent', "helper.ticketSource = 'parent';", "helper.ticketSource = 'prompt';"],
  [SM, 'helper line is not the task', "helper.message = String(ev.description || 'Helper started').slice(0, 160);", "helper.message = 'Helper started';"],
  [SM, 'a finished helper is revived', "if (FINISHED_STATUSES.has(helper.runStatus)) return false;", "if (false) return false;"],
  [SM, 'completed is not done', "const HELPER_END = { completed: 'done', failed: 'error', killed: 'stopped', stopped: 'stopped' };", "const HELPER_END = { completed: 'error', failed: 'error', killed: 'stopped', stopped: 'stopped' };"],
  [SM, 'failed is not an error', "const HELPER_END = { completed: 'done', failed: 'error', killed: 'stopped', stopped: 'stopped' };", "const HELPER_END = { completed: 'done', failed: 'done', killed: 'stopped', stopped: 'stopped' };"],
  [SM, 'killed is not stopped', "const HELPER_END = { completed: 'done', failed: 'error', killed: 'stopped', stopped: 'stopped' };", "const HELPER_END = { completed: 'done', failed: 'error', killed: 'done', stopped: 'stopped' };"],
  [SM, 'stopped is not stopped', "const HELPER_END = { completed: 'done', failed: 'error', killed: 'stopped', stopped: 'stopped' };", "const HELPER_END = { completed: 'done', failed: 'error', killed: 'stopped', stopped: 'done' };"],
  [SM, 'only a notification ends a helper', "if (end && (ev.phase === 'notification' || ev.phase === 'updated')) {", "if (end && ev.phase === 'notification') {"],
  [SM, 'any phase ends a helper', "if (end && (ev.phase === 'notification' || ev.phase === 'updated')) {", "if (end) {"],
  [SM, 'an error ends as done', "parkHelper(helper, end === 'error' ? 'error' : 'done', now);", "parkHelper(helper, 'done', now);"],
  [SM, 'a stop stays done', "if (end === 'stopped') helper.runStatus = 'stopped';", "if (false) helper.runStatus = 'stopped';"],
  [SM, 'progress sets no action', "const action = actionForTool(ev.lastToolName, '');", "const action = null;"],
  [SM, 'progress sets no summary', "if (ev.summary) helper.message = String(ev.summary).slice(0, 160);", "if (false) helper.message = String(ev.summary).slice(0, 160);"],
  [SM, 'progress without summary blanks the line', "if (ev.summary) helper.message = String(ev.summary).slice(0, 160);", "helper.message = String(ev.summary || '').slice(0, 160);"],
  [SM, 'progress does not touch the helper', "if (ev.phase === 'progress') {", "if (ev.phase === 'never') {"],
  [SM, 'zone still idle-lounge', "if (session.zone === 'idle-lounge') return { ...session, zone: 'general' };", "if (false) return { ...session, zone: 'general' };"],
  [SM, 'saved idle-lounge zone kept', "if (session.zone === 'idle-lounge') return { ...session, zone: 'general' };", "if (session.zone === 'idle-lounge') return { ...session, zone: 'idle-lounge' };"],
  [SM, 'parked helper zone renamed back', "helper.zone = 'general';", "helper.zone = 'idle-lounge';"],
  [SM, 'idle standby zone renamed back', "zone: fallback?.zone || 'general',", "zone: fallback?.zone || 'idle-lounge',"],
  [SM, 'bridge ignores helper events', "if (ev.type !== 'subagent' || !leadId) return false;", "if (true) return false;"],
  [SM, 'bridge never remembers the lead', "if (ev.type === 'init' && ev.sessionId) leads.set(ev.chatId, ev.sessionId);", "if (false) leads.set(ev.chatId, ev.sessionId);"],
  [SM, 'bridge remembers a lead without a session', "if (ev.type === 'init' && ev.sessionId) leads.set(ev.chatId, ev.sessionId);", "if (ev.type === 'init') leads.set(ev.chatId, ev.sessionId);"],
  [SM, 'bridge passes the chat id as lead', "{ ...ev, leadId }", "{ ...ev, leadId: ev.chatId }"],
  // chat-model.js: live step, auto-open, fold
  [MODEL, 'summary no longer wins over the live step', "now = k.summary || liveStep(steps) || k.activity", "now = liveStep(steps) || k.summary || k.activity"],
  [MODEL, 'live step never shown', "now = k.summary || liveStep(steps) || k.activity", "now = k.summary || k.activity"],
  [MODEL, 'live step skips the newest call', "for (let i = steps.length - 1; i >= 0; i -= 1) {", "for (let i = steps.length - 2; i >= 0; i -= 1) {"],
  [MODEL, 'live step takes a non-tool item', "if (s.kind !== 'tool') continue;", "if (false) continue;"],
  [MODEL, 'read verb wrong', "Read: 'Reading', Grep: 'Searching'", "Read: 'Opening', Grep: 'Searching'"],
  [MODEL, 'bash verb wrong', "Bash: 'Running', PowerShell: 'Running'", "Bash: 'Doing', PowerShell: 'Running'"],
  [MODEL, 'unknown tool verb wrong', "STEP_VERB[s.name] || `Using ${s.name}`", "STEP_VERB[s.name] || s.name"],
  [MODEL, 'file target is a full path', "? baseName(s.input?.file_path || s.input?.notebook_path) :", "? String(s.input?.file_path || s.input?.notebook_path || '') :"],
  [MODEL, 'target text not capped', "toolSummary(s.name, s.input).slice(0, 60)", "toolSummary(s.name, s.input)"],
  [MODEL, 'no target drops the verb', "return target ? `${verb} ${target}` : verb;", "return target ? `${verb} ${target}` : '';"],
  [MODEL, 'three helpers open', "export const DOCK_OPEN_MAX = 2;", "export const DOCK_OPEN_MAX = 3;"],
  [MODEL, 'fold after 4 s', "export const FOLD_MS = 5000;", "export const FOLD_MS = 4000;"],
  [MODEL, 'auto-open ignores the switch', "if (!auto) return [];", "if (false) return [];"],
  [MODEL, 'auto-open ignores free places', "const free = Math.max(0, max - open.length);", "const free = max;"],
  [MODEL, 'auto-open opens finished helpers', "t.crew[id].status === 'working' && !seen.includes(id)", "!seen.includes(id)"],
  [MODEL, 'auto-open opens a helper twice', "&& !seen.includes(id) && !open.includes(id)", "&& !open.includes(id)"],
  [MODEL, 'auto-open reopens an open helper', "&& !seen.includes(id) && !open.includes(id)", "&& !seen.includes(id)"],
  [MODEL, 'auto-open skips in start order', "t.crewOrder.filter((id) => t.crew[id].status === 'working'", "[...t.crewOrder].reverse().filter((id) => t.crew[id].status === 'working'"],
  [MODEL, 'fold takes a hand-opened helper', "open.filter((id) => autoIds.includes(id) && !pinned.includes(id)", "open.filter((id) => !pinned.includes(id)"],
  [MODEL, 'fold takes a pinned helper', "open.filter((id) => autoIds.includes(id) && !pinned.includes(id)", "open.filter((id) => autoIds.includes(id)"],
  [MODEL, 'fold takes a working helper', "&& !working.includes(id) && finishedAt[id] != null", "&& finishedAt[id] != null"],
  [MODEL, 'fold too early', "now - finishedAt[id] >= ms", "now - finishedAt[id] >= ms - 1500"],
  [MODEL, 'fold too late', "now - finishedAt[id] >= ms", "now - finishedAt[id] > ms + 1000"],
  [MODEL, 'dock hides the open list', "(Array.isArray(open) ? open.includes(id) : id === open)", "(id === open)"],
  [MODEL, 'dock list ignored for overflow', "slice(max).filter((k) => isOpen(k.id) || k.state === 'waiting')", "slice(max).filter((k) => k.id === open || k.state === 'waiting')"],
  [MODEL, 'panel events dropped', "case 'panel':", "case 'panel-x':"],
  [MODEL, 'a panel is added twice', "!t.panels.some((p) => p.id === ev.panel.id) ?", "true ?"],
  [MODEL, 'an empty panel is added', "ev.panel?.id && !t.panels", "!t.panels"],
  // office-panels.mjs
  [PAN, 'html is a kind', "['markdown', 'mermaid', 'code']", "['markdown', 'mermaid', 'code', 'html']"],
  [PAN, 'content limit lifted', "if (i.content.length > PANEL_LIMIT)", "if (false)"],
  [PAN, 'content limit off by one', "if (i.content.length > PANEL_LIMIT)", "if (i.content.length >= PANEL_LIMIT)"],
  [PAN, 'title limit lifted', "if (title.length > TITLE_LIMIT)", "if (false)"],
  [PAN, 'title limit off by one', "if (title.length > TITLE_LIMIT)", "if (title.length >= TITLE_LIMIT)"],
  [PAN, 'blank title', "if (!title) return", "if (false) return"],
  [PAN, 'blank content', "typeof i.content !== 'string' || !i.content.trim()", "typeof i.content !== 'string'"],
  [PAN, 'non-code language kept', "i.kind === 'code' && typeof i.language === 'string' && LANGUAGE.test(i.language)", "typeof i.language === 'string' && LANGUAGE.test(i.language)"],
  [PAN, 'any language kept', "i.kind === 'code' && typeof i.language === 'string' && LANGUAGE.test(i.language)", "i.kind === 'code' && typeof i.language === 'string'"],
  [PAN, 'title not trimmed', "typeof i.title === 'string' ? i.title.trim() : ''", "typeof i.title === 'string' ? i.title : ''"],
  [PAN, 'any id is a panel id', "const ID = /^p-\\d{13}-[a-f0-9]{6}$/;", "const ID = /^.*$/;"],
  [PAN, 'a panel can be overwritten', "{ flag: 'wx' }", "{ flag: 'w' }"],
  [PAN, 'a damaged file is trusted', "return checked.panel && rec.id === id ?", "return checked.panel ?"],
  [PAN, 'a file under another name is served', "rec.id === id ? {", "true ? {"],
  [PAN, 'list is oldest first', "names.sort().reverse()", "names.sort()"],
  [PAN, 'list ignores the limit', ".slice(0, limit)", ""],
  [PAN, 'list carries content', "return rec ? { id: rec.id, title: rec.title, kind: rec.kind,", "return rec ? { id: rec.id, content: rec.content, title: rec.title, kind: rec.kind,"],
  // chat-service.mjs, chat-engine.mjs, chat-routes.mjs, server.mjs
  [SVC, 'show_panel asks every time', "if (name === SHOW_PANEL_TOOL) return", "if (name === 'never') return"],
  [SVC, 'any office tool is allowed', "if (name === SHOW_PANEL_TOOL) return", "if (name.startsWith('mcp__office__')) return"],
  [SVC, 'no office server offered', "if (panels && typeof engine.showPanelServer === 'function') {", "if (false) {"],
  [SVC, 'server offered without a store', "if (panels && typeof engine.showPanelServer === 'function') {", "if (typeof engine.showPanelServer === 'function') {"],
  [SVC, 'a null server is attached', "if (server) options = {", "if (true) options = {"],
  [SVC, 'office server under another name', "mcpServers: { ...(options.mcpServers || {}), office: server }", "mcpServers: { ...(options.mcpServers || {}), other: server }"],
  [SVC, 'invalid panel is saved', "if (checked.error) return { ok: false, text: checked.error };", "if (false) return { ok: false, text: checked.error };"],
  [SVC, 'a failed save says ok', "return { ok: false, text: 'The panel could not be saved.' };", "return { ok: true, text: 'The panel could not be saved.' };"],
  [SVC, 'a panel is not announced', "emit(chat, { type: 'panel', panel: rec });", ""],
  [SVC, 'panel saved without its chat', "rec = panels.save({ chatId: chat.id, sessionId: chat.sessionId, panel: checked.panel });", "rec = panels.save({ chatId: null, sessionId: null, panel: checked.panel });"],
  [ENG, 'tool under another name', "'show_panel',", "'panel',"],
  [ENG, 'tool without zod is built', "if (!z || typeof sdk.tool !== 'function' || typeof sdk.createSdkMcpServer !== 'function') return null;", "if (typeof sdk.tool !== 'function') return null;"],
  [ENG, 'an error result reads as ok', "isError: !out.ok", "isError: false"],
  [ENG, 'kinds not limited by the schema', "kind: z.enum(PANEL_KINDS)", "kind: z.string()"],
  [ENG, 'server under another name', "createSdkMcpServer({ name: 'office',", "createSdkMcpServer({ name: 'panels',"],
  [RT, 'a bad panel id is read', "const rec = panels && isPanelId(panelMatch[1]) ? panels.get(panelMatch[1]) : null;", "const rec = panels ? panels.get(panelMatch[1]) : null;"],
  [RT, 'a missing panel answers 200', "if (!rec) sendJson(res, 404, { error: 'That panel was not found.' });", "if (false) sendJson(res, 404, { error: 'That panel was not found.' });"],
  [RT, 'list ignores the store', "panels: panels ? panels.list({ limit: 50 }) : []", "panels: []"],
  // knowledge-panels.js (pure half)
  [KP, 'a closed panel reopens', "if (layout.closed.includes(id)) return { open: false };", "if (false) return { open: false };"],
  [KP, 'saved place ignored', "const rect = layout.open[id] || {", "const rect = {"],
  [KP, 'cascade not stepped', "x: 24 + (index % 6) * 28, y: 70 + (index % 6) * 28,", "x: 24, y: 70,"],
  [KP, 'min width lost', "const w = Math.max(320, Math.min(rect.w, viewport.w - 16));", "const w = Math.min(rect.w, viewport.w - 16);"],
  [KP, 'min height lost', "const h = Math.max(200, Math.min(rect.h, viewport.h - 16));", "const h = Math.min(rect.h, viewport.h - 16);"],
  [KP, 'panel can leave the screen', "x: Math.max(0, Math.min(rect.x, viewport.w - 80)),", "x: rect.x,"],
  [KP, 'panel can sink off the screen', "y: Math.max(0, Math.min(rect.y, viewport.h - 44)),", "y: rect.y,"],
  [KP, 'layout version unchecked', "if (!v || v.v !== 1 || typeof v.open !== 'object' || !Array.isArray(v.closed))", "if (!v)"],
  [KP, 'bad rect kept', "if ([r?.x, r?.y, r?.w, r?.h].every(Number.isFinite))", "if (true)"],
  [KP, 'closed list unbounded', "closed: v.closed.map(String).slice(-CLOSED_LIMIT)", "closed: v.closed.map(String)"],
  [KP, 'closing keeps it open', "export const withClosed = (layout, id) => ({ v: 1, open: Object.fromEntries(Object.entries(layout.open).filter(([k]) => k !== id)),", "export const withClosed = (layout, id) => ({ v: 1, open: layout.open,"],
  [KP, 'closing is not recorded', "closed: [...layout.closed.filter((x) => x !== id), id].slice(-CLOSED_LIMIT) });", "closed: layout.closed });"],
  [KP, 'closed list grows with repeats', "closed: [...layout.closed.filter((x) => x !== id), id]", "closed: [...layout.closed, id]"],
  [KP, 'opening leaves it closed', "closed: layout.closed.filter((x) => x !== id) });", "closed: layout.closed });"],
  [KP, 'opening keeps extra fields', "[id]: { x: rect.x, y: rect.y, w: rect.w, h: rect.h } }", "[id]: rect }"],
  [KP, 'diagram url is not an image', "`data:image/svg+xml;charset=utf-8,${encodeURIComponent(String(svg))}`", "`data:text/html;charset=utf-8,${encodeURIComponent(String(svg))}`"],
  [KP, 'diagram url not encoded', "encodeURIComponent(String(svg))}`", "String(svg)}`"],
  [KP, 'mermaid labels allowed as html', "securityLevel: 'strict'", "securityLevel: 'loose'"],
  [KP, 'mermaid html labels on', "htmlLabels: false, flowchart: { htmlLabels: false }", "htmlLabels: true, flowchart: { htmlLabels: true }"],
];

const survived = [];
for (const [file, name, from, to] of MUTANTS) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) continue;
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
