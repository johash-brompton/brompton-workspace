import { useCallback, useEffect, useRef, useState } from 'react';
import { api, openEvents, routes } from '@/lib/api';
import { buildTicketIndex, savedLabel, snapshot } from './helpers';
import type { LinkedTicket, Task, TaskStatus } from './types';

const SAVE_DELAY_MS = 500;

type TaskPatch = Partial<Pick<Task, 'title' | 'notes' | 'status' | 'plannedFor' | 'completedAt'>>;

function errText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

/**
 * State and autosave for the To do view. Mirrors todos/public/todos.js: edits apply locally at once,
 * a PATCH follows 500 ms later (or at once on blur, status or date change), saves run one at a time.
 */
export function useTodos() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusLine, setStatusLine] = useState('');
  const [listMessage, setListMessage] = useState('');
  const [focusNotesFor, setFocusNotesFor] = useState<string | null>(null);
  const [tickets, setTickets] = useState<LinkedTicket[]>([]);

  const tasksRef = useRef<Task[]>([]);
  const selectedRef = useRef<string | null>(null);
  const savedSig = useRef('');
  const timer = useRef(0);
  const flying = useRef(0);
  const adding = useRef(false);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const removed = useRef(new Set<string>());

  const commitTasks = useCallback((next: Task[]) => {
    tasksRef.current = next;
    setTasks(next);
  }, []);

  const commitSelected = useCallback((id: string | null) => {
    selectedRef.current = id;
    setSelectedId(id);
  }, []);

  const selectedTask = useCallback(() => tasksRef.current.find((t) => t.id === selectedRef.current) || null, []);

  const unsaved = useCallback(() => {
    const task = selectedTask();
    return !!task && JSON.stringify(snapshot(task)) !== savedSig.current;
  }, [selectedTask]);

  const patchLocal = useCallback(
    (id: string, patch: TaskPatch) => {
      commitTasks(tasksRef.current.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    },
    [commitTasks],
  );

  const saveCaptured = useCallback(
    async (id: string, body: ReturnType<typeof snapshot>) => {
      if (removed.current.has(id)) return;
      if (!body.title) {
        if (selectedRef.current === id) setStatusLine('Add a title.');
        return;
      }
      const signature = JSON.stringify(body);
      if (selectedRef.current === id && signature === savedSig.current) return;
      flying.current += 1;
      if (selectedRef.current === id) setStatusLine('Saving...');
      try {
        const data = await api.patch<{ task?: Task }>(`${routes.todos}/${encodeURIComponent(id)}`, body);
        const saved = data?.task;
        const local = tasksRef.current.find((t) => t.id === id);
        if (local && saved) {
          const meta = { completedAt: saved.completedAt, updatedAt: saved.updatedAt, createdAt: saved.createdAt, origin: saved.origin };
          if (selectedRef.current === id) {
            const merged = { ...local, ...meta };
            patchLocal(id, meta);
            if (JSON.stringify(snapshot(merged)) === signature) {
              savedSig.current = signature;
              setStatusLine(savedLabel(saved.updatedAt));
            }
          } else {
            patchLocal(id, { ...meta, title: saved.title, notes: saved.notes, status: saved.status, plannedFor: saved.plannedFor });
          }
        }
      } catch (err) {
        if (selectedRef.current === id) setStatusLine(errText(err, 'Could not save.'));
        throw err;
      } finally {
        flying.current = Math.max(0, flying.current - 1);
      }
    },
    [patchLocal],
  );

  const enqueueSave = useCallback(() => {
    const id = selectedRef.current;
    const task = selectedTask();
    if (!id || !task) return chain.current;
    const body = snapshot(task);
    const run = chain.current.then(() => saveCaptured(id, body));
    chain.current = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }, [saveCaptured, selectedTask]);

  const scheduleSave = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      void enqueueSave().catch(() => undefined);
    }, SAVE_DELAY_MS);
  }, [enqueueSave]);

  const saveImmediately = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = 0;
    return enqueueSave();
  }, [enqueueSave]);

  const edit = useCallback(
    (id: string, patch: TaskPatch, mode: 'debounce' | 'now' | 'none' = 'debounce') => {
      patchLocal(id, patch);
      if (mode === 'debounce') scheduleSave();
      else if (mode === 'now') void saveImmediately().catch(() => undefined);
    },
    [patchLocal, saveImmediately, scheduleSave],
  );

  const setStatus = useCallback(
    (id: string, status: TaskStatus) => {
      const task = tasksRef.current.find((t) => t.id === id);
      if (!task) return;
      const completedAt = status === 'done' ? task.completedAt || new Date().toISOString() : null;
      edit(id, { status, completedAt }, 'now');
    },
    [edit],
  );

  const blankTitleGuard = useCallback(() => {
    const task = selectedTask();
    if (task && !task.title.trim() && task.title) {
      setStatusLine('Add a title.');
      return true;
    }
    return false;
  }, [selectedTask]);

  const openTask = useCallback(
    async (id: string) => {
      if (!id || id === selectedRef.current) return;
      if (blankTitleGuard()) return;
      try {
        await saveImmediately();
      } catch {
        return;
      }
      const task = tasksRef.current.find((t) => t.id === id);
      if (!task) return;
      commitSelected(id);
      savedSig.current = JSON.stringify(snapshot(task));
      setStatusLine(savedLabel(task.updatedAt));
    },
    [blankTitleGuard, commitSelected, saveImmediately],
  );

  const deleteSelected = useCallback(async () => {
    const task = selectedTask();
    if (!task) return;
    if (!window.confirm('Delete this task?')) return;
    removed.current.add(task.id);
    window.clearTimeout(timer.current);
    timer.current = 0;
    await chain.current.catch(() => undefined);
    try {
      await api.del(`${routes.todos}/${encodeURIComponent(task.id)}`);
    } catch (err) {
      removed.current.delete(task.id);
      setStatusLine(errText(err, 'The task could not be deleted.'));
      return;
    }
    commitTasks(tasksRef.current.filter((t) => t.id !== task.id));
    if (selectedRef.current === task.id) {
      commitSelected(null);
      savedSig.current = '';
      setStatusLine('');
    }
  }, [commitSelected, commitTasks, selectedTask]);

  /** Returns true when a task was added. Throws on a server error so the caller can show it. */
  const addTask = useCallback(
    async (title: string) => {
      if (adding.current) return false;
      if (blankTitleGuard()) return false;
      adding.current = true;
      try {
        await saveImmediately();
        const data = await api.post<{ task: Task }>(routes.todos, { title, status: 'todo' });
        const task = data.task;
        commitTasks([...tasksRef.current, task]);
        commitSelected(task.id);
        savedSig.current = JSON.stringify(snapshot(task));
        setStatusLine(savedLabel(task.updatedAt));
        setListMessage('');
        setFocusNotesFor(task.id);
        return true;
      } finally {
        adding.current = false;
      }
    },
    [blankTitleGuard, commitSelected, commitTasks, saveImmediately],
  );

  const load = useCallback(async () => {
    const data = await api.get<{ tasks?: Task[] }>(routes.todos);
    const next = Array.isArray(data?.tasks) ? data.tasks : [];
    commitTasks(next);
    if (selectedRef.current && !next.some((t) => t.id === selectedRef.current)) {
      commitSelected(null);
      savedSig.current = '';
    }
    setListMessage('');
    return next;
  }, [commitSelected, commitTasks]);

  const refreshIfIdle = useCallback(() => {
    if (timer.current || flying.current > 0 || unsaved()) return;
    void load()
      .then(() => {
        const task = selectedTask();
        if (task) savedSig.current = JSON.stringify(snapshot(task));
      })
      .catch((err) => setListMessage(errText(err, 'The task list could not be loaded.')));
  }, [load, selectedTask, unsaved]);

  const loadTickets = useCallback(() => {
    api
      .get<unknown>(routes.overview)
      .then((overview) => setTickets(buildTicketIndex(overview)))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let alive = true;
    load()
      .catch((err) => alive && setListMessage(errText(err, 'The task list could not be loaded.')))
      .finally(() => alive && setLoading(false));
    loadTickets();
    const sse = openEvents({
      onMessage: (data) => {
        if ((data as { type?: string } | null)?.type === 'connected') {
          refreshIfIdle();
          loadTickets();
        }
      },
    });
    const onFocus = () => refreshIfIdle();
    const onLeave = (event: BeforeUnloadEvent) => {
      if (timer.current || flying.current > 0 || unsaved()) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      alive = false;
      sse.close();
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('beforeunload', onLeave);
      // Leaving the view: flush a pending edit.
      if (timer.current || unsaved()) {
        window.clearTimeout(timer.current);
        timer.current = 0;
        void enqueueSave().catch(() => undefined);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    tasks,
    loading,
    selectedId,
    statusLine,
    listMessage,
    setListMessage,
    focusNotesFor,
    clearFocusNotes: () => setFocusNotesFor(null),
    tickets,
    edit,
    setStatus,
    saveImmediately,
    openTask,
    addTask,
    deleteSelected,
  };
}
