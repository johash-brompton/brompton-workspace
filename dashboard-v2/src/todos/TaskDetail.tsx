import { useEffect, useRef, useState } from 'react';
import { Pane } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { StatusIcon } from './StatusIcon';
import { STATUS_OPTIONS, nextMondayIso, offsetIso } from './helpers';
import type { Task, TaskStatus } from './types';

interface Props {
  task: Task | null;
  statusLine: string;
  focusNotes: boolean;
  onFocusedNotes: () => void;
  onEdit: (id: string, patch: Partial<Task>, mode?: 'debounce' | 'now' | 'none') => void;
  onStatus: (id: string, status: TaskStatus) => void;
  onSaveNow: () => void;
  onDelete: () => void;
}

export function TaskDetail({ task, statusLine, focusNotes, onFocusedNotes, onEdit, onStatus, onSaveNow, onDelete }: Props) {
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const [copyLabel, setCopyLabel] = useState('Copy as Markdown');
  const id = task?.id;

  useEffect(() => {
    if (focusNotes && id) {
      notesRef.current?.focus();
      onFocusedNotes();
    }
  }, [focusNotes, id, onFocusedNotes]);

  if (!task) {
    return (
      <Pane className="flex min-w-0 flex-1 items-center justify-center p-8">
        <div className="max-w-sm text-center">
          <h2 className="text-[15px] font-semibold">No task open</h2>
          <p className="mt-1.5 text-[13px] text-muted">Add a task, or choose one from the list. Enter adds it and opens it here.</p>
        </div>
      </Pane>
    );
  }

  const planned = task.plannedFor || '';
  const quickPicks = [
    { label: 'Today', value: offsetIso(0) },
    { label: 'Tomorrow', value: offsetIso(1) },
    { label: 'Next week', value: nextMondayIso() },
  ];
  const commitTitle = () => {
    onEdit(task.id, { title: task.title.trim() }, 'now');
  };
  const setDate = (value: string) => onEdit(task.id, { plannedFor: value }, 'now');

  const copy = async () => {
    const markdown = `# ${task.title.trim() || 'Untitled'}\n\n${task.notes || ''}`.trimEnd();
    try {
      await navigator.clipboard.writeText(markdown);
      setCopyLabel('Copied');
    } catch {
      setCopyLabel('Copy failed');
    }
    window.setTimeout(() => setCopyLabel('Copy as Markdown'), 1400);
  };

  return (
    <Pane className="flex min-w-0 flex-1 flex-col p-5">
      <div className="mb-4 flex items-center gap-3">
        <nav aria-label="Task location" className="flex min-w-0 items-center gap-1.5 text-xs text-faint">
          <span>To do</span>
          <span>/</span>
          <span className="truncate text-muted">{task.title || 'Untitled'}</span>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span role="status" className="text-xs text-faint">
            {statusLine}
          </span>
          <Button variant="secondary" size="sm" onClick={copy}>
            {copyLabel}
          </Button>
          <Button variant="destructive" size="sm" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </div>

      <input
        value={task.title}
        maxLength={200}
        aria-label="Title"
        placeholder="Title"
        onChange={(e) => onEdit(task.id, { title: e.target.value })}
        onBlur={commitTitle}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          commitTitle();
        }}
        className="mb-4 w-full bg-transparent text-[22px] font-semibold tracking-[-.02em] text-fg outline-none placeholder:text-faint"
      />

      <div className="mb-4 flex flex-wrap gap-x-8 gap-y-3">
        <div>
          <div className="mb-1.5 text-xs text-muted">Status</div>
          <div role="radiogroup" aria-label="Status" className="inline-flex rounded-[9px] bg-fill p-0.5">
            {STATUS_OPTIONS.map((opt) => {
              const on = opt.value === (task.status || 'todo');
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => onStatus(task.id, opt.value)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1 text-[13px] text-muted transition-colors',
                    on && 'bg-seg-on text-fg shadow-[0_1px_3px_rgba(0,0,0,.2)]',
                  )}
                >
                  <StatusIcon status={opt.value} className="size-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <label htmlFor="todoPlanned" className="mb-1.5 block text-xs text-muted">
            Planned
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            <Input
              id="todoPlanned"
              type="date"
              value={planned}
              onChange={(e) => setDate(e.target.value)}
              className="w-auto"
            />
            {quickPicks.map((pick) => (
              <button
                key={pick.label}
                type="button"
                onClick={() => setDate(pick.value)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs transition-colors',
                  planned === pick.value ? 'bg-accent text-accent-ink' : 'bg-fill text-muted hover:bg-fill-strong hover:text-fg',
                )}
              >
                {pick.label}
              </button>
            ))}
            {planned ? (
              <button type="button" onClick={() => setDate('')} className="px-1.5 py-1 text-xs text-muted hover:text-fg">
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex min-h-[200px] flex-1 flex-col rounded-[10px] bg-fill">
        <textarea
          ref={notesRef}
          value={task.notes || ''}
          maxLength={20000}
          aria-label="Notes"
          placeholder="Write notes. Mention a ticket such as BS-1234 to link it."
          onChange={(e) => onEdit(task.id, { notes: e.target.value })}
          onBlur={onSaveNow}
          className="min-h-0 w-full flex-1 resize-none bg-transparent p-3.5 text-[13px] leading-relaxed text-fg outline-none placeholder:text-faint"
        />
        <div className="flex justify-between px-3.5 pb-2 text-[11px] text-faint">
          <span>Plain text. Saves as you type.</span>
          <span>{task.origin === 'agent' ? 'Added by an agent' : ''}</span>
        </div>
      </div>
    </Pane>
  );
}
