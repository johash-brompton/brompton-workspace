import { Check, Pause, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  STRIP_END,
  STRIP_START,
  clearText,
  clearTime,
  clockOf,
  doneToday,
  endOf,
  focusTask,
  hm,
  inbox,
  isoDate,
  lengthOf,
  linkedTicketIds,
  meetingGone,
  meetingsOn,
  minuteOfDay,
  nextMeeting,
  span,
  startOf,
  upNext,
} from './model';
import { Eyebrow, MiniButton, Pulse, TicketChip } from './parts';
import { edit, flush, pause, start, toggleDone } from './useTodos';
import type { LinkedTicket, Task } from './types';

interface Props {
  tasks: Task[];
  now: Date;
  paused: ReadonlySet<string>;
  tickets: Map<string, LinkedTicket>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const STRIP = STRIP_END - STRIP_START;
const pct = (minute: number) => Math.min(100, Math.max(0, ((minute - STRIP_START) / STRIP) * 100));

/** The day from 09:00 to 18:00: a block per meeting, a marker for now, and a chip per meeting below. */
function DayStrip({ tasks, now, selectedId, onSelect }: Pick<Props, 'tasks' | 'now' | 'selectedId' | 'onSelect'>) {
  const meetings = meetingsOn(tasks, isoDate(now));
  const next = nextMeeting(tasks, now);
  const minute = minuteOfDay(now);
  return (
    <div className="border-t border-line px-[18px] pb-3.5 pt-3">
      <div role="img" aria-label={`Today from 09:00 to 18:00, now ${hm(minute)}`} className="relative h-2.5 rounded-[5px] bg-fill">
        <i className="absolute inset-y-0 left-0 rounded-l-[5px] bg-fill-strong" style={{ width: `${pct(minute)}%` }} />
        {meetings.map((m) => {
          const left = pct(startOf(m));
          const width = Math.max(0, pct(endOf(m)) - left);
          return (
            <i
              key={m.id}
              title={`${m.time} ${m.title}`}
              onClick={() => onSelect(m.id)}
              className={cn('absolute inset-y-0 min-w-[5px] cursor-pointer rounded-[3px]', meetingGone(m, now) ? 'bg-grey opacity-55' : 'bg-violet')}
              style={{ left: `${left}%`, width: `${width}%` }}
            />
          );
        })}
        <b className="absolute -bottom-1 -top-1 -ml-px w-0.5 rounded-[1px] bg-red" style={{ left: `${pct(minute)}%` }}>
          <span className="absolute -left-[3px] -top-[3px] size-2 rounded-full bg-red" />
        </b>
      </div>
      <div className="num mt-[5px] flex justify-between text-[10.5px] text-faint">
        <span>09</span>
        <span>12</span>
        <span>15</span>
        <span>18</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {meetings.length ? (
          meetings.map((m) => {
            const gone = meetingGone(m, now);
            const isNext = next?.id === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelect(m.id)}
                className={cn(
                  'inline-flex h-6 items-center gap-[7px] rounded-[7px] px-[9px] text-xs text-muted',
                  !isNext && 'bg-fill hover:bg-fill-strong',
                  gone && 'line-through opacity-55',
                  isNext && 'text-fg',
                  m.id === selectedId && 'shadow-[0_0_0_1.5px_var(--accent)]',
                )}
                style={isNext ? { background: 'color-mix(in srgb, var(--violet) 18%, transparent)' } : undefined}
              >
                <b className={cn('num font-semibold', isNext ? 'text-violet' : 'text-fg')}>{m.time}</b>
                {m.title} · {span(lengthOf(m))}
              </button>
            );
          })
        ) : (
          <span className="text-[12.5px] text-muted">No meetings today. Add one by typing a time, for example "Refinement 2pm 1h".</span>
        )}
      </div>
    </div>
  );
}

/**
 * The top of Today: the one task in focus (or the next one, with Start), and how long until the next meeting.
 * "since 11:05" is the start time, not a stopwatch, so it is never wrong after a meeting.
 */
