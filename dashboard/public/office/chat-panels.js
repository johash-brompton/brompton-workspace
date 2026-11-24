// Chat panels for the Agent Office (DASH-2 Phase 3).
//
// Floating glass panels over the Office, one per chat, plus a tray (bottom right) with New chat,
// History, a chip per chat and the live count. Closing a panel hides it and the chat keeps running
// (plan decision E2); Stop is a separate button. Panels talk to chat-routes.mjs: one server-sent
// event stream for every chat, and JSON POSTs that api-token.js signs.
//
// Approvals (Phase 4): each parked request shows as a dialog in its panel and as a bubble on its
// Brommie (chat-bubbles.js), both with the exact action. Alt+A moves focus to the oldest request
// without ever taking it while you type.
//
// Safety: model text only reaches the page through chat-markdown.js (escaped first) or textContent.
// Office link (Phase 5): the focused panel lights its Brommie and helpers (`chat-focus`), a click on a
// Brommie that has a panel opens that panel (`office-agent-click`), and Locate asks the Office camera to
// follow the chat's Brommie (`office-follow-agent`). All three are window events keyed by session id.
//
// Frame budget: panels never touch the 3D canvas; transcript updates are batched to one per frame,
// and a closed panel has no DOM.

import '/api-token.js'; // signs every POST, whatever order the page loads modules in
import { renderMarkdown, escapeHtml } from './chat-markdown.js';
import {
  createPanels, openPanel, closePanel, removePanel, focusPanel, movePanel, reorderPanel, renamePanel,
  serializePanels, restorePanels, withEarlierHelpers, promptsLine,
  createTranscript, applyEvent, viewItems, dotState, toolSummary, toolDiff, diffCounts,
  filterCommands, mergeCommands, groupHistory, PANEL_DEFAULT,
  requestRisk, countdown, approvalKey, bubbleRequest, withSessionId, chatForAgent,
  todoList, todoSummary, planText, mentionAt, matchFiles, insertMention, pastedImageItems,
  MODEL_CHOICES, EFFORT_CHOICES, MODE_CHOICES, modelLabel, modeLabel, usageLine,
  nudgeRect, cycleStop, chipMove, statusLine, windowStart, TRANSCRIPT_WINDOW,
  contextLevel, contextBanner, contextInsights, formatTokens, toolCallCounts, rewindPlan,
  mainPending, requestOwner, firstAsks, markAsked, crewList, workspaceRelative,
} from './chat-model.js';
import { createBubbles } from './chat-bubbles.js';
import { createDock, dockPlace } from './chat-dock.js';
import { createCrewTags } from './chat-crew-tags.js';
import { createKnowledgePanels, KNOWLEDGE_KEY } from './knowledge-panels.js';
import { setCover } from './office-anchors.js';

const host = document.getElementById('view-office');
const HISTORY_ID = 'history';
const SOLID_KEY = 'office-chat-solid';
const AUTO_KEY = 'office-helper-autoopen'; // DASH-5 D7: the tray switch, on unless set to 0
const LAYOUT_KEY = 'office-chat-layout'; // DASH-5 Phase 3: where each chat's panel was, kept in this browser
// Skills with no task profile yet (DASH-3: /refine-story and /teach-me moved into the picker).
const STARTERS = ['bearings', 'wiki-lint'];
// Picker groups, in order. A profile's `group` picks one.
const PROFILE_GROUPS = [
  { id: 'chat', label: 'Chat' },
  { id: 'notes', label: 'Ticket notes', note: 'writes .wiki/ and .scratch/work/' },
  { id: 'workflow', label: 'Workflow', note: 'writes workflow files' },
  { id: 'code', label: 'Code' },
];
// Shown but not pickable until the ship profile exists (DASH-3 Phase 4).
const PLANNED_PROFILES = [{ id: 'implement-ticket', label: 'Implement ticket', command: '/implement-ticket', group: 'code', hint: 'Phase 4', planned: true }];

let panels = createPanels();
const chats = new Map(); // id -> { t: transcript, title, draft, error, history: [] }
const views = new Map(); // id -> panel DOM refs (open panels only)
let status = { ready: false, blocker: null, live: 0, softLimit: 6 };
let skills = [];
let profiles = [{ id: 'default', label: 'Default', allows: 'Every tool. Every write asks you.' }];
let tickets = []; // ticket folders, newest first, for the picker's ticket box
let mentionFiles = null; // loaded on the first `@`
let workspaceRoot = '';
let draftSeq = 0;
let menuSeq = 0;
let connectedOnce = false;

// ---------- Small DOM helpers ----------

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

const viewport = () => ({ w: host.clientWidth || window.innerWidth, h: host.clientHeight || window.innerHeight });

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, method === 'GET' ? { cache: 'no-store' } : { method, body: JSON.stringify(body || {}) });
  let data = {};
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new Error(data.error || `${res.status} ${res.statusText}`);
  return data;
}

const when = (ms) => {
  if (!ms) return '';
  const d = new Date(ms);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (ms >= today.getTime()) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (ms >= today.getTime() - 6 * 864e5) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
};

// ---------- Layer and tray ----------

const layer = h('div', { class: 'chat-layer', 'aria-label': 'Chats' });
let solid = false;
try { solid = localStorage.getItem(SOLID_KEY) === '1'; } catch { /* storage blocked */ }
layer.classList.toggle('chat-solid', solid);
let autoOpen = true;
try { autoOpen = localStorage.getItem(AUTO_KEY) !== '0'; } catch { /* storage blocked */ }
// Keys typed in a panel belong to the panel, not the Office camera.
layer.addEventListener('keydown', (ev) => ev.stopPropagation());

const tray = h('nav', { class: 'chat-tray', 'aria-label': 'Chats' });
const trayChips = h('div', { class: 'chat-tray-chips' });
const trayCount = h('span', { class: 'chat-count', title: 'Live chats against the soft limit' });
const solidBtn = h('button', { type: 'button', class: 'chat-pill chat-icon-pill', 'aria-pressed': String(solid), title: 'Solid panels (no glass)', onclick: toggleSolid }, '◐');
const autoBtn = h('button', { type: 'button', class: 'chat-pill', 'aria-pressed': String(autoOpen), title: 'Open each helper\'s panel by itself when it starts (two at most)', onclick: toggleAuto }, 'Open helpers');
tray.append(
  h('button', { type: 'button', class: 'chat-pill', title: 'New chat', onclick: () => newChat() }, '＋ New chat'),
  h('button', { type: 'button', class: 'chat-pill', title: 'Past chats in this workspace', onclick: () => openHistory() }, '⟲ History'),
  trayChips, trayCount, autoBtn, solidBtn,
);
layer.append(tray);

// DASH-5 D8: floating panels from the chats' `show_panel` tool, and the saved ones History reopens.
const knowledge = createKnowledgePanels({
  h, host: layer, markdown: (text) => renderMarkdown(text), fetchPanel: (id) => api(`/api/chats/panels/${encodeURIComponent(id)}`),
  store: {
    read: () => { try { return localStorage.getItem(KNOWLEDGE_KEY); } catch { return null; } },
    write: (v) => { try { localStorage.setItem(KNOWLEDGE_KEY, v); } catch { /* storage blocked */ } },
  },
});

const chipEls = new Map(); // chatId -> tray chip, the bubble's anchor when the Office has no Brommie for the chat
const bubbles = createBubbles({
  h, host: layer, root: () => workspaceRoot,
  answer: (chatId, requestId, body) => answerRequest(chatId, requestId, body),
  open: (chatId, requestId) => openOnRequest(chatId, requestId),
  chipFor: (chatId) => chipEls.get(chatId),
});
layer.prepend(bubbles.el); // under the panels, so a panel dragged over a bubble covers it
// DASH-3 Phase 5: each chat's helpers as name tags beside its Brommie; a click opens the helper's panel.
const crewTags = createCrewTags({ h, host: layer, open: (chatId, helperId) => { panelsActive = true; openHelper(chatId, helperId); } });
layer.prepend(crewTags.el);
let crewKey = '';
function renderCrewTags() {
  const list = [];
  for (const [chatId, c] of chats) {
    if (c.draft || chatId === HISTORY_ID || !c.t.crewOrder?.length) continue;
    list.push({ chatId, sessionIds: c.t.sessionIds, helpers: crewList(c.t) });
  }
  const key = JSON.stringify(list);
  if (key === crewKey) return;
  crewKey = key;
  crewTags.update(list);
}

function toggleAuto() {
  autoOpen = !autoOpen;
  autoBtn.setAttribute('aria-pressed', String(autoOpen));
  try { localStorage.setItem(AUTO_KEY, autoOpen ? '1' : '0'); } catch { /* storage blocked */ }
}

function toggleSolid() {
  solid = !solid;
  layer.classList.toggle('chat-solid', solid);
  solidBtn.setAttribute('aria-pressed', String(solid));
  try { localStorage.setItem(SOLID_KEY, solid ? '1' : '0'); } catch { /* storage blocked */ }
}

function ensureMounted() {
  if (host && !layer.isConnected) host.append(layer);
}

function liveCount() {
  let n = 0;
  for (const [id, c] of chats) if (!c.draft && id !== HISTORY_ID && c.t.state !== 'stopped') n += 1;
  return n;
}

function renderTray() {
  trayChips.replaceChildren();
  chipEls.clear();
  for (const id of panels.order) {
    if (id === HISTORY_ID) continue;
    const p = panels.panels[id];
    const c = chats.get(id);
    if (!p || !c) continue;
    const dot = c.draft ? 'off' : dotState(c.t);
    const chip = h('button', {
      type: 'button', draggable: 'true',
      class: `chat-pill chat-chip${p.open ? ' open' : ' closed'}${panels.front === id && p.open ? ' front' : ''}`,
      title: p.open ? c.title || 'New chat' : `${c.title || 'Chat'}: closed, ${c.t.state === 'stopped' ? 'stopped' : 'still running'}. Click to reopen.`,
      onclick: () => show(id),
      ondragstart: (ev) => ev.dataTransfer.setData('text/chat-id', id),
      ondragover: (ev) => ev.preventDefault(),
      ondrop: (ev) => {
        ev.preventDefault();
        const from = ev.dataTransfer.getData('text/chat-id');
        if (from && from !== id) { panels = reorderPanel(panels, from, panels.order.indexOf(id)); renderTray(); }
      },
      // Shift+Left or Shift+Right reorders without a mouse, keeping focus on the chip.
      onkeydown: (ev) => {
        if (!ev.shiftKey || ev.altKey || ev.ctrlKey || ev.metaKey) return;
        const next = chipMove(panels, id, ev.key);
        if (next === panels) return;
        ev.preventDefault();
        panels = next;
        renderTray();
        chipEls.get(id)?.focus();
      },
      'aria-keyshortcuts': 'Shift+ArrowLeft Shift+ArrowRight',
    }, h('span', { class: `chat-dot ${dot}` }), h('span', { class: 'chat-chip-title', text: c.title || 'New chat' }),
    c.t.pending.length ? h('span', { class: 'chat-chip-wait', title: 'Waiting for you', text: String(c.t.pending.length) }) : null);
    chip.classList.toggle('wait', c.t.pending.length > 0);
    chipEls.set(id, chip);
    trayChips.append(chip);
  }
  const live = liveCount();
  trayCount.textContent = `${live} / ${status.softLimit}`;
  trayCount.classList.toggle('over', live > status.softLimit);
}

// ---------- Panel lifecycle ----------

// The layout is written only after boot has put the saved one back, or a reload would save over it.
let layoutReady = false;
let layoutTimer = 0;
function saveLayout() {
  if (!layoutReady || layoutTimer) return;
  layoutTimer = setTimeout(() => {
    layoutTimer = 0;
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(serializePanels(panels))); } catch { /* storage blocked or full */ }
  }, 250);
}
function savedLayout() {
  try { return JSON.parse(localStorage.getItem(LAYOUT_KEY) || 'null'); } catch { return null; }
}

/**
 * A resumed chat's earlier part, read from the session on disk: its messages go above the live ones and its
 * helpers join the tabs. A helper file that cannot be read still leaves the messages, with a note saying why.
 */
async function loadEarlier(c, sessionId, until = null) {
  try {
    const res = await api(`/api/chats/history/${sessionId}${until ? `?until=${encodeURIComponent(until)}` : ''}`);
    c.history = res.events || [];
    c.earlierWarning = (res.warnings || []).join(' ');
    c.t = withEarlierHelpers(c.t, c.history.reduce(applyEvent, createTranscript()));
  } catch (err) {
    c.history = [];
    c.earlierWarning = `The earlier messages could not be read: ${err.message}`;
  }
}

