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
  return { items: [], tools: {}, streaming: null, state: 'starting', sessionId: null, model: null, commands: [], pending: [], lastSeq: 0, result: null };
}

const withItem = (t, item) => ({ ...t, items: [...t.items, item] });

function endStream(t) {
  if (!t.streaming) return t;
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
        model: ev.model || t.model,
        commands: [...new Set([...(ev.slashCommands || []), ...(ev.skills || [])].map(String))],
      };
    case 'state':
      return { ...t, state: ev.state, ...(ev.state === 'stopped' ? { streaming: null } : {}) };
    case 'user':
      return withItem(endStream({ ...t, result: null }), { kind: 'user', text: String(ev.text || '') });
    case 'text-delta': {
      if (parent) return t; // subagent text stays inside its Agent card (Phase 6 nests it)
      if (t.streaming != null) {
        const items = t.items.slice();
        const at = t.streaming;
        items[at] = { ...items[at], text: items[at].text + ev.text };
        return { ...t, items };
      }
      return { ...t, streaming: t.items.length, items: [...t.items, { kind: 'assistant', text: String(ev.text || ''), live: true }] };
    }
    case 'assistant-text': {
      if (parent) return t;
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
      return { ...endStream(t), result: { isError: ev.isError, costUsd: ev.costUsd, durationMs: ev.durationMs, subtype: ev.subtype } };
    default:
      return t;
  }
}

/**
 * The items a panel draws: consecutive top-level read-only tool calls fold into one group, and
 * subagent tool calls stay out of the lead's list (Phase 6 nests them).
 */
export function viewItems(t) {
  const out = [];
  for (const item of t.items) {
    if (item.kind === 'tool' && item.parent) continue;
    const last = out[out.length - 1];
    if (item.kind === 'tool' && READ_LIKE.has(item.name)) {
      if (last?.kind === 'group') { last.tools.push(item); continue; }
      if (last?.kind === 'tool' && READ_LIKE.has(last.name)) { out[out.length - 1] = { kind: 'group', tools: [last, item] }; continue; }
    }
    out.push(item);
  }
  return out;
}

/** Tab-dot state: run, wait, idle, err or off. */
export function dotState(t) {
  if (t.pending.length) return 'wait';
  if (t.state === 'stopped') return 'off';
  if (t.result?.isError) return 'err';
  if (t.state === 'running' || t.streaming != null) return 'run'; // 'starting' waits for a first message, as a resumed chat does
  return 'idle';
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
