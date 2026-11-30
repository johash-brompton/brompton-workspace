import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DayColumn, orderedList, visibleRows, type Scope } from './DayColumn';
import { Inspector } from './Inspector';
import { addDaysIso, focusTask, isoDate, moveWithin, upNext } from './model';
import { useTicketIndex } from './parts';
import { plan, reorder, start, toggleDone, useNow, useTodos } from './useTodos';

/**
 * To do view (Lane E): the day on the left (capture, focus card with the day strip, Up next) and the selected
 * task or meeting on the right. Backed by /api/todos through the shared list in useTodos.ts.
 * `?task=<id>` opens a task (Home's Today card links here).
 */
export default function TodosView() {
  const s = useTodos();
  const now = useNow();
  const today = isoDate(now);
  const tickets = useTicketIndex();
  const [params, setParams] = useSearchParams();
  const [scope, setScope] = useState<Scope>('today');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [doneOpen, setDoneOpen] = useState(false);
  const captureRef = useRef<HTMLInputElement>(null);

  const asked = params.get('task');
  useEffect(() => {
    if (!asked || s.loading) return;
    setSelectedId(asked);
    setScope('today');
    setParams((p) => {
      p.delete('task');
      return p;
    }, { replace: true });
  }, [asked, s.loading, setParams]);

  // With nothing chosen, show the task in focus, else the first one up next.
  const selected = s.tasks.find((t) => t.id === selectedId) || null;
  useEffect(() => {
    if (s.loading || asked || selected) return;
    const first = focusTask(s.tasks) || upNext(s.tasks, today)[0];
    if (first) setSelectedId(first.id);
  }, [s.loading, s.tasks, selected, asked, today]);

  const keys = useRef({ scope, selectedId, doneOpen, tasks: s.tasks, today });
  keys.current = { scope, selectedId, doneOpen, tasks: s.tasks, today };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) {
        if (e.key === 'Escape') target.blur();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (target?.closest('[role="dialog"], [role="menu"]')) return;
      const k = keys.current;
      const key = e.key.toLowerCase();
      if (key === 'n' && !e.altKey) {
        e.preventDefault();
        captureRef.current?.focus();
        return;
      }
      const rows = visibleRows(k.scope, k.tasks, k.today, k.doneOpen).map((t) => t.id);
      const i = k.selectedId ? rows.indexOf(k.selectedId) : -1;
      if (e.altKey && (key === 'arrowup' || key === 'arrowdown')) {
        e.preventDefault();
        const list = orderedList(k.scope, k.tasks, k.today);
        const ids = list && k.selectedId ? moveWithin(list, k.selectedId, key === 'arrowup' ? -1 : 1) : null;
        if (ids) reorder(ids);
        return;
      }
      if (key === 'arrowdown' || key === 'arrowup') {
        e.preventDefault();
        const j = key === 'arrowdown' ? Math.min(rows.length - 1, i + 1) : Math.max(0, i - 1);
        if (rows[j]) setSelectedId(rows[j]);
        return;
      }
      if (!k.selectedId || e.altKey) return;
      const onControl = !!target?.closest('button, a, [role="tab"]');
      if (key === ' ' && !onControl) {
        e.preventDefault();
        toggleDone(k.selectedId);
      } else if (key === 'enter' && !onControl) {
        e.preventDefault();
        start(k.selectedId);
      } else if (key === 't') plan(k.selectedId, k.today);
      else if (key === 'm') plan(k.selectedId, addDaysIso(k.today, 1));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex min-h-0 flex-1 gap-3">
      <DayColumn
        ref={captureRef}
        scope={scope}
        onScope={setScope}
        tasks={s.tasks}
        loading={s.loading}
        message={s.message}
        now={now}
        paused={s.paused}
        tickets={tickets}
        selectedId={selectedId}
        onSelect={setSelectedId}
        doneOpen={doneOpen}
        onDoneOpen={setDoneOpen}
      />
      <Inspector
        key={selected?.id ?? 'none'}
        task={selected}
        now={now}
        paused={!!selected && s.paused.has(selected.id)}
        pending={!!selected && s.pending.has(selected.id)}
        error={(selected && s.errors.get(selected.id)) || ''}
        tickets={tickets}
        onDeleted={() => setSelectedId(null)}
      />
    </div>
  );
}
