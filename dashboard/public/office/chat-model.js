// Chat panel model (DASH-2 Phase 3). Pure: no DOM and no fetch, so the tests import it.
//
// Three pieces:
// - the panel set: which chats have a floating panel, their order in the tray, which one is in front,
//   and where each panel sits (closing hides a panel; the chat keeps running, plan decision E2);
// - the transcript: chat-service events folded into the items a panel draws;
// - small helpers for tool cards, line diffs, the slash menu and the history list.

// ---------- Panel set ----------

export const PANEL_MIN = Object.freeze({ w: 340, h: 240 });
export const PANEL_DEFAULT = Object.freeze({ w: 440, h: 560 });
const CASCADE = 28;

export function createPanels() {
  return { order: [], panels: {}, front: null, z: 0 };
}

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Keeps a panel's header on screen, so it can always be dragged back. */
export function clampRect(rect, viewport) {
  const w = clampNum(Math.round(rect.w), PANEL_MIN.w, Math.max(PANEL_MIN.w, viewport.w - 16));
  const h = clampNum(Math.round(rect.h), PANEL_MIN.h, Math.max(PANEL_MIN.h, viewport.h - 16));
  const x = clampNum(Math.round(rect.x), 80 - w, Math.max(0, viewport.w - 80));
  const y = clampNum(Math.round(rect.y), 0, Math.max(0, viewport.h - 44));
  return { x, y, w, h };
}

/** Where a new panel opens: right side, cascading down-left from the last open one. */
export function nextRect(state, viewport) {
  const w = Math.min(PANEL_DEFAULT.w, viewport.w - 32);
  const h = Math.min(PANEL_DEFAULT.h, viewport.h - 120);
  const openCount = state.order.filter((id) => state.panels[id].open).length;
  const step = (openCount % 6) * CASCADE;
  return clampRect({ x: viewport.w - w - 24 - step, y: 56 + step, w, h }, viewport);
}

/** Opens (or reopens) a panel and brings it to the front. */
export function openPanel(state, id, { title = '', viewport = { w: 1280, h: 800 } } = {}) {
  const existing = state.panels[id];
  const z = state.z + 1;
  const panel = existing
    ? { ...existing, open: true, z, title: title || existing.title }
    : { id, title, open: true, z, rect: nextRect(state, viewport) };
  return {
    ...state,
    z,
    front: id,
    order: existing ? state.order : [...state.order, id],
    panels: { ...state.panels, [id]: panel },
  };
}

/** Hides a panel; the chat keeps running and stays in the tray. */
export function closePanel(state, id) {
  const panel = state.panels[id];
  if (!panel) return state;
  const panels = { ...state.panels, [id]: { ...panel, open: false } };
  return { ...state, panels, front: state.front === id ? topOpen(panels, id) : state.front };
}

/** Drops a panel and its tray chip (a stopped chat that was closed, or a discarded draft). */
export function removePanel(state, id) {
  if (!state.panels[id]) return state;
  const panels = { ...state.panels };
  delete panels[id];
  return { ...state, panels, order: state.order.filter((x) => x !== id), front: state.front === id ? topOpen(panels) : state.front };
}

export function focusPanel(state, id) {
  const panel = state.panels[id];
  if (!panel || !panel.open) return state;
  if (state.front === id && panel.z === state.z) return state;
  const z = state.z + 1;
  return { ...state, z, front: id, panels: { ...state.panels, [id]: { ...panel, z } } };
}

export function movePanel(state, id, rect, viewport) {
  const panel = state.panels[id];
  if (!panel) return state;
  return { ...state, panels: { ...state.panels, [id]: { ...panel, rect: clampRect({ ...panel.rect, ...rect }, viewport) } } };
}

/** Moves a tray chip to a new index (drag to reorder). */
export function reorderPanel(state, id, index) {
  const from = state.order.indexOf(id);
  if (from < 0) return state;
  const order = state.order.filter((x) => x !== id);
  order.splice(clampNum(index, 0, order.length), 0, id);
  return { ...state, order };
}

// ---------- Keyboard reach (Phase 7) ----------

/** Arrow keys on a panel's title bar: a move by `step` px, or a resize with Shift. Null for other keys. */
export function nudgeRect(rect, key, { resize = false, step = 24 } = {}) {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
  if (!d) return null;
  return resize ? { w: rect.w + d[0] * step, h: rect.h + d[1] * step } : { x: rect.x + d[0] * step, y: rect.y + d[1] * step };
}

/**
 * F6 and Shift+F6: the next stop after `current` among the open panels (tray order) and then the tray
 * itself ('tray'). From outside the chat layer it goes to the front panel, or the tray when none is open.
 */
