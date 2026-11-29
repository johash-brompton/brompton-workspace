// @ts-nocheck
// Ported verbatim (pure logic, no DOM) from dashboard/public/office/chat-model.js for Lane K (DASH-6).
// Kept untyped on purpose: the transcript shape is owned by the server events, and parity with the
// legacy tests matters more than types here.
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
  return {
    items: [], tools: {}, streaming: null, state: 'starting', sessionId: null, sessionIds: [], model: null, effort: null, permissionMode: null, commands: [], pending: [], lastSeq: 0, result: null,
    // Phase 8: the latest context breakdown, the used count after each reply, compactions, cache share.
    context: null, contextTurns: [], compactions: [], cache: null,
    // DASH-3: the task profile and ticket, what the profile let through (by tool call, until its card
    // exists), and the strip's counts.
    profile: null, ticket: null, autoAllowed: {}, gate: { allowed: 0, asked: 0, refused: 0 },
    // DASH-3 Phase 5: the chat's subagents, keyed by the lead's Agent call id, in start order, and the
    // SDK task id of each (task_updated names only its task).
    crew: {}, crewOrder: [], taskIndex: {},
    // DASH-5 D8: the knowledge panels this chat's `show_panel` opened, oldest first.
    panels: [],
  };
}

// ---------- Subagents (DASH-3 Phase 5) ----------

/** Tools that start a subagent. */
export const AGENT_TOOLS = new Set(['Agent', 'Task']);
const ASYNC_LAUNCH = /^\s*Async agent launched/i;

function blankHelper(id, seed = {}) {
  return {
    id, taskId: null, type: '', description: '', prompt: '', background: null,
    status: 'working', activity: '', summary: '', report: '', error: '', lastToolName: '',
    toolUses: 0, durationMs: 0, tokens: 0, turnDone: null, asked: false, ...seed,
  };
}

const userTurns = (t) => t.items.reduce((n, i) => n + (i.kind === 'user' ? 1 : 0), 0);

function withHelper(t, id, patch) {
  const cur = t.crew[id];
  const next = { ...(cur || blankHelper(id)), ...patch };
  // A helper that has just finished remembers the turn, so the dock can fold it after the lead's next one.
  if (next.status !== 'working' && (!cur || cur.status === 'working')) next.turnDone = userTurns(t);
  return {
    ...t,
    crew: { ...t.crew, [id]: next },
    crewOrder: t.crewOrder.includes(id) ? t.crewOrder : [...t.crewOrder, id],
    taskIndex: next.taskId ? { ...t.taskIndex, [next.taskId]: id } : t.taskIndex,
  };
}

const TASK_END = { completed: 'done', failed: 'error', killed: 'stopped' };

/** Folds one `subagent` event into the crew. Events for an unknown call, or a background shell, are dropped. */
function applySubagent(t, ev) {
  const id = ev.toolUseId || (ev.taskId ? t.taskIndex[ev.taskId] : null);
  if (!id) return t;
  if (!t.crew[id]) {
    // Only a subagent opens a tab: the SDK also reports background shells as tasks.
    if (ev.phase !== 'started' || (ev.taskType && ev.taskType !== 'local_agent')) return t;
  }
  const cur = t.crew[id] || blankHelper(id);
  const patch = {};
  if (ev.taskId) patch.taskId = String(ev.taskId);
  if (ev.subagentType) patch.type = String(ev.subagentType);
  if (typeof ev.background === 'boolean') patch.background = ev.background;
  if (ev.prompt) patch.prompt = String(ev.prompt);
  if (ev.usage) Object.assign(patch, { toolUses: Number(ev.usage.toolUses) || cur.toolUses, durationMs: Number(ev.usage.durationMs) || cur.durationMs, tokens: Number(ev.usage.tokens) || cur.tokens });
  if (ev.lastToolName) patch.lastToolName = String(ev.lastToolName);
  if (ev.phase === 'started' && ev.description) patch.description = String(ev.description);
  if (ev.phase === 'progress') {
    if (ev.description) patch.activity = String(ev.description);
    if (ev.summary) patch.summary = String(ev.summary);
  }
  if (ev.error) patch.error = String(ev.error);
  if (ev.report) patch.report = String(ev.report);
  const ended = TASK_END[ev.status];
  // The first end wins: a notification after task_updated must not turn an error back into done.
  if (ended && cur.status === 'working') patch.status = ended;
  return withHelper(t, id, patch);
}

/** The Agent call's own card started a helper; a foreground call's result is its report. */
function helperFromCall(t, ev) {
  const i = ev.input || {};
  return withHelper(t, ev.toolUseId, {
    type: String(i.subagent_type || t.crew[ev.toolUseId]?.type || 'general-purpose'),
    description: String(i.description || ''),
    prompt: String(i.prompt || ''),
    background: typeof i.run_in_background === 'boolean' ? i.run_in_background : t.crew[ev.toolUseId]?.background ?? null,
  });
}

function helperResult(t, ev) {
  const cur = t.crew[ev.toolUseId];
  const text = String(ev.text || '');
  // A background helper's result is only "Async agent launched"; its report comes in task_notification.
  if (ASYNC_LAUNCH.test(text)) return withHelper(t, cur.id, { background: true });
  if (cur.status !== 'working') return cur.report || !text ? t : withHelper(t, cur.id, { report: text });
  if (ev.isError) return withHelper(t, cur.id, { status: 'error', error: cur.error || text.slice(0, 2000) });
  return withHelper(t, cur.id, { status: 'done', report: cur.report || text });
}