function setPanels(next) {
  panels = next;
  saveLayout();
  const drop = (id) => { const v = views.get(id); v.el.remove(); v.dock?.el.remove(); views.delete(id); };
  for (const [id, p] of Object.entries(panels.panels)) {
    if (p.open && !views.has(id)) buildPanel(id);
    if (!p.open && views.has(id)) drop(id);
  }
  for (const id of [...views.keys()]) if (!panels.panels[id]) drop(id);
  for (const [id, v] of views) {
    const p = panels.panels[id];
    Object.assign(v.el.style, { left: `${p.rect.x}px`, top: `${p.rect.y}px`, width: `${p.rect.w}px`, height: `${p.rect.h}px`, zIndex: String(10 + p.z) });
    v.el.classList.toggle('focused', panels.front === id);
    // DASH-3 Phase 5: the subagent tabs follow their panel, painted just above it so the bridge covers its edge.
    if (v.dock) {
      v.dock.el.style.zIndex = String(10 + p.z);
      v.dock.update(chats.get(id).t, dockPlace(p.rect, viewport()));
    }
  }
  renderTray();
  renderFocus();
}

function show(id) {
  ensureMounted();
  const c = chats.get(id);
  if (!c) return;
  const wasOpen = panels.panels[id]?.open;
  setPanels(openPanel(panels, id, { title: c.title, viewport: viewport() }));
  if (!wasOpen && !c.draft && id !== HISTORY_ID) api(`/api/chats/${id}/show`, { method: 'POST' }).catch(() => {});
  views.get(id)?.focusInput?.();
}

function hide(id) {
  const c = chats.get(id);
  if (!c) return;
  const hadFocus = views.get(id)?.el.contains(document.activeElement);
  if (c.draft || id === HISTORY_ID || c.t.state === 'stopped') {
    chats.delete(id);
    setPanels(removePanel(panels, id));
    if (hadFocus) focusStop(panels.front || 'tray');
    return;
  }
  setPanels(closePanel(panels, id));
  // Keep a keyboard user in the chat layer, on the chip that reopens the panel.
  if (hadFocus) chipEls.get(id)?.focus();
  api(`/api/chats/${id}/hide`, { method: 'POST' }).catch(() => {});
}

function newChat() {
  const id = `draft-${++draftSeq}`;
  chats.set(id, { t: createTranscript(), title: '', draft: true, error: null, history: [] });
  show(id);
}

function openHistory() {
  if (!chats.has(HISTORY_ID)) chats.set(HISTORY_ID, { t: createTranscript(), title: 'History', draft: false, error: null, history: [] });
  show(HISTORY_ID);
}

/** A transcript for a chat the server reported, carrying the session id it already knows (a resume). */
function seeded(summary) {
  const t = {
    ...createTranscript(), state: summary.state, profile: summary.profile || null, ticket: summary.ticket || null,
    model: summary.model || null, effort: summary.effort || null, permissionMode: summary.permissionMode || null,
    modeNote: summary.modeNote || null, usage: summary.usage || null,
  };
  return summary.sessionId ? { ...t, sessionId: summary.sessionId, sessionIds: [String(summary.sessionId)] } : t;
}

function trackChat(summary, { open = false } = {}) {
  let c = chats.get(summary.id);
  if (!c) {
    c = { t: seeded(summary), title: summary.title || '', draft: false, error: null, history: [] };
    chats.set(summary.id, c);
  } else if (summary.sessionId) {
    c.t = { ...c.t, sessionId: c.t.sessionId || summary.sessionId, sessionIds: withSessionId(c.t.sessionIds, summary.sessionId) };
  }
  if (summary.title && !c.title) c.title = summary.title;
  if (!panels.panels[summary.id]) {
    panels = openPanel(panels, summary.id, { title: c.title, viewport: viewport() });
    if (!open) panels = closePanel(panels, summary.id);
  }
  return c;
}

// ---------- Event stream ----------

const dirty = new Set();
let frame = 0;
function schedule(id) {
  dirty.add(id);
  if (!frame) frame = requestAnimationFrame(flush);
}
function flush() {
  frame = 0;
  for (const c of chats.values()) for (const p of c.t.panels || []) knowledge.offer(p);
  for (const id of dirty) views.get(id)?.render();
  dirty.clear();
  renderTray();
  renderApprovals();
  renderCrewTags();
  renderFocus();
}

// ---------- Office link: focus highlight, Brommie click, Locate ----------

// The focused chat is the front panel while the developer is working in the panels. A pointer press
// anywhere else (the Office floor, another view's control) blurs it, and the highlight clears.
let panelsActive = false;
let focusKey = '';
function focusedChat() {
  const id = panels.front;
  if (!panelsActive || !id || !panels.panels[id]?.open) return null;
  const c = chats.get(id);
  return c && !c.draft && id !== HISTORY_ID ? { chatId: id, sessionIds: c.t.sessionIds } : null;
}
function renderFocus() {
  const f = focusedChat();
  const key = f ? `${f.chatId}|${f.sessionIds.join(',')}` : '';
  if (key === focusKey) return;
  focusKey = key;
  window.dispatchEvent(new CustomEvent('chat-focus', { detail: { chatId: f?.chatId || null, sessionIds: f?.sessionIds || [] } }));
}
document.addEventListener('pointerdown', (ev) => {
  const inPanel = Boolean(ev.target?.closest?.('#view-office .chat-win, #view-office .chat-dock, #view-office .chat-tray, #view-office .chat-bubble'));
  if (inPanel === panelsActive) return;
  panelsActive = inPanel;
  renderFocus();
}, true);
layer.addEventListener('focusin', (ev) => {
  if (!ev.target.closest('.chat-win')) return;
  panelsActive = true;
  renderFocus();
});

// The Office camera keeps a followed Brommie clear of the open panels (office-anchors.js).
setCover(() => {
  const left = host?.getBoundingClientRect().left || 0;
  return Object.values(panels.panels).filter((p) => p.open).map((p) => ({ left: left + p.rect.x, width: p.rect.w }));
});

const links = () => [...chats].filter(([id, c]) => !c.draft && id !== HISTORY_ID && c.t.state !== 'stopped').map(([chatId, c]) => ({ chatId, sessionIds: c.t.sessionIds }));

// The Office asks before opening a Brommie's robot menu: a Brommie whose chat has a panel opens that
// panel instead, and `handled` tells the Office to skip the menu.
window.addEventListener('office-agent-click', (ev) => {
  const d = ev.detail || {};
  const chatId = chatForAgent(links(), d.agentId, d.parentId ? [{ id: d.agentId, parentId: d.parentId }] : []);
  if (!chatId) return;
  d.handled = chatId;
  panelsActive = true;
  show(chatId);
});

function locateBrommie(id) {
  const c = chats.get(id);
  if (!c) return;
  const ask = { sessionIds: c.t.sessionIds, found: false };
  window.dispatchEvent(new CustomEvent('office-follow-agent', { detail: ask }));
  if (ask.found) return;
  const body = views.get(id)?.el.querySelector('.chat-win-body');
  if (!body || body.querySelector('.chat-note.locate')) return;
  const note = h('div', { class: 'chat-note locate', role: 'status', text: 'No Brommie for this chat yet. It appears once the chat runs a turn.' });
  body.prepend(note);
  setTimeout(() => note.remove(), 4000);
}

// ---------- Approvals: bubbles, lamp, answers and Alt+A ----------

let waitingKey = '';
function renderApprovals() {
  const list = [];
  for (const [chatId, c] of chats) {
    if (c.draft || chatId === HISTORY_ID || !c.t.pending.length) continue;
    list.push({ chatId, title: c.title, sessionId: c.t.sessionId, pending: c.t.pending });
  }
  if (list.length) ensureMounted();
  bubbles.update(list);
  // The Office lights the amber lamp on these Brommies (office-view.js), hidden panels included.
  const ids = list.map((x) => x.sessionId).filter(Boolean).sort();
  const key = ids.join(',');
  if (key !== waitingKey) {
    waitingKey = key;
    window.dispatchEvent(new CustomEvent('chat-waiting', { detail: { sessionIds: ids } }));
  }
}

async function answerRequest(chatId, requestId, body) {
  try {
    await api(`/api/chats/${chatId}/approvals/${encodeURIComponent(requestId)}`, { method: 'POST', body });
  } catch (err) {
    alertIn(chatId, err.message);
  }
}

/** A request's card in an open panel, or in its helper's panel beside it (DASH-3 Phase 5). */
function askCardIn(chatId, requestId) {
  const v = views.get(chatId);
  return v?.el.querySelector(`.chat-ask[data-request="${CSS.escape(requestId)}"]`) || v?.dock?.askCard(requestId) || null;
}

function openOnRequest(chatId, requestId) {
  show(chatId);
  const c = chats.get(chatId);
  const owner = c ? requestOwner(c.t, c.t.pending.find((p) => p.requestId === requestId)) : null;
  if (owner) views.get(chatId)?.dock?.open(owner);
  // A helper's panel grows for about a third of a second before its card is in view.
  setTimeout(() => {
    const card = askCardIn(chatId, requestId);
    if (card) { card.scrollIntoView({ block: 'nearest' }); card.focus(); }
  }, owner ? 360 : 16);
}

/** Opens a chat's panel with one helper's panel grown beside it (dock tab, Agent line, Office tag). */
function openHelper(chatId, helperId) {
  show(chatId);
  views.get(chatId)?.dock?.open(helperId);
}

// Alt+A: focus the oldest waiting request, then the next one on each press. An open panel's dialog
// is preferred to its bubble because it shows more. Nothing is focused unless asked.
function approvalTargets() {
  const all = [];
  for (const [chatId, c] of chats) {
    const pick = bubbleRequest(c.t.pending);
    if (!pick || c.draft) continue;
    for (const p of c.t.pending) all.push({ chatId, p });
  }
  all.sort((a, b) => String(a.p.expiresAt || '').localeCompare(String(b.p.expiresAt || '')));
  const out = [];
  for (const { chatId, p } of all) {
    const card = panels.panels[chatId]?.open ? askCardIn(chatId, p.requestId) : null;
    const bubble = bubbles.elements().find((b) => b.chatId === chatId && b.el.dataset.request === p.requestId)?.el;
    const el = card || bubble;
    if (el && !out.includes(el)) out.push(el);
  }
  return out;
}
window.addEventListener('keydown', (ev) => {
  if (!ev.altKey || ev.ctrlKey || ev.metaKey || ev.key.toLowerCase() !== 'a' || !host?.offsetParent) return;
  const targets = approvalTargets();
  if (!targets.length) return;
  ev.preventDefault();
  ev.stopPropagation();
  const at = targets.findIndex((el) => el.contains(document.activeElement));
  const next = targets[(at + 1) % targets.length];
  next.scrollIntoView?.({ block: 'nearest' });
  next.focus();
}, true);

// F6 and Shift+F6 move between the open panels (tray order) and the tray, as between the panes of a
// desktop app. Focus lands on the panel's composer (or search box) and brings the panel to the front.
function focusStop(stop) {
  if (stop === 'tray') { tray.querySelector('button')?.focus(); return; }
  const v = views.get(stop);
  if (!v) return;
  setPanels(focusPanel(panels, stop));
  v.focusInput();
  if (!v.el.contains(document.activeElement)) v.el.querySelector('[tabindex], button, input, textarea')?.focus();
}
window.addEventListener('keydown', (ev) => {
  if (ev.key !== 'F6' || ev.altKey || ev.ctrlKey || ev.metaKey || !host?.offsetParent) return;
  const inWin = document.activeElement?.closest?.('.chat-win');
  const current = inWin ? [...views].find(([, v]) => v.el === inWin)?.[0] : tray.contains(document.activeElement) ? 'tray' : null;
  ev.preventDefault();
  ev.stopPropagation();
  focusStop(cycleStop(panels, current, ev.shiftKey ? -1 : 1));
}, true);

// The countdowns tick once a second while any request waits.
setInterval(() => {
  const now = Date.now();
  for (const el of layer.querySelectorAll('[data-expires]')) el.textContent = `denies in ${countdown(el.dataset.expires, now)}`;
}, 1000);

function onEvent(ev) {
  if (ev.type === 'connected') {
    status = { ...status, ...(ev.status || {}) };
    if (connectedOnce) catchUp();
    connectedOnce = true;
    renderTray();
    return;
  }
  const id = ev.chatId;
  if (!id) return;
  let c = chats.get(id);
  if (!c) c = trackChat({ id, state: 'starting', title: '' }, { open: false });
  c.t = applyEvent(c.t, ev);
  if (!c.title && ev.type === 'user') c.title = String(ev.text || '').slice(0, 80);
  if (ev.type === 'focus') show(id);
  schedule(id);
}