export function cycleStop(state, current, dir = 1) {
  const stops = [...state.order.filter((id) => state.panels[id]?.open), 'tray'];
  const at = stops.indexOf(current);
  if (at < 0) return state.front && state.panels[state.front]?.open ? state.front : stops[0];
  return stops[(at + (dir < 0 ? -1 : 1) + stops.length) % stops.length];
}

/** Shift+Left or Shift+Right on a tray chip moves it one place, as dragging does. */
export function chipMove(state, id, key) {
  const step = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
  const at = state.order.indexOf(id);
  return step && at >= 0 ? reorderPanel(state, id, at + step) : state;
}

/** Swaps a draft panel's local id for the chat id the server gave it, keeping place and position. */
export function renamePanel(state, from, to) {
  const panel = state.panels[from];
  if (!panel || from === to) return state;
  const panels = { ...state.panels, [to]: { ...panel, id: to } };
  delete panels[from];
  return { ...state, panels, order: state.order.map((x) => (x === from ? to : x)), front: state.front === from ? to : state.front };
}

function topOpen(panels, except = null) {
  let best = null;
  for (const p of Object.values(panels)) if (p.open && p.id !== except && (!best || p.z > best.z)) best = p;
  return best ? best.id : null;
}

// ---------- Transcript ----------

const READ_LIKE = new Set(['Read', 'Grep', 'Glob', 'LS', 'WebFetch', 'WebSearch', 'NotebookRead']);
const DENIED = /(denied|blocked|not allowed|permission)/i;

export function createTranscript() {
  return { items: [], tools: {}, streaming: null, state: 'starting', sessionId: null, sessionIds: [], model: null, effort: null, permissionMode: null, commands: [], pending: [], lastSeq: 0, result: null };
}

/** Tools whose work the todo strip shows, so the transcript leaves their cards out. */
export const TASK_TOOLS = new Set(['TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskGet', 'TaskList']);

const withItem = (t, item) => ({ ...t, items: [...t.items, item] });

function endStream(t) {
  if (t.streaming == null) return t; // index 0 is a real stream
  return { ...t, streaming: null };
}

/**
 * Folds one chat-service event into the transcript. Events at or below `lastSeq` are ignored, so a
 * replay after a reconnect never doubles a message. History events (no seq) always apply.
 */
export function applyEvent(t, ev) {
  if (!ev || typeof ev !== 'object') return t;
  if (typeof ev.seq === 'number') {
    if (ev.seq <= t.lastSeq) return t;
    t = { ...t, lastSeq: ev.seq };
  }
  const parent = ev.parentToolUseId || null;
  switch (ev.type) {
    case 'init':
      return {
        ...t,
        sessionId: ev.sessionId || t.sessionId,
        sessionIds: withSessionId(t.sessionIds, ev.sessionId),
        model: ev.model || t.model,
        permissionMode: ev.permissionMode || t.permissionMode,
        effort: ev.effort || t.effort,
        commands: [...new Set([...(ev.slashCommands || []), ...(ev.skills || [])].map(String))],
      };
    case 'settings':
      return { ...t, model: ev.model ?? t.model, effort: ev.effort ?? null, permissionMode: ev.permissionMode || t.permissionMode };
    case 'state':
      return { ...t, state: ev.state, ...(ev.state === 'stopped' ? { streaming: null } : {}) };
    case 'user':
      return withItem(endStream({ ...t, result: null }), { kind: 'user', text: String(ev.text || ''), images: Number(ev.images) || 0 });
    case 'text-delta': {
      if (parent) return t; // the subagent's final text arrives whole, as assistant-text
      if (t.streaming != null) {
        const items = t.items.slice();
        const at = t.streaming;
        items[at] = { ...items[at], text: items[at].text + ev.text };
        return { ...t, items };
      }
      return { ...t, streaming: t.items.length, items: [...t.items, { kind: 'assistant', text: String(ev.text || ''), live: true }] };
    }
    case 'assistant-text': {
      if (parent) {
        // A subagent's words go on its Agent card, newest last.
        const at = t.tools[parent];
        if (at == null) return t;
        const items = t.items.slice();
        items[at] = { ...items[at], said: String(ev.text || '') };
        return { ...t, items };
      }
      if (t.streaming != null) {
        const items = t.items.slice();
        items[t.streaming] = { kind: 'assistant', text: String(ev.text || ''), live: false };
        return { ...t, items, streaming: null };
      }
      return withItem(t, { kind: 'assistant', text: String(ev.text || ''), live: false });
    }
    case 'tool-use': {
      t = endStream(t);
      const tool = { kind: 'tool', id: ev.toolUseId, name: String(ev.name || 'Tool'), input: ev.input || {}, parent, status: 'running', result: null };
      return { ...withItem(t, tool), tools: { ...t.tools, [ev.toolUseId]: t.items.length } };
    }
    case 'tool-result': {
      const at = t.tools[ev.toolUseId];
      if (at == null) return t;
      const items = t.items.slice();
      const denied = ev.isError && DENIED.test(ev.text || '');
      items[at] = { ...items[at], status: denied ? 'denied' : ev.isError ? 'error' : 'done', result: String(ev.text || '') };
      return { ...t, items };
    }
    case 'approval':
    case 'question':
      return { ...t, pending: [...t.pending.filter((p) => p.requestId !== ev.requestId), ev] };
    case 'approval-settled':
      return { ...t, pending: t.pending.filter((p) => p.requestId !== ev.requestId) };
    case 'interrupted':
      return withItem(endStream(t), { kind: 'note', tone: 'muted', text: 'Interrupted.' });
    case 'error':
      return withItem(endStream(t), { kind: 'note', tone: 'error', text: String(ev.message || 'The chat failed.') });
    case 'result':
      if (ev.sessionId && !t.sessionId) t = { ...t, sessionId: ev.sessionId };
      if (ev.sessionId) t = { ...t, sessionIds: withSessionId(t.sessionIds, ev.sessionId) };
      return { ...endStream(t), result: { isError: ev.isError, costUsd: ev.costUsd, durationMs: ev.durationMs, subtype: ev.subtype } };
    default:
      return t;
  }
}