/** The helper (lead Agent call id) a tool call belongs to, following nested calls up, or null for the lead. */
export function helperOf(t, toolUseId) {
  let at = toolUseId ? t.tools[toolUseId] : null;
  let id = null;
  for (let guard = 0; at != null && guard < 8; guard += 1) {
    const item = t.items[at];
    if (!item?.parent) break;
    id = item.parent;
    at = t.tools[item.parent];
  }
  return id && t.crew[id] ? id : null;
}

/** A parked request's owner: the helper whose tool call it is, else null (the main panel). */
export function requestOwner(t, p) {
  return p?.toolUseId ? helperOf(t, p.toolUseId) : null;
}

/** The main panel's requests, without any helper's. */
export function mainPending(t) {
  return t.pending.filter((p) => !requestOwner(t, p));
}

/** One helper's requests. */
export function helperPending(t, id) {
  return t.pending.filter((p) => requestOwner(t, p) === id);
}

const WRITE_NAMES = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const FILE_NAMES = new Set(['Read', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'NotebookRead']);

/**
 * Everything one helper did, oldest first: its tool calls and its words (items whose parent is its call,
 * and nested helpers' items under them), plus the files it touched. No cap: the helper panel shows all.
 */
export function helperSteps(t, id) {
  const mine = new Set([id]);
  const steps = [];
  for (const item of t.items) {
    if (!item.parent || !mine.has(item.parent)) continue;
    steps.push(item);
    if (item.kind === 'tool' && AGENT_TOOLS.has(item.name)) mine.add(item.id);
  }
  const files = new Map();
  for (const s of steps) {
    const p = s.kind === 'tool' && FILE_NAMES.has(s.name) ? String(s.input?.file_path || s.input?.notebook_path || '') : '';
    if (p && s.status !== 'denied') files.set(p, files.get(p) === 'write' || WRITE_NAMES.has(s.name) ? 'write' : 'read');
  }
  return { steps, files: [...files].map(([path, how]) => ({ path, how })) };
}

/** The short duration on a tab: "6 s", "1 m 20 s". */
export function shortDuration(ms) {
  const s = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} m${s % 60 ? ` ${s % 60} s` : ''}`;
}

const TYPE_LABEL = { 'general-purpose': 'General', Explore: 'Explore', Plan: 'Plan' };
export const helperLabel = (type) => TYPE_LABEL[type] || type || 'Helper';

const STEP_VERB = { Read: 'Reading', Grep: 'Searching', Glob: 'Searching', Write: 'Writing', Edit: 'Editing', MultiEdit: 'Editing', NotebookEdit: 'Editing', Bash: 'Running', PowerShell: 'Running', WebFetch: 'Fetching', WebSearch: 'Searching the web for' };

/** DASH-5 D7: what a helper is doing right now, from its latest tool call ("Reading chat-service.mjs"), or '' before its first. */
export function liveStep(steps) {
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const s = steps[i];
    if (s.kind !== 'tool') continue;
    const verb = STEP_VERB[s.name] || `Using ${s.name}`;
    const target = ['Read', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(s.name) ? baseName(s.input?.file_path || s.input?.notebook_path) : toolSummary(s.name, s.input).slice(0, 60);
    return target ? `${verb} ${target}` : verb;
  }
  return '';
}

export const DOCK_OPEN_MAX = 2;
export const FOLD_MS = 5000;

/**
 * DASH-5 D7: the working helpers whose panel should open by itself, in start order. A helper opens once (`seen`
 * holds those that did); one that finds both places taken stays a tab and is offered again when a place frees up.
 * `open` is the ids now open.
 */
export function autoOpenIds(t, { open = [], seen = [], auto = true, max = DOCK_OPEN_MAX } = {}) {
  if (!auto) return [];
  const free = Math.max(0, max - open.length);
  return t.crewOrder.filter((id) => t.crew[id].status === 'working' && !seen.includes(id) && !open.includes(id)).slice(0, free);
}

/** Open helpers that should fold now: finished, opened by itself, not pinned, and `ms` since they finished. */
export function foldIds({ open = [], autoIds = [], pinned = [], finishedAt = {}, now = 0, ms = FOLD_MS, working = [] }) {
  return open.filter((id) => autoIds.includes(id) && !pinned.includes(id) && !working.includes(id) && finishedAt[id] != null && now - finishedAt[id] >= ms);
}

/**
 * The tabs, in start order, with each one's state and lines: working, waiting (it has a parked request),
 * done, error or stopped. `now` is the live line: the ask, the error, the report's first line, or the SDK's
 * summary, its latest activity, or the task.
 */
export function crewList(t) {
  return t.crewOrder.map((id) => {
    const k = t.crew[id];
    const asks = helperPending(t, id);
    const { steps } = helperSteps(t, id);
    const tools = steps.filter((s) => s.kind === 'tool').length;
    const state = asks.length ? 'waiting' : k.status;
    // One plain line for a tab: markdown marks dropped, as the tab shows text, not rendered markdown.
    const firstLine = (s) => (String(s || '').split('\n').map((x) => x.replace(/[`*_#>]+/g, '').trim()).find(Boolean) || '');
    let now;
    if (state === 'waiting') {
      const p = asks[0];
      now = `Waiting for you: ${p.type === 'question' ? 'a question' : p.risk?.act || p.toolName || 'an approval'}`;
    } else if (state === 'error') now = firstLine(k.error) || 'Stopped with an error';
    else if (state === 'stopped') now = 'Stopped';
    else if (state === 'done') now = firstLine(k.report) || 'Done';
    else now = k.summary || liveStep(steps) || k.activity || (k.lastToolName ? `Using ${k.lastToolName}` : 'Starting');
    return {
      id, type: k.type, label: helperLabel(k.type), task: k.description, background: k.background === true,
      state, now, steps: Math.max(tools, k.toolUses), durationMs: k.durationMs, turnDone: k.turnDone, asks: asks.length,
    };
  });
}

