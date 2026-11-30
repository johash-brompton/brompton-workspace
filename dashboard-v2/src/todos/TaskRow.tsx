import { cn } from '@/lib/utils';
import { carriedFrom, clockOf, isTimed, isoDate, lengthOf, linkedTicketIds, shortDate, span } from './model';
import { CheckButton, MiniButton, ON_ACCENT, ON_ACCENT_HOVER, ON_ACCENT_TEXT, Tag, TicketChip } from './parts';
import type { LinkedTicket, Task } from './types';

export interface RowAction {
  label: string;
  icon?: React.ReactNode;
  run: () => void;
}

export interface DragProps {
  draggable: true;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}

interface Props {
  task: Task;
  today: string;
  selected: boolean;
  paused: boolean;
  tickets: Map<string, LinkedTicket>;
  actions?: RowAction[];
  drag?: DragProps;
  /** A drop would land above this row. */
  dropAbove?: boolean;
  onSelect: () => void;
  onToggle: () => void;
}

function doneLabel(task: Task, today: string) {
  if (!task.completedAt) return '';
  const date = new Date(task.completedAt);
  if (Number.isNaN(date.getTime())) return '';
  return isoDate(date) === today ? `Done ${clockOf(task.completedAt)}` : `Done ${shortDate(isoDate(date))}`;
}

/** One line in a list: a checkbox (or the start time of a meeting), the title, and what to know about it. */
export function TaskRow({ task, today, selected, paused, tickets, actions, drag, dropAbove, onSelect, onToggle }: Props) {
  const timed = isTimed(task);
  const done = task.status === 'done';
  const from = carriedFrom(task, today);
  const links = linkedTicketIds(task);
  const meta: React.ReactNode[] = [];
  if (timed) meta.push(<span key="len">{span(lengthOf(task))}</span>);
  if (paused && !done) meta.push(<Tag key="paused" tone="amber" onAccent={selected}>Paused</Tag>);
  if (from) meta.push(<Tag key="from" tone="amber" onAccent={selected}>from {from}</Tag>);
  for (const id of links.slice(0, 2)) {
    meta.push(<TicketChip key={id} id={id} ticket={tickets.get(id)} onAccent={selected} />);
  }
  if (task.nextStep && !done) meta.push(<span key="next">Next: {task.nextStep}</span>);
  else if (task.notes && !done) meta.push(<span key="notes">Has notes</span>);
  if (done) meta.push(<span key="done">{doneLabel(task, today)}</span>);

  return (
    <div
      role="option"
      aria-selected={selected}
      data-row={task.id}
      onClick={onSelect}
      {...drag}
      className={cn(
        'group relative flex items-start gap-2.5 rounded-[10px] p-2',
        selected ? 'bg-accent text-accent-ink' : 'hover:bg-fill',
        done && 'done',
        drag && 'cursor-grab active:cursor-grabbing',
      )}
    >
      {dropAbove ? <span aria-hidden className="absolute -top-px left-2 right-2 h-0.5 rounded bg-accent" /> : null}
      {timed ? (
        <span className={cn('num w-11 flex-none pt-px text-xs font-semibold', selected ? 'text-accent-ink' : 'text-violet')}>{task.time}</span>
      ) : (
        <CheckButton task={task} onToggle={onToggle} onSelectedRow={selected} />
      )}
      <div className="min-w-0 flex-1">
        <div
          title={task.title}
          className={cn(
            'truncate text-[13.5px] font-medium',
            done && 'font-normal line-through',
            done && (selected ? 'opacity-80' : 'text-muted'),
          )}
        >
          {task.title || 'Untitled'}
        </div>
        {meta.length ? (
          <div className={cn('mt-[3px] flex flex-wrap items-center gap-1.5 text-[11.5px]', selected ? ON_ACCENT_TEXT : 'text-faint')}>{meta}</div>
        ) : null}
      </div>
      {actions?.length ? (
        <div className={cn('hidden gap-1.5 self-center group-hover:flex', selected && 'flex')}>
          {actions.map((a) => (
            <MiniButton
              key={a.label}
              onClick={(e) => {
                e.stopPropagation();
                a.run();
              }}
              className={cn(selected && [ON_ACCENT, ON_ACCENT_HOVER])}
            >
              {a.icon}
              {a.label}
            </MiniButton>
          ))}
        </div>
      ) : null}
    </div>
  );
}