async function catchUp() {
  for (const [id, c] of chats) {
    if (c.draft || id === HISTORY_ID) continue;
    try {
      const { events } = await api(`/api/chats/${id}/events?after=${c.t.lastSeq}`);
      for (const ev of events) c.t = applyEvent(c.t, ev);
      schedule(id);
    } catch { /* the chat is gone after a server restart */ }
  }
}

function connect() {
  const es = new EventSource('/api/chats/stream');
  es.onmessage = (msg) => {
    try { onEvent(JSON.parse(msg.data)); } catch (err) { console.warn('[chat] bad event', err); }
  };
  // EventSource reconnects by itself; `connected` on the new stream triggers the catch-up.
}

async function boot() {
  try {
    const data = await api('/api/chats');
    status = { ...status, ...(data.status || {}) };
    if (Array.isArray(data.profiles) && data.profiles.length) profiles = data.profiles;
    if (Array.isArray(data.tickets)) tickets = data.tickets.map(String);
    for (const summary of data.chats || []) {
      if (summary.state === 'stopped') continue;
      const c = trackChat(summary, { open: !summary.hidden });
      const { events } = await api(`/api/chats/${summary.id}/events`);
      for (const ev of events) c.t = applyEvent(c.t, ev);
      if (summary.resumedFrom) await loadEarlier(c, summary.resumedFrom, summary.earlierUntil);
    }
    // DASH-5 Phase 3: the panels go back where they were. The server's hidden flag follows what is on screen.
    panels = restorePanels(panels, savedLayout(), viewport());
    for (const summary of data.chats || []) {
      const open = panels.panels[summary.id]?.open;
      if (summary.state !== 'stopped' && open !== undefined && open === Boolean(summary.hidden)) api(`/api/chats/${summary.id}/${open ? 'show' : 'hide'}`, { method: 'POST' }).catch(() => {});
    }
    setPanels(panels);
    layoutReady = true;
    knowledge.restore();
    for (const id of views.keys()) schedule(id); // a draft opened before the profiles arrived redraws them
  } catch (err) {
    console.warn('[chat] could not list chats', err);
  }
  api('/api/chats/commands').then((d) => { skills = d.skills || []; workspaceRoot = d.workspaceRoot || ''; }).catch(() => {});
  connect();
}

// ---------- Panel DOM ----------

function buildPanel(id) {
  const c = chats.get(id);
  const el = h('section', { class: 'chat-win', role: 'dialog', 'aria-modal': 'false', 'aria-label': c.title || 'Chat' });
  const dot = h('span', { class: 'chat-dot' });
  // The title doubles as a keyboard handle: arrow keys move the panel, Shift and arrow keys resize it.
  const title = h('span', {
    class: 'chat-win-title', tabindex: '0', 'aria-roledescription': 'panel handle',
    'aria-keyshortcuts': 'ArrowLeft ArrowRight ArrowUp ArrowDown Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown',
    title: 'Arrow keys move this panel; Shift and arrow keys resize it',
  });
  title.addEventListener('keydown', (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const rect = nudgeRect(panels.panels[id].rect, ev.key, { resize: ev.shiftKey });
    if (!rect) return;
    ev.preventDefault();
    setPanels(movePanel(panels, id, rect, viewport()));
  });
  // Announces state changes (replying, waiting for you, finished) without reading the stream aloud.
  const live = h('div', { class: 'visually-hidden', role: 'status' });
  const modelChip = h('span', { class: 'chat-chip-mono hidden' });
  const planTag = h('span', { class: 'chat-tag plan hidden', title: 'Plan mode: nothing changes until you approve the plan', text: 'Plan' });
  const locateBtn = h('button', { type: 'button', class: 'chat-icon chat-locate', 'aria-label': "Show this chat's Brommie in the Office", title: 'Follow its Brommie', onclick: () => locateBrommie(id) }, '⌖');
  const stopBtn = h('button', { type: 'button', class: 'chat-btn chat-stop', title: 'End this chat. Closing the panel does not.', onclick: () => stop(id) }, 'Stop');
  const closeBtn = h('button', { type: 'button', class: 'chat-icon', 'aria-label': 'Close panel. The chat keeps running.', title: 'Close. The chat keeps running.', onclick: () => hide(id) }, '✕');
  // Phase 8: the context ring. It fills as the chat uses its window, yellow from 50%, red from 85%,
  // and opens the full breakdown with insights.
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ring.setAttribute('viewBox', '0 0 20 20');
  ring.setAttribute('aria-hidden', 'true');
  ring.innerHTML = '<circle class="track" cx="10" cy="10" r="8"/><circle class="fill" cx="10" cy="10" r="8" stroke-dasharray="50.27" stroke-dashoffset="50.27"/>';
  const ctxPct = h('span');
  const ctxPop = h('div', { class: 'chat-ctx-pop hidden', role: 'dialog', 'aria-label': 'Context window', tabindex: '-1' });
  const ctxBtn = h('button', { type: 'button', class: 'chat-ctx hidden', 'aria-expanded': 'false', 'aria-haspopup': 'dialog' }, ring, ctxPct);
  const setCtxOpen = (open) => {
    ctxPop.classList.toggle('hidden', !open);
    ctxBtn.setAttribute('aria-expanded', String(open));
    if (open) { drawContext(ctxPop, chats.get(id)); ctxPop.focus(); }
  };
  ctxBtn.onclick = () => setCtxOpen(ctxPop.classList.contains('hidden'));
  ctxPop.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); setCtxOpen(false); ctxBtn.focus(); } });
  el.addEventListener('pointerdown', (ev) => { if (!ctxPop.classList.contains('hidden') && !ctxPop.contains(ev.target) && !ctxBtn.contains(ev.target)) setCtxOpen(false); });
  const banner = h('div', { class: 'chat-ctx-banner hidden', role: 'note' });
  const head = h('header', { class: 'chat-win-head' }, dot, title, c.draft || id === HISTORY_ID ? null : ctxBtn, planTag, modelChip, h('span', { class: 'chat-spacer' }), c.draft || id === HISTORY_ID ? null : locateBtn, stopBtn, closeBtn);
  // DASH-3: a task profile's strip under the header (a chip in the header pushed Stop off a narrow panel).
  const strip = h('button', { type: 'button', class: 'chat-pf-strip hidden', 'aria-expanded': 'false', 'aria-haspopup': 'dialog', title: 'What this chat may do' });
  const pfPop = h('div', { class: 'chat-pf-pop hidden', role: 'dialog', 'aria-label': 'Task profile', tabindex: '-1' });
  const setPfOpen = (open) => {
    pfPop.classList.toggle('hidden', !open);
    strip.setAttribute('aria-expanded', String(open));
    if (open) pfPop.focus();
  };
  strip.onclick = () => setPfOpen(pfPop.classList.contains('hidden'));
  pfPop.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); setPfOpen(false); strip.focus(); } });
  el.addEventListener('pointerdown', (ev) => { if (!pfPop.classList.contains('hidden') && !pfPop.contains(ev.target) && !strip.contains(ev.target)) setPfOpen(false); });
  const body = h('div', { class: 'chat-win-body' });
  const grip = h('div', { class: 'chat-resize', 'aria-hidden': 'true' });
  el.append(head, strip, banner, ctxPop, pfPop, live, body, grip);
  el.addEventListener('pointerdown', () => { if (panels.front !== id) setPanels(focusPanel(panels, id)); }, true);
  // Tabbing into a panel brings it to the front too, so the focused panel is never under another.
  el.addEventListener('focusin', () => { if (panels.front !== id) setPanels(focusPanel(panels, id)); });
  dragHandle(id, head, 'move');
  dragHandle(id, grip, 'size');
  layer.append(el);

  const v = { el, render: () => {}, focusInput: () => {}, dock: null };
  views.set(id, v);
  if (!c.draft && id !== HISTORY_ID) {
    // DASH-3 Phase 5: the chat's subagents, as tabs on the panel's edge (chat-dock.js).
    v.dock = createDock({
      h,
      stepNode: (item) => (item.kind === 'tool' ? toolCard(item) : itemNode(item)),
      stepSig: signature,
      askNode: (p) => (p.type === 'question' ? questionCard(id, p) : approvalCard(id, p)),
      markdown: (text) => renderMarkdown(text),
      shortPath: (p) => workspaceRelative(p, workspaceRoot) || p,
      auto: () => autoOpen,
    });
    v.dock.el.addEventListener('pointerdown', () => { if (panels.front !== id) setPanels(focusPanel(panels, id)); }, true);
    v.dock.el.addEventListener('focusin', () => { if (panels.front !== id) setPanels(focusPanel(panels, id)); });
    layer.append(v.dock.el);
  }
  const header = () => {
    const cc = chats.get(id);
    title.textContent = id === HISTORY_ID ? 'History' : cc.title || 'New chat';
    el.setAttribute('aria-label', title.textContent);
    const said = cc.draft || id === HISTORY_ID ? '' : statusLine(cc.t);
    if (live.textContent !== said) live.textContent = said;
    dot.className = `chat-dot ${cc.draft || id === HISTORY_ID ? 'hidden' : dotState(cc.t)}`;
    modelChip.textContent = [modelLabel(cc.t.model), cc.t.effort].filter(Boolean).join(' · ');
    modelChip.title = cc.t.model || '';
    modelChip.classList.toggle('hidden', !cc.t.model);
    planTag.classList.toggle('hidden', cc.draft || cc.t.permissionMode !== 'plan');
    stopBtn.classList.toggle('hidden', cc.draft || id === HISTORY_ID || cc.t.state === 'stopped');
    // Rewind buttons show only while the chat is idle (CSS hides them on a busy panel).
    el.classList.toggle('chat-busy', Boolean(cc.draft) || cc.t?.state !== 'idle');
    const ctx = cc.t?.context;
    ctxBtn.classList.toggle('hidden', !ctx);
    if (ctx) {
      const pct = Math.round(ctx.pct);
      ctxBtn.className = `chat-ctx ${contextLevel(pct)}`;
      ring.lastChild.setAttribute('stroke-dashoffset', String(50.27 * (1 - Math.min(100, pct) / 100)));
      ctxPct.textContent = `${pct}%`;
      ctxBtn.setAttribute('aria-label', `Context window: ${formatTokens(ctx.used)} of ${formatTokens(ctx.max)} tokens used, ${pct} percent. Open the breakdown.`);
      ctxBtn.title = 'How full the context window is';
      const b = contextBanner(ctx);
      banner.className = `chat-ctx-banner ${b ? b.tone : 'hidden'}`;
      banner.textContent = b ? `⚠ ${b.text}` : '';
      if (!ctxPop.classList.contains('hidden') && ctxPop.dataset.key !== `${cc.t.lastSeq}`) drawContext(ctxPop, cc);
    } else banner.className = 'chat-ctx-banner hidden';
    drawProfileStrip(strip, pfPop, cc);
  };
  if (id === HISTORY_ID) Object.assign(v, historyBody(body));
  else if (c.draft) Object.assign(v, draftBody(id, body));
  else Object.assign(v, chatBody(id, body));
  const inner = v.render;
  v.render = () => { header(); inner(); };
  v.render();
}

function dragHandle(id, handle, mode) {
  handle.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || ev.target.closest('button')) return;
    ev.preventDefault();
    const start = { x: ev.clientX, y: ev.clientY, rect: { ...panels.panels[id].rect } };
    handle.setPointerCapture(ev.pointerId);
    handle.classList.add('dragging');
    const move = (m) => {
      const dx = m.clientX - start.x, dy = m.clientY - start.y;
      const rect = mode === 'move' ? { x: start.rect.x + dx, y: start.rect.y + dy } : { w: start.rect.w + dx, h: start.rect.h + dy };
      setPanels(movePanel(panels, id, rect, viewport()));
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.classList.remove('dragging');
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up, { once: true });
    handle.addEventListener('pointercancel', up, { once: true });
  });
}

// ---------- Task profile (DASH-3) ----------

const profileById = (pid) => profiles.find((p) => p.id === pid) || null;