/** Adds a session id to a chat's list once, keeping the order they arrived in. */
export function withSessionId(list, id) {
  const ids = Array.isArray(list) ? list : [];
  return id && !ids.includes(String(id)) ? [...ids, String(id)] : ids;
}

// ---------- Office link (Phase 5) ----------
//
// A chat's Brommie is the telemetry agent whose id is the chat's SDK session id (spike-notes.md 3b), and
// its helpers are the agents whose parentId is that id. A chat keeps every session id it has carried (the
// one it resumed and each one the engine reported since), so the link holds across a resume whether or
// not the engine keeps the id.

/** The chat that owns an agent: its own chat for a lead, its lead's chat for a helper, else null. */
export function chatForAgent(links, agentId, agents = []) {
  if (!agentId) return null;
  const agent = (Array.isArray(agents) ? agents : []).find((a) => a && a.id === agentId);
  const ids = [agentId, agent?.parentId].filter(Boolean);
  for (const link of Array.isArray(links) ? links : []) {
    if (ids.some((id) => (link.sessionIds || []).includes(id))) return link.chatId;
  }
  return null;
}

/**
 * The items a panel draws: consecutive top-level read-only tool calls fold into one group, task-list
 * calls move to the todo strip, and each subagent's tool calls nest under the lead's Agent card as
 * `children`, the way its helpers stand beside the lead in the Office.
 */
export function viewItems(t) {
  const out = [];
  const children = {};
  for (const item of t.items) {
    if (item.kind === 'tool' && item.parent) (children[item.parent] ||= []).push(item);
  }
  for (const raw of t.items) {
    if (raw.kind === 'tool' && raw.parent) continue;
    if (raw.kind === 'tool' && TASK_TOOLS.has(raw.name)) continue;
    const item = raw.kind === 'tool' && children[raw.id] ? { ...raw, children: children[raw.id] } : raw;
    const last = out[out.length - 1];
    if (item.kind === 'tool' && READ_LIKE.has(item.name)) {
      if (last?.kind === 'group') { last.tools.push(item); continue; }
      if (last?.kind === 'tool' && READ_LIKE.has(last.name)) { out[out.length - 1] = { kind: 'group', tools: [last, item] }; continue; }
    }
    out.push(item);
  }
  return out;
}

// ---------- Should-have tier (Phase 6) ----------

/**
 * The current task list, from the lead's own task tools in order. TodoWrite replaces the whole
 * list; TaskCreate adds one (its id comes from the result text, else the next number, as Claude
 * Code numbers them); TaskUpdate changes or deletes one. Returns [{ id, content, status, active }].
 */
