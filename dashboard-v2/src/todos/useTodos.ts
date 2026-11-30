import { useEffect, useState, useSyncExternalStore } from 'react';
import { api, openEvents, routes } from '@/lib/api';
import { focusTask, isTimed, isoDate, orderAbove, orderPatches, upNext } from './model';
import type { EditableField, Task, TaskPatch, TaskStatus } from './types';

const SAVE_DELAY_MS = 500;

function errText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

/**
 * One task list for the whole app. Home, the To do view and the sidebar count all read it, so a tick on Home
 * shows in To do without a reload. Edits apply locally at once and a PATCH follows 500 ms later (or at once for
 * status, day and order changes); saves run one at a time and send only the fields that changed, so a save
 * never overwrites a field another page edited. A task write sends no /api/events message (the server watches
 * ticket folders and the wiki, not .scratch/todos), so the list also reloads when the window regains focus.
 */
export interface TodoSnapshot {
  tasks: Task[];
  loading: boolean;
  /** Load or save failure to show beside the list. */
  message: string;
  /** Ids with an edit not yet confirmed by the server. */
  pending: ReadonlySet<string>;
  /** Ids paused in this session. The store keeps no paused flag, so this resets on reload. */
  paused: ReadonlySet<string>;
  /** Save error per task id. */
  errors: ReadonlyMap<string, string>;
}

let snap: TodoSnapshot = { tasks: [], loading: true, message: '', pending: new Set(), paused: new Set(), errors: new Map() };
const listeners = new Set<() => void>();
const dirty = new Map<string, Set<EditableField>>();
const inFlight = new Map<string, number>();
const removed = new Set<string>();
let timer = 0;
let chain: Promise<unknown> = Promise.resolve();
let started = false;

function set(next: Partial<TodoSnapshot>) {
  snap = { ...snap, ...next };
  for (const fn of listeners) fn();
}

function pendingIds() {
  return new Set([...dirty.keys(), ...[...inFlight.entries()].filter(([, n]) => n > 0).map(([id]) => id)]);
}

function setError(id: string, message: string | null) {
  const errors = new Map(snap.errors);
  if (message) errors.set(id, message);
  else errors.delete(id);
  set({ errors });
}

function busy() {
  return !!timer || dirty.size > 0 || [...inFlight.values()].some((n) => n > 0);
}

/* ---------------------------------------------------------------- saving */

async function send(id: string, body: TaskPatch) {
  if (removed.has(id)) return;
  inFlight.set(id, (inFlight.get(id) || 0) + 1);
  set({ pending: pendingIds() });
  try {
    const data = await api.patch<{ task?: Task }>(`${routes.todos}/${encodeURIComponent(id)}`, body);
    const saved = data?.task;
    if (saved) {
      // Take the server's copy, except fields edited again while this save was out.
      const again = dirty.get(id);
      set({
        tasks: snap.tasks.map((t) => {
          if (t.id !== id) return t;
          const merged: Task = { ...t, ...saved };
          if (again) for (const f of again) (merged as unknown as Record<string, unknown>)[f] = (t as unknown as Record<string, unknown>)[f];
          return merged;
        }),
      });
    }
    setError(id, null);
  } catch (err) {
    setError(id, errText(err, 'Could not save.'));
    const fields = dirty.get(id) || new Set<EditableField>();
    for (const f of Object.keys(body) as EditableField[]) fields.add(f);
    dirty.set(id, fields);
  } finally {
    inFlight.set(id, Math.max(0, (inFlight.get(id) || 1) - 1));
    set({ pending: pendingIds() });
  }
}

/** Sends every pending edit now. Resolves when the saves queued so far have finished. */
export function flush() {
  window.clearTimeout(timer);
  timer = 0;
  for (const [id, fields] of [...dirty.entries()]) {
    const task = snap.tasks.find((t) => t.id === id);
    dirty.delete(id);
    if (!task || removed.has(id)) continue;
    const body: Record<string, unknown> = {};
    for (const f of fields) body[f] = (task as unknown as Record<string, unknown>)[f] ?? null;
    if ('title' in body) {
      const title = String(body.title || '').trim();
      if (!title) {
        delete body.title;
        setError(id, 'Add a title.');
      } else body.title = title;
    }
    if (!Object.keys(body).length) continue;
    chain = chain.then(() => send(id, body as TaskPatch)).catch(() => undefined);
  }
  set({ pending: pendingIds() });
  return chain;
}

function schedule() {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = 0;
    void flush();
  }, SAVE_DELAY_MS);
}

/** Applies a patch locally and queues the save. `now` skips the 500 ms wait. */
export function edit(id: string, patch: TaskPatch, mode: 'debounce' | 'now' = 'debounce') {
  const stamp = new Date().toISOString();
  set({
    tasks: snap.tasks.map((t) => {
      if (t.id !== id) return t;
      const next: Task = { ...t, ...patch };
      if ('status' in patch) {
        next.completedAt = next.status === 'done' ? (t.status === 'done' ? t.completedAt : stamp) : null;
        next.startedAt = next.status === 'doing' ? (t.status === 'doing' ? t.startedAt : stamp) : null;
      }
      return next;
    }),
  });
  const fields = dirty.get(id) || new Set<EditableField>();
  for (const f of Object.keys(patch) as EditableField[]) fields.add(f);
  dirty.set(id, fields);
  set({ pending: pendingIds() });
  if (mode === 'now') void flush();
  else schedule();
}