/** A profile's boundary in three tiers: without asking, asks you, refused by the hook. */
function boundaryNode(b) {
  const code = (text) => h('code', { text });
  const list = (items) => items.flatMap((x, i) => [i ? (i === items.length - 1 ? ' and ' : ', ') : '', code(x)]);
  const ok = [...(b.roots?.length ? ['Writes under ', ...list(b.roots), ' (never .wiki/raw/)'] : ['Writes nothing']),
    ...(b.shell?.length ? [', and runs ', ...list(b.shell)] : []), '.'];
  const tier = (tone, mark, label, ...text) => h('div', { class: `chat-bound ${tone}` },
    h('span', { class: 's', 'aria-hidden': 'true', text: mark }), h('b', { text: label }), h('span'), h('span', {}, ...text));
  return h('div', { class: 'chat-bounds' },
    tier('ok', '✓', 'Without asking', ...ok),
    tier('ask', '?', 'Asks you', b.asks || ''),
    b.refuses ? tier('no', '✕', 'Refused by the hook', b.refuses) : null);
}

/** The strip under a profiled chat's header, and its popover. Hidden for Default and Scout. */
// Every live chat gets the strip (D12-D14): its profile, the actual model, effort and mode, an auto
// fallback note, and the running cost. A task profile adds its write roots and gate counts.
function drawProfileStrip(strip, pop, c) {
  // History and drafts have neither; a live chat has its model from the first settings event.
  const live = !c.draft && Boolean(c.t?.model || c.t?.profile);
  strip.classList.toggle('hidden', !live);
  if (!live) { pop.classList.add('hidden'); return; }
  const p = profileById(c.t.profile) || profileById('default') || { id: 'default', label: 'Default' };
  const b = p.boundary;
  const g = c.t.gate || { allowed: 0, asked: 0, refused: 0 };
  const settings = [modelLabel(c.t.model), c.t.effort, modeLabel(c.t.permissionMode)].filter(Boolean).join(' · ');
  const cost = usageLine(c.t.usage);
  const note = c.t.modeNote || '';
  const key = [p.id, c.t.ticket, g.allowed, g.asked, g.refused, settings, cost, note].join('|');
  if (strip.dataset.key === key) return;
  strip.dataset.key = key;
  const counts = `${g.allowed} allowed by profile, ${g.asked} asked you, ${g.refused} refused by a hook`;
  strip.setAttribute('aria-label', [`${p.label}${c.t.ticket ? ` on ${c.t.ticket}` : ''}`, settings, note, cost, b ? counts : '', 'Show what this chat may do.'].filter(Boolean).join('. '));
  // replaceChildren() would print a null child as "null", so the optional parts are filtered out.
  strip.replaceChildren(...[
    h('span', { class: 'ic', 'aria-hidden': 'true', text: b ? '◆' : '◇' }), h('b', { text: p.label }),
    c.t.ticket ? h('span', { class: 'tk', text: c.t.ticket }) : null,
    h('span', { class: 'set', text: settings }),
    note ? h('span', { class: 'warn', title: note, text: '⚠ Auto off, asking' }) : null,
    b ? h('span', { class: 'lim', text: `writes ${b.roots.join(' and ')} without asking` }) : null,
    cost ? h('span', { class: 'cost', title: 'Cost and tokens so far, from the SDK (an estimate, without the auto-mode classifier)', text: cost }) : null,
    b ? h('span', { class: 'n', title: counts },
      h('span', { class: 'ok', text: String(g.allowed) }), h('span', { class: 'ask', text: String(g.asked) }), h('span', { class: 'no', text: String(g.refused) })) : null,
    h('span', { class: 'car', 'aria-hidden': 'true', text: '▾' })].filter(Boolean));
  const tk = c.t.usage?.tokens;
  pop.replaceChildren(...[
    h('h3', { text: p.label }),
    h('div', { class: 'sub', text: b
      ? `${c.t.ticket ? `Ticket ${c.t.ticket} · ` : ''}run mode ${p.runMode} · the hooks apply the same limits as a ${p.runMode} bot run`
      : 'Runs under the same hooks as a Desktop chat.' }),
    h('div', { class: 'sub', text: `${settings}. ${MODE_CHOICES.find((m) => m.value === c.t.permissionMode)?.hint || ''}` }),
    note ? h('div', { class: 'chat-note warn', text: note }) : null,
    b ? boundaryNode(b) : null,
    cost ? h('div', { class: 'sub', text: `So far: ${cost}${tk ? ` (${formatTokens(tk.input)} in, ${formatTokens(tk.output)} out, ${formatTokens(tk.cacheRead)} cache read, ${formatTokens(tk.cacheWrite)} cache write)` : ''}. The auto-mode classifier's own calls are not counted.` }) : null,
    b ? h('div', { class: 'stats' },
      h('span', {}, h('b', { class: 'ok', text: String(g.allowed) }), ' allowed by profile'),
      h('span', {}, h('b', { class: 'ask', text: String(g.asked) }), ' asked you'),
      h('span', {}, h('b', { class: 'no', text: String(g.refused) }), ' refused by a hook')) : null].filter(Boolean));
}

// ---------- Chat body ----------

function chatBody(id, body) {
  // Not a live region: the panel's status line announces state changes, and a streamed reply read word
  // by word would drown it. Only the newest TRANSCRIPT_WINDOW items are drawn (windowStart).
  const list = h('div', { class: 'chat-transcript', role: 'region', 'aria-label': 'Transcript', tabindex: '0' });
  const moreBtn = h('button', { type: 'button', class: 'chat-more chat-earlier-btn hidden' });
  const drawn = h('div', { class: 'chat-drawn' });
  list.append(moreBtn, drawn);
  const pendingBox = h('div', { class: 'chat-pending' });
  const todos = todoStrip();
  const composer = makeComposer(id, {
    onSend: (text, images) => send(id, text, images),
    settings: {
      get: () => { const t = chats.get(id)?.t || {}; return { model: t.model, effort: t.effort, permissionMode: t.permissionMode || 'default' }; },
      set: (change) => configure(id, change),
    },
  });
  const rewindBox = h('div', { class: 'chat-rw-box hidden' });
  const rewinder = rewindDialog(id, rewindBox, composer);
  body.append(list, rewindBox, pendingBox, todos.el, composer.el);
  let nodes = []; // [{ sig, el }] for the drawn window
  let earlier = null;
  let start = null; // index of the first drawn view item
  let shown = TRANSCRIPT_WINDOW; // grows by a window each time Show earlier is pressed
  const reset = () => { nodes = []; drawn.replaceChildren(); };
  moreBtn.onclick = () => {
    const keep = list.scrollHeight - list.scrollTop;
    shown += TRANSCRIPT_WINDOW;
    start = Math.max(0, (start || 0) - TRANSCRIPT_WINDOW);
    reset();
    render();
    list.scrollTop = list.scrollHeight - keep; // stay on the message that was at the top
  };

  function render() {
    const c = chats.get(id);
    if (!c) return;
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    if (c.history.length && !earlier) {
      earlier = h('div', { class: 'chat-earlier' });
      for (const item of viewItems(c.history.reduce(applyEvent, createTranscript()))) earlier.append(itemNode(item));
      if (c.earlierWarning) earlier.append(h('div', { class: 'chat-note error', text: c.earlierWarning }));
      earlier.append(h('div', { class: 'chat-note muted', text: 'Resumed here. Earlier messages are above.' }));
      drawn.before(earlier);
    }
    const all = viewItems(c.t);
    if (c.t.result && !c.t.streaming && c.t.state !== 'running') all.push({ kind: 'result', ...c.t.result });
    if (c.t.state === 'stopped') all.push({ kind: 'note', tone: 'muted', text: 'This chat has stopped. Resume it from History to carry on.' });
    const from = windowStart(all.length, start, { shown });
    if (from !== start) { start = from; reset(); }
    const items = all.slice(start);
    moreBtn.classList.toggle('hidden', !start);
    moreBtn.textContent = `Show ${Math.min(start, TRANSCRIPT_WINDOW)} earlier (${start} hidden)`;
    // A resumed chat's earlier part sits above the oldest drawn item, so it shows only when all are drawn.
    earlier?.classList.toggle('hidden', start > 0);
    for (let i = 0; i < items.length; i += 1) {
      const sig = signature(items[i]);
      if (nodes[i]?.sig === sig) continue;
      const el = itemNode(items[i], id);
      if (nodes[i]) nodes[i].el.replaceWith(el);
      else drawn.append(el);
      nodes[i] = { sig, el };
    }
    while (nodes.length > items.length) nodes.pop().el.remove();
    // A helper's asks show only in its own panel; the first time a helper asks, its panel opens (D11).
    renderPending(id, pendingBox, mainPending(c.t));
    const dock = views.get(id)?.dock;
    const asking = firstAsks(c.t);
    if (asking.length) {
      c.t = markAsked(c.t, asking);
      if (dock && !dock.openId()) dock.open(asking[0]);
    }
    dock?.update(c.t);
    todos.update(todoList(c.t));
    composer.update(c.t);
    // A rewind is offered only on an idle chat; a new turn closes an open dialog.
    if (rewinder.isOpen() && c.t.state !== 'idle') rewinder.close();
    if (nearBottom) list.scrollTop = list.scrollHeight;
  }
  return { render, focusInput: composer.focus, openRewind: rewinder.open };
}

// The task list for the current work: a one-line summary that opens into the full list.
function todoStrip() {
  const summary = h('summary', { class: 'chat-todo-sum' });
  const listEl = h('ol', { class: 'chat-todo-list' });
  const el = h('details', { class: 'chat-todos hidden' }, summary, listEl);
  let key = '';
  return {
    el,
    update(list) {
      const k = JSON.stringify(list);
      if (k === key) return;
      key = k;
      const s = todoSummary(list);
      el.classList.toggle('hidden', !s);
      if (!s) return;
      summary.replaceChildren(
        h('span', { class: 'chat-todo-count', text: `Tasks ${s.done}/${s.total}` }),
        s.now ? h('span', { class: 'chat-todo-now', text: s.now }) : h('span', { class: 'chat-todo-now muted', text: s.done === s.total ? 'All done' : 'Waiting to start' }),
      );
      listEl.replaceChildren(...list.map((x) => h('li', { class: `chat-todo ${x.status}` },
        h('span', { class: 'chat-todo-mark', 'aria-hidden': 'true', text: x.status === 'completed' ? '✓' : x.status === 'in_progress' ? '▸' : '○' }),
        h('span', { text: x.content }),
        h('span', { class: 'visually-hidden', text: ` (${x.status.replace('_', ' ')})` }))));
    },
  };
}

function signature(item) {
  if (item.kind === 'group') return `g:${item.tools.map((t) => `${t.id}:${t.status}`).join(',')}`;
  if (item.kind === 'tool') return `t:${item.id}:${item.status}:${item.helper?.status || ''}:${item.hooks?.length || 0}:${item.allowedBy ? 1 : 0}`;
  if (item.kind === 'user') return `u:${item.text.length}:${item.images || 0}:${item.text.slice(-16)}`;
  if (item.kind === 'result') return `r:${item.durationMs}:${item.isError}`;
  return `${item.kind}:${item.live ? 1 : 0}:${item.text?.length}:${item.text?.slice(-16)}`;
}

function itemNode(item, id = null) {
  if (item.kind === 'user') {
    const msg = h('div', { class: 'chat-msg-user' },
      item.images ? h('span', { class: 'chat-img-count', text: `🖼 ${item.images} image${item.images === 1 ? '' : 's'}` }) : null,
      item.text);
    // Phase 8: rewind to here. Only messages sent in this panel carry the uuid the engine needs.
    if (!item.uuid || !id) return msg;
    const btn = h('button', { type: 'button', class: 'chat-rewind', 'data-uuid': item.uuid, 'aria-label': 'Rewind to this message', title: 'Rewind to here', onclick: () => views.get(id)?.openRewind?.(item.uuid) }, '↶');
    return h('div', { class: 'chat-user-row' }, btn, msg);
  }
  if (item.kind === 'assistant') {
    const el = h('div', { class: 'chat-msg-ai' });
    el.innerHTML = renderMarkdown(item.text, { streaming: item.live }) + (item.live ? '<span class="chat-cursor" aria-hidden="true"></span>' : '');
    return el;
  }
  if (item.kind === 'group') return h('div', { class: 'chat-tool-group' }, item.tools.map((t) => toolCard(t, { compact: true })));
  if (item.kind === 'tool' && item.helper && id) return agentLine(item, id);
  if (item.kind === 'tool') return toolCard(item);
  if (item.kind === 'result') {
    const parts = [item.isError ? 'Ended with an error' : 'Done'];
    if (item.durationMs != null) parts.push(`${(item.durationMs / 1000).toFixed(1)} s`);
    if (item.costUsd != null) parts.push(`$${item.costUsd.toFixed(2)} so far`);
    return h('div', { class: `chat-result${item.isError ? ' error' : ''}`, text: parts.join(' · ') });
  }
  return h('div', { class: `chat-note ${item.tone || ''}`, text: item.text });
}

