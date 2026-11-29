/**
 * Chat store (Lane K). Replaces the module-level state of dashboard/public/office/chat-panels.js.
 *
 * One singleton so chats keep running and keep their transcripts while the developer visits another view.
 * Server events are folded into transcripts by the ported model (./model) and published to React once per
 * animation frame (the legacy panels batched the same way). Talks to /api/chats/* through @/lib/api only.
 */
import { useSyncExternalStore } from 'react';
import { api, routes, openChatStream, type SseHandle } from '@/lib/api';
import {
  createTranscript, applyEvent, withSessionId, withEarlierHelpers, MODE_CHOICES,
  firstAsks, markAsked,
} from './model';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type T = any; // transcript: shape is owned by the server events and ./model
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Any = any;

export const HISTORY_ID = 'history';
export const DEFAULT_PROFILE = { id: 'default', label: 'Default', allows: 'Every tool. Every write asks you.' };

export interface DraftPick {
  profileId: string;
  ticket: string;
  model: string;
  effort: string;
  permissionMode: string;
  touched?: boolean;
  /** Text typed in the composer before the chat starts, kept when the developer switches away. */
  text?: string;
}

export interface ChatRec {
  t: T;
  title: string;
  draft: boolean;
  /** The chat's panel is hidden (the legacy "closed" state): it keeps running and stays in the list. */
  hidden: boolean;
  error: string | null;
  alert: string | null;
  history: Any[];
  earlierWarning?: string;
  pick?: DraftPick;
}

export interface ChatState {
  chats: Record<string, ChatRec>;
  order: string[];
  selected: string | null;
  status: { ready: boolean; blocker: string | null; live: number; softLimit: number; promptsToday?: Any };
  profiles: Any[];
  tickets: string[];
  skills: { name: string; description?: string }[];
  workspaceRoot: string;
  booted: boolean;
  connected: boolean;
}

const initial: ChatState = {
  chats: {},
  order: [],
  selected: null,
  status: { ready: false, blocker: null, live: 0, softLimit: 6 },
  profiles: [DEFAULT_PROFILE],
  tickets: [],
  skills: [],
  workspaceRoot: '',
  booted: false,
  connected: false,
};

let working: ChatState = initial;
let snapshot: ChatState = initial;
const listeners = new Set<() => void>();
let frame = 0;
let draftSeq = 0;

function publish() {
  frame = 0;
  snapshot = working;
  for (const l of listeners) l();
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(publish);
}
function commit() {
  if (frame) cancelAnimationFrame(frame);
  publish();
}
const set = (patch: Partial<ChatState>) => { working = { ...working, ...patch }; };
const setChat = (id: string, patch: Partial<ChatRec> | ((c: ChatRec) => Partial<ChatRec>)) => {
  const c = working.chats[id];
  if (!c) return;
  const p = typeof patch === 'function' ? patch(c) : patch;
  working = { ...working, chats: { ...working.chats, [id]: { ...c, ...p } } };
};

export function useChatState(): ChatState {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => snapshot,
  );
}
export const getState = () => snapshot;

/* ------------------------------------------------------------------ helpers */

/** A transcript for a chat the server reported, carrying the session id it already knows (a resume). */
function seeded(summary: Any): T {
  const t = {
    ...createTranscript(), state: summary.state, profile: summary.profile || null, ticket: summary.ticket || null,
    model: summary.model || null, effort: summary.effort || null, permissionMode: summary.permissionMode || null,
    modeNote: summary.modeNote || null, usage: summary.usage || null,
  };
  return summary.sessionId ? { ...t, sessionId: summary.sessionId, sessionIds: [String(summary.sessionId)] } : t;
}

function addChat(id: string, rec: ChatRec) {
  working = { ...working, chats: { ...working.chats, [id]: rec }, order: working.order.includes(id) ? working.order : [...working.order, id] };
}
function dropChat(id: string) {
  const chats = { ...working.chats };
  delete chats[id];
  const order = working.order.filter((x) => x !== id);
  const selected = working.selected === id ? order.filter((x) => !chats[x].hidden).at(-1) ?? order.at(-1) ?? null : working.selected;
  working = { ...working, chats, order, selected };
}