export const DOCK_MAX = 4;

/**
 * The dock's rows: helpers that finished before the lead's latest turn fold into one "N done" row, and past
 * `max` the rest fold into "+N more" (unless `all`). A working, waiting or `open` helper never folds.
 */
export function dockRows(t, { max = DOCK_MAX, all = false, open = null, keepDone = false } = {}) {
  const list = crewList(t);
  const turns = userTurns(t);
  const isOpen = (id) => (Array.isArray(open) ? open.includes(id) : id === open);
  const active = (k) => k.state === 'working' || k.state === 'waiting' || isOpen(k.id);
  const folded = keepDone ? [] : list.filter((k) => !active(k) && k.turnDone != null && k.turnDone < turns);
  const shown = list.filter((k) => !folded.includes(k));
  // An open or asking helper past the limit still shows, taking the last places.
  const must = all ? [] : shown.slice(max).filter((k) => isOpen(k.id) || k.state === 'waiting');
  const rows = all ? shown : [...shown.slice(0, Math.max(0, max - must.length)), ...must];
  return { rows, more: shown.length - rows.length, done: folded.length };
}

/** Helpers still at work, so the chat is not idle while its lead's turn has ended. */
export const crewWorking = (t) => t.crewOrder.filter((id) => t.crew[id].status === 'working').length;

/** A helper's first request: the panel opens on its own the first time a helper asks (D11). */
export function firstAsks(t) {
  return t.crewOrder.filter((id) => !t.crew[id].asked && helperPending(t, id).length);
}