/** DASH-3 Phase 5: the lead's Agent call is one plain line; the helper's work is in its tab beside the panel. */
function agentLine(tool, chatId) {
  const end = { done: '✓ done, ', error: '✕ error, ', stopped: 'stopped, ' }[tool.helper.status] || '';
  const card = h('div', { class: 'chat-tool' },
    h('button', {
      type: 'button', class: 'chat-tool-row', 'aria-label': `${tool.helper.label} subagent: ${tool.input?.description || ''}. Open its panel.`,
      onclick: () => views.get(chatId)?.dock?.open(tool.id),
    },
    h('span', { class: 'chat-tool-name', text: tool.name }),
    h('span', { class: 'chat-tool-arg', text: toolSummary(tool.name, tool.input, { root: workspaceRoot }) }),
    h('span', { class: 'to-tab', text: `${end}in its tab ›` })));
  // A hook that spoke on the Agent call itself still shows, as on any card.
  for (const hk of tool.hooks || []) card.append(hookNode(hk, tool.name));
  return card;
}

function toolCard(tool, { compact = false } = {}) {
  const diff = toolDiff(tool.name, tool.input);
  const counts = diff ? diffCounts(diff) : null;
  const meta = h('span', { class: 'chat-tool-meta' });
  if (counts && (counts.add || counts.del)) meta.append(h('span', { class: 'add', text: `+${counts.add}` }), ' ', h('span', { class: 'del', text: `−${counts.del}` }), ' ');
  if (tool.status === 'running') meta.append(h('span', { class: 'chat-spin', role: 'img', 'aria-label': 'running' }));
  else if (tool.status === 'done') meta.append(h('span', { class: 'ok', text: '✓' }));
  else if (tool.status === 'denied') meta.append(h('span', { class: 'no', text: '✕ denied' }));
  else meta.append(h('span', { class: 'no', text: '✕ error' }));
  const row = h('button', { type: 'button', class: 'chat-tool-row', 'aria-expanded': 'false' },
    h('span', { class: 'chat-tool-name', text: tool.name }),
    h('span', { class: 'chat-tool-arg', text: toolSummary(tool.name, tool.input, { root: workspaceRoot }) }),
    meta);
  const card = h('div', { class: `chat-tool${tool.status === 'denied' || tool.status === 'error' ? ' denied' : ''}` }, row);
  // Phase 8: what a hook said on this call, word for word, always visible (even on a compact card).
  const hooks = tool.hooks || [];
  for (const hk of hooks) card.append(hookNode(hk, tool.name));
  // DASH-3: the task profile let this call through without asking. A hook's deny keeps its own block above.
  if (tool.allowedBy) {
    const [, why] = /^Allowed by profile:\s*(.*)$/.exec(tool.allowedBy) || [null, tool.allowedBy];
    card.append(h('div', { class: 'chat-tool-why ok' }, h('b', { text: 'Allowed by profile' }), ' ', why));
  }
  let bodyEl = null;
  const isShell = tool.name === 'Bash' || tool.name === 'PowerShell';
  // A hook's deny already says why, so the error text that repeats it stays folded.
  const hookDenied = hooks.some((hk) => hk.decision === 'deny' || hk.decision === 'block');
  // A refused write changed nothing, so its diff stays folded (its result reads "hook error", not "denied").
  const openByDefault = !compact && ((diff && !hookDenied) || (isShell && tool.result && !hookDenied) || ((tool.status === 'denied' || tool.status === 'error') && !hookDenied));
  const build = () => {
    if (diff && tool.status !== 'denied' && !hookDenied) return h('div', { class: 'chat-tool-body' }, diffNode(diff));
    const text = String(tool.result || '').replace(/\s+$/, '');
    if (!text) return null;
    const lines = text.split('\n');
    const pre = h('pre', { class: 'chat-out', text: lines.slice(0, isShell ? 6 : 40).join('\n') });
    const wrap = h('div', { class: 'chat-tool-body' }, pre);
    if (lines.length > (isShell ? 6 : 40)) {
      const more = h('button', { type: 'button', class: 'chat-more', text: `Show all ${lines.length} lines` });
      more.onclick = () => { pre.textContent = text.slice(0, 20000); pre.classList.add('full'); more.remove(); };
      wrap.append(more);
    }
    return wrap;
  };
  const toggle = (open) => {
    if (open && !bodyEl) { bodyEl = build(); if (bodyEl) card.append(bodyEl); }
    else if (!open && bodyEl) { bodyEl.remove(); bodyEl = null; }
    row.setAttribute('aria-expanded', String(Boolean(bodyEl)));
  };
  row.onclick = () => toggle(!bodyEl);
  if (openByDefault) toggle(true);
  return card;
}

// ---------- Later tier (Phase 8) ----------

const HOOK_TAGS = { deny: 'Hook denied', block: 'Hook blocked', ask: 'Hook asked', allow: 'Hook allowed', note: 'Hook said', error: 'Hook failed' };

function hookNode(hk, toolName) {
  const tone = hk.decision === 'block' ? 'deny' : hk.decision;
  return h('div', { class: 'chat-hook' },
    h('div', { class: 'chat-hook-head' },
      h('span', { class: `chat-hook-tag ${tone}`, text: HOOK_TAGS[hk.decision] || 'Hook said' }),
      h('span', { text: `${hk.event || 'Tool'} hook on ${toolName}` })),
    hk.text ? h('div', { class: 'chat-hook-said', text: hk.text }) : null);
}

const CTX_COLOURS = { conversation: 'var(--chat-ctx-conv)', instructions: 'var(--chat-ctx-mem)', tools: 'var(--chat-ctx-tools)', skills: 'var(--chat-ctx-skills)', other: 'var(--text-muted)' };

/** The context popup: the full breakdown, grouped, then insights. Redrawn when a new reading arrives. */
function drawContext(pop, c) {
  const t = c?.t;
  const ctx = t?.context;
  pop.dataset.key = String(t?.lastSeq || '');
  if (!ctx) { pop.replaceChildren(h('p', { class: 'chat-note muted', text: 'The breakdown appears after the first reply.' })); return; }
  const pct = (n) => (ctx.max ? (n / ctx.max) * 100 : 0);
  const share = (n) => (ctx.used ? `${Math.round((n / ctx.used) * 100)}%` : '');
  const top = h('div', { class: 'chat-ctx-top' },
    h('span', { class: 'chat-ctx-big', text: `${Math.round(ctx.pct)}%` }),
    h('span', { class: 'chat-ctx-of', text: `${formatTokens(ctx.used)} of ${formatTokens(ctx.max)} tokens used` }),
    ctx.model ? h('span', { class: 'chat-ctx-model', text: modelLabel(ctx.model) || ctx.model }) : null);
  const stack = h('div', { class: 'chat-ctx-stack', 'aria-hidden': 'true' },
    ...ctx.groups.map((g) => h('i', { style: `width:${pct(g.tokens)}%;background:${CTX_COLOURS[g.id] || CTX_COLOURS.other}` })),
    ctx.reserve ? h('i', { class: 'res', style: `width:${pct(ctx.reserve)}%` }) : null);
  const wrap = h('div', { class: 'chat-ctx-stack-wrap' }, stack, ctx.compactAt ? h('span', { class: 'chat-ctx-tick', style: `left:${pct(ctx.compactAt)}%`, title: 'Compaction starts here' }) : null);
  const scale = h('div', { class: 'chat-ctx-scale' }, h('span', { text: '0' }), h('span', { text: ctx.compactAt ? `compacts at ${formatTokens(ctx.compactAt)}` : 'auto-compact is off' }), h('span', { text: formatTokens(ctx.max) }));
  const group = (g, { swatch, n = g.tokens, p = share(g.tokens), open = false } = {}) => {
    const items = (g.items || []).filter((i) => i.tokens > 0);
    const summary = h('summary', {},
      h('span', { class: 'chat-ctx-sw', style: swatch }),
      h('span', { class: 'chat-ctx-nm' }, h('b', { text: g.label }), g.note ? h('small', { text: g.note }) : null),
      h('span', { class: 'chat-ctx-n', text: formatTokens(n) }),
      h('span', { class: 'chat-ctx-p', text: p }));
    const list = h('div', { class: 'chat-ctx-items' }, ...items.flatMap((i) => [h('span', { class: i.indent ? 'indent' : '', text: i.label }), h('span', { text: formatTokens(i.tokens) })]));
    if (g.hint) list.append(h('span', { class: 'hint', text: g.hint }));
    return h('details', { class: `chat-ctx-grp${items.length || g.hint ? '' : ' flat'}`, open }, summary, list);
  };
  const groups = ctx.groups.map((g, n) => group(g, { swatch: `background:${CTX_COLOURS[g.id] || CTX_COLOURS.other}`, open: n === 0 }));
  if (ctx.reserve) groups.push(group({ label: 'Kept free for compaction', note: 'Room Claude Code needs to write the summary', tokens: ctx.reserve, hint: ctx.compactAt ? `When the used part reaches ${formatTokens(ctx.compactAt)}, Claude Code replaces older messages with a summary so the chat can go on.` : '' }, { swatch: 'background:repeating-linear-gradient(45deg,var(--border-strong) 0 2px,transparent 2px 4px)', p: '' }));
  if (ctx.deferred?.tokens) groups.push(group({ label: 'Not loaded yet', note: 'Tools listed by name, loaded only when Claude needs one', tokens: ctx.deferred.tokens, items: ctx.deferred.items, hint: `Not counted in the ${formatTokens(ctx.used)}. Using one of them adds its share.` }, { swatch: 'border:1px dashed var(--border-strong)', p: '' }));
  groups.push(h('div', { class: 'chat-ctx-free' }, h('span'), h('span', { text: 'Free' }), h('span', { class: 'chat-ctx-n', text: formatTokens(ctx.free) }), h('span')));
  const insights = contextInsights(ctx, { turns: t.contextTurns, cache: t.cache, compactions: t.compactions, toolCounts: toolCallCounts(t) });
  const icon = { rate: '↗', setup: '⚖', tool: '⌗', cache: '⚡', compact: '⟲' };
  const ins = h('ul', { class: 'chat-ctx-ins' }, ...insights.map((i) => h('li', { class: i.tone },
    h('span', { class: 'ic', 'aria-hidden': 'true', text: icon[i.id] || '•' }),
    h('span', {}, h('b', { text: i.title }), i.text ? ` ${i.text}` : ''))));
  pop.replaceChildren(top, wrap, scale,
    h('div', { class: 'chat-ctx-sec', text: 'Where it goes' }), ...groups,
    h('div', { class: 'chat-ctx-sec', text: 'Insights' }), ins,
    h('div', { class: 'chat-ctx-foot', text: "Updated after each reply from Claude Code's own count. Tools, skills and memory are the same for every chat started in this workspace." }));
}

/**
 * The rewind dialog, above the composer like an approval. Nothing on disk changes until the developer
 * presses the button, and the button says whether files are restored.
 */
