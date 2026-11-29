import { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { Pane } from '@/components/shell';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { StatusIcon } from './StatusIcon';
import { comparePlanned, compareDone, endOfWeekIso, linkedTicketIds, offsetIso, plannedLabel, todayLabel } from './helpers';
import type { Task } from './types';

type Filter = 'open' | 'doing' | 'done';

interface Props {
  tasks: Task[];
  loading: boolean;
  selectedId: string | null;
  message: string;
  onOpen: (id: string) => void;
  onAdd: (title: string) => Promise<boolean>;
  onError: (message: string) => void;
}

interface Group {
  key: string;
  label: string;
  meta?: string;
  items: Task[];
}

function TaskRow({ task, selected, onOpen }: { task: Task; selected: boolean; onOpen: (id: string) => void }) {
  const overdue = !!task.plannedFor && task.status !== 'done' && task.plannedFor < offsetIso(0);
  const linked = linkedTicketIds(task);
  const hasMeta = !!task.plannedFor || task.status === 'doing' || linked.length > 0;
  return (
    <button
      type="button"
      aria-current={selected}
      data-selected={selected || undefined}
      onClick={() => onOpen(task.id)}
      className={cn(
        'flex w-full items-start gap-2.5 rounded-[9px] px-2.5 py-2 text-left transition-colors',
        selected ? 'bg-accent text-accent-ink' : 'hover:bg-fill',
      )}
    >
      <StatusIcon status={task.status} className={cn('mt-0.5', selected && 'border-accent-ink')} />
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-[13px] font-medium', task.status === 'done' && !selected && 'text-muted line-through')}>
          {task.title || 'Untitled'}
        </span>
        {hasMeta ? (
          <span className={cn('mt-0.5 flex flex-wrap gap-x-2 text-[11px]', selected ? 'opacity-85' : 'text-faint')}>
            {task.plannedFor ? (
              <span className={cn(overdue && !selected && 'text-red')}>{plannedLabel(task.plannedFor)}</span>
            ) : null}
            {task.status === 'doing' ? <span>Doing</span> : null}
            {linked.length ? <span>{linked.length === 1 ? linked[0] : `${linked.length} tickets`}</span> : null}
          </span>
        ) : null}
      </span>
    </button>
  );
}

export function TaskList({ tasks, loading, selectedId, message, onOpen, onAdd, onError }: Props) {
  const [filter, setFilter] = useState<Filter>('open');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [completedOpen, setCompletedOpen] = useState(false);
  const adding = useRef(false);

  const counts = useMemo(
    () => ({
      open: tasks.filter((t) => t.status !== 'done').length,
      doing: tasks.filter((t) => t.status === 'doing').length,
      done: tasks.filter((t) => t.status === 'done').length,
    }),
    [tasks],
  );

  const { groups, completed } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matching = q ? tasks.filter((t) => t.title.toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q)) : tasks;
    const shown = matching.filter((t) => (filter === 'doing' ? t.status === 'doing' : filter === 'done' ? t.status === 'done' : t.status !== 'done'));
    const done = filter === 'open' ? matching.filter((t) => t.status === 'done').sort(compareDone) : [];
    const today = offsetIso(0);
    const weekEnd = endOfWeekIso();
    const list: Group[] =
      filter === 'done'
        ? [{ key: 'done', label: 'Completed', items: [...shown].sort(compareDone) }]
        : [
            { key: 'overdue', label: 'Overdue', items: shown.filter((t) => t.plannedFor && t.plannedFor < today) },
            { key: 'today', label: 'Today', meta: todayLabel(), items: shown.filter((t) => t.plannedFor === today) },
            { key: 'week', label: 'This week', items: shown.filter((t) => t.plannedFor && t.plannedFor > today && t.plannedFor <= weekEnd) },
            { key: 'later', label: 'Later', items: shown.filter((t) => t.plannedFor && t.plannedFor > weekEnd) },
            { key: 'none', label: 'Not planned', items: shown.filter((t) => !t.plannedFor) },
          ].map((g) => ({ ...g, items: [...g.items].sort(comparePlanned) }));
    return { groups: list.filter((g) => g.items.length), completed: done };
  }, [tasks, filter, query]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const title = draft.trim();
    if (!title || adding.current) return;
    adding.current = true;
    onAdd(title)
      .then((ok) => ok && setDraft(''))
      .catch((err) => onError(err instanceof Error && err.message ? err.message : 'The task could not be added.'))
      .finally(() => {
        adding.current = false;
      });
  };

  let body: React.ReactNode;
  if (loading) body = <p className="px-2 py-3 text-[13px] text-faint">Loading tasks...</p>;
  else if (!tasks.length) body = <p className="px-2 py-3 text-[13px] text-faint">No tasks yet. Add one above.</p>;
  else if (!groups.length && !completed.length) {
    body = <p className="px-2 py-3 text-[13px] text-faint">{filter === 'done' ? 'Nothing is done yet.' : 'Nothing matches that filter.'}</p>;
  } else {
    body = (
      <>
        {groups.map((group) => (
          <section key={group.key} className="mb-3">
            <h2 className="flex items-baseline justify-between px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[.06em] text-faint">
              <span className={cn(group.key === 'overdue' && 'text-red')}>{group.label}</span>
              <span className="font-normal normal-case tracking-normal">{group.meta || group.items.length}</span>
            </h2>
            {group.items.map((task) => (
              <TaskRow key={task.id} task={task} selected={task.id === selectedId} onOpen={onOpen} />
            ))}
          </section>
        ))}
        {completed.length ? (
          <section className="mb-3">
            <button
              type="button"
              aria-expanded={completedOpen}
              onClick={() => setCompletedOpen((v) => !v)}
              className="flex w-full items-center gap-1.5 px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[.06em] text-faint hover:text-muted"
            >
              {completedOpen ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
              <span>Completed</span>
              <span className="ml-auto font-normal normal-case tracking-normal">{completed.length}</span>
            </button>
            {completedOpen
              ? completed.map((task) => <TaskRow key={task.id} task={task} selected={task.id === selectedId} onOpen={onOpen} />)
              : null}
          </section>
        ) : null}
      </>
    );
  }

  return (
    <Pane className="flex w-[320px] shrink-0 flex-col overflow-hidden">
      <div className="flex items-baseline gap-2 px-4 pb-2 pt-4">
        <h2 className="text-[15px] font-semibold tracking-[-.012em]">To do</h2>
        <span className="text-xs text-faint">{counts.open} open</span>
        <span className="ml-auto text-[11px] text-faint">Sorted by planned date</span>
      </div>
      <form onSubmit={submit} className="flex items-center gap-2 px-4 pb-2">
        <div className="relative flex-1">
          <Plus aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={200}
            autoComplete="off"
            placeholder="Add a task"
            aria-label="Add a task"
            className="pl-8"
          />
        </div>
        <button type="submit" aria-label="Add task" className="pill shrink-0">
          Enter
        </button>
      </form>
      <div className="px-4 pb-2">
        <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter title and notes" aria-label="Filter title and notes" />
      </div>
      <div className="px-4 pb-2">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList aria-label="Show tasks">
            {(['open', 'doing', 'done'] as const).map((key) => (
              <TabsTrigger key={key} value={key} aria-pressed={filter === key}>
                <span className="capitalize">{key}</span>
                <span className="text-[11px] text-faint">{counts[key]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {message ? (
        <p role="alert" className="mx-4 mb-2 text-[12px] text-red">
          {message}
        </p>
      ) : null}
      <div className="min-h-0 flex-1 overflow-auto px-2 pb-3">{body}</div>
    </Pane>
  );
}
