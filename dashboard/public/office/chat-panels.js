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
  createTranscript, applyEvent, viewItems, dotState, toolSummary, toolDiff, diffCounts,
  filterCommands, mergeCommands, groupHistory, PANEL_DEFAULT,
  requestRisk, countdown, approvalKey, bubbleRequest, withSessionId, chatForAgent,
} from './chat-model.js';
import { createBubbles } from './chat-bubbles.js';
import { setCover } from './office-anchors.js';

const host = document.getElementById('view-office');
const HISTORY_ID = 'history';
const SOLID_KEY = 'office-chat-solid';
const STARTERS = ['bearings', 'refine-story', 'teach-me', 'wiki-lint'];

let panels = createPanels();
const chats = new Map(); // id -> { t: transcript, title, draft, error, history: [] }
const views = new Map(); // id -> panel DOM refs (open panels only)
let status = { ready: false, blocker: null, live: 0, softLimit: 6 };
let skills = [];
let workspaceRoot = '';
let draftSeq = 0;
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
// Keys typed in a panel belong to the panel, not the Office camera.
layer.addEventListener('keydown', (ev) => ev.stopPropagation());

const tray = h('nav', { class: 'chat-tray', 'aria-label': 'Chats' });
const trayChips = h('div', { class: 'chat-tray-chips' });
const trayCount = h('span', { class: 'chat-count', title: 'Live chats against the soft limit' });
const solidBtn = h('button', { type: 'button', class: 'chat-pill chat-icon-pill', 'aria-pressed': String(solid), title: 'Solid panels (no glass)', onclick: toggleSolid }, '◐');
tray.append(
  h('button', { type: 'button', class: 'chat-pill', title: 'New chat', onclick: () => newChat() }, '＋ New chat'),
  h('button', { type: 'button', class: 'chat-pill', title: 'Past chats in this workspace', onclick: () => openHistory() }, '⟲ History'),
  trayChips, trayCount, solidBtn,
);
layer.append(tray);

const chipEls = new Map(); // chatId -> tray chip, the bubble's anchor when the Office has no Brommie for the chat
const bubbles = createBubbles({
  h, host: layer, root: () => workspaceRoot,
  answer: (chatId, requestId, body) => answerRequest(chatId, requestId, body),
  open: (chatId, requestId) => openOnRequest(chatId, requestId),
  chipFor: (chatId) => chipEls.get(chatId),
});
layer.prepend(bubbles.el); // under the panels, so a panel dragged over a bubble covers it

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