function rewindDialog(id, box, composer) {
  let uuid = null;
  const close = () => { uuid = null; box.replaceChildren(); box.classList.add('hidden'); views.get(id)?.el.querySelectorAll('.chat-user-row.target').forEach((r) => r.classList.remove('target')); };
  async function open(target) {
    const c = chats.get(id);
    const plan = c && rewindPlan(c.t, target);
    if (!plan || c.t.state !== 'idle') return;
    uuid = target;
    const parts = [plural(plan.messages, 'message') + ' of yours', plural(plan.replies, 'reply', 'replies'), plural(plan.tools, 'tool call')].filter((s) => !s.startsWith('0 '));
    const conv = h('input', { type: 'radio', name: `rw-${id}`, value: 'conv' });
    const files = h('input', { type: 'radio', name: `rw-${id}`, value: 'files', disabled: true });
    const fileNote = h('small', { text: 'Checking which files changed…' });
    const fileList = h('ul', { class: 'chat-rw-files' });
    const go = h('button', { type: 'button', class: 'chat-btn primary', text: 'Rewind the conversation' });
    const err = h('div', { class: 'chat-rw-err hidden', role: 'alert' });
    const label = () => { go.textContent = files.checked ? `Rewind and restore ${plural(fileList.children.length, 'file')}` : 'Rewind the conversation'; };
    conv.checked = true;
    conv.onchange = files.onchange = label;
    box.replaceChildren(h('div', { class: 'chat-rw', role: 'dialog', 'aria-label': 'Rewind' },
      h('div', { class: 'chat-rw-title', text: 'Rewind to this message?' }),
      h('div', { class: 'chat-rw-what', text: `${parts.length ? `This removes ${parts.join(', ')}. ` : ''}Your message comes back into the box so you can change it.${plan.images ? ' Pasted images are not put back.' : ''}` }),
      h('label', { class: 'chat-rw-choice' }, conv, h('span', {}, h('b', { text: 'Conversation only' }), h('small', { text: 'The agent forgets what came after. Files on disk stay as they are now.' }))),
      h('label', { class: 'chat-rw-choice' }, files, h('span', {}, h('b', { text: 'Conversation and files' }), fileNote, fileList)),
      h('div', { class: 'chat-rw-warn', text: 'Shell commands are not undone: anything Bash changed, and edits made by subagents, stay as they are.' }),
      err,
      h('div', { class: 'chat-rw-row' }, h('span', { class: 'chat-spacer' }), h('button', { type: 'button', class: 'chat-btn', text: 'Cancel', onclick: close }), go)));
    box.classList.remove('hidden');
    box.querySelector('.chat-rw').addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); composer.focus(); } });
    views.get(id)?.el.querySelector(`.chat-rewind[data-uuid="${CSS.escape(target)}"]`)?.closest('.chat-user-row')?.classList.add('target');
    conv.focus();
    go.onclick = async () => {
      go.disabled = true;
      err.classList.add('hidden');
      try {
        const res = await api(`/api/chats/${id}/rewind`, { method: 'POST', body: { uuid: target, files: files.checked === true } });
        close();
        composer.setText(res.text || plan.text);
      } catch (e) {
        err.textContent = e.message;
        err.classList.remove('hidden');
        go.disabled = false;
      }
    };
    try {
      const { preview } = await api(`/api/chats/${id}/rewind/preview`, { method: 'POST', body: { uuid: target } });
      if (uuid !== target) return;
      if (!preview.canRewind) fileNote.textContent = `Not available: ${preview.error || 'this chat has no file history for that message'}. A chat opened from History keeps file history only from when it was opened here.`;
      else if (!preview.files.length) fileNote.textContent = 'No file was changed by Write or Edit since then.';
      else {
        fileNote.textContent = `Also puts back the ${plural(preview.files.length, 'file')} that Write and Edit changed since then (+${preview.insertions} −${preview.deletions} lines):`;
        fileList.replaceChildren(...preview.files.slice(0, 20).map((f) => h('li', { text: f })));
        if (preview.files.length > 20) fileList.append(h('li', { class: 'muted', text: `and ${preview.files.length - 20} more` }));
        files.disabled = false;
      }
    } catch (e) {
      if (uuid === target) fileNote.textContent = `Not available: ${e.message}`;
    }
  }
  return { open, close, isOpen: () => uuid != null };
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// Approval dialogs in the panel (Phase 4). One card per parked request, oldest first. Keys work when
// the card has focus (Alt+A, Tab or a click): 1 Allow once, 2 Allow for this chat, 3 Deny (then
// Enter, with an optional note); for a question, number keys pick, Enter sends, Esc declines.
function renderPending(id, box, pending) {
  const key = pending.map((p) => p.requestId).join(',');
  if (box.dataset.key === key) return;
  const focused = box.contains(document.activeElement) ? document.activeElement.closest('.chat-ask')?.dataset.request : null;
  box.dataset.key = key;
  box.replaceChildren();
  const sorted = pending.slice().sort((a, b) => String(a.expiresAt || '').localeCompare(String(b.expiresAt || '')));
  for (const p of sorted) box.append(p.type === 'question' ? questionCard(id, p) : approvalCard(id, p));
  const again = focused && box.querySelector(`.chat-ask[data-request="${CSS.escape(focused)}"]`);
  if (again) again.focus();
  else if (focused) views.get(id)?.focusInput?.();
}

const timerNode = (p) => (p.expiresAt ? h('span', { class: 'chat-ask-timer', 'data-expires': p.expiresAt, text: `denies in ${countdown(p.expiresAt)}` }) : null);
const kbd = (k) => h('span', { class: 'chat-kbd', text: k });

function diffNode(rows) {
  const el = h('div', { class: 'chat-diff' });
  el.innerHTML = rows.map((r) => {
    const cls = r.op === '+' ? 'a' : r.op === '-' ? 'd' : r.op === '…' ? 'h' : '';
    return `<div class="${cls}"><span class="s">${r.op === '…' ? '⋯' : escapeHtml(r.op)}</span> ${escapeHtml(r.text)}</div>`;
  }).join('');
  return el;
}

// Plan approval: the plan as markdown, then Approve (the chat returns to Ask mode, so every write
// after it still asks) or Keep planning with a note. 1 approves, 3 opens the note, as on other cards.
function planCard(id, p) {
  const send = (body) => answerRequest(id, p.requestId, body);
  const card = h('div', { class: 'chat-ask tier-plan', tabindex: '-1', role: 'group', 'data-request': p.requestId, 'aria-label': 'The agent has a plan for you to approve' });
  card.append(h('div', { class: 'chat-ask-title' }, h('span', { class: 'chat-tag plan', text: 'Plan' }), h('span', { text: 'Approve this plan?' }), h('span', { class: 'chat-spacer' }), timerNode(p)));
  const text = planText(p.input);
  const body = h('div', { class: 'chat-msg-ai chat-plan' });
  body.innerHTML = text ? renderMarkdown(text) : '<p>The plan is in the chat above.</p>';
  const note = h('input', { type: 'text', placeholder: 'What should change in the plan?', 'aria-label': 'What should change in the plan', maxlength: '500' });
  const keep = () => send({ decision: 'deny', message: note.value.trim() || 'Keep planning. The developer did not approve this plan yet.' });
  const noteRow = h('div', { class: 'chat-ask-deny hidden' }, note, h('button', { type: 'button', class: 'chat-btn', onclick: keep }, 'Send ', kbd('Enter')));
  const startKeep = () => { noteRow.classList.remove('hidden'); note.focus(); };
  note.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); keep(); }
    if (ev.key === 'Escape') { ev.preventDefault(); noteRow.classList.add('hidden'); card.focus(); }
  });
  card.append(body,
    h('div', { class: 'chat-row' },
      h('button', { type: 'button', class: 'chat-btn primary', onclick: () => send({ decision: 'allow' }) }, 'Approve plan ', kbd('1')),
      h('button', { type: 'button', class: 'chat-btn', onclick: startKeep }, 'Keep planning… ', kbd('3'))),
    noteRow,
    h('div', { class: 'chat-ask-scope', text: 'Approving switches the chat back to Ask mode, so each edit still asks you.' }));
  card.addEventListener('keydown', (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.target.closest('input, textarea')) return;
    const d = approvalKey(ev.key, 'panel');
    if (d === 'allow') { ev.preventDefault(); send({ decision: 'allow' }); }
    else if (d === 'deny') { ev.preventDefault(); startKeep(); }
  });
  return card;
}

function approvalCard(id, p) {
  if (p.toolName === 'ExitPlanMode') return planCard(id, p);
  const r = p.risk || requestRisk(p.toolName, p.input, { root: workspaceRoot, blockedPath: p.blockedPath, decisionReason: p.decisionReason });
  const send = (body) => answerRequest(id, p.requestId, body);
  const card = h('div', { class: `chat-ask tier-${r.tier}`, tabindex: '-1', role: 'group', 'data-request': p.requestId, 'aria-label': `Approval request: ${r.act}: ${r.target}` });
  const title = h('div', { class: 'chat-ask-title' });
  if (r.tag) title.append(h('span', { class: `chat-tag ${r.tier}`, text: r.tag }));
  title.append(h('span', { text: r.act }), h('span', { class: 'chat-spacer' }), timerNode(p));
  card.append(title);
  if (r.target) card.append(h('pre', { class: 'chat-ask-target', text: r.target }));
  const rows = toolDiff(p.toolName, p.input || {});
  if (rows && rows.length) card.append(diffNode(rows));
  else if (r.delta) card.append(h('div', { class: 'chat-ask-scope', text: r.delta.text }));
  if (r.why) card.append(h('div', { class: 'chat-ask-why', text: r.why }));
  // DASH-3 Phase 5: a helper's request names the helper, so you know who is asking.
  const t = chats.get(id)?.t;
  const owner = t ? requestOwner(t, p) : null;
  if (owner) {
    const k = crewList(t).find((x) => x.id === owner);
    card.append(h('div', { class: 'chat-ask-scope', text: `Asked by the ${k?.label || 'helper'} subagent${k?.task ? ` (${k.task})` : ''}.` }));
    card.setAttribute('aria-label', `${card.getAttribute('aria-label')}, asked by the ${k?.label || 'helper'} subagent`);
  }

  const reason = h('input', { type: 'text', placeholder: 'Tell the agent what to do instead (optional)', 'aria-label': 'Reason for denying', maxlength: '500' });
  const denyRow = h('div', { class: 'chat-ask-deny hidden' }, reason,
    h('button', { type: 'button', class: 'chat-btn chat-deny', onclick: () => send({ decision: 'deny', message: reason.value.trim() }) }, 'Deny ', kbd('Enter')));
  const startDeny = () => { denyRow.classList.remove('hidden'); reason.focus(); };
  reason.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); send({ decision: 'deny', message: reason.value.trim() }); }
    if (ev.key === 'Escape') { ev.preventDefault(); denyRow.classList.add('hidden'); card.focus(); }
  });
  const row = h('div', { class: 'chat-row' },
    h('button', { type: 'button', class: 'chat-btn primary', onclick: () => send({ decision: 'allow' }) }, 'Allow once ', kbd('1')),
    r.canSession ? h('button', { type: 'button', class: 'chat-btn', title: 'Stop asking about matching requests until this chat ends', onclick: () => send({ decision: 'allow-session' }) }, 'Allow for this chat ', kbd('2')) : null,
    h('button', { type: 'button', class: 'chat-btn chat-deny', onclick: startDeny }, 'Deny… ', kbd('3')));
  card.append(row, denyRow);
  if (r.canSession) card.append(h('div', { class: 'chat-ask-scope', text: '“Allow for this chat” stops asking about matching requests until this chat ends.' }));
  card.addEventListener('keydown', (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.target.closest('input, textarea')) return;
    const d = approvalKey(ev.key, 'panel');
    if (!d || (d === 'allow-session' && !r.canSession)) return;
    ev.preventDefault();
    if (d === 'deny') startDeny();
    else send({ decision: d });
  });
  return card;
}

function questionCard(id, p) {
  const qs = Array.isArray(p.input?.questions) ? p.input.questions : [];
  const picked = {};
  const card = h('div', { class: 'chat-ask', tabindex: '-1', role: 'group', 'data-request': p.requestId, 'aria-label': 'The agent is asking' });
  card.append(h('div', { class: 'chat-ask-title' }, h('span', { text: qs.length > 1 ? `The agent has ${qs.length} questions` : 'The agent is asking' }), h('span', { class: 'chat-spacer' }), timerNode(p)));
  const submit = h('button', { type: 'button', class: 'chat-btn primary', disabled: true, onclick: () => send() }, 'Send ', kbd('Enter'));
  const complete = () => qs.every((q) => (Array.isArray(picked[q.question]) ? picked[q.question].length : picked[q.question]));
  const refresh = () => { submit.disabled = !complete(); };
  const send = () => { if (complete()) answerRequest(id, p.requestId, { decision: 'allow', answers: picked }); };
  const pickers = []; // per question: (n) => void
  qs.forEach((q, qi) => {
    const opts = h('div', { class: 'chat-ask-opts', role: q.multiSelect ? 'group' : 'radiogroup', 'aria-label': q.question });
    const other = h('input', { type: 'text', placeholder: 'Other: your own answer', 'aria-label': `Other answer to: ${q.question}`, maxlength: '500' });
    const buttons = (q.options || []).map((o, n) => {
      const b = h('button', { type: 'button', class: 'chat-ask-opt', role: q.multiSelect ? 'checkbox' : 'radio', 'aria-checked': 'false' },
        qs.length === 1 && n < 9 ? kbd(String(n + 1)) : null,
        h('span', {}, h('span', { class: 'chat-ask-opt-label', text: o.label }), o.description ? h('small', { text: o.description }) : null));
      b.onclick = () => choose(n);
      opts.append(b);
      return b;
    });
    function choose(n) {
      const label = q.options[n]?.label;
      if (label == null) return;
      other.value = '';
      if (q.multiSelect) {
        buttons[n].classList.toggle('on');
        picked[q.question] = buttons.filter((b) => b.classList.contains('on')).map((b) => b.querySelector('.chat-ask-opt-label').textContent);
      } else {
        buttons.forEach((b) => b.classList.remove('on'));
        buttons[n].classList.add('on');
        picked[q.question] = label;
      }
      buttons.forEach((b) => b.setAttribute('aria-checked', String(b.classList.contains('on'))));
      refresh();
    }
    pickers[qi] = choose;
    other.addEventListener('input', () => {
      const text = other.value.trim();
      buttons.forEach((b) => { b.classList.remove('on'); b.setAttribute('aria-checked', 'false'); });
      if (text) picked[q.question] = q.multiSelect ? [text] : text;
      else delete picked[q.question];
      refresh();
    });
    other.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); send(); } });
    card.append(h('div', { class: 'chat-question', text: q.question }), opts, h('div', { class: 'chat-ask-other' }, other));
  });
  card.append(h('div', { class: 'chat-row' }, submit,
    h('button', { type: 'button', class: 'chat-btn', onclick: () => answerRequest(id, p.requestId, { decision: 'deny' }) }, 'Decline ', kbd('Esc'))));
  card.addEventListener('keydown', (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.target.closest('input, textarea')) return;
    if (ev.key === 'Enter' && !ev.target.closest('button')) { ev.preventDefault(); send(); return; }
    if (ev.key === 'Escape') { ev.preventDefault(); answerRequest(id, p.requestId, { decision: 'deny' }); return; }
    if (qs.length === 1 && /^[1-9]$/.test(ev.key)) { ev.preventDefault(); pickers[0](Number(ev.key) - 1); }
  });
  return card;
}

