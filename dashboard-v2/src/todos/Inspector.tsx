import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Pause, Play } from 'lucide-react';
import { Pane } from '@/components/shell';
import { cn } from '@/lib/utils';
import { TICKET_STATE_COLOR } from './helpers';
import { addDaysIso, clockOf, isTimed, isoDate, lengthOf, linkedTicketIds, minuteOfDay, nextMondayIso, shortDate, span } from './model';
import { CheckButton, Dot, MiniButton, Tag } from './parts';
import { edit, flush, pause, plan, reloadTask, remove, start, toggleDone } from './useTodos';
import type { LinkedTicket, Task } from './types';

interface Props {
  task: Task | null;
  now: Date;
  paused: boolean;
  pending: boolean;
  error: string;
  tickets: Map<string, LinkedTicket>;
  onDeleted: () => void;
}

const LENGTHS = [15, 30, 45, 60, 90, 120];
const fieldClass = 'h-8 w-full rounded-lg bg-fill px-2.5 text-[13px] text-fg outline-none placeholder:text-faint focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_45%,transparent)]';

function Opt({ on, onClick, children }: { on?: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={!!on}
      onClick={onClick}
      className={cn('h-[26px] rounded-[7px] px-2.5 text-[12.5px]', on ? 'bg-accent text-accent-ink' : 'bg-fill text-muted hover:bg-fill-strong hover:text-fg')}
    >
      {children}
    </button>
  );
}

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="mb-1.5 block text-xs text-muted">
          {label}
        </label>
      ) : (
        <span className="mb-1.5 block text-xs text-muted">{label}</span>
      )}
      {children}
      {hint ? <p className="mt-[5px] text-[11.5px] text-faint">{hint}</p> : null}
    </div>
  );
}