export function FocusCard({ tasks, now, paused, tickets, selectedId, onSelect }: Props) {
  const today = isoDate(now);
  const focus = focusTask(tasks);
  const first = upNext(tasks, today)[0];
  const clear = clearText(clearTime(tasks, now));
  const live = clearTime(tasks, now).state === 'live';

  let left: React.ReactNode;
  if (focus) {
    const links = linkedTicketIds(focus);
    const since = clockOf(focus.startedAt);
    left = (
      <>
        <Eyebrow>
          <Pulse />
          In focus{since ? <span className="num">· since {since}</span> : null}
        </Eyebrow>
        <h2 className="mb-2 mt-1.5 text-xl font-semibold leading-[1.25] tracking-[-.018em]">{focus.title}</h2>
        {links.length ? (
          <div className="flex flex-wrap gap-1.5">
            {links.map((id) => (
              <TicketChip key={id} id={id} ticket={tickets.get(id)} />
            ))}
          </div>
        ) : null}
        <label
          onClick={(e) => e.stopPropagation()}
          className="my-3 flex h-8 items-center gap-2 rounded-lg bg-fill px-2.5 focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_45%,transparent)]"
        >
          <span className="whitespace-nowrap text-[11.5px] text-faint">Next step</span>
          <input
            value={focus.nextStep || ''}
            maxLength={200}
            onChange={(e) => edit(focus.id, { nextStep: e.target.value })}
            onBlur={() => void flush()}
            placeholder="One line, so you can pick this up after the meeting"
            className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-faint"
          />
        </label>
        <div className="flex gap-2">
          <MiniButton primary large onClick={() => toggleDone(focus.id)}>
            <Check />
            Done
          </MiniButton>
          <MiniButton large onClick={pause}>
            <Pause />
            Pause
          </MiniButton>
        </div>
      </>
    );
  } else if (first) {
    left = (
      <>
        <Eyebrow>Nothing in focus</Eyebrow>
        <h2 className="mb-2 mt-1.5 text-xl font-medium leading-[1.25] tracking-[-.018em] text-muted">Up next: {first.title}</h2>
        {first.nextStep ? <p className="mb-3 text-[12.5px] text-muted">Next: {first.nextStep}</p> : null}
        <div className="flex gap-2">
          <MiniButton primary large onClick={() => start(first.id)}>
            <Play />
            {paused.has(first.id) ? 'Resume' : 'Start'}
          </MiniButton>
        </div>
      </>
    );
  } else {
    const done = doneToday(tasks, today).length;
    const waiting = inbox(tasks).length;
    left = done ? (
      <>
        <Eyebrow>Done for today</Eyebrow>
        <h2 className="mb-2 mt-1.5 text-xl font-medium leading-[1.25] tracking-[-.018em] text-muted">Today's list is clear.</h2>
        <p className="text-[12.5px] text-muted">
          {done} finished. {waiting ? `${waiting} in Inbox if you want more.` : 'Inbox is empty too.'}
        </p>
      </>
    ) : (
      <>
        <Eyebrow>Nothing planned yet</Eyebrow>
        <h2 className="mb-2 mt-1.5 text-xl font-medium leading-[1.25] tracking-[-.018em] text-muted">Today's list is empty.</h2>
        <p className="text-[12.5px] text-muted">
          {waiting ? `${waiting} in Inbox. Select one there and press T to plan it for today.` : 'Type a task above to start the day.'}
        </p>
      </>
    );
  }

  return (
    <section
      className={cn(
        'glass-inset mb-4 rounded-[14px] border border-transparent',
        focus && focus.id === selectedId && 'border-[color-mix(in_srgb,var(--accent)_60%,transparent)]',
      )}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_168px] min-[1240px]:grid-cols-[minmax(0,1fr)_190px]">
        <div className="min-w-0 px-[18px] pb-3.5 pt-4" onClick={focus ? () => onSelect(focus.id) : undefined}>
          {left}
        </div>
        <div className="flex flex-col justify-center border-l border-line px-[18px] py-4">
          <Eyebrow style={live ? { color: 'var(--violet)' } : undefined}>{clear.eyebrow}</Eyebrow>
          <div className="num mt-0.5 text-[30px] font-semibold leading-[1.2] tracking-[-.03em]">{clear.big}</div>
          <span className="text-xs text-muted">{clear.sub}</span>
        </div>
      </div>
      <DayStrip tasks={tasks} now={now} selectedId={selectedId} onSelect={onSelect} />
    </section>
  );
}
