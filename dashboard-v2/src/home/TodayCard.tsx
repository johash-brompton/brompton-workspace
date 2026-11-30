import { useState } from 'react';
import { Check, Clock, Pause, Play, Plus } from 'lucide-react';
import { Card } from '@/components/shell';
import { cn } from '@/lib/utils';
import { clearTime, clockOf, doneToday, focusTask, hm, inbox, isoDate, parseQuickAdd, quickAddPlannedFor, span, startOf, upNext } from '@/todos/model';
import { CheckButton, Eyebrow, MiniButton, Pulse } from '@/todos/parts';
import { create, pause, start, toggleDone, useNow, useTodos } from '@/todos/useTodos';

/**
 * Today at a glance: progress, the task in focus, the next meeting, the next three tasks with working
 * checkboxes, and a field that adds to today. Reads the same task list as the To do view.
 */
export function TodayCard({ onOpen }: { onOpen: (taskId?: string) => void }) {
  const s = useTodos();
  const now = useNow();
  const today = isoDate(now);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const focus = focusTask(s.tasks);
  const list = upNext(s.tasks, today);
  const done = doneToday(s.tasks, today);
  const clear = clearTime(s.tasks, now);
  const waiting = inbox(s.tasks).length;
  const total = done.length + (focus ? 1 : 0) + list.length;
  const shown = list.slice(0, focus ? 3 : 4);
  const rows = focus ? shown : shown.slice(1);
  const more = list.length - shown.length;
  const lead = focus || list[0];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseQuickAdd(text);
    if (!parsed.title || busy) return;
    setBusy(true);
    try {
      await create({
        title: parsed.title,
        plannedFor: quickAddPlannedFor(parsed, today, today),
        ...(parsed.time ? { time: parsed.time, durationMin: parsed.durationMin } : {}),
      });
      setText('');
      setError('');
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'The task could not be added.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <div className="mb-3.5 flex items-baseline gap-2.5">
        <h2 className="text-[15px] font-semibold tracking-[-.012em]">Today</h2>
        <span className="text-xs text-faint">{s.loading ? 'loading…' : `${done.length} of ${total} done`}</span>
        <button type="button" className="ml-auto text-xs text-accent-text hover:underline" onClick={() => onOpen()}>
          Open To do
        </button>
      </div>

      {s.message ? <p className="mb-2 text-[12.5px] text-red">{s.message}</p> : null}

      {total ? (
        <div className="mb-3.5 flex gap-[3px]" aria-label={`${done.length} of ${total} done today`} role="img">
          {[...done.map(() => 'bg-green'), ...(focus ? ['bg-accent'] : []), ...list.map(() => 'bg-fill')].map((c, i) => (
            <i key={i} className={cn('h-1 flex-1 rounded-sm', c)} />
          ))}
        </div>
      ) : null}

      {lead ? (
        <div className="glass-inset mb-2 rounded-[11px] px-3 py-[11px]">
          {focus ? (
            <Eyebrow>
              <Pulse />
              In focus{clockOf(focus.startedAt) ? <span className="num">· since {clockOf(focus.startedAt)}</span> : null}
            </Eyebrow>
          ) : (
            <Eyebrow>Nothing in focus</Eyebrow>
          )}
          <button type="button" onClick={() => onOpen(lead.id)} className="mb-[9px] mt-1 block text-left text-sm font-semibold leading-[1.3] tracking-[-.01em]">
            {lead.title}
          </button>
          {focus && focus.nextStep ? <p className="-mt-1 mb-[9px] text-xs text-muted">Next: {focus.nextStep}</p> : null}
          <div className="flex gap-2">
            {focus ? (
              <>
                <MiniButton primary onClick={() => toggleDone(focus.id)}>
                  <Check />
                  Done
                </MiniButton>
                <MiniButton onClick={pause}>
                  <Pause />
                  Pause
                </MiniButton>
              </>
            ) : (
              <MiniButton primary onClick={() => start(lead.id)}>
                <Play />
                {s.paused.has(lead.id) ? 'Resume' : 'Start'}
              </MiniButton>
            )}
          </div>
        </div>
      ) : null}

      {clear.state !== 'none' ? (
        <button
          type="button"
          onClick={() => onOpen(clear.meeting.id)}
          className="mb-2.5 flex w-full items-center gap-[9px] rounded-[11px] px-3 py-2 text-left text-[12.5px]"
          style={{ background: 'color-mix(in srgb, var(--violet) 14%, transparent)' }}
        >
          <Clock className="size-4 flex-none text-violet" />
          <b className="num font-semibold">{hm(startOf(clear.meeting))}</b>
          <span className="min-w-0 truncate">{clear.meeting.title}</span>
          <span className="ml-auto whitespace-nowrap text-muted">{clear.state === 'live' ? `${span(clear.minutesLeft)} left` : `in ${span(clear.minutes)}`}</span>
        </button>
      ) : null}

      {rows.map((t) => (
        <div key={t.id} className="flex items-start gap-[9px] rounded-lg px-1 py-1.5 hover:bg-fill">
          <CheckButton task={t} onToggle={() => toggleDone(t.id)} />
          <button type="button" title={t.title} onClick={() => onOpen(t.id)} className="min-w-0 flex-1 truncate text-left text-[13px]">
            {t.title}
          </button>
        </div>
      ))}

      {!s.loading && !focus && !list.length ? (
        <p className="px-1 pb-2.5 pt-1 text-[12.5px] text-muted">
          {done.length ? `Done for today. ${done.length} finished.` : 'Nothing planned for today yet.'}
        </p>
      ) : null}

      <div className="flex px-1 pb-2.5 pt-2 text-xs text-faint">
        {[more > 0 ? `${more} more today` : '', waiting ? `${waiting} in Inbox` : ''].filter(Boolean).join(' · ') || '\u00a0'}
      </div>

      <form
        onSubmit={submit}
        className="flex h-8 items-center gap-2 rounded-lg bg-fill px-2.5 text-faint focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_45%,transparent)]"
      >
        <Plus className="size-4 flex-none" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          maxLength={200}
          placeholder="Add to today"
          aria-label="Add a task to today"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-faint"
        />
      </form>
      {error ? <p className="mt-1.5 text-xs text-red">{error}</p> : null}
    </Card>
  );
}