/* ---------------------------------------------------------------- actions */

function setPaused(id: string, on: boolean) {
  const paused = new Set(snap.paused);
  if (on) paused.add(id);
  else paused.delete(id);
  set({ paused });
}

/** Puts the task in focus on today. Whatever was in focus is paused, so only one task is in focus. */
export function start(id: string) {
  const task = snap.tasks.find((t) => t.id === id);
  if (!task || isTimed(task) || task.status === 'doing') return;
  for (const other of snap.tasks.filter((t) => t.status === 'doing' && t.id !== id && !isTimed(t))) pauseTask(other.id);
  const today = isoDate(new Date());
  setPaused(id, false);
  edit(id, task.plannedFor === today ? { status: 'doing' } : { status: 'doing', plannedFor: today }, 'now');
}

function pauseTask(id: string) {
  const today = isoDate(new Date());
  setPaused(id, true);
  edit(id, { status: 'todo', order: orderAbove(upNext(snap.tasks, today)) }, 'now');
}

/** Pauses the task in focus. It keeps its next step and goes to the top of Up next. */
export function pause() {
  const focus = focusTask(snap.tasks);
  if (focus) pauseTask(focus.id);
}

/** Done, or back to to do. A timed item has no checkbox and cannot be ticked. */
export function toggleDone(id: string) {
  const task = snap.tasks.find((t) => t.id === id);
  if (!task || isTimed(task)) return;
  setPaused(id, false);
  setStatus(id, task.status === 'done' ? 'todo' : 'done');
}

export function setStatus(id: string, status: TaskStatus) {
  edit(id, { status }, 'now');
}

/** Moves a task to a day ('' for Someday). A task in focus moved off today leaves focus. */
export function plan(id: string, plannedFor: string) {
  const task = snap.tasks.find((t) => t.id === id);
  if (!task) return;
  const today = isoDate(new Date());
  const patch: TaskPatch = { plannedFor };
  if (task.status === 'doing' && plannedFor !== today) patch.status = 'todo';
  edit(id, patch, 'now');
}

/** Saves the order so `ids` reads top to bottom. */
export function reorder(ids: string[]) {
  for (const { id, order } of orderPatches(ids, snap.tasks)) edit(id, { order }, 'now');
}

/** Adds a task. Throws on a server error so the caller can show it. */
export async function create(input: TaskPatch & { title: string }) {
  const data = await api.post<{ task: Task }>(routes.todos, { status: 'todo', ...input });
  set({ tasks: [...snap.tasks, data.task], message: '' });
  return data.task;
}

/** Deletes a task after the pending saves. Returns false when the server refused. */
export async function remove(id: string) {
  removed.add(id);
  dirty.delete(id);
  await flush();
  try {
    await api.del(`${routes.todos}/${encodeURIComponent(id)}`);
  } catch (err) {
    removed.delete(id);
    setError(id, errText(err, 'The task could not be deleted.'));
    return false;
  }
  set({ tasks: snap.tasks.filter((t) => t.id !== id), pending: pendingIds() });
  return true;
}

/** The title as the server last saved it, for undoing a blank title on blur. */
export async function reloadTask(id: string) {
  const data = await api.get<{ tasks?: Task[] }>(routes.todos);
  const fresh = (data?.tasks || []).find((t) => t.id === id);
  if (fresh) set({ tasks: snap.tasks.map((t) => (t.id === id ? fresh : t)) });
  setError(id, null);
}

/* ---------------------------------------------------------------- loading */

async function load() {
  try {
    const data = await api.get<{ tasks?: Task[] }>(routes.todos);
    if (busy()) {
      set({ loading: false });
      return;
    }
    set({ tasks: Array.isArray(data?.tasks) ? data.tasks : [], message: '', loading: false });
  } catch (err) {
    set({ message: errText(err, 'The task list could not be loaded.'), loading: false });
  }
}

/** Reloads unless an edit is waiting or a save is out, so a reload never undoes typing. */
export function refreshIfIdle() {
  if (!busy()) void load();
}

function startOnce() {
  if (started) return;
  started = true;
  void load();
  openEvents({
    onMessage: (data) => {
      if ((data as { type?: string } | null)?.type === 'connected') refreshIfIdle();
    },
  });
  window.addEventListener('focus', refreshIfIdle);
  window.addEventListener('beforeunload', (event) => {
    if (busy()) {
      void flush();
      event.preventDefault();
      event.returnValue = '';
    }
  });
}

function subscribe(fn: () => void) {
  startOnce();
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The shared task list. */
export function useTodos() {
  return useSyncExternalStore(subscribe, () => snap);
}

/** The current time, moved on every `stepMs`. Drives "Clear until" and the day strip; never a stopwatch. */
export function useNow(stepMs = 20_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const t = window.setInterval(tick, stepMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [stepMs]);
  return now;
}