export function todoList(t) {
  let list = [];
  for (const item of t.items || []) {
    if (item.kind !== 'tool' || item.parent || item.status === 'denied' || item.status === 'error') continue;
    const i = item.input || {};
    if (item.name === 'TodoWrite' && Array.isArray(i.todos)) {
      list = i.todos.map((x, n) => ({ id: String(n + 1), content: String(x.content || ''), status: x.status || 'pending', active: String(x.activeForm || '') }));
    } else if (item.name === 'TaskCreate') {
      const id = String(item.result || '').match(/#\s*(\d+)/)?.[1] || String(list.length ? Math.max(...list.map((x) => Number(x.id) || 0)) + 1 : 1);
      list = [...list.filter((x) => x.id !== id), { id, content: String(i.subject || ''), status: 'pending', active: String(i.activeForm || '') }];
    } else if (item.name === 'TaskUpdate' && i.taskId != null) {
      const id = String(i.taskId);
      if (i.status === 'deleted') list = list.filter((x) => x.id !== id);
      else list = list.map((x) => (x.id === id ? { ...x, status: i.status || x.status, content: i.subject || x.content, active: i.activeForm || x.active } : x));
    }
  }
  return list;
}

/** "2 of 5 done", and the task in progress, for the strip's one-line summary. */
export function todoSummary(list) {
  if (!list.length) return null;
  const done = list.filter((x) => x.status === 'completed').length;
  const now = list.find((x) => x.status === 'in_progress');
  return { done, total: list.length, now: now ? now.active || now.content : null };
}

/** The plan text an ExitPlanMode request carries, or ''. */
export function planText(input = {}) {
  return typeof input?.plan === 'string' ? input.plan.trim() : '';
}

/**
 * The `@` mention being typed at the caret: { start, query } where `start` is the index of the `@`,
 * or null. The `@` must open the text or follow whitespace, and the query has no spaces.
 */
export function mentionAt(text, caret) {
  const before = String(text || '').slice(0, caret);
  const m = before.match(/(^|\s)@([^\s@]*)$/);
  if (!m) return null;
  return { start: before.length - m[2].length - 1, query: m[2] };
}

/**
 * Files for the mention menu. Ranks a file-name prefix, then a file-name substring, then a path
 * substring; every space-separated word must appear. Shorter paths win ties.
 */
export function matchFiles(files, query, limit = 8) {
  const q = String(query || '').toLowerCase().replace(/\\/g, '/');
  const words = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const f of files || []) {
    const p = String(f).toLowerCase();
    if (!words.every((w) => p.includes(w))) continue;
    const base = p.slice(p.lastIndexOf('/') + 1);
    const score = !q ? 2 : base.startsWith(q) ? 0 : base.includes(q) ? 1 : 2;
    scored.push({ f, score });
    if (!q && scored.length >= limit) break;
  }
  return scored.sort((a, b) => a.score - b.score || a.f.length - b.f.length || a.f.localeCompare(b.f)).slice(0, limit).map((s) => s.f);
}

/** Replaces the mention at `start` with `@path ` and returns { text, caret }. */
export function insertMention(text, caret, start, file) {
  const s = String(text || '');
  const insert = `@${file} `;
  return { text: s.slice(0, start) + insert + s.slice(caret).replace(/^\S*/, '').replace(/^ /, ''), caret: start + insert.length };
}

/** The switcher's choices. Model aliases follow Claude Code; null means the account default. */
export const MODEL_CHOICES = Object.freeze([
  { value: null, label: 'Default model' },
  { value: 'opus', label: 'Opus' },
  { value: 'sonnet', label: 'Sonnet' },
  { value: 'haiku', label: 'Haiku' },
]);
export const EFFORT_CHOICES = Object.freeze([null, 'low', 'medium', 'high', 'xhigh', 'max']);
export const MODE_CHOICES = Object.freeze([
  { value: 'default', label: 'Ask', hint: 'Every edit and command asks you first.' },
  { value: 'plan', label: 'Plan', hint: 'Reads and plans only. Nothing changes until you approve the plan.' },
]);

/** The short model name for the chip: "claude-opus-5-5" -> "Opus 5.5", an alias -> "Opus". */
export function modelLabel(model) {
  const m = String(model || '');
  if (!m) return '';
  const full = m.match(/^claude-([a-z]+)-(\d+)(?:-(\d+))?/i);
  if (full) return `${full[1][0].toUpperCase()}${full[1].slice(1)} ${full[2]}${full[3] ? `.${full[3]}` : ''}`;
  return m[0].toUpperCase() + m.slice(1);
}

/**
 * Reads pasted clipboard items into the shape the server takes: only PNG, JPEG, GIF and WebP,
 * at most `limit`. Pure over a list of { kind, type }, so the filter is tested without a browser.
 */
export function pastedImageItems(items, limit = 4) {
  const ok = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
  return Array.from(items || []).filter((it) => it && it.kind === 'file' && ok.has(it.type)).slice(0, limit);
}

