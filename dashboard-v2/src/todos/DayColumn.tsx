import { forwardRef, useState } from 'react';
import { ChevronDown, ChevronRight, Play, Plus } from 'lucide-react';
import { Pane } from '@/components/shell';
import { cn } from '@/lib/utils';
import { FocusCard } from './FocusCard';
import { addDaysIso, dayLabel, doneToday, finished, focusTask, inbox, isoDate, linkedTicketIds, parseQuickAdd, placeBefore, quickAddPlannedFor, shortDate, span, upNext, upcoming } from './model';
import { Kbd, Tag } from './parts';
import { TaskRow, type DragProps, type RowAction } from './TaskRow';
import { create, plan, reorder, start, toggleDone } from './useTodos';
import type { LinkedTicket, Task } from './types';

export type Scope = 'today' | 'inbox' | 'upcoming' | 'done';
export const SCOPES: Scope[] = ['today', 'inbox', 'upcoming', 'done'];
const TITLES: Record<Scope, string> = { today: 'Today', inbox: 'Inbox', upcoming: 'Upcoming', done: 'Done' };

/** The day a task typed into this list lands on when the text names none. */
export function scopeFallback(scope: Scope, today: string) {
  return scope === 'today' ? today : scope === 'upcoming' ? addDaysIso(today, 1) : '';
}

interface Props {
  scope: Scope;
  onScope: (s: Scope) => void;
  tasks: Task[];
  loading: boolean;
  message: string;
  now: Date;
  paused: ReadonlySet<string>;
  tickets: Map<string, LinkedTicket>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  doneOpen: boolean;
  onDoneOpen: (open: boolean) => void;
}

function Group({ label, meta, className }: { label: string; meta?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-baseline gap-2 px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[.06em] text-faint', className)}>
      {label}
      <span className="ml-auto font-normal normal-case tracking-normal">{meta}</span>
    </div>
  );
}

function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-2 py-[26px] text-center text-muted">
      <b className="mb-[3px] block text-[15px] text-fg">{title}</b>
      {children}
    </div>
  );
}

/** Capture: one field, Enter, done. Chips show how the text will be read before Enter. */
const Capture = forwardRef<HTMLInputElement, { today: string; fallback: string; onAdded: (t: Task) => void }>(function Capture(
  { today, fallback, onAdded },
  ref,
) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const parsed = parseQuickAdd(text);
  const day = quickAddPlannedFor(parsed, today, fallback);
  const links = linkedTicketIds({ title: parsed.title });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed.title || busy) return;
    setBusy(true);
    try {
      const task = await create({
        title: parsed.title,
        plannedFor: day,
        ...(parsed.time ? { time: parsed.time, durationMin: parsed.durationMin } : {}),
      });
      setText('');
      setError('');
      onAdded(task);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'The task could not be added.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <form
        onSubmit={submit}
        className="mx-[18px] mb-3 flex h-[38px] items-center gap-2.5 rounded-[10px] bg-fill px-3 text-faint focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_45%,transparent)]"
      >
        <Plus className="size-4 flex-none" />
        <input
          ref={ref}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          maxLength={200}
          aria-label="New task"
          placeholder={'New task. Add a day or a time: "Refinement 2pm 1h", "BS-3808 conflict tomorrow"'}
          className="min-w-0 flex-1 bg-transparent text-[13.5px] text-fg outline-none placeholder:text-faint"
        />
        {parsed.title ? (
          <span className="flex gap-1.5" aria-live="polite">
            <Tag tone="accent">{dayLabel(day, today)}</Tag>
            {parsed.time ? (
              <Tag tone="violet">
                {parsed.time} · {span(parsed.durationMin || 0)}
              </Tag>
            ) : null}
            {links.map((id) => (
              <Tag key={id}>{id}</Tag>
            ))}
          </span>
        ) : null}
        <Kbd>N</Kbd>
      </form>
      {error ? (
        <p role="alert" className="-mt-1.5 mb-2 px-[18px] text-xs text-red">
          {error}
        </p>
      ) : null}
    </>
  );
});

