import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { Check, Copy, Hand, LocateFixed, Moon, Send, Sparkles, Square, Ticket, Trash2, X } from 'lucide-react';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ApiError, api, routes } from '@/lib/api';
import { cn } from '@/lib/utils';
import {
  STATUS_LABELS, ago, sourceLabel, statusOf, statusToken, type Agent, type AgentRole, type Zone,
} from './model';

const BADGE_FOR: Record<string, BadgeProps['variant']> = { red: 'red', amber: 'amber', green: 'green', accent: 'blue', grey: 'default' };

export function StatusChip({ agent, className }: { agent: Agent; className?: string }) {
  const status = statusOf(agent);
  if (!status) return null;
  return <Badge variant={BADGE_FOR[statusToken(agent)]} className={className}>{STATUS_LABELS[status]}</Badge>;
}

/** The message with the ticket ID turned into a button that opens the ticket. */
function MessageText({ agent, onOpenTicket }: { agent: Agent; onOpenTicket: (id: string) => void }) {
  const message = agent.message || 'Standing by.';
  const id = agent.ticketId;
  if (!id) return <>{message}</>;
  const link = (key: string) => (
    <button
      key={key}
      type="button"
      className="rounded-sm font-semibold text-accent-text underline-offset-2 hover:underline"
      onClick={(e) => { e.stopPropagation(); onOpenTicket(id); }}
    >
      {id}
    </button>
  );
  if (!message.includes(id)) return <>{message} · {link('tail')}</>;
  const parts = message.split(id);
  return <>{parts.map((part, i) => <span key={i}>{part}{i < parts.length - 1 ? link(`k${i}`) : null}</span>)}</>;
}