/** Marks helpers as having asked, so a panel opens on its own only once per helper. */
export function markAsked(t, ids) {
  if (!ids.length) return t;
  const crew = { ...t.crew };
  for (const id of ids) if (crew[id]) crew[id] = { ...crew[id], asked: true };
  return { ...t, crew };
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
    case 'panel':
      return ev.panel?.id && !t.panels.some((p) => p.id === ev.panel.id) ? { ...t, panels: [...t.panels, ev.panel] } : t;
    case 'settings':
      return { ...t, model: ev.model ?? t.model, effort: ev.effort ?? null, permissionMode: ev.permissionMode || t.permissionMode, modeNote: ev.modeNote || null };
    case 'state': {
      if (ev.state !== 'stopped') return { ...t, state: ev.state };
      // A stopped chat's helpers stop with it.
      for (const id of t.crewOrder) if (t.crew[id].status === 'working') t = withHelper(t, id, { status: 'stopped' });
      return { ...t, state: ev.state, streaming: null };
    }
    case 'subagent':
      return applySubagent(t, ev);
    case 'user':
      return withItem(endStream({ ...t, result: null }), { kind: 'user', text: String(ev.text || ''), images: Number(ev.images) || 0, ...(ev.uuid ? { uuid: String(ev.uuid) } : {}) });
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
      // A subagent's words are one of its steps, shown in its own panel (Phase 5), never in the main one.
      if (parent) return withItem(t, { kind: 'assistant', text: String(ev.text || ''), live: false, parent });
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
      const early = t.autoAllowed?.[ev.toolUseId];
      if (early) {
        tool.allowedBy = early;
        const { [ev.toolUseId]: _used, ...rest } = t.autoAllowed;
        t = { ...t, autoAllowed: rest };
      }
      t = { ...withItem(t, tool), tools: { ...t.tools, [ev.toolUseId]: t.items.length } };
      return !parent && AGENT_TOOLS.has(tool.name) && ev.toolUseId ? helperFromCall(t, ev) : t;
    }
    case 'started':
      return { ...t, profile: ev.profile ? String(ev.profile) : null, ticket: ev.ticket ? String(ev.ticket) : null };
    case 'auto-approved': {
      // DASH-3: the profile let this call through without asking. Its card shows why.
      const gate = { ...t.gate, allowed: t.gate.allowed + 1 };
      const reason = String(ev.reason || 'Allowed by profile');
      const at = ev.toolUseId ? t.tools[ev.toolUseId] : null;
      if (at == null) return ev.toolUseId ? { ...t, gate, autoAllowed: { ...t.autoAllowed, [ev.toolUseId]: reason } } : { ...t, gate };
      const items = t.items.slice();
      items[at] = { ...items[at], allowedBy: reason };
      return { ...t, gate, items };
    }
    case 'tool-result': {
      const at = t.tools[ev.toolUseId];
      if (at == null) return t;
      const items = t.items.slice();
      const denied = ev.isError && DENIED.test(ev.text || '');
      items[at] = { ...items[at], status: denied ? 'denied' : ev.isError ? 'error' : 'done', result: String(ev.text || '') };
      t = { ...t, items };
      return t.crew[ev.toolUseId] ? helperResult(t, ev) : t;
    }
    case 'approval':
    case 'question': {
      const isNew = ev.type === 'approval' && !t.pending.some((p) => p.requestId === ev.requestId);
      if (isNew) t = { ...t, gate: { ...t.gate, asked: t.gate.asked + 1 } };
      return { ...t, pending: [...t.pending.filter((p) => p.requestId !== ev.requestId), ev] };
    }
    case 'approval-settled':
      return { ...t, pending: t.pending.filter((p) => p.requestId !== ev.requestId) };
    case 'interrupted':
      return withItem(endStream(t), { kind: 'note', tone: 'muted', text: 'Interrupted.' });
    case 'error':
      return withItem(endStream(t), { kind: 'note', tone: 'error', text: String(ev.message || 'The chat failed.') });
    case 'result':
      if (ev.sessionId && !t.sessionId) t = { ...t, sessionId: ev.sessionId };
      if (ev.sessionId) t = { ...t, sessionIds: withSessionId(t.sessionIds, ev.sessionId) };
      return {
        ...endStream(t),
        result: { isError: ev.isError, costUsd: ev.costUsd, durationMs: ev.durationMs, subtype: ev.subtype },
        cache: ev.cache ?? t.cache,
        // D14: cumulative for the session, so the newest result replaces the last.
        usage: { costUsd: typeof ev.costUsd === 'number' ? ev.costUsd : null, tokens: ev.tokens || null },
      };
    case 'hook': {
      // A hook message names its tool, not its call (hookTarget says which card it joins).
      if (ev.decision === 'deny' || ev.decision === 'block') t = { ...t, gate: { ...t.gate, refused: t.gate.refused + 1 } };
      const at = hookTarget(t.items, ev.toolName);
      if (at < 0) return t;
      const items = t.items.slice();
      const hook = { event: String(ev.hookEvent || ''), decision: String(ev.decision || 'note'), text: String(ev.text || '') };
      items[at] = { ...items[at], hooks: [...(items[at].hooks || []), hook] };
      return { ...t, items };
    }
    case 'context':
      if (!ev.context) return t;
      return { ...t, context: ev.context, contextTurns: [...t.contextTurns, ev.context.used].slice(-100) };
    case 'compact':
      return withItem(endStream({ ...t, compactions: [...t.compactions, { trigger: ev.trigger || null, preTokens: Number(ev.preTokens) || null }] }), {
        kind: 'note', tone: 'muted', compact: true,
        text: `Context compacted${ev.trigger === 'manual' ? '' : ' automatically'}${ev.preTokens ? ` at ${formatTokens(ev.preTokens)}` : ''}. Older messages above are what you saw; the agent now works from a summary of them.`,
      });
    case 'rewound': {
      // Everything from the chosen message on goes; its text goes back to the composer (the page does that).
      const at = t.items.findIndex((i) => i.kind === 'user' && i.uuid === ev.uuid);
      if (at < 0) return t;
      const items = t.items.slice(0, at);
      const tools = {};
      items.forEach((item, i) => { if (item.kind === 'tool') tools[item.id] = i; });
      // One context reading per reply, one reply per message of yours: keep the readings for the kept messages.
      const kept = items.filter((i) => i.kind === 'user').length;
      // Helpers started after the chosen message go with it.
      const crewOrder = t.crewOrder.filter((cid) => cid in tools);
      const crew = Object.fromEntries(crewOrder.map((cid) => [cid, t.crew[cid]]));
      const taskIndex = Object.fromEntries(Object.entries(t.taskIndex).filter(([, cid]) => cid in tools));
      return { ...t, items: [...items, { kind: 'note', tone: 'ok', text: rewoundNote(ev) }], tools, streaming: null, pending: [], result: null, contextTurns: t.contextTurns.slice(0, kept), crew, crewOrder, taskIndex };
    }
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
  for (const raw of t.items) {
    // DASH-3 Phase 5: a subagent's steps and words live in its own panel, never in the main transcript.
    if (raw.parent) continue;
    if (raw.kind === 'tool' && TASK_TOOLS.has(raw.name)) continue;
    // The lead's Agent call is one plain line that opens the helper's tab.
    const helper = raw.kind === 'tool' ? t.crew?.[raw.id] : null;
    const item = helper ? { ...raw, helper: { status: helper.status, label: helperLabel(helper.type) } } : raw;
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

/**
 * The switcher's choices. D12: a panel chat starts on Sonnet 5.5 at medium, so there is no "Default"
 * entry; the aliases follow Claude Code. A full id the engine reports is added by the switcher.
 */
export const MODEL_CHOICES = Object.freeze([
  { value: 'claude-sonnet-5-5', label: 'Sonnet 5.5' },
  { value: 'opus', label: 'Opus' },
  { value: 'sonnet', label: 'Sonnet' },
  { value: 'haiku', label: 'Haiku' },
]);
export const EFFORT_CHOICES = Object.freeze(['low', 'medium', 'high', 'xhigh', 'max']);
export const MODE_CHOICES = Object.freeze([
  { value: 'auto', label: 'Auto', hint: 'A classifier approves routine calls. The hooks still refuse what they refuse, and anything a hook or your ask rules flag still asks you.' },
  { value: 'default', label: 'Ask', hint: 'Every edit and command asks you first.' },
  { value: 'plan', label: 'Plan', hint: 'Reads and plans only. Nothing changes until you approve the plan.' },
]);

/** The switcher label for a mode value ("auto" -> "Auto"). */
export function modeLabel(mode) {
  return MODE_CHOICES.find((m) => m.value === mode)?.label || (mode ? String(mode) : '');
}

/**
 * D14: a chat's running cost and tokens in a few characters ("$0.16 · 210k tokens"), or '' before the
 * first reply. Both come from the latest SDK result, which is cumulative for the session.
 */
export function usageLine(usage) {
  if (!usage) return '';
  const parts = [];
  if (typeof usage.costUsd === 'number') parts.push(`$${usage.costUsd.toFixed(2)}`);
  if (usage.tokens && Number(usage.tokens.total) > 0) parts.push(`${formatTokens(usage.tokens.total)} tokens`);
  return parts.join(' · ');
}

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
  // A background helper outlives its lead's turn (sdk-notes.md §10): the chat is still at work.
  if (t.crewOrder?.length && crewWorking(t)) return 'run';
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
  const helpers = t.crewOrder?.length ? crewWorking(t) : 0;
  if (helpers) return `Idle, ${helpers} helper${helpers === 1 ? '' : 's'} still working.`;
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

// ---------- Later tier (Phase 8) ----------
//
// Context usage, hook output and rewind. The SDK supplies each one (later-tier-sdk.md in the DASH-2
// folder): `getContextUsage({ detail: 'summary' })` after every reply, `hook_response` messages with
// `includeHookEvents`, and `rewindFiles` plus `resumeSessionAt` for rewind.

/** The ring turns yellow from 50% and red from 85% (developer, 2026-11-14); the banner shows from 85%. */
export const CONTEXT_LEVELS = Object.freeze({ half: 50, full: 85, urgent: 92 });

export function contextLevel(pct) {
  const p = Number(pct) || 0;
  if (p >= CONTEXT_LEVELS.full) return 'full';
  if (p >= CONTEXT_LEVELS.half) return 'half';
  return 'ok';
}

/** The banner under the panel header, or null below 85%. */
export function contextBanner(ctx) {
  const p = Math.round(Number(ctx?.pct) || 0);
  if (p < CONTEXT_LEVELS.full) return null;
  if (p >= CONTEXT_LEVELS.urgent) return { tone: 'full', text: `Context ${p}% full. The next reply may compact the chat. Start a new chat if the next task is unrelated.` };
  return { tone: 'warn', text: `Context ${p}% full. Claude Code will compact this chat soon, and older detail will be summarised.` };
}

/** "54.0k", "913k", "1M": short token counts for the meter. */
export function formatTokens(n) {
  const v = Math.max(0, Number(n) || 0);
  if (v >= 1e6) return `${+(v / 1e6).toFixed(1)}M`;
  if (v >= 1e5) return `${Math.round(v / 1e3)}k`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)}k`;
  return String(Math.round(v));
}

const baseName = (p) => String(p || '').replace(/\\/g, '/').split('/').pop();
const sumOf = (list) => list.reduce((a, x) => a + (Number(x.tokens) || 0), 0);
const byTokens = (a, b) => b.tokens - a.tokens;
const kindSum = (cats, kind) => cats.filter((c) => c.kind === kind).reduce((a, c) => a + (Number(c.tokens) || 0), 0);

/**
 * Slims the SDK's context-usage answer to what the popup draws, grouped the way a developer acts on it:
 * this conversation (the part that grows), instructions and memory, tools, skills and agents, the
 * compaction reserve, tools not loaded yet, and free space. Every 'used' category lands in exactly one
 * group, so the groups add up to `used`.
 */
export function contextSummary(raw, { root = '' } = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const cats = Array.isArray(raw.categories) ? raw.categories : [];
  const cat = (id) => cats.filter((c) => c.id === id).reduce((a, c) => a + (Number(c.tokens) || 0), 0);
  const mb = raw.messageBreakdown || {};

  // This conversation: tool results by tool, replies, your messages, and the rest of the messages total.
  // The SDK's attachment count overlaps the setup groups, so the rest is worked out, not read.
  const conversation = cat('messages');
  const tools = (mb.toolCallsByType || [])
    .map((x) => ({ name: String(x.name), tokens: Number(x.resultTokens) || 0 }))
    .filter((x) => x.tokens > 0)
    .sort(byTokens);
  const toolResults = sumOf(tools);
  const replies = (Number(mb.assistantMessageTokens) || 0) + (Number(mb.toolCallTokens) || 0);
  const yours = Number(mb.userMessageTokens) || 0;
  const convItems = [];
  if (toolResults) {
    convItems.push({ label: 'Tool results', tokens: toolResults });
    for (const x of tools.slice(0, 3)) convItems.push({ label: x.name, tokens: x.tokens, indent: true, tool: x.name });
    if (tools.length > 3) convItems.push({ label: tools.slice(3).map((x) => x.name).join(', '), tokens: sumOf(tools.slice(3)), indent: true });
  }
  if (replies) convItems.push({ label: "Claude's replies and tool calls", tokens: replies });
  if (yours) convItems.push({ label: 'Your messages', tokens: yours });
  const rest = conversation - toolResults - replies - yours;
  if (rest > 0) convItems.push({ label: 'Reminders and listings Claude Code adds', tokens: rest });

  const memoryFiles = (raw.memoryFiles || [])
    .map((f) => ({
      label: f.type === 'AutoMem' ? `${baseName(f.path)} (auto memory)` : workspaceRelative(f.path, root) || baseName(f.path),
      tokens: Number(f.tokens) || 0,
    }))
    .sort(byTokens);
  const instructions = {
    id: 'instructions', label: 'Instructions and memory', note: 'Loaded at the start of every chat here',
    tokens: cat('system_prompt') + cat('memory_files'),
    items: [...memoryFiles, { label: 'System prompt', tokens: cat('system_prompt') }].sort(byTokens),
  };

  const servers = (raw.mcpInstructions || []).map((s) => ({ label: `Server instructions: ${s.serverName}`, tokens: Number(s.tokens) || 0 })).sort(byTokens);
  const toolsGroup = {
    id: 'tools', label: 'Tools', note: 'Built-in tools and connected servers',
    tokens: cat('system_tools') + cat('mcp_tools') + cat('mcp_instructions'),
    items: [{ label: 'Built-in tools', tokens: cat('system_tools') }, ...(cat('mcp_tools') ? [{ label: 'Loaded server tools', tokens: cat('mcp_tools') }] : []), ...servers],
  };

  const sk = raw.skills || {};
  const agents = Array.isArray(raw.agents) ? raw.agents : [];
  const topSkills = (sk.skillFrontmatter || []).map((s) => ({ name: String(s.name), tokens: Number(s.tokens) || 0 })).sort(byTokens).slice(0, 3);
  const skillItems = [];
  if (cat('skills')) skillItems.push({ label: `${sk.includedSkills ?? sk.totalSkills ?? ''} skills`.trim(), tokens: cat('skills') });
  if (topSkills.length) skillItems.push({ label: `largest: ${topSkills.map((s) => s.name).join(', ')}`, tokens: sumOf(topSkills), indent: true });
  if (cat('custom_agents')) skillItems.push({ label: `${agents.length} agents`, tokens: cat('custom_agents') });
  const skills = { id: 'skills', label: 'Skills and agents', note: 'Names and descriptions only', tokens: cat('skills') + cat('custom_agents'), items: skillItems };

  const known = new Set(['messages', 'system_prompt', 'memory_files', 'system_tools', 'mcp_tools', 'mcp_instructions', 'skills', 'custom_agents']);
  const other = cats.filter((c) => c.kind === 'used' && !known.has(c.id));
  const groups = [
    { id: 'conversation', label: 'This conversation', note: 'Grows with every message and tool result', tokens: conversation, items: convItems },
    instructions, toolsGroup, skills,
  ];
  if (other.length) groups.push({ id: 'other', label: 'Other', note: '', tokens: sumOf(other), items: other.map((c) => ({ label: String(c.name), tokens: Number(c.tokens) || 0 })) });

  const notLoaded = {};
  for (const t of raw.mcpTools || []) if (!t.isLoaded) notLoaded[t.serverName] = (notLoaded[t.serverName] || 0) + (Number(t.tokens) || 0);
  const deferredItems = Object.entries(notLoaded).map(([name, tokens]) => ({ label: `Server tools: ${name}`, tokens })).sort(byTokens);
  if (cat('system_tools_deferred')) deferredItems.push({ label: 'More built-in tools', tokens: cat('system_tools_deferred') });

  const used = Number(raw.totalTokens) || 0;
  const max = Number(raw.rawMaxTokens) || Number(raw.maxTokens) || 0;
  const reserve = kindSum(cats, 'buffer');
  return {
    used,
    max,
    pct: Number.isFinite(Number(raw.percentage)) ? Number(raw.percentage) : max ? Math.round((used / max) * 100) : 0,
    compactAt: raw.isAutoCompactEnabled === false ? null : Number(raw.autoCompactThreshold) || (max && reserve ? max - reserve : null),
    model: raw.model ? String(raw.model) : null,
    groups,
    reserve,
    free: kindSum(cats, 'free'),
    deferred: { tokens: kindSum(cats, 'deferred'), items: deferredItems },
    biggestFile: memoryFiles[0] || null,
  };
}

/** Share of a reply's input read from the prompt cache, 0 to 100, or null without usage. */
export function cacheShare(usage) {
  if (!usage || typeof usage !== 'object') return null;
  const read = Number(usage.cache_read_input_tokens) || 0;
  const total = read + (Number(usage.input_tokens) || 0) + (Number(usage.cache_creation_input_tokens) || 0);
  return total ? Math.round((read / total) * 100) : null;
}

/** How many calls each top-level tool made in this transcript, for the insights. */
export function toolCallCounts(t) {
  const counts = {};
  for (const item of t?.items || []) if (item.kind === 'tool' && !item.parent) counts[item.name] = (counts[item.name] || 0) + 1;
  return counts;
}

/**
 * Short, plain insights under the breakdown, each { id, tone ('' or 'warn'), title, text }. `turns` is
 * the used count after each reply, oldest first; `compactions` the compaction events so far.
 */
export function contextInsights(ctx, { turns = [], cache = null, compactions = [], toolCounts = {} } = {}) {
  if (!ctx) return [];
  const out = [];
  const convGroup = ctx.groups.find((g) => g.id === 'conversation');
  const conv = convGroup?.tokens || 0;
  const setup = ctx.used - conv;
  if (turns.length >= 2) {
    const last = turns[turns.length - 1] - turns[turns.length - 2];
    const avg = (turns[turns.length - 1] - turns[0]) / (turns.length - 1);
    let text = `About ${formatTokens(Math.max(0, avg))} per reply so far.`;
    let tone = '';
    if (ctx.compactAt && avg > 0) {
      const left = Math.floor(Math.max(0, ctx.compactAt - ctx.used) / avg);
      text += left > 1000
        ? ' At that rate this chat has room for more than 1,000 replies before it compacts.'
        : ` At that rate it compacts in about ${left} ${left === 1 ? 'reply' : 'replies'}.`;
      if (left <= 20) tone = 'warn';
    }
    out.push({ id: 'rate', tone, title: last >= 0 ? `Last reply added ${formatTokens(last)}` : `Last reply freed ${formatTokens(-last)}`, text });
  }
  if (ctx.used && setup > conv) {
    const big = ctx.biggestFile && ctx.biggestFile.tokens >= 2000 ? ` ${ctx.biggestFile.label} alone is ${formatTokens(ctx.biggestFile.tokens)}, in every chat in this workspace.` : '';
    out.push({ id: 'setup', tone: '', title: "Most of what's used is setup, not this chat", text: `${formatTokens(setup)} of ${formatTokens(ctx.used)} is loaded before you type.${big}` });
  }
  const top = convGroup?.items.find((i) => i.tool);
  if (top && top.tokens >= 1000) {
    const calls = toolCounts[top.tool];
    out.push({ id: 'tool', tone: '', title: `${top.tool} output is the biggest part of this conversation`, text: `${formatTokens(top.tokens)}${calls ? ` over ${calls} ${calls === 1 ? 'call' : 'calls'}` : ''}. Long logs and file contents fill the window fastest.` });
  }
  if (cache != null) out.push({ id: 'cache', tone: '', title: `${cache}% of the last reply's input came from the cache`, text: cache >= 50 ? 'Repeating the setup each turn costs little.' : 'Most of it was sent fresh this turn.' });
  const n = compactions.length;
  const lastPre = n ? compactions[n - 1].preTokens : null;
  out.push({ id: 'compact', tone: '', title: n ? `Compacted ${n === 1 ? 'once' : `${n} times`}` : 'No compaction yet in this chat', text: n ? `${lastPre ? `The last one started at ${formatTokens(lastPre)}. ` : ''}Detail from before then lives in a summary.` : '' });
  return out;
}