function trackChat(summary: Any, { hidden = false } = {}): ChatRec {
  let c = working.chats[summary.id];
  if (!c) {
    c = { t: seeded(summary), title: summary.title || '', draft: false, hidden, error: null, alert: null, history: [] };
    addChat(summary.id, c);
  } else if (summary.sessionId) {
    setChat(summary.id, (x) => ({ t: { ...x.t, sessionId: x.t.sessionId || summary.sessionId, sessionIds: withSessionId(x.t.sessionIds, summary.sessionId) } }));
  }
  if (summary.title && !working.chats[summary.id].title) setChat(summary.id, { title: summary.title });
  return working.chats[summary.id];
}

/** A resumed chat's earlier part, read from the session on disk: its messages go above the live ones. */
async function loadEarlier(id: string, sessionId: string, until: string | null = null) {
  try {
    const res = await api.get<Any>(`${routes.chats}/history/${sessionId}${until ? `?until=${encodeURIComponent(until)}` : ''}`);
    const history = res.events || [];
    setChat(id, (c) => ({
      history,
      earlierWarning: (res.warnings || []).join(' '),
      t: withEarlierHelpers(c.t, history.reduce(applyEvent, createTranscript())),
    }));
  } catch (err) {
    setChat(id, { history: [], earlierWarning: `The earlier messages could not be read: ${(err as Error).message}` });
  }
}

const alertIn = (id: string, message: string) => { if (working.chats[id]) { setChat(id, { alert: message }); commit(); } };

/* ------------------------------------------------------------------ event stream */

let stream: SseHandle | null = null;
let connectedOnce = false;
let waitingKey = '';

function onEvent(ev: Any) {
  if (!ev || typeof ev !== 'object') return;
  if (ev.type === 'connected') {
    set({ status: { ...working.status, ...(ev.status || {}) }, connected: true });
    if (connectedOnce) void catchUp();
    connectedOnce = true;
    commit();
    return;
  }
  const id = ev.chatId;
  if (!id) return;
  if (!working.chats[id]) trackChat({ id, state: 'starting', title: '' }, { hidden: true });
  setChat(id, (c) => {
    let t = applyEvent(c.t, ev);
    // A helper's first request: its panel opens by itself (the view reads `asked`).
    const asking = firstAsks(t);
    if (asking.length) t = { ...t, __asking: asking };
    return { t, title: !c.title && ev.type === 'user' ? String(ev.text || '').slice(0, 80) : c.title };
  });
  if (ev.type === 'focus') showChat(id);
  schedule();
  syncWaiting();
}

/** The Office lights an amber lamp on Brommies whose chat waits for the developer (kept for that lane). */
function syncWaiting() {
  const ids = Object.entries(working.chats)
    .filter(([cid, c]) => !c.draft && cid !== HISTORY_ID && c.t.pending.length && c.t.sessionId)
    .map(([, c]) => String(c.t.sessionId))
    .sort();
  const key = ids.join(',');
  if (key === waitingKey) return;
  waitingKey = key;
  window.dispatchEvent(new CustomEvent('chat-waiting', { detail: { sessionIds: ids } }));
}

async function catchUp() {
  for (const [id, c] of Object.entries(working.chats)) {
    if (c.draft || id === HISTORY_ID) continue;
    try {
      const { events } = await api.get<Any>(`${routes.chats}/${id}/events`, { query: { after: c.t.lastSeq } });
      setChat(id, (x) => ({ t: events.reduce(applyEvent, x.t) }));
      schedule();
    } catch { /* the chat is gone after a server restart */ }
  }
}

/** Marks helpers as having had their panel opened, once the view has acted on `__asking`. */
export function ackAsked(id: string, ids: string[]) {
  setChat(id, (c) => {
    const { __asking, ...rest } = c.t;
    void __asking;
    return { t: markAsked(rest, ids) };
  });
  schedule();
}