function setPanels(next) {
  panels = next;
  for (const [id, p] of Object.entries(panels.panels)) {
    if (p.open && !views.has(id)) buildPanel(id);
    if (!p.open && views.has(id)) { views.get(id).el.remove(); views.delete(id); }
  }
  for (const id of [...views.keys()]) if (!panels.panels[id]) { views.get(id).el.remove(); views.delete(id); }
  for (const [id, v] of views) {
    const p = panels.panels[id];
    Object.assign(v.el.style, { left: `${p.rect.x}px`, top: `${p.rect.y}px`, width: `${p.rect.w}px`, height: `${p.rect.h}px`, zIndex: String(10 + p.z) });
    v.el.classList.toggle('focused', panels.front === id);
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
  if (c.draft || id === HISTORY_ID || c.t.state === 'stopped') {
    chats.delete(id);
    setPanels(removePanel(panels, id));
    return;
  }
  setPanels(closePanel(panels, id));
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
  const t = { ...createTranscript(), state: summary.state };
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
  for (const id of dirty) views.get(id)?.render();
  dirty.clear();
  renderTray();
  renderApprovals();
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
  const inPanel = Boolean(ev.target?.closest?.('#view-office .chat-win, #view-office .chat-tray, #view-office .chat-bubble'));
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

function openOnRequest(chatId, requestId) {
  show(chatId);
  requestAnimationFrame(() => {
    const card = views.get(chatId)?.el.querySelector(`.chat-ask[data-request="${CSS.escape(requestId)}"]`);
    if (card) { card.scrollIntoView({ block: 'nearest' }); card.focus(); }
  });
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
    const card = panels.panels[chatId]?.open ? views.get(chatId)?.el.querySelector(`.chat-ask[data-request="${CSS.escape(p.requestId)}"]`) : null;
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
    for (const summary of data.chats || []) {
      if (summary.state === 'stopped') continue;
      const c = trackChat(summary, { open: !summary.hidden });
      const { events } = await api(`/api/chats/${summary.id}/events`);
      for (const ev of events) c.t = applyEvent(c.t, ev);
    }
    setPanels(panels);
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
  const title = h('span', { class: 'chat-win-title' });
  const modelChip = h('span', { class: 'chat-chip-mono hidden' });
  const locateBtn = h('button', { type: 'button', class: 'chat-icon chat-locate', 'aria-label': "Show this chat's Brommie in the Office", title: 'Follow its Brommie', onclick: () => locateBrommie(id) }, '⌖');
  const stopBtn = h('button', { type: 'button', class: 'chat-btn chat-stop', title: 'End this chat. Closing the panel does not.', onclick: () => stop(id) }, 'Stop');
  const closeBtn = h('button', { type: 'button', class: 'chat-icon', 'aria-label': 'Close panel. The chat keeps running.', title: 'Close. The chat keeps running.', onclick: () => hide(id) }, '✕');
  const head = h('header', { class: 'chat-win-head' }, dot, title, modelChip, h('span', { class: 'chat-spacer' }), c.draft || id === HISTORY_ID ? null : locateBtn, stopBtn, closeBtn);
  const body = h('div', { class: 'chat-win-body' });
  const grip = h('div', { class: 'chat-resize', 'aria-hidden': 'true' });
  el.append(head, body, grip);
  el.addEventListener('pointerdown', () => { if (panels.front !== id) setPanels(focusPanel(panels, id)); }, true);
  dragHandle(id, head, 'move');
  dragHandle(id, grip, 'size');
  layer.append(el);

  const v = { el, render: () => {}, focusInput: () => {} };
  views.set(id, v);
  const header = () => {
    const cc = chats.get(id);
    title.textContent = id === HISTORY_ID ? 'History' : cc.title || 'New chat';
    el.setAttribute('aria-label', title.textContent);
    dot.className = `chat-dot ${cc.draft || id === HISTORY_ID ? 'hidden' : dotState(cc.t)}`;
    modelChip.textContent = cc.t.model || '';
    modelChip.classList.toggle('hidden', !cc.t.model);
    stopBtn.classList.toggle('hidden', cc.draft || id === HISTORY_ID || cc.t.state === 'stopped');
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

// ---------- Chat body ----------

function chatBody(id, body) {
  const list = h('div', { class: 'chat-transcript', 'aria-live': 'polite', 'aria-relevant': 'additions' });
  const pendingBox = h('div', { class: 'chat-pending' });
  const composer = makeComposer(id, { onSend: (text) => send(id, text) });
  body.append(list, pendingBox, composer.el);
  const nodes = []; // [{ sig, el }]
  let earlier = null;

  function render() {
    const c = chats.get(id);
    if (!c) return;
    const nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    if (c.history.length && !earlier) {
      earlier = h('div', { class: 'chat-earlier' });
      for (const item of viewItems(c.history.reduce(applyEvent, createTranscript()))) earlier.append(itemNode(item));
      earlier.append(h('div', { class: 'chat-note muted', text: 'Resumed here. Earlier messages are above.' }));
      list.prepend(earlier);
    }
    const items = viewItems(c.t);
    if (c.t.result && !c.t.streaming && c.t.state !== 'running') items.push({ kind: 'result', ...c.t.result });
    if (c.t.state === 'stopped') items.push({ kind: 'note', tone: 'muted', text: 'This chat has stopped. Resume it from History to carry on.' });
    for (let i = 0; i < items.length; i += 1) {
      const sig = signature(items[i]);
      if (nodes[i]?.sig === sig) continue;
      const el = itemNode(items[i]);
      if (nodes[i]) nodes[i].el.replaceWith(el);
      else list.append(el);
      nodes[i] = { sig, el };
    }
    while (nodes.length > items.length) nodes.pop().el.remove();
    renderPending(id, pendingBox, c.t.pending);
    composer.update(c.t);
    if (nearBottom) list.scrollTop = list.scrollHeight;
  }
  return { render, focusInput: composer.focus };
}

function signature(item) {
  if (item.kind === 'group') return `g:${item.tools.map((t) => `${t.id}:${t.status}`).join(',')}`;
  if (item.kind === 'tool') return `t:${item.id}:${item.status}`;
  if (item.kind === 'result') return `r:${item.durationMs}:${item.isError}`;
  return `${item.kind}:${item.live ? 1 : 0}:${item.text?.length}:${item.text?.slice(-16)}`;
}

function itemNode(item) {
  if (item.kind === 'user') return h('div', { class: 'chat-msg-user', text: item.text });
  if (item.kind === 'assistant') {
    const el = h('div', { class: 'chat-msg-ai' });
    el.innerHTML = renderMarkdown(item.text, { streaming: item.live }) + (item.live ? '<span class="chat-cursor" aria-hidden="true"></span>' : '');
    return el;
  }
  if (item.kind === 'group') return h('div', { class: 'chat-tool-group' }, item.tools.map((t) => toolCard(t, { compact: true })));
  if (item.kind === 'tool') return toolCard(item);
  if (item.kind === 'result') {
    const parts = [item.isError ? 'Ended with an error' : 'Done'];
    if (item.durationMs != null) parts.push(`${(item.durationMs / 1000).toFixed(1)} s`);
    if (item.costUsd != null) parts.push(`$${item.costUsd.toFixed(2)}`);
    return h('div', { class: `chat-result${item.isError ? ' error' : ''}`, text: parts.join(' · ') });
  }
  return h('div', { class: `chat-note ${item.tone || ''}`, text: item.text });
}

function toolCard(tool, { compact = false } = {}) {
  const diff = toolDiff(tool.name, tool.input);
  const counts = diff ? diffCounts(diff) : null;
  const meta = h('span', { class: 'chat-tool-meta' });
  if (counts && (counts.add || counts.del)) meta.append(h('span', { class: 'add', text: `+${counts.add}` }), ' ', h('span', { class: 'del', text: `−${counts.del}` }), ' ');
  if (tool.status === 'running') meta.append(h('span', { class: 'chat-spin', 'aria-label': 'running' }));
  else if (tool.status === 'done') meta.append(h('span', { class: 'ok', text: '✓' }));
  else if (tool.status === 'denied') meta.append(h('span', { class: 'no', text: '✕ denied' }));
  else meta.append(h('span', { class: 'no', text: '✕ error' }));
  const row = h('button', { type: 'button', class: 'chat-tool-row', 'aria-expanded': 'false' },
    h('span', { class: 'chat-tool-name', text: tool.name }),
    h('span', { class: 'chat-tool-arg', text: toolSummary(tool.name, tool.input, { root: workspaceRoot }) }),
    meta);
  const card = h('div', { class: `chat-tool${tool.status === 'denied' || tool.status === 'error' ? ' denied' : ''}` }, row);
  let bodyEl = null;
  const isShell = tool.name === 'Bash' || tool.name === 'PowerShell';
  const openByDefault = !compact && (diff || (isShell && tool.result) || tool.status === 'denied' || tool.status === 'error');
  const build = () => {
    if (diff && tool.status !== 'denied') return h('div', { class: 'chat-tool-body' }, diffNode(diff));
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

function approvalCard(id, p) {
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

function makeComposer(id, { onSend, placeholder = 'Reply, or type / for skills and commands' }) {
  const ta = h('textarea', { rows: '1', 'aria-label': 'Message', placeholder });
  const menu = h('div', { class: 'chat-slash hidden', role: 'listbox', 'aria-label': 'Skills and commands' });
  const hint = h('span', { class: 'chat-hint' });
  hint.innerHTML = '<span class="chat-kbd">Enter</span> send · <span class="chat-kbd">Shift</span>+<span class="chat-kbd">Enter</span> new line';
  const action = h('button', { type: 'button', class: 'chat-send', 'aria-label': 'Send' }, '↑');
  const el = h('div', { class: 'chat-composer' }, menu, ta, h('div', { class: 'chat-composer-foot' }, hint, h('span', { class: 'chat-spacer' }), action));
  let running = false;
  let matches = [];
  let active = 0;

  const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(180, ta.scrollHeight)}px`; };
  const commands = () => mergeCommands(skills, chats.get(id)?.t.commands || []);
  const refreshMenu = () => {
    const m = ta.value.match(/^\/([\w:-]*)$/);
    matches = m ? filterCommands(commands(), m[1]) : [];
    active = Math.min(active, Math.max(0, matches.length - 1));
    menu.classList.toggle('hidden', !matches.length);
    menu.replaceChildren();
    let section = '';
    matches.forEach((c, n) => {
      const sec = c.kind === 'skill' ? 'Workspace skills' : 'Commands';
      if (sec !== section) { section = sec; menu.append(h('div', { class: 'chat-slash-sec', text: sec })); }
      menu.append(h('div', {
        class: `chat-slash-item${n === active ? ' on' : ''}`, role: 'option', 'aria-selected': String(n === active),
        onmousedown: (ev) => { ev.preventDefault(); pick(n); },
      }, h('b', { text: `/${c.name}` }), h('span', { text: c.description || '' })));
    });
  };
  const pick = (n) => {
    if (!matches[n]) return;
    ta.value = `/${matches[n].name} `;
    refreshMenu();
    ta.focus();
  };
  const submit = () => {
    const text = ta.value.trim();
    if (!text || ta.disabled) return;
    ta.value = '';
    grow();
    refreshMenu();
    onSend(text);
  };
  ta.addEventListener('input', () => { active = 0; grow(); refreshMenu(); });
  ta.addEventListener('blur', () => setTimeout(() => menu.classList.add('hidden'), 120));
  ta.addEventListener('focus', refreshMenu);
  ta.addEventListener('keydown', (ev) => {
    if (matches.length && !menu.classList.contains('hidden')) {
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        active = (active + (ev.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
        refreshMenu();
        return;
      }
      if (ev.key === 'Tab' || (ev.key === 'Enter' && !ev.shiftKey && !/\s/.test(ta.value))) { ev.preventDefault(); pick(active); return; }
      if (ev.key === 'Escape') { ev.preventDefault(); menu.classList.add('hidden'); return; }
    }
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); submit(); }
    else if (ev.key === 'Escape' && running) { ev.preventDefault(); interrupt(id); }
  });
  action.addEventListener('click', () => (running && !ta.value.trim() ? interrupt(id) : submit()));

  return {
    el,
    focus: () => ta.focus(),
    update(t) {
      running = t.state === 'running' || t.state === 'waiting';
      const stopped = t.state === 'stopped';
      ta.disabled = stopped;
      ta.placeholder = stopped ? 'This chat has stopped.' : placeholder;
      action.classList.toggle('interrupt', running);
      action.textContent = running ? '■' : '↑';
      action.setAttribute('aria-label', running ? 'Interrupt this turn (Esc)' : 'Send');
      action.title = running ? 'Interrupt this turn (Esc). The chat stays open.' : 'Send (Enter)';
      hint.innerHTML = running
        ? '<span class="chat-kbd">Enter</span> send · <span class="chat-kbd">Esc</span> interrupt'
        : '<span class="chat-kbd">Enter</span> send · <span class="chat-kbd">Shift</span>+<span class="chat-kbd">Enter</span> new line';
    },
  };
}

// ---------- New chat and history ----------

function draftBody(id, body) {
  const err = h('div', { class: 'chat-note error hidden' });
  const recent = h('div', { class: 'chat-recent' });
  const starters = h('div', { class: 'chat-starters' }, STARTERS.map((name) =>
    h('button', { type: 'button', class: 'chat-starter', text: `/${name}`, onclick: () => { composer.el.querySelector('textarea').value = `/${name} `; composer.focus(); } })));
  const composer = makeComposer(id, { onSend: (text) => startChat(id, text, err), placeholder: 'Ask anything, or type / for skills' });
  body.append(h('div', { class: 'chat-new' },
    h('div', { class: 'chat-new-hero' }, h('h2', { text: 'What are we working on?' }),
      h('p', { text: 'Runs in the workspace as an ordinary IDE chat, under the same guards as Claude Desktop.' })),
    starters, recent, err, composer.el));
  api('/api/chats/history?limit=4').then(({ sessions }) => {
    if (!sessions?.length) return;
    recent.append(h('div', { class: 'chat-h-group', text: 'Resume a recent chat' }), ...sessions.map((s) => historyRow(s)));
  }).catch(() => {});
  return {
    render() {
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
  body.append(h('div', { class: 'chat-list-view' }, h('label', { class: 'chat-search' }, h('span', { 'aria-hidden': 'true', text: '⌕' }), input), listEl));
  let timer = 0;
  let seq = 0;
  const load = async () => {
    const mine = ++seq;
    listEl.replaceChildren(h('div', { class: 'chat-note muted', text: 'Loading…' }));
    try {
      const { sessions } = await api(`/api/chats/history?limit=60&q=${encodeURIComponent(input.value.trim())}`);
      if (mine !== seq) return;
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
  }, h('span', { class: 'chat-ttl', text: s.title || s.sessionId }), badge, snippet);
}

// ---------- Commands ----------

async function startChat(draftId, text, errEl) {
  const c = chats.get(draftId);
  c.error = null;
  try {
    const res = await api('/api/chats', { method: 'POST', body: { prompt: text, title: text.slice(0, 80) } });
    const summary = res.chat || res.focus;
    const live = { t: seeded(summary), title: summary.title || text.slice(0, 80), draft: false, error: null, history: [] };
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
    const res = await api('/api/chats', { method: 'POST', body: { resume: s.sessionId, title: String(s.title || '').slice(0, 120) } });
    const summary = res.chat || res.focus;
    const c = trackChat({ ...summary, title: summary.title || s.title }, { open: true });
    if (res.chat) {
      try { c.history = (await api(`/api/chats/history/${s.sessionId}`)).events || []; } catch { c.history = []; }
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

async function send(id, text) {
  try { await api(`/api/chats/${id}/message`, { method: 'POST', body: { text } }); } catch (err) { alertIn(id, err.message); }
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

export const __chatPanels = { get panels() { return panels; }, chats, PANEL_DEFAULT };
