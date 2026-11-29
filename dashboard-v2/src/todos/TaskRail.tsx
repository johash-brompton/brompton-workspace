import { useNavigate } from 'react-router-dom';
import { Pane } from '@/components/shell';
import { StatusIcon } from './StatusIcon';
import {
  STATUS_OPTIONS,
  TICKET_STATE_COLOR,
  TICKET_STATE_LABELS,
  TICKET_STATE_ORDER,
  linkedTicketIds,
  plannedLabel,
  stampLabel,
} from './helpers';
import type { LinkedTicket, Task } from './types';

function Section({ title, meta, children }: { title: string; meta?: string; children: React.ReactNode }) {
  return (
    <section className="mb-5">
      <header className="mb-2 flex items-baseline justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-[.06em] text-faint">{title}</h3>
        {meta ? <span className="text-[11px] text-faint">{meta}</span> : null}
      </header>
      {children}
    </section>
  );
}

function Dot({ color }: { color: string }) {
  return <span aria-hidden className="status-dot" style={{ ['--c' as string]: color }} />;
}

function LinkedTickets({ task, tickets }: { task: Task; tickets: LinkedTicket[] }) {
  const navigate = useNavigate();
  const ids = linkedTicketIds(task);
  if (!ids.length) {
    return (
      <Section title="Linked tickets" meta="0">
        <p className="text-xs text-faint">Mention a ticket id such as BS-1234 in the title or notes to link it.</p>
      </Section>
    );
  }
  const byId = new Map(tickets.map((t) => [t.ticketId, t]));
  const rows = ids.map((id) => ({ id, ticket: byId.get(id) || null }));
  const known = rows.filter((r) => r.ticket);
  const sum = (list: typeof known) => list.reduce((s, r) => s + (Number(r.ticket?.sp) || 0), 0);
  const totalSp = sum(known);

  return (
    <Section title="Linked tickets" meta={String(ids.length)}>
      {known.length ? (
        <div className="mb-3">
          <div className="mb-2 text-xs text-muted">
            <strong className="text-[18px] font-semibold text-fg">{Math.round(totalSp * 10) / 10}</strong>
            {` SP across ${known.length} ${known.length === 1 ? 'ticket' : 'tickets'}`}
          </div>
          <div className="mb-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
            {TICKET_STATE_ORDER.map((key) => {
              const group = known.filter((r) => r.ticket?.state === key);
              if (!group.length) return null;
              const sp = sum(group);
              return (
                <span
                  key={key}
                  title={`${TICKET_STATE_LABELS[key]}: ${group.length}`}
                  style={{ flexGrow: sp || group.length * 0.5, background: TICKET_STATE_COLOR[key] }}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
            {TICKET_STATE_ORDER.map((key) => {
              const group = known.filter((r) => r.ticket?.state === key);
              if (!group.length) return null;
              const sp = sum(group);
              return (
                <span key={key} className="inline-flex items-center gap-1">
                  <Dot color={TICKET_STATE_COLOR[key]} />
                  {TICKET_STATE_LABELS[key]}
                  <strong className="text-fg">{sp || group.length}</strong>
                </span>
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="flex flex-col gap-0.5">
        {rows.map(({ id, ticket }) => (
          <button
            key={id}
            type="button"
            title={ticket ? ticket.title : 'Opens Jira'}
            onClick={() =>
              ticket
                ? navigate(`/tickets/${encodeURIComponent(id)}`)
                : window.open(`https://brompton.atlassian.net/browse/${encodeURIComponent(id)}`, '_blank', 'noopener')
            }
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-fill"
          >
            {ticket ? <Dot color={TICKET_STATE_COLOR[ticket.state] || 'var(--grey)'} /> : <span className="size-2" />}
            <span className="font-medium text-fg">{id}</span>
            <span className="min-w-0 flex-1 truncate text-muted">{ticket ? ticket.stateLabel : 'Not in this workspace'}</span>
            <span className="text-faint">{ticket?.sp != null ? ticket.sp : ''}</span>
          </button>
        ))}
      </div>
    </Section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1 text-xs">
      <dt className="text-faint">{label}</dt>
      <dd className="text-right text-fg">{children || '—'}</dd>
    </div>
  );
}

export function TaskRail({ task, tickets }: { task: Task | null; tickets: LinkedTicket[] }) {
  if (!task) return <Pane className="hidden w-[290px] shrink-0 xl:block" aria-label="Task details" />;
  const status = STATUS_OPTIONS.find((s) => s.value === (task.status || 'todo'));
  const events = [
    { at: task.createdAt, text: 'Task created' },
    task.updatedAt && task.updatedAt !== task.createdAt ? { at: task.updatedAt, text: 'Last edited' } : null,
    task.completedAt ? { at: task.completedAt, text: 'Marked done' } : null,
  ]
    .filter((e): e is { at: string; text: string } => !!e && !!e.at)
    .sort((a, b) => b.at.localeCompare(a.at));

  return (
    <Pane className="hidden w-[290px] shrink-0 p-4 xl:block" aria-label="Task details">
      <LinkedTickets task={task} tickets={tickets} />
      <Section title="Details">
        <dl>
          <Row label="Status">
            <span className="inline-flex items-center gap-1.5">
              <StatusIcon status={task.status || 'todo'} className="size-3.5" />
              {status?.label || 'To do'}
            </span>
          </Row>
          <Row label="Planned">{task.plannedFor ? plannedLabel(task.plannedFor) : 'Not planned'}</Row>
          <Row label="Created">{stampLabel(task.createdAt)}</Row>
          <Row label="Last saved">{stampLabel(task.updatedAt)}</Row>
          <Row label="Added by">{task.origin === 'agent' ? 'Agent' : 'You'}</Row>
        </dl>
      </Section>
      <Section title="History">
        <ol className="flex flex-col gap-2">
          {events.map((event) => (
            <li key={event.text} className="flex items-start gap-2 text-xs">
              <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-faint" />
              <div>
                <p className="text-fg">{event.text}</p>
                <span className="text-faint">{stampLabel(event.at)}</span>
              </div>
            </li>
          ))}
        </ol>
      </Section>
    </Pane>
  );
}