/* ------------------------------------------------------------------ boot */

let booting: Promise<void> | null = null;
export function boot(): Promise<void> {
  if (booting) return booting;
  booting = (async () => {
    try {
      const data = await api.get<Any>(routes.chats);
      set({ status: { ...working.status, ...(data.status || {}) } });
      if (Array.isArray(data.profiles) && data.profiles.length) set({ profiles: data.profiles });
      if (Array.isArray(data.tickets)) set({ tickets: data.tickets.map(String) });
      for (const summary of data.chats || []) {
        if (summary.state === 'stopped') continue;
        trackChat(summary, { hidden: Boolean(summary.hidden) });
        const { events } = await api.get<Any>(`${routes.chats}/${summary.id}/events`);
        setChat(summary.id, (c) => ({ t: events.reduce(applyEvent, c.t) }));
        if (summary.resumedFrom) await loadEarlier(summary.id, summary.resumedFrom, summary.earlierUntil);
      }
      const firstOpen = working.order.find((id) => !working.chats[id].hidden);
      if (!working.selected && firstOpen) set({ selected: firstOpen });
    } catch (err) {
      console.warn('[chat] could not list chats', err);
    }
    set({ booted: true });
    commit();
    api.get<Any>(`${routes.chats}/commands`).then((d) => { set({ skills: d.skills || [], workspaceRoot: d.workspaceRoot || '' }); commit(); }).catch(() => {});
    stream = openChatStream({ onMessage: (e) => onEvent(e) }); // EventSource reconnects; `connected` triggers catchUp
  })();
  return booting;
}

/** Closes the stream (tests, hot reload). Chats stay in memory. */
export function shutdown() {
  stream?.close();
  stream = null;
  booting = null;
  connectedOnce = false;
}

/* ------------------------------------------------------------------ commands */

export function selectChat(id: string | null) {
  set({ selected: id });
  commit();
}

export function showChat(id: string) {
  const c = working.chats[id];
  if (!c) return;
  const wasHidden = c.hidden;
  setChat(id, { hidden: false });
  set({ selected: id });
  commit();
  if (wasHidden && !c.draft && id !== HISTORY_ID) api.post(`${routes.chats}/${id}/show`).catch(() => {});
}

/** Closing hides the chat's panel and the chat keeps running; a draft, History or a stopped chat is removed. */
export function hideChat(id: string) {
  const c = working.chats[id];
  if (!c) return;
  if (c.draft || id === HISTORY_ID || c.t.state === 'stopped') {
    dropChat(id);
    commit();
    return;
  }
  setChat(id, { hidden: true });
  if (working.selected === id) {
    const next = working.order.find((x) => x !== id && !working.chats[x].hidden) ?? null;
    set({ selected: next });
  }
  commit();
  api.post(`${routes.chats}/${id}/hide`).catch(() => {});
}

const profileOf = (pid: string) => working.profiles.find((p) => p.id === pid) || null;
export const profileById = profileOf;

export const fromProfile = (pid: string): Pick<DraftPick, 'model' | 'effort' | 'permissionMode'> => {
  const p = profileOf(pid);
  return { model: p?.model || 'claude-sonnet-5-5', effort: p?.effort || 'medium', permissionMode: p?.permissionMode || MODE_CHOICES[0].value };
};

export function newChat() {
  const id = `draft-${++draftSeq}`;
  addChat(id, {
    t: createTranscript(), title: '', draft: true, hidden: false, error: null, alert: null, history: [],
    pick: { profileId: 'default', ticket: '', ...fromProfile('default') },
  });
  set({ selected: id });
  commit();
}

export function openHistory() {
  if (!working.chats[HISTORY_ID]) addChat(HISTORY_ID, { t: createTranscript(), title: 'History', draft: false, hidden: false, error: null, alert: null, history: [] });
  setChat(HISTORY_ID, { hidden: false });
  set({ selected: HISTORY_ID });
  commit();
}