const HOOK_TEXT_LIMIT = 4000;
const clipHook = (s) => (s.length > HOOK_TEXT_LIMIT ? `${s.slice(0, HOOK_TEXT_LIMIT)}…` : s);

/**
 * What a hook said on a tool call, or null when it said nothing worth showing (telemetry's `{}`, an
 * allow with no reason). Reads the hook's JSON output (permissionDecision and its reason, decision
 * 'block', systemMessage, additionalContext) and, for a blocking exit code 2, its stderr. Returns
 * { decision: 'deny' | 'ask' | 'allow' | 'block' | 'note' | 'error', text }.
 */
export function hookSaid({ output = '', stdout = '', stderr = '', exitCode = null, outcome = 'success' } = {}) {
  const raw = String(output || stdout || '').trim();
  const err = String(stderr || '').trim();
  if (exitCode === 2) return { decision: 'deny', text: clipHook(err || raw || 'The hook blocked this call.') };
  let json = null;
  if (raw.startsWith('{')) {
    try {
      json = JSON.parse(raw);
    } catch {
      json = null;
    }
  }
  if (json) {
    const specific = json.hookSpecificOutput || {};
    const reason = String(specific.permissionDecisionReason || json.reason || '').trim();
    const decision = specific.permissionDecision || (json.decision === 'block' ? 'block' : null);
    if (decision === 'deny' || decision === 'ask' || decision === 'block') return { decision, text: clipHook(reason || String(json.systemMessage || '')) };
    if (decision === 'allow' && reason) return { decision: 'allow', text: clipHook(reason) };
    const note = String(json.systemMessage || specific.additionalContext || '').trim();
    return note ? { decision: 'note', text: clipHook(note) } : null;
  }
  if (outcome === 'error' || (exitCode != null && exitCode !== 0)) return { decision: 'error', text: clipHook(err || raw || `The hook failed (exit ${exitCode}).`) };
  return raw ? { decision: 'note', text: clipHook(raw) } : null;
}