/** The selected task or meeting: title, focus, when, time, next step, notes, linked tickets. */
export function Inspector({ task, now, paused, pending, error, tickets, onDeleted }: Props) {
  const navigate = useNavigate();
  const [copyLabel, setCopyLabel] = useState('Copy as Markdown');
  useEffect(() => setCopyLabel('Copy as Markdown'), [task?.id]);

  if (!task) {
    return (
      <Pane className="flex w-[320px] flex-none flex-col items-center justify-center p-[18px] text-center text-muted min-[1240px]:w-[380px]">
        <b className="mb-[3px] block text-[15px] text-fg">Nothing selected</b>
        Choose a task or a meeting to see its notes.
      </Pane>
    );
  }

  const today = isoDate(now);
  const timed = isTimed(task);
  const planned = task.plannedFor || '';
  const when: Array<[string, string]> = [
    [today, 'Today'],
    [addDaysIso(today, 1), 'Tomorrow'],
    [nextMondayIso(now), 'Next week'],
    ['', 'Someday'],
  ];
  const otherDay = planned && !when.some(([iso]) => iso === planned);
  const links = linkedTicketIds(task);
  const lengths = LENGTHS.includes(lengthOf(task)) ? LENGTHS : [...LENGTHS, lengthOf(task)].sort((a, b) => a - b);

  const addTime = () => {
    const slot = Math.min(17 * 60, Math.ceil((minuteOfDay(now) + 30) / 30) * 30);
    const hh = String(Math.floor(slot / 60)).padStart(2, '0');
    const mm = String(slot % 60).padStart(2, '0');
    edit(
      task.id,
      {
        time: `${hh}:${mm}`,
        durationMin: 30,
        ...(task.status === 'doing' ? { status: 'todo' as const } : {}),
        ...(planned ? {} : { plannedFor: today }),
      },
      'now',
    );
  };

  const copy = async () => {
    const parts = [`# ${task.title.trim() || 'Untitled'}`];
    if (task.nextStep) parts.push(`Next step: ${task.nextStep}`);
    if (task.notes) parts.push(task.notes);
    try {
      await navigator.clipboard.writeText(parts.join('\n\n'));
      setCopyLabel('Copied');
    } catch {
      setCopyLabel('Copy failed');
    }
    window.setTimeout(() => setCopyLabel('Copy as Markdown'), 1400);
  };

  const del = async () => {
    if (!window.confirm('Delete this task?')) return;
    if (await remove(task.id)) onDeleted();
  };

  const status = error || (pending ? 'Saving...' : task.updatedAt ? `Saved ${clockOf(task.updatedAt)}` : '');

  return (
    <Pane aria-label="Selected task" className="flex w-[320px] flex-none flex-col p-[18px] min-[1240px]:w-[380px]">
      <div className="flex items-start gap-2.5">
        {timed ? (
          <Tag tone="violet" className="mt-1">
            {task.time}
          </Tag>
        ) : (
          <CheckButton task={task} onToggle={() => toggleDone(task.id)} className="mt-1" />
        )}
        <textarea
          value={task.title}
          maxLength={200}
          rows={1}
          aria-label="Title"
          onChange={(e) => edit(task.id, { title: e.target.value.replace(/\n/g, ' ') })}
          onBlur={() => {
            if (!task.title.trim()) void reloadTask(task.id);
            else void flush();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          className="todo-autosize min-w-0 flex-1 resize-none overflow-hidden bg-transparent text-lg font-semibold leading-[1.3] tracking-[-.015em] text-fg outline-none"
        />
      </div>

      {timed ? null : (
        <div className="mb-1 mt-3 flex gap-2">
          {task.status === 'doing' ? (
            <MiniButton onClick={pause}>
              <Pause />
              Pause
            </MiniButton>
          ) : task.status === 'done' ? null : (
            <MiniButton primary onClick={() => start(task.id)}>
              <Play />
              {paused ? 'Resume' : 'Start focus'}
            </MiniButton>
          )}
          <MiniButton onClick={() => toggleDone(task.id)}>
            <Check />
            {task.status === 'done' ? 'Not done' : 'Mark done'}
          </MiniButton>
        </div>
      )}

      <Field label="When">
        <div className="flex flex-wrap gap-1.5">
          {when.map(([iso, label]) => (
            <Opt key={label} on={planned === iso} onClick={() => plan(task.id, iso)}>
              {label}
            </Opt>
          ))}
          {otherDay ? <Opt on>{shortDate(planned)}</Opt> : null}
          <label className="relative inline-flex h-[26px] cursor-pointer items-center rounded-[7px] bg-fill px-2.5 text-[12.5px] text-muted hover:bg-fill-strong hover:text-fg">
            Pick a date
            <input
              type="date"
              aria-label="Pick a date"
              value={planned}
              onChange={(e) => e.target.value && plan(task.id, e.target.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </div>
      </Field>

      <Field
        label="Time"
        hint={timed ? 'A timed item is a fixed point in the day. It has no checkbox and passes on its own.' : 'Give it a time to make it a meeting or a fixed appointment.'}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {timed ? (
            <>
              <input
                type="time"
                aria-label="Start time"
                value={task.time}
                onChange={(e) => e.target.value && edit(task.id, { time: e.target.value })}
                onBlur={() => void flush()}
                className={cn(fieldClass, 'w-auto')}
              />
              <select
                aria-label="Length"
                value={lengthOf(task)}
                onChange={(e) => edit(task.id, { durationMin: Number(e.target.value) }, 'now')}
                className={cn(fieldClass, 'w-auto')}
              >
                {lengths.map((d) => (
                  <option key={d} value={d}>
                    {span(d)}
                  </option>
                ))}
              </select>
              <Opt onClick={() => edit(task.id, { time: '', durationMin: null }, 'now')}>Remove time</Opt>
            </>
          ) : (
            <Opt onClick={addTime}>Add a time</Opt>
          )}
        </div>
      </Field>

      {timed ? null : (
        <Field label="Next step" htmlFor="todo-next">
          <input
            id="todo-next"
            value={task.nextStep || ''}
            maxLength={200}
            onChange={(e) => edit(task.id, { nextStep: e.target.value })}
            onBlur={() => void flush()}
            placeholder="Where to pick this up"
            className={fieldClass}
          />
        </Field>
      )}

      <Field label="Notes" htmlFor="todo-notes">
        <textarea
          id="todo-notes"
          value={task.notes || ''}
          maxLength={20000}
          onChange={(e) => edit(task.id, { notes: e.target.value })}
          onBlur={() => void flush()}
          placeholder="Plain text. Mention a ticket such as BS-1234 to link it."
          className={cn(fieldClass, 'h-[132px] resize-y py-[9px] leading-normal')}
        />
      </Field>

      <Field label="Linked tickets">
        {links.length ? (
          links.map((id) => {
            const t = tickets.get(id);
            return (
              <button
                key={id}
                type="button"
                title={t ? t.title : 'Opens Jira'}
                onClick={() =>
                  t
                    ? navigate(`/tickets/${encodeURIComponent(id)}`)
                    : window.open(`https://brompton.atlassian.net/browse/${encodeURIComponent(id)}`, '_blank', 'noopener')
                }
                className="flex w-full items-center gap-2 rounded-[7px] px-2 py-1.5 text-left text-[12.5px] hover:bg-fill"
              >
                <Dot color={t ? TICKET_STATE_COLOR[t.state] || 'var(--grey)' : 'var(--grey)'} />
                <b className="font-medium">{id}</b>
                <span className="text-muted">{t ? t.stateLabel : 'Not in this workspace'}</span>
              </button>
            );
          })
        ) : (
          <p className="text-[11.5px] text-faint">Mention a ticket id in the title or notes to link it.</p>
        )}
      </Field>

      <div className="mt-auto flex items-center gap-2 pt-4 text-[11.5px] text-faint">
        <span role="status" className={cn(error && 'text-red')}>
          {status}
        </span>
        <MiniButton className="ml-auto" onClick={copy}>
          {copyLabel}
        </MiniButton>
        <MiniButton danger onClick={() => void del()}>
          Delete
        </MiniButton>
      </div>
    </Pane>
  );
}