/** Tab-dot state: run, wait, idle, err or off. */
export function dotState(t) {
  if (t.pending.length) return 'wait';
  if (t.state === 'stopped') return 'off';
  if (t.result?.isError) return 'err';
  if (t.state === 'running' || t.streaming != null) return 'run'; // 'starting' waits for a first message, as a resumed chat does
  return 'idle';
}

/**
 * The sentence a panel's status region reads out (Phase 7). The transcript itself is not a live region,
 * because a streamed reply would be read word by word; this line changes only when the state does.
 */
export function statusLine(t) {
  const p = t.pending[0];
  if (p) {
    if (p.type === 'question') return 'The agent is asking you a question.';
    if (p.toolName === 'ExitPlanMode') return 'A plan is waiting for your approval.';
    return `Waiting for your approval: ${p.risk?.act || p.toolName || 'a tool call'}.`;
  }
  if (t.state === 'stopped') return 'Chat stopped.';
  if (t.streaming != null || t.state === 'running') return 'Working on a reply.';
  const last = t.items[t.items.length - 1];
  if (last?.kind === 'note' && last.tone === 'error') return `Error: ${last.text}`;
  if (last?.kind === 'note' && last.text === 'Interrupted.') return 'Interrupted.';
  if (t.result) return t.result.isError ? 'The turn ended with an error.' : 'Reply finished.';
  return '';
}

// ---------- Long transcripts (Phase 7) ----------

export const TRANSCRIPT_WINDOW = 200;

/**
 * Where a panel's drawn window of view items starts. Only the newest `shown` items are drawn (a panel
 * raises `shown` each time the developer asks for earlier ones); the start moves forward in jumps of
 * `slack`, so a new message does not shift every drawn row, and it never passes the end. `start` null
 * means a fresh panel.
 */
export function windowStart(total, start, { shown = TRANSCRIPT_WINDOW, slack = 100 } = {}) {
  if (start == null || start > total) return Math.max(0, total - shown);
  if (total - start > shown + slack) return total - shown;
  return start;
}

// ---------- Tool cards ----------

const shortPath = (p, root) => {
  const s = String(p || '').replace(/\\/g, '/');
  const r = String(root || '').replace(/\\/g, '/').replace(/\/$/, '');
  return r && s.toLowerCase().startsWith(r.toLowerCase() + '/') ? s.slice(r.length + 1) : s;
};

/** One-line label for a tool call: the name and its main argument. */
export function toolSummary(name, input = {}, { root = '' } = {}) {
  const i = input || {};
  switch (name) {
    case 'Read': case 'Write': case 'Edit': case 'MultiEdit': case 'NotebookEdit':
      return shortPath(i.file_path || i.notebook_path, root);
    case 'Grep': return [i.pattern, i.path ? shortPath(i.path, root) : i.glob].filter(Boolean).join(' · ');
    case 'Glob': return [i.pattern, i.path ? shortPath(i.path, root) : ''].filter(Boolean).join(' · ');
    case 'Bash': case 'PowerShell': return String(i.command || '').split('\n')[0];
    case 'WebFetch': return String(i.url || '');
    case 'WebSearch': return String(i.query || '');
    case 'Agent': case 'Task': return [i.subagent_type, i.description].filter(Boolean).join(' · ');
    case 'TodoWrite': return `${(i.todos || []).length} items`;
    case 'Skill': return `/${i.skill || ''}${i.args ? ` ${i.args}` : ''}`;
    default: {
      const first = Object.values(i).find((v) => typeof v === 'string');
      return first ? first.slice(0, 160) : '';
    }
  }
}

const DIFF_LIMIT = 400;

/**
 * Line diff for an Edit card: LCS over lines, trimmed to the changed region plus `context` lines.
 * Returns rows of { op: ' ' | '-' | '+' | '…', text }. Large inputs fall back to remove-all/add-all.
 */
