import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { api, routes } from '@/lib/api';
import { cn } from '@/lib/utils';
import { TICKET_STATE_COLOR, buildTicketIndex } from './helpers';
import type { LinkedTicket, Task } from './types';
import './todos.css';

/** Ticket stages for the chips, from /api/overview. A failed load leaves the chips without a stage. */
export function useTicketIndex() {
  const q = useQuery({
    queryKey: ['todos', 'tickets'],
    queryFn: async () => buildTicketIndex(await api.get<unknown>(routes.overview)),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  return new Map<string, LinkedTicket>((q.data || []).map((t) => [t.ticketId, t]));
}

/** Chips and buttons on a selected (accent) row, as in the mockup: a light veil of the accent ink. */
export const ON_ACCENT = 'bg-[color-mix(in_srgb,var(--accent-ink)_20%,transparent)] text-accent-ink';
export const ON_ACCENT_HOVER = 'hover:bg-[color-mix(in_srgb,var(--accent-ink)_30%,transparent)]';
export const ON_ACCENT_TEXT = 'text-[color-mix(in_srgb,var(--accent-ink)_88%,transparent)]';

export function Dot({ color }: { color: string }) {
  return <span aria-hidden className="status-dot" style={{ ['--c' as string]: color }} />;
}

type TagTone = 'plain' | 'accent' | 'amber' | 'violet';
const TONE: Record<Exclude<TagTone, 'plain'>, string> = { accent: 'var(--accent)', amber: 'var(--amber)', violet: 'var(--violet)' };

/** Small rounded label: a day, a time, "from Fri", "Paused". */
export function Tag({
  tone = 'plain',
  onAccent,
  className,
  children,
}: {
  tone?: TagTone;
  /** Sits on a selected (accent) row. */
  onAccent?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const c = tone === 'plain' || onAccent ? null : TONE[tone];
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center gap-[5px] whitespace-nowrap rounded-md px-[7px] text-[11.5px]',
        onAccent ? ON_ACCENT : tone === 'plain' && 'bg-fill text-muted',
        className,
      )}
      style={
        c ? { background: `color-mix(in srgb, ${c} ${tone === 'accent' ? 18 : 16}%, transparent)`, color: tone === 'accent' ? 'var(--accent-text)' : c } : undefined
      }
    >
      {children}
    </span>
  );
}

/** "BS-3808 · Ready" with the stage colour. */
export function TicketChip({ id, ticket, onAccent, className }: { id: string; ticket?: LinkedTicket; onAccent?: boolean; className?: string }) {
  return (
    <Tag onAccent={onAccent} className={className}>
      <Dot color={ticket ? TICKET_STATE_COLOR[ticket.state] || 'var(--grey)' : 'var(--grey)'} />
      {id}
      {ticket?.stateLabel ? ` · ${ticket.stateLabel}` : ''}
    </Tag>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <span className="rounded-[5px] border border-line-strong px-[5px] text-[11px] font-medium leading-[17px] text-faint">{children}</span>;
}

export function Pulse() {
  return <span aria-hidden className="todo-pulse" />;
}

export function Eyebrow({ className, style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <div className={cn('flex items-center gap-[7px] text-[11px] font-semibold uppercase tracking-[.06em] text-faint', className)} style={style}>
      {children}
    </div>
  );
}

/** Round checkbox: empty ring, accent dot while in focus, green tick when done. */
export function CheckButton({
  task,
  onToggle,
  onSelectedRow,
  className,
}: {
  task: Task;
  onToggle: () => void;
  /** The row behind it is selected (accent fill), so the ring turns white. */
  onSelectedRow?: boolean;
  className?: string;
}) {
  const done = task.status === 'done';
  const doing = task.status === 'doing';
  return (
    <button
      type="button"
      aria-label={done ? 'Mark not done' : 'Mark done'}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={cn(
        'group mt-px grid size-[18px] flex-none place-items-center rounded-full border-[1.5px] text-transparent transition-colors',
        done ? 'border-green bg-green text-white' : doing ? 'border-accent' : 'border-faint hover:border-green hover:text-green',
        onSelectedRow && !done && 'border-accent-ink',
        className,
      )}
    >
      {doing ? <span className="size-2 rounded-full bg-accent" /> : <Check className="size-[11px]" strokeWidth={3} />}
    </button>
  );
}

/** Small button in the mockup's style: fill background, 28px tall. `primary` is the accent button. */
export function MiniButton({
  primary,
  large,
  danger,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean; large?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-[7px] font-medium transition-colors [&_svg]:size-3.5 [&_svg]:shrink-0',
        large ? 'h-8 px-[13px] text-[13px]' : 'h-7 px-[11px] text-[12.5px]',
        primary ? 'bg-accent text-accent-ink hover:brightness-110' : 'bg-fill hover:bg-fill-strong',
        danger && 'text-red',
        className,
      )}
    >
      {children}
    </button>
  );
}