// ---------- Composer and slash menu ----------

// The composer: text, a slash menu for skills and commands, an `@` menu for workspace files, pasted
// images (downscaled in the page to stay under the server's size limit), and, when `settings` is
// given, the model, effort and mode switcher.
function makeComposer(id, { onSend, placeholder = 'Reply, type / for skills, @ for files', settings = null }) {
  const menuId = `chat-menu-${++menuSeq}`;
  const ta = h('textarea', { rows: '1', 'aria-label': 'Message', placeholder, 'aria-controls': menuId, 'aria-autocomplete': 'list' });
  const menu = h('div', { class: 'chat-slash hidden', role: 'listbox', 'aria-label': 'Suggestions', id: menuId });
  const hint = h('span', { class: 'chat-hint' });
  const action = h('button', { type: 'button', class: 'chat-send', 'aria-label': 'Send' }, '↑');
  const thumbs = h('div', { class: 'chat-thumbs hidden', 'aria-label': 'Pasted images' });
  const switcher = settings ? makeSwitcher(settings) : null;
  const foot = h('div', { class: 'chat-composer-foot' }, switcher ? switcher.el : hint, h('span', { class: 'chat-spacer' }), switcher ? hint : null, action);
  const el = h('div', { class: 'chat-composer' }, menu, thumbs, ta, foot);
  let running = false;
  let matches = [];
  let kind = 'slash'; // or 'mention'
  let mention = null;
  let active = 0;
  let images = []; // [{ mediaType, data, url }]

  const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(180, ta.scrollHeight)}px`; };
  const commands = () => mergeCommands(skills, chats.get(id)?.t.commands || []);
  const drawMenu = () => {
    active = Math.min(active, Math.max(0, matches.length - 1));
    menu.classList.toggle('hidden', !matches.length);
    menu.replaceChildren();
    // A screen reader follows the highlighted suggestion while focus stays in the text box.
    if (matches.length) ta.setAttribute('aria-activedescendant', `${menuId}-${active}`);
    else ta.removeAttribute('aria-activedescendant');
    if (kind === 'mention') {
      if (matches.length) menu.append(h('div', { class: 'chat-slash-sec', text: 'Files' }));
      matches.forEach((f, n) => {
        const cut = f.lastIndexOf('/');
        menu.append(h('div', {
          class: `chat-slash-item${n === active ? ' on' : ''}`, role: 'option', 'aria-selected': String(n === active), id: `${menuId}-${n}`,
          onmousedown: (ev) => { ev.preventDefault(); pick(n); },
        }, h('b', { text: f.slice(cut + 1) }), h('span', { text: cut > 0 ? f.slice(0, cut) : '' })));
      });
      return;
    }
    let section = '';
    matches.forEach((c, n) => {
      const sec = c.kind === 'skill' ? 'Workspace skills' : 'Commands';
      if (sec !== section) { section = sec; menu.append(h('div', { class: 'chat-slash-sec', text: sec })); }
      menu.append(h('div', {
        class: `chat-slash-item${n === active ? ' on' : ''}`, role: 'option', 'aria-selected': String(n === active), id: `${menuId}-${n}`,
        onmousedown: (ev) => { ev.preventDefault(); pick(n); },
      }, h('b', { text: `/${c.name}` }), h('span', { text: c.description || '' })));
    });
  };
  const refreshMenu = () => {
    mention = mentionAt(ta.value, ta.selectionStart ?? ta.value.length);
    if (mention) {
      kind = 'mention';
      if (!mentionFiles) {
        mentionFiles = [];
        api('/api/chats/files').then((d) => { mentionFiles = d.files || []; if (document.activeElement === ta) refreshMenu(); }).catch(() => { mentionFiles = null; });
      }
      matches = matchFiles(mentionFiles, mention.query);
    } else {
      kind = 'slash';
      const m = ta.value.match(/^\/([\w:-]*)$/);
      matches = m ? filterCommands(commands(), m[1]) : [];
    }
    drawMenu();
  };
  const pick = (n) => {
    if (!matches[n]) return;
    if (kind === 'mention' && mention) {
      const next = insertMention(ta.value, ta.selectionStart ?? ta.value.length, mention.start, matches[n]);
      ta.value = next.text;
      ta.setSelectionRange(next.caret, next.caret);
    } else {
      ta.value = `/${matches[n].name} `;
    }
    refreshMenu();
    grow();
    ta.focus();
  };
  const drawThumbs = () => {
    thumbs.classList.toggle('hidden', !images.length);
    thumbs.replaceChildren(...images.map((img, n) => h('span', { class: 'chat-thumb' },
      h('img', { src: img.url, alt: `Pasted image ${n + 1}` }),
      h('button', { type: 'button', class: 'chat-thumb-x', 'aria-label': `Remove image ${n + 1}`, onclick: () => { images.splice(n, 1); drawThumbs(); ta.focus(); } }, '✕'))));
  };
  const submit = () => {
    const text = ta.value.trim();
    if ((!text && !images.length) || ta.disabled) return;
    const sent = images.map(({ mediaType, data }) => ({ mediaType, data }));
    ta.value = '';
    images = [];
    drawThumbs();
    grow();
    refreshMenu();
    onSend(text, sent);
  };
  ta.addEventListener('input', () => { active = 0; grow(); refreshMenu(); });
  ta.addEventListener('click', refreshMenu);
  ta.addEventListener('blur', () => setTimeout(() => { menu.classList.add('hidden'); ta.removeAttribute('aria-activedescendant'); }, 120));
  ta.addEventListener('focus', refreshMenu);
  ta.addEventListener('paste', async (ev) => {
    const items = pastedImageItems(ev.clipboardData?.items, 4 - images.length);
    if (!items.length) return;
    ev.preventDefault();
    for (const it of items) {
      try { images.push(await shrinkImage(it.getAsFile())); } catch (err) { alertIn(id, `That image could not be read: ${err.message}`); }
    }
    drawThumbs();
  });
  ta.addEventListener('keydown', (ev) => {
    if (matches.length && !menu.classList.contains('hidden')) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        active = (active + (ev.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
        drawMenu();
        return;
      }
      const slashPick = kind === 'slash' && ev.key === 'Enter' && !ev.shiftKey && !/\s/.test(ta.value);
      if (ev.key === 'Tab' || slashPick || (kind === 'mention' && ev.key === 'Enter' && !ev.shiftKey)) { ev.preventDefault(); pick(active); return; }
      if (ev.key === 'Escape') { ev.preventDefault(); matches = []; drawMenu(); return; }
    }
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); submit(); }
    else if (ev.key === 'Escape' && running) { ev.preventDefault(); interrupt(id); }
  });
  action.addEventListener('click', () => (running && !ta.value.trim() && !images.length ? interrupt(id) : submit()));

  const hints = (on) => (on
    ? '<span class="chat-kbd">Enter</span> send · <span class="chat-kbd">Esc</span> interrupt'
    : '<span class="chat-kbd">Enter</span> send · <span class="chat-kbd">Shift</span>+<span class="chat-kbd">Enter</span> new line');
  hint.innerHTML = hints(false);

  return {
    el,
    focus: () => ta.focus(),
    /** Puts text back in the box (after a rewind) with the caret at the end. */
    setText(text) {
      ta.value = String(text || '');
      grow();
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    },
    update(t) {
      running = t.state === 'running' || t.state === 'waiting';
      const stopped = t.state === 'stopped';
      ta.disabled = stopped;
      ta.placeholder = stopped ? 'This chat has stopped.' : placeholder;
      action.classList.toggle('interrupt', running);
      action.textContent = running ? '■' : '↑';
      action.setAttribute('aria-label', running ? 'Interrupt this turn (Esc)' : 'Send');
      action.title = running ? 'Interrupt this turn (Esc). The chat stays open.' : 'Send (Enter)';
      hint.innerHTML = hints(running);
      switcher?.update(stopped);
    },
  };
}

// Model, effort and mode for one chat: three small native selects, so each is reachable by keyboard
// and read by a screen reader. `settings.get()` returns the current values; `settings.set(change)`
// applies one change (a live chat posts it; the new-chat screen keeps it for the start).
function makeSwitcher(settings) {
  const select = (label, options, key) => {
    const s = h('select', { class: 'chat-select', 'aria-label': label, title: label });
    for (const o of options) s.append(h('option', { value: o.value ?? '', text: o.label }));
    s.addEventListener('change', () => settings.set({ [key]: s.value || null }));
    return s;
  };
  const model = select('Model', MODEL_CHOICES, 'model');
  const effort = select('Effort', EFFORT_CHOICES.map((e) => ({ value: e, label: `${e} effort` })), 'effort');
  const mode = select('Permission mode', MODE_CHOICES, 'permissionMode');
  const el = h('div', { class: 'chat-switcher' }, model, effort, mode);
  const sync = (s, value) => {
    const v = value ?? '';
    // A full model id from the engine ("claude-opus-5-5") shows as its own option until changed.
    if (![...s.options].some((o) => o.value === v)) s.append(h('option', { value: v, text: modelLabel(v) || v }));
    if (document.activeElement !== s) s.value = v;
  };
  return {
    el,
    update(disabled) {
      const v = settings.get();
      sync(model, v.model);
      sync(effort, v.effort);
      sync(mode, v.permissionMode || 'auto');
      mode.title = MODE_CHOICES.find((m) => m.value === mode.value)?.hint || 'Permission mode';
      for (const s of [model, effort, mode]) s.disabled = Boolean(disabled);
    },
  };
}

// Downscales a pasted image so its longest side is at most 1568 px (the size Claude reads best) and
// re-encodes it, trying lower JPEG quality until it fits the server's limit.
const MAX_SIDE = 1568;
const MAX_B64 = 1_000_000;
async function shrinkImage(file) {
  if (!file) throw new Error('empty clipboard item');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const tries = [['image/png'], ['image/jpeg', 0.9], ['image/jpeg', 0.75], ['image/jpeg', 0.6], ['image/jpeg', 0.45]];
  for (const [type, quality] of tries) {
    const url = canvas.toDataURL(type, quality);
    const data = url.slice(url.indexOf(',') + 1);
    if (data.length <= MAX_B64) return { mediaType: type, data, url };
  }
  throw new Error('it is too large even after shrinking');
}


// ---------- New chat and history ----------

function draftBody(id, body) {
  const err = h('div', { class: 'chat-note error hidden' });
  const recent = h('div', { class: 'chat-recent' });
  const starters = h('div', { class: 'chat-starters' }, STARTERS.map((name) =>
    h('button', { type: 'button', class: 'chat-starter', text: `/${name}`, onclick: () => { composer.el.querySelector('textarea').value = `/${name} `; composer.focus(); } })));
  // The draft's choices, sent with the first message. Default and Scout ask about every write (E11);
  // a task profile writes inside its roots without asking (DASH-3).
  // D12/D13: the draft shows the chosen profile's real model, effort and mode before the first send.
  const fromProfile = (pid) => {
    const p = profileById(pid);
    return { model: p?.model || 'claude-sonnet-5-5', effort: p?.effort || 'medium', permissionMode: p?.permissionMode || 'auto' };
  };
  const pick = { profileId: 'default', ticket: '', ...fromProfile('default') };
  const picker = h('div', { class: 'chat-pf-pick', role: 'radiogroup', 'aria-label': 'Chat profile' });
  const listId = `chat-tickets-${id}`;
  let drawnFor = null;
  const textarea = () => composer.el.querySelector('textarea');
  // Picking a task fills the composer with its skill and ticket, unless the developer has typed their own text.
  let filled = '';
  const fill = () => {
    const p = profileById(pick.profileId);
    const ta = textarea();
    if (ta.value.trim() && ta.value !== filled) return;
    filled = p?.command ? `${p.command}${pick.ticket ? ` ${pick.ticket}` : ''} ` : '';
    ta.value = filled;
    ta.dispatchEvent(new Event('input'));
  };
  const choose = (pid) => {
    pick.profileId = pid;
    Object.assign(pick, fromProfile(pid));
    composer.update({ state: 'idle' });
    if (profileById(pid)?.ticket === 'none') pick.ticket = '';
    drawProfiles();
    fill();
  };
  const card = (p) => {
    const input = h('input', { type: 'text', id: `${listId}-in`, list: listId, value: pick.ticket, placeholder: tickets[0] || 'BS-1234', maxlength: '24', autocomplete: 'off', spellcheck: 'false', 'aria-label': `Ticket for ${p.label}` });
    input.addEventListener('input', () => { pick.ticket = input.value.trim().toUpperCase(); fill(); });
    return h('div', { class: 'chat-pf-card' },
      p.description ? h('div', { class: 'chat-pf-what', text: p.description }) : null,
      p.ticket !== 'none' ? h('div', { class: 'chat-pf-ticket' }, h('label', { for: input.id, text: 'Ticket' }), input, h('span', { text: p.ticket })) : null,
      boundaryNode(p.boundary));
  };
  const drawProfiles = () => {
    // The list can arrive after this panel opens; render() redraws then, and the switcher takes the
    // profile's settings unless the developer has changed them already.
    if (drawnFor !== profiles && !pick.touched) Object.assign(pick, fromProfile(pick.profileId));
    drawnFor = profiles;
    const all = [...profiles, ...PLANNED_PROFILES];
    const rows = [];
    for (const g of PROFILE_GROUPS) {
      const members = all.filter((p) => (p.group || 'chat') === g.id);
      if (!members.length) continue;
      rows.push(h('div', { class: 'chat-pf-grp' }, g.label, g.note ? h('small', { text: g.note }) : null));
      for (const p of members) {
        const on = pick.profileId === p.id;
        rows.push(h('button', {
          type: 'button', role: 'radio', class: `chat-pf${on ? ' on' : ''}`, 'aria-checked': String(on),
          disabled: p.planned ? true : null, title: p.planned ? 'Arrives in DASH-3 Phase 4' : p.description || p.label,
          onclick: p.planned ? null : () => choose(p.id),
        },
        h('span', { class: 'ic', 'aria-hidden': 'true', text: p.boundary || p.planned ? '◆' : '◇' }),
        h('span', {}, h('b', { text: p.label }), p.hint ? h('small', { text: p.hint }) : null),
        h('span', { class: 'cmd', text: p.command || '' })));
        if (on && p.boundary) rows.push(card(p));
      }
    }
    picker.replaceChildren(...rows, h('datalist', { id: listId }, tickets.map((tk) => h('option', { value: tk }))));
  };
  const composer = makeComposer(id, {
    onSend: (text, images) => startChat(id, text, err, { ...pick, images }),
    placeholder: 'Ask anything, type / for skills, @ for files',
    settings: { get: () => pick, set: (change) => { Object.assign(pick, change, { touched: true }); composer.update({ state: 'idle' }); } },
  });
  drawProfiles();
  body.append(h('div', { class: 'chat-new' },
    h('div', { class: 'chat-new-scroll' },
      h('div', { class: 'chat-new-hero' }, h('h2', { text: 'What are we working on?' }),
        h('p', { text: 'Chats start on Sonnet 5.5 at medium effort in Auto mode: routine calls run, the hooks still refuse what they refuse, and anything they flag asks you. A task writes its own notes without asking.' })),
      picker, starters, recent),
    err, composer.el));
  api('/api/chats/history?limit=4').then(({ sessions }) => {
    if (!sessions?.length) return;
    recent.append(h('div', { class: 'chat-h-group', text: 'Resume a recent chat' }), ...sessions.map((s) => historyRow(s)));
  }).catch(() => {});
  return {
    render() {
      if (drawnFor !== profiles) drawProfiles();
      composer.update({ state: 'idle' });
      const blocked = status.blocker;
      err.classList.toggle('hidden', !blocked && !chats.get(id)?.error);
      err.textContent = blocked || chats.get(id)?.error || '';
    },
    focusInput: composer.focus,
  };
}

function historyBody(body) {
  const input = h('input', { type: 'search', placeholder: 'Search past chats', 'aria-label': 'Search past chats' });
  const listEl = h('div', { class: 'chat-history-list' });
  // DASH-5: the approval prompts that needed the developer today (the exit test's number).
  const prompts = h('div', { class: 'chat-note muted', role: 'status' });
  // DASH-5 D8: the knowledge panels agents opened, newest first; a click reopens one.
  const saved = h('div', { class: 'chat-history-panels' });
  body.append(h('div', { class: 'chat-list-view' }, h('label', { class: 'chat-search' }, h('span', { 'aria-hidden': 'true', text: '⌕' }), input), prompts, saved, listEl));
  let timer = 0;
  let seq = 0;
  const load = async () => {
    const mine = ++seq;
    listEl.replaceChildren(h('div', { class: 'chat-note muted', text: 'Loading…' }));
    try {
      const { sessions, promptsToday } = await api(`/api/chats/history?limit=60&q=${encodeURIComponent(input.value.trim())}`);
      if (mine !== seq) return;
      prompts.textContent = promptsLine(promptsToday || status.promptsToday);
      api('/api/chats/panels').then(({ panels: list }) => {
        saved.replaceChildren(...(list.length ? [h('div', { class: 'chat-h-group', text: 'Saved panels' })] : []), ...list.slice(0, 12).map((p) => h('button', {
          type: 'button', class: 'chat-h-item kp-saved', title: 'Reopen this panel', onclick: () => knowledge.openById(p.id).catch((err) => alertIn(HISTORY_ID, err.message)),
        }, h('span', { class: 'chat-ttl', text: p.title }), h('span', { class: 'chat-badge', text: p.kind }), h('span', { class: 'chat-when', text: when(p.createdAt) }))));
      }).catch(() => {});
      listEl.replaceChildren();
      const groups = groupHistory(sessions);
      if (!groups.length) listEl.append(h('div', { class: 'chat-note muted', text: 'No chats match.' }));
      for (const g of groups) listEl.append(h('div', { class: 'chat-h-group', text: g.label }), ...g.rows.map((s) => historyRow(s, input.value.trim())));
    } catch (err) {
      if (mine === seq) listEl.replaceChildren(h('div', { class: 'chat-note error', text: err.message }));
    }
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 250); });
  load();
  return { render() {}, focusInput: () => input.focus() };
}

function historyRow(s, query = '') {
  const badge = s.openChatId ? h('span', { class: 'chat-badge live', text: 'open' })
    : s.liveElsewhere ? h('span', { class: 'chat-badge desk', text: 'live in another window' })
    : h('span', { class: 'chat-when', text: when(s.lastModified) });
  const snippet = h('span', { class: 'chat-snip' });
  const text = s.firstPrompt && s.firstPrompt !== s.title ? s.firstPrompt : s.gitBranch ? `branch ${s.gitBranch}` : '';
  if (query && text) {
    const at = text.toLowerCase().indexOf(query.toLowerCase().split(/\s+/)[0]);
    const from = Math.max(0, at - 30);
    const clip = (from ? '…' : '') + text.slice(from, from + 160);
    snippet.innerHTML = escapeHtml(clip).replace(new RegExp(escapeHtml(query.split(/\s+/)[0]).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), (m) => `<mark>${m}</mark>`);
  } else snippet.textContent = text.slice(0, 160);
  return h('button', {
    type: 'button', class: 'chat-h-item', disabled: s.liveElsewhere ? true : null,
    title: s.liveElsewhere ? 'This session is live in another window. Close it there first.' : 'Open',
    onclick: () => resume(s),
  }, h('span', { class: 'chat-ttl', text: s.title || s.sessionId }), badge, snippet,
  usageLine(s.usage) ? h('span', { class: 'chat-h-cost', title: 'Cost and tokens recorded for this session (D14)', text: usageLine(s.usage) }) : null);
}

// ---------- Commands ----------

async function startChat(draftId, text, errEl, choice = {}) {
  const c = chats.get(draftId);
  c.error = null;
  const title = (text || (choice.images?.length ? 'Image' : '')).slice(0, 80);
  try {
    // A ticket goes only with a task profile; the service refuses one on Default or Scout.
    const ticket = profileById(choice.profileId)?.ticket !== 'none' && choice.ticket ? choice.ticket : null;
    const res = await api('/api/chats', { method: 'POST', body: { prompt: text, title, profileId: choice.profileId, ticket, model: choice.model, effort: choice.effort, permissionMode: choice.permissionMode, images: choice.images } });
    const summary = res.chat || res.focus;
    const live = { t: seeded(summary), title: summary.title || title, draft: false, error: null, history: [] };
    // Events may already have arrived on the stream before this reply; keep them.
    const early = chats.get(summary.id);
    if (early) live.t = early.t;
    chats.delete(draftId);
    chats.set(summary.id, live);
    views.get(draftId)?.el.remove();
    views.delete(draftId);
    if (early && panels.panels[summary.id]) panels = removePanel(panels, summary.id);
    setPanels(renamePanel(panels, draftId, summary.id));
  } catch (err) {
    c.error = err.message;
    if (errEl) { errEl.textContent = err.message; errEl.classList.remove('hidden'); }
  }
}

async function resume(s) {
  if (s.openChatId && chats.has(s.openChatId)) { show(s.openChatId); return; }
  try {
    // The server checks these against the profile and ticket the session started with (DASH-3).
    const res = await api('/api/chats', { method: 'POST', body: { resume: s.sessionId, profileId: s.profile || 'default', ticket: s.ticket || null, title: String(s.title || '').slice(0, 120) } });
    const summary = res.chat || res.focus;
    const c = trackChat({ ...summary, title: summary.title || s.title }, { open: true });
    if (res.chat) {
      await loadEarlier(c, s.sessionId);
    }
    if (views.has(summary.id)) { views.get(summary.id).el.remove(); views.delete(summary.id); }
    show(summary.id);
  } catch (err) {
    alertIn(HISTORY_ID, err.message);
  }
}

function alertIn(id, message) {
  const v = views.get(id);
  if (v) v.el.querySelector('.chat-win-body')?.prepend(h('div', { class: 'chat-note error', text: message }));
}

async function send(id, text, images = []) {
  try { await api(`/api/chats/${id}/message`, { method: 'POST', body: { text, images } }); } catch (err) { alertIn(id, err.message); }
}
async function configure(id, change) {
  try { await api(`/api/chats/${id}/settings`, { method: 'POST', body: change }); } catch (err) { alertIn(id, err.message); schedule(id); }
}
async function interrupt(id) {
  try { await api(`/api/chats/${id}/interrupt`, { method: 'POST' }); } catch (err) { alertIn(id, err.message); }
}
async function stop(id) {
  try { await api(`/api/chats/${id}/stop`, { method: 'POST' }); } catch (err) { alertIn(id, err.message); }
}

// Keep panels on screen when the window shrinks.
window.addEventListener('resize', () => {
  let next = panels;
  for (const id of Object.keys(panels.panels)) next = movePanel(next, id, {}, viewport());
  setPanels(next);
});

// The Office shell is written when the tab first opens, so mount after it.
window.addEventListener('workspace-view', (e) => {
  if (e.detail?.view === 'office') setTimeout(ensureMounted, 0);
});
ensureMounted();
boot();

// For checks from the browser console (Phase 7 measured long transcripts by feeding events to onEvent).
export const __chatPanels = { get panels() { return panels; }, chats, views, PANEL_DEFAULT, onEvent, show };