export function lineDiff(before, after, { context = 2 } = {}) {
  const a = String(before ?? '').split('\n');
  const b = String(after ?? '').split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let endA = a.length, endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA -= 1; endB -= 1; }
  const midA = a.slice(start, endA), midB = b.slice(start, endB);
  let mid;
  if (midA.length * midB.length > DIFF_LIMIT * DIFF_LIMIT) {
    mid = [...midA.map((text) => ({ op: '-', text })), ...midB.map((text) => ({ op: '+', text }))];
  } else {
    const n = midA.length, m = midB.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let x = n - 1; x >= 0; x -= 1) for (let y = m - 1; y >= 0; y -= 1) dp[x][y] = midA[x] === midB[y] ? dp[x + 1][y + 1] + 1 : Math.max(dp[x + 1][y], dp[x][y + 1]);
    mid = [];
    let x = 0, y = 0;
    while (x < n || y < m) {
      if (x < n && y < m && midA[x] === midB[y]) { mid.push({ op: ' ', text: midA[x] }); x += 1; y += 1; }
      else if (x < n && (y >= m || dp[x + 1][y] >= dp[x][y + 1])) { mid.push({ op: '-', text: midA[x] }); x += 1; }
      else { mid.push({ op: '+', text: midB[y] }); y += 1; }
    }
  }
  const pre = a.slice(Math.max(0, start - context), start).map((text) => ({ op: ' ', text }));
  const post = a.slice(endA, endA + context).map((text) => ({ op: ' ', text }));
  const rows = [...pre, ...mid, ...post];
  if (start - context > 0) rows.unshift({ op: '…', text: '' });
  if (endA + context < a.length) rows.push({ op: '…', text: '' });
  return rows;
}

/** Diff rows for an Edit, MultiEdit or Write call, or null for any other tool. */
export function toolDiff(name, input = {}) {
  if (name === 'Edit') return lineDiff(input.old_string, input.new_string);
  if (name === 'MultiEdit' && Array.isArray(input.edits)) {
    return input.edits.flatMap((e, n) => [...(n ? [{ op: '…', text: '' }] : []), ...lineDiff(e.old_string, e.new_string)]);
  }
  if (name === 'Write') return String(input.content ?? '').split('\n').slice(0, 60).map((text) => ({ op: '+', text }));
  return null;
}

export const diffCounts = (rows) => ({
  add: (rows || []).filter((r) => r.op === '+').length,
  del: (rows || []).filter((r) => r.op === '-').length,
});

// ---------- Approvals: risk tiers and the bubble (Phase 4, plan decision E3) ----------
//
// Every request can be answered from the panel or the Brommie bubble, and both show the exact
// action. The tier only picks the tag and whether "Allow for this chat" is offered: never for a
// path outside the workspace or a request a guard questioned. The server computes this too and
// refuses allow-session when `canSession` is false, so the page cannot widen it.

/** Workspace files that hold the guards themselves; a write to them is tagged "Guard asked". */
export const GUARD_PATHS = Object.freeze([
  /^scripts\/hooks\//i,
  /^\.claude\/settings(\.local)?\.json$/i,
  /^\.cursor\/hooks\.json$/i,
  /^scripts\/devops-ownership\.json$/i,
]);