/**
 * Which card a hook's message belongs to. A hook message carries no tool_use_id, but Pre- and
 * PostToolUse hooks run after the call is made and before its result arrives, so it belongs to the
 * oldest card with that tool name still running; failing that, the newest card with that name.
 */
export function hookTarget(items, toolName) {
  let newest = -1;
  for (let i = 0; i < items.length; i += 1) {
    const it = items[i];
    if (it.kind !== 'tool' || it.name !== toolName) continue;
    if (it.status === 'running') return i;
    newest = i;
  }
  return newest;
}

/** What rewinding to one of your messages removes, or null if the message is not in this chat. */
export function rewindPlan(t, uuid) {
  const items = t?.items || [];
  const at = uuid ? items.findIndex((i) => i.kind === 'user' && i.uuid === uuid) : -1;
  if (at < 0) return null;
  const after = items.slice(at);
  const count = (pred) => after.filter(pred).length;
  return {
    at,
    text: items[at].text,
    images: items[at].images || 0,
    messages: count((i) => i.kind === 'user'),
    replies: count((i) => i.kind === 'assistant'),
    tools: count((i) => i.kind === 'tool' && !i.parent && !TASK_TOOLS.has(i.name)),
  };
}

/** A dry-run file rewind as the dialog shows it: workspace-relative paths and the line counts. */
export function filePreview(result, { root = '' } = {}) {
  const r = result || {};
  const files = (r.filesChanged || []).map((f) => workspaceRelative(f, root) || String(f));
  return { canRewind: Boolean(r.canRewind), files, insertions: Number(r.insertions) || 0, deletions: Number(r.deletions) || 0, error: r.error ? String(r.error) : null };
}

