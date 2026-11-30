// Ticket comets in the Workflow inspector (Lane H step 4): the overview's ticket list and the card for
// one picked comet. Every value comes from GET /api/galaxy/workflow/tickets and the map's own cited
// `writes` lines; the next command is the dashboard's own rule, the same one the ticket card shows.

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { cometEvidence, cometFlag, isClosed, isFinished, phasesLeft, type CometBody, type CometSet, type Evidence } from './comets';
import { Dot, FAINT, SOFT } from './Hud';
import { About, Eyebrow, H5, Row, RowHead, Tag, Title } from './Inspector';
import { plural } from './model';
import type { SceneModel } from './scene-model';

export interface CometsView {
  set: CometSet | null;
  loading: boolean;
  error: string | null;
  problems: { id?: string; error?: string }[];
  shown: boolean;
  picked: CometBody | null;
  onPick: (id: string) => void;
  onClear: () => void;
}

const TONE_TEXT = { amber: 'text-amber', violet: 'text-violet', red: 'text-red', plain: undefined } as const;
const FLAG_CLASS = { amber: 'text-amber', violet: 'text-violet', faint: FAINT } as const;

/** The overview's Tickets section: every comet in journey order with its stage or flag. */
export function TicketList({ comets }: { comets: CometsView }) {
  const { set } = comets;
  if (comets.error) {
    return (
      <>
        <H5>Tickets</H5>
        <p className="text-[12px] text-red">{comets.error}</p>
      </>
    );
  }
  if (!set) {
    return (
      <>
        <H5>Tickets</H5>
        <p className={cn('text-[12px]', SOFT)}>{comets.loading ? 'Loading the ticket comets…' : 'No ticket comets.'}</p>
      </>
    );
  }
  return (
    <>
      <H5 count={set.list.length}>Tickets</H5>
      {!set.list.length && <p className={cn('text-[12px]', SOFT)}>No ticket folders in .scratch/work yet. /refine-story or /triage-bug starts one.</p>}
      {!comets.shown && set.list.length > 0 && <p className={cn('mb-1.5 text-[11.5px]', FAINT)}>Comets are hidden on the map. Picking a ticket shows them again.</p>}
      {set.list.map((c) => {
        const f = cometFlag(c);
        return (
          <Row key={c.id} onClick={() => comets.onPick(c.id)} title={c.ticket.title} className={cn('py-1.5', c.dust && 'opacity-70')}>
            <RowHead em={f.text} emClass={FLAG_CLASS[f.tone]}>
              <Dot color={c.css} />
              <span className="shrink-0 font-mono text-[12px]">{c.id}</span>
              {c.ticket.title && <span className={cn('min-w-0 truncate text-[11.5px] font-normal', FAINT)}>{c.ticket.title}</span>}
            </RowHead>
          </Row>
        );
      })}
      {comets.problems.map((p, i) => (
        <Row key={`p${i}`}>
          <RowHead>
            <Dot color="var(--amber)" />
            <span className="font-mono text-[12px]">{p.id}</span>
            <em className="ml-auto text-[10.5px] font-semibold not-italic text-amber">Not on the map</em>
          </RowHead>
          <div className={cn('mt-0.5 text-[12px]', SOFT)}>{p.error}</div>
        </Row>
      ))}
    </>
  );
}

function Warning({ tone, title, children }: { tone: 'amber' | 'violet' | 'red' | 'plain'; title: string; children: ReactNode }) {
  const color = tone === 'plain' ? 'var(--grey)' : `var(--${tone})`;
  return (
    <Row className="mt-2">
      <RowHead>
        <Dot color={color} />
        <span className={TONE_TEXT[tone]}>{title}</span>
      </RowHead>
      <div className={cn('mt-0.5 text-[12px] leading-[1.45]', SOFT)}>{children}</div>
    </Row>
  );
}

const code = (s: string) => <code className="rounded bg-fill px-1 font-mono text-[11.5px]">{s}</code>;

function EvidenceRow({ model, e, onSelect }: { model: SceneModel; e: Evidence; onSelect: (id: string) => void }) {
  const name = (id: string) => model.index.nodes.get(id)?.name ?? id;
  let by: ReactNode = null;
  if (e.writers.length) {
    by = e.writers.map((w, i) => (
      <span key={w.step}>
        {i > 0 && ' or '}
        <button className="underline-offset-2 hover:underline" title={w.label} onClick={() => onSelect(w.step)}>
          {name(w.skill)} · {name(w.step)}
        </button>
      </span>
    ));
  } else if (e.writer) {
    // A file no checklist step names with a write verb gets a hint; manifest fields have no file to cite.
    by = e.isFile ? (
      <>
        {e.writer} <span title="No checklist step names this file with a write verb" className="italic">no cited step</span>
      </>
    ) : (
      e.writer
    );
  } else if (e.isFile) {
    by = <span className="italic">no cited step</span>;
  }
  return (
    <div className={cn('mb-1 flex items-start gap-2 rounded-[11px] bg-fill px-[11px] py-1.5 text-[12px]', !e.present && 'opacity-55')}>
      <span className={cn('w-3 shrink-0 text-center font-semibold', e.present ? 'text-green' : FAINT)}>{e.present ? '✓' : '·'}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-fg">
          {e.isFile ? <span className="font-mono text-[11.5px]">{e.label}</span> : e.label}
          {e.note && <span className={cn('ml-1.5 text-[11px]', FAINT)}>{e.note}</span>}
        </span>
        {by && <span className={cn('block text-[11px]', FAINT)}>{by}</span>}
      </span>
    </div>
  );
}