const FILE_TOOLS = new Set(['Read', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Glob', 'Grep']);
const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);
const ACT = {
  Read: 'Read a file', Write: 'Write a file', Edit: 'Edit a file', MultiEdit: 'Edit a file', NotebookEdit: 'Edit a notebook',
  Glob: 'Find files', Grep: 'Search files', Bash: 'Run a shell command', PowerShell: 'Run a PowerShell command',
  WebFetch: 'Fetch a web page', WebSearch: 'Search the web', Agent: 'Start a subagent', Task: 'Start a subagent',
  Skill: 'Run a skill', ExitPlanMode: 'Leave plan mode and start the plan', TodoWrite: 'Update the task list',
};
const TARGET_LIMIT = 4000;

/** Splits a path into clean segments, resolving `.` and `..`. */
function segments(p) {
  const out = [];
  for (const part of String(p || '').replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out;
}
const isAbsolute = (p) => /^([a-z]:)?[\\/]/i.test(String(p || '')) || /^[a-z]:$/i.test(String(p || ''));

/**
 * The path relative to the workspace root, or null when it lies outside. A relative path is taken
 * from the root. Case-insensitive, because the workspace lives on Windows.
 */
export function workspaceRelative(p, root) {
  if (!p) return '';
  const rootSegs = segments(root).map((s) => s.toLowerCase());
  if (!isAbsolute(p)) {
    const rel = segments(p);
    const raw = String(p).replace(/\\/g, '/').split('/').filter((s) => s && s !== '.');
    let depth = 0;
    for (const s of raw) { depth += s === '..' ? -1 : 1; if (depth < 0) return null; }
    return rel.join('/');
  }
  if (!rootSegs.length) return null;
  const segs = segments(p);
  const head = segs.slice(0, rootSegs.length).map((s) => s.toLowerCase());
  if (head.length < rootSegs.length || head.some((s, i) => s !== rootSegs[i])) return null;
  return segs.slice(rootSegs.length).join('/');
}

const clipTarget = (s) => (s.length > TARGET_LIMIT ? `${s.slice(0, TARGET_LIMIT)}… (${s.length - TARGET_LIMIT} more characters in the panel)` : s);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The size of the change, in words for the bubble ("+3 −1", "new content, 40 lines", "lines 10–29"). */
function deltaFor(name, input) {
  const i = input || {};
  if (name === 'Edit' || name === 'MultiEdit') {
    const c = diffCounts(toolDiff(name, i));
    return { add: c.add, del: c.del, text: `+${c.add} −${c.del}${name === 'MultiEdit' && Array.isArray(i.edits) ? ` in ${plural(i.edits.length, 'place')}` : ''}` };
  }
  if (name === 'Write') {
    const n = String(i.content ?? '').replace(/\n$/, '').split('\n').length; // a final newline ends a line, it does not add one
    return { add: n, del: 0, text: `whole file, ${plural(n, 'line')}` };
  }
  if (name === 'Read') {
    if (i.offset || i.limit) {
      const from = Number(i.offset) || 1;
      return { text: i.limit ? `lines ${from}–${from + Number(i.limit) - 1}` : `from line ${from}` };
    }
    return { text: 'whole file' };
  }
  return null;
}

/**
 * Risk for one approval request. Returns
 * { tier: 'plain' | 'shell' | 'outside' | 'guard' | 'other', tag, act, target, delta, why, canSession }.
 * `target` is the full action text (command, path, URL), never shortened below TARGET_LIMIT.
 */
export function requestRisk(name, input = {}, { root = '', blockedPath = null, decisionReason = null, canAllowForSession = false } = {}) {
  const i = input || {};
  const mcp = /^mcp__(.+?)__(.+)$/.exec(String(name || ''));
  const act = ACT[name] || (mcp ? `Use ${mcp[2]} (${mcp[1]})` : `Use ${name || 'a tool'}`);
  let tier = 'other', target = '', rel = '';
  if (FILE_TOOLS.has(name)) {
    const p = i.file_path || i.notebook_path || i.path || '';
    rel = p ? workspaceRelative(p, root) : '';
    tier = rel === null ? 'outside' : 'plain';
    const where = rel === null ? String(p).replace(/\//g, '\\') : rel;
    target = name === 'Grep' || name === 'Glob' ? [i.pattern, where ? `in ${where}` : (i.glob || '')].filter(Boolean).join(' ') : where;
  } else if (SHELL_TOOLS.has(name)) {
    tier = 'shell';
    target = String(i.command || '');
  } else if (name === 'ExitPlanMode') {
    target = planText(i) || 'The plan is in the chat above.';
  } else {
    target = toolSummary(name, i);
    if (!ACT[name] || !target) {
      try { target = JSON.stringify(i); } catch { target = ''; }
    }
  }
  if (blockedPath) {
    tier = 'outside';
    if (!target) target = String(blockedPath);
  }
  const reason = decisionReason ? String(decisionReason).trim() : '';
  if (tier !== 'outside' && (reason || (rel && GUARD_PATHS.some((re) => re.test(rel))))) tier = 'guard';
  const tag = { shell: name === 'PowerShell' ? 'PowerShell' : 'Shell', outside: 'Outside workspace', guard: 'Guard asked' }[tier] || null;
  let why = null;
  if (tier === 'outside') why = reason || (blockedPath ? `Blocked path: ${blockedPath}` : 'Outside the workspace. The guards still check this.');
  else if (tier === 'guard') why = reason || 'This file holds a guard or its settings.';
  else if (tier === 'shell') why = i.description ? String(i.description) : 'Runs in the workspace root.';
  return {
    tier, tag, act,
    target: clipTarget(target),
    delta: deltaFor(name, i),
    why,
    canSession: Boolean(canAllowForSession) && tier !== 'outside' && tier !== 'guard',
  };
}

/**
 * A question the bubble can answer: exactly one, single choice, one to four options. Anything
 * larger returns null and the bubble offers Open chat for it.
 */
export function bubbleQuestion(input = {}) {
  const qs = Array.isArray(input?.questions) ? input.questions : [];
  if (qs.length !== 1) return null;
  const q = qs[0] || {};
  const options = Array.isArray(q.options) ? q.options.map((o) => String(o?.label ?? o ?? '')).filter(Boolean) : [];
  if (q.multiSelect || !options.length || options.length > 4 || !q.question) return null;
  return { question: String(q.question), options };
}

/** The bubble's request for a chat: the oldest pending one, with how many wait behind it. */
/**
 * Moves approval bubbles apart when their Brommies stand close together (Phase 7). `boxes` are the
 * bubbles where each would sit on its own ({ x, y, w, h } in the frame). The lowest bubble keeps its
 * place, and each one above it that would overlap a placed bubble climbs above it. A bubble with no
 * room above (y < top) goes below the bubbles it overlaps instead. Returns new boxes in the same order.
 */
export function separateBubbles(boxes, { gap = 8, top = 8 } = {}) {
  const out = boxes.map((b) => ({ ...b }));
  const order = out.map((_, i) => i).sort((a, b) => out[b].y - out[a].y || a - b);
  const placed = [];
  const sideBySide = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x;
  const clash = (a, b) => !sideBySide(a, b) && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
  for (const i of order) {
    const b = out[i];
    for (let tries = 0; tries <= placed.length; tries += 1) {
      const hit = placed.find((p) => clash(b, p));
      if (!hit) break;
      b.y = hit.y - b.h - gap;
    }
    if (b.y < top) {
      const under = placed.filter((p) => !sideBySide(b, p));
      b.y = Math.max(top, ...under.map((p) => p.y + p.h + gap));
    }
    placed.push(b);
  }
  return out;
}

export function bubbleRequest(pending = []) {
  if (!pending.length) return null;
  const sorted = pending.slice().sort((a, b) => String(a.expiresAt || '').localeCompare(String(b.expiresAt || '')));
  return { request: sorted[0], waiting: sorted.length };
}

/** "14:32" until the timeout denies, or "0:00". */
export function countdown(expiresAt, now = Date.now()) {
  const left = Math.max(0, Math.round((Date.parse(expiresAt) - now) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

/** Keys that answer a focused approval. `place`: 'panel' | 'bubble'. Returns a decision or null. */
export function approvalKey(key, place) {
  const k = String(key || '').toLowerCase();
  if (place === 'bubble') return { y: 'allow', n: 'deny', o: 'open' }[k] || null;
  return { 1: 'allow', 2: 'allow-session', 3: 'deny' }[k] || null;
}

// ---------- Slash menu ----------

/** Built-in commands that make sense in a panel. Workspace skills come from the server. */
export const BUILTIN_COMMANDS = Object.freeze([
  { name: 'compact', description: 'Summarise the conversation to free context', kind: 'command' },
  { name: 'context', description: 'Show how much of the context window is used', kind: 'command' },
  { name: 'cost', description: 'Show what this chat has cost so far', kind: 'command' },
]);

/**
 * Filters the slash menu. `query` is the text after the slash. Name prefix matches come first, then
 * name substring matches, then description matches (three letters or more). The result lists
 * skills first, then commands, so the menu shows each section once.
 */
export function filterCommands(list, query, limit = 8) {
  const q = String(query || '').toLowerCase().replace(/^\//, '');
  const scored = [];
  for (const c of list) {
    const name = c.name.toLowerCase();
    let score = -1;
    if (!q || name.startsWith(q)) score = 0;
    else if (name.includes(q)) score = 1;
    else if (q.length >= 3 && String(c.description || '').toLowerCase().includes(q)) score = 2;
    if (score >= 0) scored.push({ c, score: score * 2 + (c.kind === 'skill' ? 0 : 1) });
  }
  const ranked = scored.sort((x, y) => x.score - y.score || x.c.name.localeCompare(y.c.name)).slice(0, limit).map((s) => s.c);
  // One section each: skills first, then commands, keeping the rank inside each.
  return [...ranked.filter((c) => c.kind === 'skill'), ...ranked.filter((c) => c.kind !== 'skill')];
}

/** Merges the server's skill list with the commands a live chat reported in its `init`. */
export function mergeCommands(skills, reported = []) {
  const byName = new Map();
  for (const s of skills || []) byName.set(s.name, { ...s, kind: 'skill' });
  for (const c of BUILTIN_COMMANDS) if (!byName.has(c.name)) byName.set(c.name, c);
  for (const name of reported) if (!byName.has(name) && !name.startsWith('_')) byName.set(name, { name, description: '', kind: 'command' });
  return [...byName.values()];
}

// ---------- History ----------

/** Groups history rows into Live now, Today, Yesterday, This week and Earlier. */
export function groupHistory(sessions, now = Date.now()) {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  const today = day.getTime();
  const groups = [
    { label: 'Live now', rows: [] }, { label: 'Today', rows: [] }, { label: 'Yesterday', rows: [] },
    { label: 'This week', rows: [] }, { label: 'Earlier', rows: [] },
  ];
  for (const s of sessions || []) {
    const t = Number(s.lastModified) || 0;
    const g = s.openChatId ? 0 : t >= today ? 1 : t >= today - 864e5 ? 2 : t >= today - 6 * 864e5 ? 3 : 4;
    groups[g].rows.push(s);
  }
  return groups.filter((g) => g.rows.length);
}