/** The rows the arrow keys move through, in the order they are drawn. */
export function visibleRows(scope: Scope, tasks: Task[], today: string, doneOpen: boolean) {
  if (scope === 'today') return [...upNext(tasks, today), ...(doneOpen ? doneToday(tasks, today) : [])];
  if (scope === 'inbox') return inbox(tasks);
  if (scope === 'upcoming') return upcoming(tasks, today);
  return finished(tasks);
}

/** The list Alt and the arrow keys (or a drag) reorder in this scope, or null when it has no own order. */
export function orderedList(scope: Scope, tasks: Task[], today: string) {
  if (scope === 'today') return upNext(tasks, today);
  if (scope === 'inbox') return inbox(tasks);
  return null;
}

export const DayColumn = forwardRef<HTMLInputElement, Props>(function DayColumn(
  { scope, onScope, tasks, loading, message, now, paused, tickets, selectedId, onSelect, doneOpen, onDoneOpen },
  captureRef,
) {
  const today = isoDate(now);
  const tomorrow = addDaysIso(today, 1);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropBefore, setDropBefore] = useState<string | null | undefined>(undefined);

  const focus = focusTask(tasks);
  const next = upNext(tasks, today);
  const counts: Record<Scope, number> = {
    today: next.length + (focus ? 1 : 0),
    inbox: inbox(tasks).length,
    upcoming: upcoming(tasks, today).length,
    done: finished(tasks).length,
  };
  const sub: Record<Scope, string> = {
    today: `${shortDate(today)}, ${now.getFullYear()}`,
    inbox: 'Not planned yet',
    upcoming: 'After today',
    done: 'Finished tasks',
  };

  const ordered = orderedList(scope, tasks, today);
  const dragFor = (task: Task): DragProps | undefined => {
    if (!ordered) return undefined;
    return {
      draggable: true,
      onDragStart: (e) => {
        setDragId(task.id);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
      },
      onDragOver: (e) => {
        if (!dragId) return;
        e.preventDefault();
        const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const below = e.clientY > box.top + box.height / 2;
        const i = ordered.findIndex((t) => t.id === task.id);
        setDropBefore(below ? (ordered[i + 1]?.id ?? null) : task.id);
      },
      onDrop: (e) => {
        e.preventDefault();
        if (dragId && dropBefore !== undefined && dropBefore !== dragId) reorder(placeBefore(ordered, dragId, dropBefore));
        setDragId(null);
        setDropBefore(undefined);
      },
      onDragEnd: () => {
        setDragId(null);
        setDropBefore(undefined);
      },
    };
  };

  const row = (task: Task, actions?: RowAction[]) => (
    <TaskRow
      key={task.id}
      task={task}
      today={today}
      selected={task.id === selectedId}
      paused={paused.has(task.id)}
      tickets={tickets}
      actions={actions}
      drag={dragFor(task)}
      dropAbove={!!dragId && dropBefore === task.id && dragId !== task.id}
      onSelect={() => onSelect(task.id)}
      onToggle={() => toggleDone(task.id)}
    />
  );

  let body: React.ReactNode;
  if (loading) body = <p className="px-2 py-3 text-[13px] text-faint">Loading tasks...</p>;
  else if (scope === 'today') {
    const done = doneToday(tasks, today);
    body = (
      <>
        <FocusCard tasks={tasks} now={now} paused={paused} tickets={tickets} selectedId={selectedId} onSelect={onSelect} />
        {next.length ? (
          <>
            <Group label="Up next" meta={`${next.length} left · ${done.length} done`} />
            {next.map((t) =>
              row(t, [
                { label: paused.has(t.id) ? 'Resume' : 'Start', icon: <Play />, run: () => start(t.id) },
                { label: 'Tomorrow', run: () => plan(t.id, tomorrow) },
              ]),
            )}
            {dragId && dropBefore === null ? <div className="mx-2 h-0.5 rounded bg-accent" /> : null}
          </>
        ) : null}
        {done.length ? (
          <>
            <button
              type="button"
              aria-expanded={doneOpen}
              onClick={() => onDoneOpen(!doneOpen)}
              className="mt-3.5 flex w-full items-center gap-1.5 px-2 pb-1.5 text-left text-[11px] font-semibold uppercase tracking-[.06em] text-faint hover:text-muted"
            >
              {doneOpen ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
              Done today
              <span className="ml-auto font-normal normal-case tracking-normal">{done.length}</span>
            </button>
            {doneOpen ? done.map((t) => row(t)) : null}
          </>
        ) : null}
      </>
    );
  } else if (scope === 'inbox') {
    const list = inbox(tasks);
    body = list.length ? (
      <>
        <Group label="Decide when" meta={list.length} />
        {list.map((t) =>
          row(t, [
            { label: 'Today', run: () => plan(t.id, today) },
            { label: 'Tomorrow', run: () => plan(t.id, tomorrow) },
          ]),
        )}
        {dragId && dropBefore === null ? <div className="mx-2 h-0.5 rounded bg-accent" /> : null}
      </>
    ) : (
      <Empty title="Inbox is empty.">New tasks without a day land here.</Empty>
    );
  } else if (scope === 'upcoming') {
    const list = upcoming(tasks, today);
    body = list.length ? (
      list.map((t, i) => {
        const head =
          t.plannedFor !== list[i - 1]?.plannedFor ? (
            <Group key={`h-${t.plannedFor}`} label={dayLabel(t.plannedFor, today)} meta={t.plannedFor === tomorrow ? shortDate(tomorrow) : ''} className={cn(i > 0 && 'mt-3.5')} />
          ) : null;
        return [head, row(t, [{ label: 'Today', run: () => plan(t.id, today) }])];
      })
    ) : (
      <Empty title="Nothing planned after today." />
    );
  } else {
    const list = finished(tasks);
    const groups: Array<{ day: string; items: Task[] }> = [];
    for (const t of list) {
      const day = t.completedAt && !Number.isNaN(new Date(t.completedAt).getTime()) ? isoDate(new Date(t.completedAt)) : '';
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.items.push(t);
      else groups.push({ day, items: [t] });
    }
    body = list.length ? (
      groups.map((g, i) => [
        <Group key={`h-${g.day}`} label={g.day ? (g.day === today ? 'Today' : shortDate(g.day)) : 'Earlier'} meta={g.items.length} className={cn(i > 0 && 'mt-3.5')} />,
        ...g.items.map((t) => row(t)),
      ])
    ) : (
      <Empty title="Nothing is done yet." />
    );
  }

  return (
    <Pane className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center gap-3 px-[18px] pb-2.5 pt-4">
        <h1 className="whitespace-nowrap text-[22px] font-semibold tracking-[-.02em]">{TITLES[scope]}</h1>
        <span className="hidden whitespace-nowrap text-muted min-[1240px]:inline">{sub[scope]}</span>
        <div role="tablist" aria-label="Lists" className="ml-auto inline-flex rounded-[9px] bg-fill p-0.5">
          {SCOPES.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={scope === k}
              onClick={() => onScope(k)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1 text-[12.5px] text-muted',
                scope === k && 'bg-seg-on text-fg shadow-[0_1px_3px_rgba(0,0,0,.2)]',
              )}
            >
              {TITLES[k]}
              <i className={cn('num text-[11px] not-italic', scope === k ? 'text-muted' : 'text-faint')}>{counts[k]}</i>
            </button>
          ))}
        </div>
      </div>
      <Capture ref={captureRef} today={today} fallback={scopeFallback(scope, today)} onAdded={(t) => onSelect(t.id)} />
      {message ? (
        <p role="alert" className="mb-2 px-[18px] text-xs text-red">
          {message}
        </p>
      ) : null}
      <div role="listbox" aria-label={TITLES[scope]} className="min-h-0 flex-1 overflow-auto px-[18px] pb-[18px]">
        {body}
      </div>
      <div className="flex flex-wrap gap-3.5 border-t border-line px-[18px] py-[9px] text-[11.5px] text-faint">
        {[
          [['N'], 'New'],
          [['↑', '↓'], 'Move'],
          [['Space'], 'Done'],
          [['Enter'], 'Start'],
          [['T'], 'Today'],
          [['M'], 'Tomorrow'],
          [['Alt', '↑↓'], 'Reorder'],
        ].map(([keys, label]) => (
          <span key={label as string} className="inline-flex items-center gap-[5px]">
            {(keys as string[]).map((k) => (
              <Kbd key={k}>{k}</Kbd>
            ))}
            {label as string}
          </span>
        ))}
      </div>
    </Pane>
  );
});