/** The transcript note after a rewind. */
export function rewoundNote(ev) {
  const n = ev?.files;
  const files = n == null ? 'Files on disk were not changed.' : n === 0 ? 'No file needed restoring.' : `${n} ${n === 1 ? 'file was' : 'files were'} restored.`;
  return `Rewound to here. The conversation after this point is gone. ${files}`;
}

// ---------- Chats keep their state (DASH-5 Phase 3) ----------

const finite = (n) => typeof n === 'number' && Number.isFinite(n);
const validRect = (r) => Boolean(r) && typeof r === 'object' && finite(r.x) && finite(r.y) && finite(r.w) && finite(r.h);

/**
 * What to keep in this browser so the open panels come back after a reload: each chat's place, size, whether it
 * was open and its stacking, the tray order and the panel in front. Drafts and History are not chats and are left out.
 */
export function serializePanels(state) {
  const saved = {};
  for (const id of state.order) {
    const p = state.panels[id];
    if (!p || id === 'history' || id.startsWith('draft-')) continue;
    saved[id] = { rect: { ...p.rect }, open: p.open === true, z: p.z };
  }
  const openIds = Object.keys(saved).filter((id) => saved[id].open).sort((a, b) => saved[b].z - saved[a].z);
  return { v: 1, front: saved[state.front]?.open ? state.front : openIds[0] || null, order: Object.keys(saved), panels: saved };
}