/** The card for one picked comet: where it sits, what its folder proves, and the next command. */
export function CometView({
  model,
  c,
  set,
  onSelect,
  command,
}: {
  model: SceneModel;
  c: CometBody;
  set: CometSet;
  onSelect: (id: string) => void;
  command: (text: string) => ReactNode;
}) {
  const t = c.ticket;
  const evidence = cometEvidence(t, set.writers);
  const present = evidence.filter((e) => e.present).length;
  const left = phasesLeft(t);
  const phases = t.phases ?? [];
  const aheadName = c.ahead ? (model.nodes.get(c.ahead.stage)?.name.replace(/^\d+\s+/, '') ?? c.ahead.stage) : '';
  const status = (t.workflowStage || 'no stage').replace(/_/g, ' ');
  const next = t.next;
  const closed = t.closed ?? null;
  return (
    <>
      <Eyebrow>{isClosed(t) ? 'Ticket · closed' : isFinished(t) ? 'Ticket · finished' : `Ticket in ${c.stageName}`}</Eyebrow>
      <Title>{t.id}</Title>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex h-5 items-center gap-1.5 rounded-full bg-fill px-2 text-[11px] font-semibold text-fg">
          <Dot color={c.css} />
          {status}
        </span>
        {t.ticketType && t.ticketType !== 'STORY' && <Tag>{t.ticketType.toLowerCase()}</Tag>}
        {c.blocked && <Tag tone="amber">Waiting on PO</Tag>}
        {c.ahead && <Tag tone="violet">Folder ahead</Tag>}
        {(t.jiraStale || t.siblingStale) && <Tag tone="amber">Needs a sync</Tag>}
      </div>
      {t.title && <About>{t.title}</About>}

      {(t.jiraStale || t.siblingStale) && (
        <Warning tone="amber" title="Sync first">
          {t.jiraStale ? 'Jira has new comments or edits' : 'A sibling story changed a contract this one relies on'} since the last sync, so the next step is {code(`/sync-ticket ${t.id}`)}.
        </Warning>
      )}
      {c.blocked && (
        <Warning tone="amber" title="Waiting on the Product Owner">
          Amber ring: {t.openPoQuestions ? `${plural(t.openPoQuestions, 'Product Owner question')} open.` : 'waiting on the Product Owner.'}{' '}
          {t.workingFallback ? 'A Working Fallback is documented, so work can go on against it.' : 'No Working Fallback is documented yet.'}
        </Warning>
      )}
      {c.ahead && (
        <Warning tone="violet" title="Folder ahead of its stage">
          Dashed violet ring: the folder already has {c.ahead.keys.map((k, i) => (
            <span key={k}>
              {i > 0 && ' and '}
              {k.includes('.') ? code(k) : k.toLowerCase()}
            </span>
          ))}
          , so <b className="font-semibold text-fg">{aheadName}</b> looks done, but the manifest still says {code(t.workflowStage)}. Check whether the stage should move on.
        </Warning>
      )}
      {isClosed(t) && (
        <Warning tone="plain" title="Closed in Jira with no change">
          {closed?.by || closed?.on ? `${[closed.by, closed.on].filter(Boolean).join(', ')}. ` : ''}
          {closed?.reason || 'No reason recorded in the manifest.'} If the ticket is reopened, run {code(`/sync-ticket ${t.id}`)}.
        </Warning>
      )}
      {left.length > 0 && (
        <Warning tone="amber" title={`${plural(left.length, 'phase')} left of ${phases.length}`}>
          The stage stays where it is until every phase is built, so a handover or review below can belong to an earlier phase.
        </Warning>
      )}

      <H5>Next command</H5>
      {next?.command ? (
        <>
          {command(next.command)}
          {next.secondary && <p className={cn('mt-1 text-[11.5px]', FAINT)}>Or {code(next.secondary)}</p>}
          {(next.label || next.guidance) && (
            <p className={cn('mt-1.5 text-[12.5px] leading-[1.45]', SOFT)}>
              {next.label && <b className="font-semibold text-fg">{next.label}. </b>}
              {next.guidance}
            </p>
          )}
        </>
      ) : next ? (
        <p className={cn('text-[12.5px] leading-[1.45]', SOFT)}>
          {next.label && <b className="font-semibold text-fg">{next.label}. </b>}
          {next.guidance}
        </p>
      ) : (
        <p className={cn('text-[12px]', SOFT)}>No next command.</p>
      )}

      {phases.length > 0 && (
        <>
          <H5 count={phases.length}>Phases</H5>
          {phases.map((p) => {
            const open = left.includes(p);
            return (
              <Row key={p.key} className="py-1.5">
                <RowHead em={(p.status || 'no status').replace(/_/g, ' ').toLowerCase()} emClass={open ? 'text-amber' : 'text-green'}>
                  <span className={cn('w-3 text-center font-semibold', open ? FAINT : 'text-green')}>{open ? '·' : '✓'}</span>
                  <span className="font-mono text-[12px]">{p.key}</span>
                </RowHead>
                {p.waitingOn?.length ? <div className={cn('mt-0.5 text-[11.5px]', FAINT)}>Waiting on {p.waitingOn.join(', ')}</div> : null}
              </Row>
            );
          })}
        </>
      )}

      <H5 count={undefined}>
        What the folder proves{' '}
        <span className="ml-1 normal-case tracking-normal">
          {present}/{evidence.length}
        </span>
      </H5>
      {evidence.map((e) => (
        <EvidenceRow key={e.key} model={model} e={e} onSelect={onSelect} />
      ))}
      <p className={cn('mt-2 text-[11px] leading-[1.45]', FAINT)}>
        Read from .scratch/work/{t.id}/. Each link opens the checklist step whose cited line writes that file. Which steps a run actually finished is not recorded yet;
        that waits on the Run Ledger, so this lists files, not steps.
      </p>
    </>
  );
}