function ThinkingDots() {
  return (
    <span className="ml-1 inline-flex items-end gap-0.5 align-baseline" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 140}ms` }} />
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ speech bubble */

export interface BubbleProps {
  agent: Agent;
  accent: string;
  visible: boolean;
  /** Horizontal nudge in pixels that keeps the bubble inside the viewport. */
  shift: number;
  quiet: boolean;
  onOpenTicket: (id: string) => void;
}

/** A small glass bubble above the robot: who it is, what it is doing now. */
export function Bubble({ agent, accent, visible, shift, quiet, onOpenTicket }: BubbleProps) {
  const style: CSSProperties = {
    bottom: 'calc(100% - 14px)',
    transform: `translate(calc(-50% + ${shift}px), ${visible ? 0 : 6}px) scale(${visible ? 1 : 0.96})`,
    transformOrigin: 'bottom center',
    transitionDuration: quiet ? '0ms' : '220ms',
  };
  return (
    <div
      className={cn(
        'absolute left-1/2 z-10 w-max max-w-[224px] transition-[opacity,transform] ease-out',
        visible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
      )}
      style={style}
      aria-hidden={!visible}
    >
      <div className="glass-popover rounded-2xl px-3 py-2 text-[12px] leading-snug text-fg">
        <div className="mb-0.5 flex items-center gap-1.5 text-[11px] text-muted">
          <span className="status-dot !size-1.5" style={{ ['--c' as string]: accent }} />
          <span className="truncate font-semibold text-fg">{agent.name}</span>
          <StatusChip agent={agent} className="ml-auto" />
        </div>
        <p className="line-clamp-3 break-words" title={agent.message || ''}>
          <MessageText agent={agent} onOpenTicket={onOpenTicket} />
          {agent.action === 'thinking' && <ThinkingDots />}
        </p>
      </div>
      <span className="glass-popover absolute -bottom-2 left-1/2 size-2 -translate-x-1/2 rounded-full" style={{ marginLeft: -shift }} aria-hidden="true" />
    </div>
  );
}

/* ------------------------------------------------------------------ control card */

export interface CardProps {
  agent: Agent;
  role: AgentRole;
  zone?: Zone;
  accent: string;
  /** Every robot on screen, for the roster. */
  roster: Array<{ agent: Agent; accent: string }>;
  style: CSSProperties;
  /** True when the developer has dragged this robot away from the dock. */
  moved: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onWave: () => void;
  onTrick: () => void;
  onResetSpot: () => void;
  onOpenTicket: (id: string) => void;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-faint">{label}</dt>
      <dd className="min-w-0 truncate">{children}</dd>
    </>
  );
}

function errorText(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return err instanceof Error ? err.message : 'That did not work.';
}

/**
 * The card that opens when a robot is clicked: what it is doing, its last steps, a pending question, and the
 * actions the server already offers for a run (rest, stop, dismiss). Every call uses the existing routes as they are.
 */
export function Card(p: CardProps) {
  const { agent, role, zone, accent } = p;
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState<'' | 'stop' | 'dismiss'>('');
  const [reply, setReply] = useState('');
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);
  // A different robot: forget the half-made choices of the last one.
  useEffect(() => { setConfirm(''); setNote(''); setReply(''); setCopied(false); }, [agent.id]);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(key);
    setNote('');
    try {
      await fn();
    } catch (err) {
      if (alive.current) setNote(errorText(err));
    } finally {
      if (alive.current) { setBusy(''); setConfirm(''); }
    }
  };

  const isBot = agent.source === 'bot';
  const standby = Boolean(agent.primary) || agent.source === 'fallback';
  const running = agent.runStatus === 'running';
  const ship = agent.runMode === 'ship';
  const question = agent.pendingQuestion;
  const options = question?.options || [];
  const freeText = !question || question.malformed || !options.length;
  const canReply = isBot && !running && Boolean(agent.chatId) && freeText && !ship;
  const steps = (agent.timeline || []).filter((s) => s.label).slice(-5).reverse();
  const doing = agent.action ? `${agent.action}${agent.actionLabel ? ` · ${agent.actionLabel}` : ''}` : agent.activityState || 'idle';

  const rest = () => run('rest', () => (standby ? api.post(routes.fallbackClear, {}) : api.post(`${routes.runs}/${agent.id}/park`, {})));
  const stop = () => run('stop', () => api.post(`${routes.runs}/${agent.id}/stop`, {}));
  const dismiss = () => run('dismiss', () => api.del(`${routes.runs}/${agent.id}`));
  const send = (text: string, optionId?: string) => run('send', async () => {
    await api.post(`${routes.runs}/${agent.id}/message`, optionId ? { text, optionId } : { text });
    if (alive.current) setReply('');
  });
  const onReply = (e: FormEvent) => {
    e.preventDefault();
    const text = reply.trim();
    if (text) send(text);
  };
  const copyCommand = async () => {
    if (!agent.slashCommand) return;
    try {
      await navigator.clipboard.writeText(agent.slashCommand);
      setCopied(true);
      window.setTimeout(() => alive.current && setCopied(false), 1600);
    } catch {
      setNote('The browser blocked the clipboard. Select the command and copy it by hand.');
    }
  };

  return (
    <div
      className="glass-popover pointer-events-auto fixed z-50 flex w-[328px] flex-col overflow-hidden rounded-2xl text-fg animate-in fade-in-0 zoom-in-95 duration-150"
      style={p.style}
      role="dialog"
      aria-label={`${agent.name} details`}
      data-brommie-card
    >
      <span className="h-0.5 w-full shrink-0" style={{ background: accent }} aria-hidden="true" />
      <div className="flex items-start gap-2.5 px-3.5 pb-2 pt-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-fill" aria-hidden="true">
          <span className="size-3 rounded-full" style={{ background: accent, boxShadow: `0 0 10px ${accent}` }} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{agent.name}</span>
            <Badge variant="outline">{sourceLabel(agent)}</Badge>
            <StatusChip agent={agent} />
          </div>
          <div className="truncate text-xs text-muted">{role.label || role.shortName || agent.role}</div>
        </div>
        <Button variant="ghost" size="icon" className="-mr-1.5 -mt-1 size-7" onClick={p.onClose} aria-label="Close"><X /></Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 pb-3">
        <p className="break-words text-[12.5px] leading-snug">
          <MessageText agent={agent} onOpenTicket={p.onOpenTicket} />
          {agent.action === 'thinking' && <ThinkingDots />}
        </p>

        <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <Row label="Doing"><span title={doing}>{doing}</span></Row>
          {zone?.label && <Row label="Room"><span title={zone.description || ''}>{zone.label}</span></Row>}
          {agent.ticketId && (
            <Row label="Ticket">
              <button type="button" className="font-semibold text-accent-text underline-offset-2 hover:underline" onClick={() => p.onOpenTicket(agent.ticketId!)}>
                {agent.ticketId}
              </button>
            </Row>
          )}
          {agent.updatedAt && <Row label="Updated">{ago(agent.updatedAt, now)}{ago(agent.updatedAt, now) !== 'now' ? ' ago' : ''}</Row>}
        </dl>

        {question?.question && (
          <div className="glass-inset mt-3 rounded-xl p-2.5">
            <p className="text-xs font-medium">{question.question}</p>
            {isBot && !ship && options.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {options.map((o) => (
                  <Button key={o.id} size="sm" variant="secondary" disabled={Boolean(busy)} onClick={() => send(o.label, o.id)}>{o.label}</Button>
                ))}
              </div>
            )}
            {isBot && ship && <p className="mt-1.5 text-[11px] text-muted">This run edits code. Answer it from the dashboard on port 4321, where code changes can be authorised.</p>}
            {!isBot && <p className="mt-1.5 text-[11px] text-muted">Answer it in the chat this run belongs to.</p>}
          </div>
        )}

        {canReply && (
          <form className="mt-2.5 flex gap-1.5" onSubmit={onReply}>
            <Input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply to this run" aria-label="Reply to this run" disabled={busy === 'send'} />
            <Button type="submit" size="icon" disabled={!reply.trim() || Boolean(busy)} aria-label="Send reply"><Send /></Button>
          </form>
        )}

        {steps.length > 0 && (
          <div className="mt-3">
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-faint">Last steps</div>
            <ol className="space-y-1">
              {steps.map((s, i) => (
                <li key={`${s.at || ''}-${i}`} className="flex items-baseline gap-2 text-xs">
                  <span className="status-dot !size-1.5 translate-y-[-1px]" style={{ ['--c' as string]: i === 0 ? accent : 'var(--grey)' }} />
                  <span className={cn('min-w-0 flex-1 truncate', i === 0 ? 'text-fg' : 'text-muted')} title={s.label}>{s.label}</span>
                  <span className="num shrink-0 text-[11px] text-faint">{ago(s.at, now)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {p.roster.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Robots">
            {p.roster.map(({ agent: a, accent: c }) => (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={a.id === agent.id}
                className={cn('pill !h-6 !gap-1.5 !px-2 !text-[11px]', a.id === agent.id && '!border-line-strong !text-fg')}
                onClick={() => p.onSelect(a.id)}
                title={a.message || a.name}
              >
                <span className="status-dot !size-1.5" style={{ ['--c' as string]: c }} />
                {a.name}
              </button>
            ))}
          </div>
        )}

        {note && <p className="mt-2.5 text-xs text-red" role="alert">{note}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-3 py-2.5">
        <Button size="sm" variant="secondary" onClick={p.onWave} title="Say hello"><Hand />Wave</Button>
        <Button size="sm" variant="secondary" onClick={p.onTrick} title="Do a trick (or double-click the robot)"><Sparkles />Trick</Button>
        {agent.slashCommand && (
          <Button size="sm" variant="secondary" onClick={copyCommand} title={`Copy ${agent.slashCommand}`}>{copied ? <Check /> : <Copy />}{copied ? 'Copied' : 'Command'}</Button>
        )}
        {agent.ticketId && (
          <Button size="sm" variant="secondary" onClick={() => p.onOpenTicket(agent.ticketId!)} title={`Open ${agent.ticketId}`}><Ticket />Ticket</Button>
        )}
        {p.moved && (
          <Button size="sm" variant="ghost" onClick={p.onResetSpot} title="Send this robot back to the dock"><LocateFixed />Dock</Button>
        )}
        <span className="flex-1" />
        <Button size="sm" variant="ghost" disabled={Boolean(busy)} onClick={rest} title={standby ? 'Clear the standby status' : 'Mark this run idle. A running bot run is stopped.'}><Moon />Rest</Button>
        {isBot && running && (
          confirm === 'stop'
            ? <Button size="sm" variant="destructive" disabled={Boolean(busy)} onClick={stop}>Stop now</Button>
            : <Button size="sm" variant="ghost" onClick={() => setConfirm('stop')} title="Stop this run"><Square />Stop</Button>
        )}
        {!standby && (
          confirm === 'dismiss'
            ? <Button size="sm" variant="destructive" disabled={Boolean(busy)} onClick={dismiss}>{running ? 'Stop and remove' : 'Remove'}</Button>
            : <Button size="sm" variant="ghost" className="size-7 px-0" onClick={() => setConfirm('dismiss')} aria-label={`Remove ${agent.name}`} title="Remove this robot"><Trash2 /></Button>
        )}
      </div>
    </div>
  );
}