export function patchPick(id: string, patch: Partial<DraftPick>) {
  setChat(id, (c) => ({ pick: { ...(c.pick as DraftPick), ...patch } }));
  commit();
}

export async function startChat(draftId: string, text: string, images: Any[] = []) {
  const c = working.chats[draftId];
  if (!c || !c.pick) return;
  const choice = c.pick;
  setChat(draftId, { error: null });
  commit();
  const title = (text || (images.length ? 'Image' : '')).slice(0, 80);
  try {
    const ticket = profileOf(choice.profileId)?.ticket !== 'none' && choice.ticket ? choice.ticket : null;
    const res = await api.post<Any>(routes.chats, { prompt: text, title, profileId: choice.profileId, ticket, model: choice.model, effort: choice.effort, permissionMode: choice.permissionMode, images });
    const summary = res.chat || res.focus;
    const live: ChatRec = { t: seeded(summary), title: summary.title || title, draft: false, hidden: false, error: null, alert: null, history: [] };
    // Events may already have arrived on the stream before this reply; keep them.
    const early = working.chats[summary.id];
    if (early) live.t = early.t;
    const order = working.order.map((x) => (x === draftId ? summary.id : x)).filter((x, i, a) => a.indexOf(x) === i);
    const chats = { ...working.chats };
    delete chats[draftId];
    chats[summary.id] = live;
    working = { ...working, chats, order, selected: working.selected === draftId ? summary.id : working.selected };
    commit();
  } catch (err) {
    setChat(draftId, { error: (err as Error).message });
    commit();
  }
}

export async function resume(s: Any) {
  if (s.openChatId && working.chats[s.openChatId]) { showChat(s.openChatId); return; }
  try {
    // The server checks these against the profile and ticket the session started with (DASH-3).
    const res = await api.post<Any>(routes.chats, { resume: s.sessionId, profileId: s.profile || 'default', ticket: s.ticket || null, title: String(s.title || '').slice(0, 120) });
    const summary = res.chat || res.focus;
    trackChat({ ...summary, title: summary.title || s.title }, { hidden: false });
    if (res.chat) await loadEarlier(summary.id, s.sessionId);
    showChat(summary.id);
  } catch (err) {
    alertIn(HISTORY_ID, (err as Error).message);
  }
}

const post = (id: string, path: string, body?: unknown) => api.post<Any>(`${routes.chats}/${id}/${path}`, body ?? {});

export async function sendMessage(id: string, text: string, images: Any[] = []) {
  try { await post(id, 'message', { text, images }); } catch (err) { alertIn(id, (err as Error).message); }
}
export async function configureChat(id: string, change: Record<string, string | null>) {
  try { await post(id, 'settings', change); } catch (err) { alertIn(id, (err as Error).message); schedule(); }
}
export async function interruptChat(id: string) {
  try { await post(id, 'interrupt'); } catch (err) { alertIn(id, (err as Error).message); }
}
export async function stopChat(id: string) {
  try { await post(id, 'stop'); } catch (err) { alertIn(id, (err as Error).message); }
}
export async function answerRequest(chatId: string, requestId: string, body: Any) {
  try { await post(chatId, `approvals/${encodeURIComponent(requestId)}`, body); } catch (err) { alertIn(chatId, (err as Error).message); }
}
export const rewindPreview = (id: string, uuid: string) => post(id, 'rewind/preview', { uuid });
export const rewindChat = (id: string, uuid: string, files: boolean) => post(id, 'rewind', { uuid, files });
export const alertChat = alertIn;
export const dismissAlert = (id: string) => { setChat(id, { alert: null }); commit(); };

/** Moves a chat in the list to a new index (drag, or Shift+Arrow on the row). */
export function reorderChat(id: string, index: number) {
  const from = working.order.indexOf(id);
  if (from < 0) return;
  const order = working.order.filter((x) => x !== id);
  order.splice(Math.max(0, Math.min(index, order.length)), 0, id);
  working = { ...working, order };
  commit();
}