/**
 * Puts a saved layout back onto the panels of the chats the server still has. A saved chat that is gone is
 * dropped, a chat the layout never saw keeps its new panel, a rect is pulled back on screen, and anything that
 * is not a layout leaves `state` as it was (same object).
 */
export function restorePanels(state, saved, viewport) {
  if (!saved || typeof saved !== 'object' || saved.v !== 1 || !saved.panels || typeof saved.panels !== 'object') return state;
  const panels = { ...state.panels };
  let z = state.z;
  let changed = false;
  for (const id of Object.keys(panels)) {
    const s = saved.panels[id];
    if (!s || !validRect(s.rect)) continue;
    const zi = finite(s.z) ? s.z : panels[id].z;
    panels[id] = { ...panels[id], rect: clampRect(s.rect, viewport), open: s.open === true, z: zi };
    z = Math.max(z, zi);
    changed = true;
  }
  if (!changed) return state;
  const first = Array.isArray(saved.order) ? saved.order.filter((id) => panels[id]) : [];
  const order = [...new Set([...first, ...state.order])];
  const front = panels[saved.front]?.open ? saved.front : panels[state.front]?.open ? state.front : order.find((id) => panels[id].open) || null;
  return { ...state, panels, order, z, front };
}

/**
 * A resumed chat's earlier part is read from disk into its own transcript (`earlier`). Its helpers join the
 * live chat's tabs here: their entries, and their steps, which are the items that carry a parent. Items are
 * only appended, so every index the live chat holds stays right (a finished step is never looked up again). Each folds as done once the developer sends
 * the next message.
 */
export function withEarlierHelpers(t, earlier) {
  const ids = earlier.crewOrder.filter((id) => !t.crew[id]);
  if (!ids.length) return t;
  const crew = { ...t.crew };
  for (const id of ids) crew[id] = { ...earlier.crew[id], turnDone: 0 };
  const items = [...t.items, ...earlier.items.filter((item) => item.parent)];
  return { ...t, crew, crewOrder: [...ids, ...t.crewOrder], items, taskIndex: { ...earlier.taskIndex, ...t.taskIndex } };
}

/** The line History shows under its search box: today's approval prompts, hook asks counted apart. */
export function promptsLine(today) {
  if (!today) return '';
  const n = Number(today.prompts) || 0;
  const hooks = Number(today.hookAsks) || 0;
  const main = n ? `${n} approval prompt${n === 1 ? '' : 's'} today` : 'No approval prompts today';
  return `${main}${hooks ? `, plus ${hooks} from hook asks` : ''}.`;
}
