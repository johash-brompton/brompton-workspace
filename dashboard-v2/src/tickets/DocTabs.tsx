import { useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { Inset } from '@/components/shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { BlueprintPanel } from './Blueprint';
import { Chip, Empty, SecHead } from './bits';
import { Markdown } from './Markdown';
import { TIER_LABELS, dateTime, parseReference, type Json, type TechMode } from './model';

/** Disclosure that keeps its open state for the session, as app.js `data-persist` did. */
const openState = new Map<string, boolean>();
export function Disclosure({ id, summary, children, defaultOpen = false }: { id: string; summary: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(openState.get(id) ?? defaultOpen);
  return (
    <details
      open={open}
      onToggle={(e) => {
        const o = (e.currentTarget as HTMLDetailsElement).open;
        openState.set(id, o);
        setOpen(o);
      }}
      className="my-2 rounded-[10px] border border-line px-3 py-2"
    >
      <summary className="cursor-pointer text-[13px] font-semibold text-muted hover:text-fg">{summary}</summary>
      {open && <div className="pt-2">{children}</div>}
    </details>
  );
}

export interface TabCtx {
  ticket: Json;
  copy: (text: string | undefined, label: string) => void;
  copyJira: (text: string | undefined, label: string) => void;
  edit: () => void;
  goto: (tab: 'overview' | 'po' | 'techspec' | 'prqa' | 'review') => void;
  tick: (ticket: string, id: string, checked: boolean, note: string) => Promise<void>;
  techMode: TechMode;
  setTechMode: (m: TechMode) => void;
  present: () => void;
}

const EditBtn = ({ ctx, label = 'Edit' }: { ctx: TabCtx; label?: string }) => (
  <Button size="sm" variant="secondary" id="toggleEditArtifactBtn" onClick={ctx.edit}>
    {label}
  </Button>
);

/* ------------------------------------------------------------------ Overview */

const BUCKET_COPY = {
  story: {
    A: ['Settled in code or Jira', 'No Product action needed'],
    B: ['Feasibility mismatch', 'Escalated with a fallback'],
    C: ['Product contradiction', 'Either / or question'],
  },
  bug: {
    A: ['Confirmed in code', 'Ready for a fix plan'],
    B: ['Missing evidence', 'Ask QA or Product'],
    C: ['Behaviour or priority call', 'Either / or question'],
  },
} as const;

function BugBadges({ bt }: { bt?: Json }) {
  if (!bt || typeof bt !== 'object') return null;
  const sev = String(bt.severity || '').toUpperCase();
  const pri = String(bt.priority || '').toUpperCase();
  const conf = String(bt.rcaConfidence || '').toUpperCase();
  return (
    <>
      {bt.severity && bt.severity !== 'UNKNOWN' && (
        <Badge variant={sev === 'CRITICAL' || sev === 'HIGH' ? 'red' : sev === 'MEDIUM' ? 'amber' : sev === 'LOW' ? 'green' : 'default'} title="Technical severity">
          Sev: {bt.severity}
        </Badge>
      )}
      {bt.priority && bt.priority !== 'UNKNOWN' && (
        <Badge variant={pri === 'P1' ? 'red' : pri === 'P2' ? 'amber' : pri === 'P3' ? 'blue' : 'default'} title="Business priority">
          Pri: {bt.priority}
        </Badge>
      )}
      {bt.rcaConfidence && (
        <Badge variant={conf === 'HIGH' ? 'green' : conf === 'MEDIUM' ? 'amber' : 'default'} title="Probable RCA confidence">
          RCA: {bt.rcaConfidence}
        </Badge>
      )}
      {bt.disposition && (
        <Badge variant="violet" title="Triage disposition">
          {bt.disposition}
        </Badge>
      )}
      {bt.duplicateOf && (
        <Badge variant="default" title="Likely duplicate">
          Dup of {bt.duplicateOf}
        </Badge>
      )}
    </>
  );
}
export { BugBadges };

export function OverviewTab({ ctx }: { ctx: TabCtx }) {
  const { ticket } = ctx;
  const m: Json = ticket.manifest;
  const bs: Json = ticket.briefStructured || {};
  const def: Json = bs.defendability || {};
  const triage: Json = bs.triage || {};
  const isBug = (m.ticketType || 'STORY') === 'BUG';
  const rows: Json[] = bs.matrixRows || [];
  const [filter, setFilter] = useState<'ALL' | 'RED' | 'GREEN'>('ALL');
  const structured = Boolean(bs.walkthrough || rows.length || def.pitch30s || triage.bucketA || triage.bucketB || triage.bucketC);
  const raw: string = ticket.rawArtifacts?.brief || '';
  const copy = isBug ? BUCKET_COPY.bug : BUCKET_COPY.story;
  const po = Number(m.openPoQuestionsCount || 0);
  const preamble = String(bs.preamble || '')
    .split(/\r?\n/)
    .filter((l) => !/^#\s/.test(l))
    .join('\n')
    .trim();
  const red = rows.filter((r) => r.statusColor === 'RED').length;
  const visible = rows.filter((r) => filter === 'ALL' || r.statusColor === filter);

  return (
    <div>
      <SecHead
        title={isBug ? 'Bug walkthrough, RCA and fix feasibility' : 'Feature walkthrough and feasibility'}
        meta={<span className="text-xs text-faint">{isBug ? 'Symptom versus probable root cause, severity and priority, and disposition buckets' : 'Question triage, requirement matrix, refinement pitch, and walkthrough'}</span>}
        right={<EditBtn ctx={ctx} label="Edit Brief" />}
      />
      {isBug && m.bugTriage && (
        <Inset className="mb-3">
          <h4 className="mb-1.5 text-[13px] font-semibold">Bug triage snapshot</h4>
          <div className="flex flex-wrap gap-1.5">
            <BugBadges bt={m.bugTriage} />
            {m.bugTriage.failureCategory && m.bugTriage.failureCategory !== 'UNKNOWN' && <Badge>{m.bugTriage.failureCategory}</Badge>}
            {m.bugTriage.defectType && m.bugTriage.defectType !== 'UNKNOWN' && <Badge>{m.bugTriage.defectType}</Badge>}
          </div>
        </Inset>
      )}
      {!structured ? (
        raw ? <Markdown>{raw}</Markdown> : <Empty>No brief yet. Run the refinement to write brief.md.</Empty>
      ) : (
        <>
          {preamble && (
            <Disclosure id="ov-preamble" summary="Brief status and sources">
              <Markdown>{preamble}</Markdown>
            </Disclosure>
          )}
          <SecHead title={isBug ? 'Bug triage buckets' : 'Question triage'} />
          <div className="grid gap-2 md:grid-cols-3">
            {(['A', 'B', 'C'] as const).map((k) => {
              const n = Number(triage.counts?.[k] ?? 0);
              const variant = n > 0 ? (k === 'A' ? 'green' : k === 'B' ? 'amber' : 'red') : 'default';
              return (
                <Inset key={k} aria-label={copy[k][0]}>
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-semibold text-muted">
                      Bucket {k} · {copy[k][0]}
                    </span>
                    <Badge variant={variant} className="ml-auto">
                      {n}
                    </Badge>
                  </div>
                  <p className="text-xs text-faint">{copy[k][1]}</p>
                  <Disclosure id={`bucket-${k}`} defaultOpen={n > 0 && k !== 'A'} summary={n > 0 ? 'Show items' : 'Nothing here'}>
                    <Markdown>{triage[`bucket${k}`] || 'None'}</Markdown>
                  </Disclosure>
                  {k !== 'A' && po > 0 && (
                    <Button size="sm" variant="secondary" onClick={() => ctx.goto('po')}>
                      Open PO Questions ({po})
                    </Button>
                  )}
                </Inset>
              );
            })}
          </div>
          {rows.length > 0 && (
            <section className="mt-5">
              <SecHead
                title={isBug ? 'Root cause and fix matrix' : 'Requirements and feasibility'}
                right={(['ALL', 'RED', 'GREEN'] as const).map((k) => (
                  <Button key={k} size="sm" variant={filter === k ? 'default' : 'secondary'} onClick={() => setFilter(k)}>
                    {k === 'ALL' ? 'All' : k === 'RED' ? 'Blocked' : 'Ready'} <span className="tabular-nums opacity-80">{k === 'ALL' ? rows.length : k === 'RED' ? red : rows.length - red}</span>
                  </Button>
                ))}
              />
              {visible.length === 0 && <p className="text-muted">No requirements match this filter.</p>}
              {visible.map((r) => {
                const isRed = r.statusColor === 'RED';
                const cols: [string, string][] = [
                  [isBug ? 'Observed failure' : 'Requested (ticket text)', r.requestedBehavior],
                  [isBug ? 'Codebase reality and root cause' : 'Codebase reality (verified)', r.codebaseReality],
                  [isBug ? 'Proposed fix or fallback' : 'Working fallback (provisional)', r.workingFallback],
                ];
                return (
                  <Inset key={r.id} className="mb-2">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-faint">{r.id}</span>
                      <Badge variant={isRed ? 'red' : 'green'}>{isRed ? 'Blocked' : 'Ready'}</Badge>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      {cols.map(([h, body]) => (
                        <div key={h}>
                          <h5 className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-faint">{h}</h5>
                          <Markdown className="text-[12.5px] [&_p]:my-0">{body || ''}</Markdown>
                        </div>
                      ))}
                    </div>
                    <Disclosure id={`ac-${r.id}`} summary="Feasibility and blast radius">
                      <h5 className="text-[11px] font-semibold uppercase tracking-wide text-faint">Feasibility</h5>
                      <Markdown>{r.technicalFeasibility || ''}</Markdown>
                      <h5 className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-faint">Blast radius and shared callers</h5>
                      <Markdown>{r.blastRadius || ''}</Markdown>
                    </Disclosure>
                  </Inset>
                );
              })}
            </section>
          )}
          {(def.pitch30s || def.ponytailPath || (def.qaPairs || []).length > 0) && (
            <section className="mt-5">
              <SecHead title={isBug ? 'How to defend this triage' : 'How to defend this in refinement'} />
              <div className="grid gap-2 md:grid-cols-2">
                <Inset>
                  <h4 className="text-[13px] font-semibold">{isBug ? '30-second triage pitch' : '30-second pitch'}</h4>
                  <Markdown>{def.pitch30s || 'Not populated yet.'}</Markdown>
                </Inset>
                <Inset>
                  <h4 className="text-[13px] font-semibold">{isBug ? 'Why this fix is surgical' : 'Why this design is the simplest'}</h4>
                  <Markdown>{def.ponytailPath || 'Not populated yet.'}</Markdown>
                </Inset>
              </div>
              {(def.qaPairs || []).length > 0 && (
                <>
                  <h4 className="mb-1 mt-3 text-[13px] font-semibold">Likely questions and your answers</h4>
                  {(def.qaPairs as Json[]).map((p, i) => (
                    <Disclosure key={i} id={`qa-${m.ticketId}-${i}`} summary={p.question}>
                      <Markdown>{p.answer}</Markdown>
                    </Disclosure>
                  ))}
                </>
              )}
            </section>
          )}
          {bs.walkthrough && (
            <Disclosure id="ov-walkthrough" defaultOpen summary={isBug ? 'Bug walkthrough and probable root cause' : 'Plain-English walkthrough'}>
              <Markdown>{bs.walkthrough}</Markdown>
            </Disclosure>
          )}
          {bs.trailing && (
            <Disclosure id="ov-trailing" summary="Additional sections">
              <Markdown>{bs.trailing}</Markdown>
            </Disclosure>
          )}
          <Disclosure id="ov-raw" summary={<>View raw <code>brief.md</code></>}>
            <Markdown>{raw}</Markdown>
          </Disclosure>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ PO questions */

export function PoTab({ ctx }: { ctx: TabCtx }) {
  const { ticket } = ctx;
  const m: Json = ticket.manifest;
  const block: string | undefined = ticket.copyBlocks?.poQuestionsBlock;
  return (
    <div>
      <SecHead
        title="Product Owner questions"
        meta={<span className="text-xs text-faint">Ready to paste into Jira comments or Slack without internal code details</span>}
        right={
          <>
            <EditBtn ctx={ctx} />
            <Button size="sm" id="copyPoBlockBtn" onClick={() => ctx.copy(block, `Copied PO Questions for ${m.ticketId}`)}>
              Copy PO Questions ({m.openPoQuestionsCount ?? 0})
            </Button>
          </>
        }
      />
      <p className="mb-2 text-xs text-muted">To answer a question, Edit this file and write the answer under it, or reply on Jira and run /sync-ticket.</p>
      <pre className="glass-inset overflow-x-auto whitespace-pre-wrap rounded-[14px] border border-line p-4 font-mono text-[12.5px] leading-[1.65]">
        {block || 'No open PO questions.'}
      </pre>
      <Disclosure id={`po-notes-${m.ticketId}`} summary="View Engineering Notes & Recommended Fallbacks">
        <Markdown>{ticket.rawArtifacts?.poQuestions || ''}</Markdown>
      </Disclosure>
    </div>
  );
}

/* ------------------------------------------------------------------ Tech spec */

function DevSpCard({ dsp }: { dsp?: Json | null }) {
  if (!dsp || typeof dsp.total !== 'number') {
    return (
      <Inset className="mb-4">
        <div className="text-[13px] font-semibold">Dev Total SPs</div>
        <p className="text-muted">
          Not sized yet. Run <code>/technical-analysis</code> to calculate 0.5-increment Dev SPs and assign Tier S / M / L.
        </p>
      </Inset>
    );
  }
  const factors: [string, string, string, number][] = [
    ['Base', 'Base implementation scope', 'var(--accent)', dsp.baseScopeSp],
    ['UI / SDK', 'UI, styling and browser SDKs', 'var(--violet)', dsp.uiAndSdkSp],
    ['CMS / Ext', 'CMS, admin and external systems', 'var(--amber)', dsp.cmsAndExternalSp],
    ['SSR / Blast', 'SSR, hydration and blast radius', 'var(--red)', dsp.ssrAndBlastRadiusSp],
  ];
  const sum = factors.reduce((a, f) => a + (Number(f[3]) || 0), 0);
  const refs = (Array.isArray(dsp.referenceTickets) ? dsp.referenceTickets : []).map(parseReference);
  return (
    <section className="mb-4 grid gap-2 md:grid-cols-3" aria-label="Dev story points">
      <Inset>
        <div className="text-xs text-muted">Dev estimate</div>
        <div className="text-[22px] font-semibold tabular-nums">
          {dsp.total}
          <span className="ml-1 text-xs font-normal text-muted">SP</span>
        </div>
        <div className="text-xs text-faint">About {Number(dsp.total).toFixed(1)} tracked days</div>
        <Badge variant="accent" className="mt-1">
          {TIER_LABELS[dsp.tier] || `Tier ${dsp.tier ?? '?'}`}
        </Badge>
      </Inset>
      <Inset>
        <div className="text-xs text-muted">Where the effort goes</div>
        <div className="my-2 flex h-2 gap-0.5 overflow-hidden rounded" role="img" aria-label="Effort split">
          {factors.filter((f) => Number(f[3]) > 0).map((f) => (
            <i key={f[0]} className="block" style={{ flexGrow: Number(f[3]), background: f[2] }} title={`${f[0]} ${f[3]} SP`} />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
          {factors.map((f) => (
            <span key={f[0]} title={f[1]} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-sm" style={{ background: f[2] }} />
              {f[0]} <b className="text-fg">{f[3] ?? '—'}</b>
            </span>
          ))}
        </div>
        {sum && sum !== Number(dsp.total) ? <div className="text-xs text-faint">Factors add to {sum} SP</div> : null}
      </Inset>
      <Inset>
        <div className="text-xs text-muted">Sized against</div>
        {refs.length ? (
          <ul className="mt-1 space-y-0.5 text-xs">
            {refs.map((r: ReturnType<typeof parseReference>, i: number) => (
              <li key={i} className="flex gap-2">
                <span className="font-mono font-semibold">{r.id || r.raw}</span>
                <span className="min-w-0 flex-1 truncate text-muted" title={r.scope}>{r.scope}</span>
                {r.sp != null && <span className="tabular-nums">{r.sp} SP</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-faint">No comparison tickets recorded.</p>
        )}
      </Inset>
      {dsp.rationale && (
        <Inset className="flex gap-2 md:col-span-3">
          <Info className="mt-0.5 size-4 flex-none text-accent-text" />
          <p>{dsp.rationale}</p>
        </Inset>
      )}
    </section>
  );
}

export function TechTab({ ctx }: { ctx: TabCtx }) {
  const { ticket, techMode: mode } = ctx;
  const m: Json = ticket.manifest;
  const copy: Json = ticket.copyBlocks || {};
  const jiraBody: string = copy.jiraTechAnalysisBlock || ticket.rawArtifacts?.jiraTechAnalysis || '';
  const agentBody: string = copy.agentTechSpecBlock || ticket.rawArtifacts?.agentTechSpec || '';
  const meta = {
    blueprint: { title: 'Implementation Blueprint', sub: 'The finished runtime path with the numbered implementation sequence attached' },
    jira: { title: 'Jira Technical Analysis', sub: 'Each system and file to change, with the line numbers. Copy for Jira pastes this into the Technical Analysis field.' },
    agent: { title: 'AI Agent Technical Spec', sub: 'Full 9-Point implementation detail for /implement-ticket and /senior-review' },
  }[mode];
  return (
    <div>
      <DevSpCard dsp={m.devStoryPoints} />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-[9px] bg-fill p-0.5" role="tablist" aria-label="Tech Spec view mode">
          {(
            [
              ['blueprint', 'Implementation blueprint'],
              ['jira', 'Jira technical analysis'],
              ['agent', 'Agent spec (9 points)'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => ctx.setTechMode(id)}
              className={cn('rounded-[7px] px-3 py-1 text-[13px] text-muted', mode === id && 'bg-seg-on text-fg shadow-[0_1px_3px_rgba(0,0,0,.2)]')}
            >
              {label}
            </button>
          ))}
        </div>
        {m.lastUpdated && <span className="text-xs text-faint">Updated {dateTime(m.lastUpdated)}</span>}
      </div>
      <SecHead
        title={meta.title}
        meta={<span className="text-xs text-faint">{meta.sub}</span>}
        right={
          <>
            <Button size="sm" variant="secondary" onClick={() => ctx.copy(`/technical-analysis ${m.ticketId}`, `Copied "/technical-analysis ${m.ticketId}" for Agent Chat`)}>
              Copy <code>/technical-analysis</code>
            </Button>
            {mode !== 'blueprint' && <EditBtn ctx={ctx} />}
            {mode === 'blueprint' && (
              <Button size="sm" variant="secondary" id="presentBlueprintBtn" onClick={ctx.present} disabled={!ticket.implementationPlan}>
                Present
              </Button>
            )}
            {mode === 'jira' && (
              <Button size="sm" id="copyJiraTechBlockBtn" onClick={() => ctx.copyJira(copy.jiraTechAnalysisBlock, `Copied Jira Technical Analysis for ${m.ticketId}`)}>
                Copy for Jira
              </Button>
            )}
            {mode === 'agent' && (
              <Button size="sm" id="copyAgentTechBlockBtn" onClick={() => ctx.copy(agentBody, `Copied AI Agent Spec for ${m.ticketId}`)}>
                Copy AI Spec
              </Button>
            )}
          </>
        }
      />
      {mode === 'blueprint' && <BlueprintPanel plan={ticket.implementationPlan} error={ticket.implementationPlanError} />}
      {mode === 'jira' && <Markdown>{jiraBody || '_No Jira Technical Analysis yet._'}</Markdown>}
      {mode === 'agent' && <Markdown>{agentBody || '_No AI Agent Spec yet. Run `/technical-analysis` to generate `agent-tech-spec.md`._'}</Markdown>}
    </div>
  );
}

/* ------------------------------------------------------------------ PR and QA + manual checklist */

const SMOKE: Record<string, { variant: 'green' | 'red' | 'default'; text: string }> = {
  PASS: { variant: 'green', text: 'Smoke: pass' },
  FAIL: { variant: 'red', text: 'Smoke: fail' },
  SKIPPED: { variant: 'default', text: 'Smoke: skipped' },
  NOT_RUN: { variant: 'default', text: 'Smoke: not run' },
};

function ChecklistItem({ item, ticketId, tick }: { item: Json; ticketId: string; tick: TabCtx['tick'] }) {
  const smoke: Json = item.smoke || {};
  const badge = SMOKE[smoke.status] || SMOKE.NOT_RUN;
  const v: Json = item.verified || {};
  const checked = v.checked === true;
  const [note, setNote] = useState<string>(v.note || '');
  const steps: string[] = Array.isArray(item.steps) ? item.steps : [];
  return (
    <li>
      <Inset className={cn('mb-1.5', smoke.status === 'FAIL' && 'ring-1 ring-red')}>
        <div className="flex items-center gap-2.5">
          <Checkbox checked={checked} id={`mtc-${item.id}`} onCheckedChange={(c) => void tick(ticketId, item.id, c === true, note)} />
          <label htmlFor={`mtc-${item.id}`} className="min-w-0 flex-1 cursor-pointer text-[13px] font-medium" title="Tick when you have checked this yourself">
            {item.title || item.id}
          </label>
          <Badge variant={badge.variant}>{badge.text}</Badge>
          {item.kind && <span className="text-xs text-faint">{item.kind}</span>}
        </div>
        {steps.length > 0 && (
          <ol className="mt-2 list-decimal pl-9 text-xs text-muted">
            {steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        )}
        {item.expected && (
          <p className="mt-1 pl-7 text-xs text-muted">
            <b>Expected:</b> {item.expected}
          </p>
        )}
        <Disclosure id={`mtc-open-${ticketId}-${item.id}`} summary="What the smoke run saw">
          <dl className="grid grid-cols-[80px_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
            <dt className="text-faint">URL</dt>
            <dd>{smoke.url ? /^https?:\/\//i.test(smoke.url) ? <a className="text-accent-text hover:underline" href={smoke.url} target="_blank" rel="noopener noreferrer">{smoke.url}</a> : smoke.url : <span className="text-muted">none</span>}</dd>
            <dt className="text-faint">Locale</dt>
            <dd>{smoke.localeKey ? <code>{smoke.localeKey}</code> : <span className="text-muted">none</span>}</dd>
            <dt className="text-faint">Seen</dt>
            <dd>{smoke.seen || 'Nothing recorded.'}</dd>
            {item.specRef && (<><dt className="text-faint">Spec</dt><dd>{item.specRef}</dd></>)}
            {checked && (<><dt className="text-faint">Ticked</dt><dd>{v.by || 'unknown'}, {v.on || 'no date'}</dd></>)}
          </dl>
          <label className="mt-2 grid gap-1 text-xs text-muted">
            Your note
            <Input maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== (v.note || '') && void tick(ticketId, item.id, checked, note)} />
          </label>
        </Disclosure>
      </Inset>
    </li>
  );
}

export function PrQaTab({ ctx }: { ctx: TabCtx }) {
  const { ticket } = ctx;
  const m: Json = ticket.manifest;
  const copy: Json = ticket.copyBlocks || {};
  const items: Json[] = Array.isArray(ticket.manualChecklist?.items) ? ticket.manualChecklist.items.filter((i: unknown) => i && typeof i === 'object') : [];
  const verified = items.filter((i) => i.verified?.checked === true).length;
  return (
    <div>
      <SecHead
        title="Pull Request & QA Handover"
        meta={<span className="text-xs text-faint">Branch name, commit message, PR description, and QA test notes</span>}
        right={
          <>
            <Button size="sm" variant="secondary" id="copyBranchBtn" onClick={() => ctx.copy(copy.branchAndCommitBlock, 'Copied Branch & Commit')}>
              Copy Branch &amp; Commit
            </Button>
            <Button size="sm" variant="secondary" id="copyPrBtn" onClick={() => ctx.copy(copy.prDescriptionBlock, 'Copied PR Description')}>
              Copy PR Description
            </Button>
            <Button size="sm" id="copyQaBtn" onClick={() => ctx.copy(copy.qaHandoverBlock, 'Copied @QA Comment')}>
              Copy @QA Comment
            </Button>
            <EditBtn ctx={ctx} />
          </>
        }
      />
      <Markdown>
        {ticket.rawArtifacts?.prAndQaHandover || '_No handover yet. `/implement-ticket` writes `pr-and-qa-handover.md` after the Red-Green loop._'}
      </Markdown>
      {(ticket.manualChecklistError || items.length > 0) && (
        <section className="mt-6" aria-label="Manual test checklist">
          <SecHead
            title="Manual test checklist"
            meta={items.length > 0 ? <Chip className="tabular-nums">{verified} of {items.length} verified</Chip> : undefined}
          />
          {ticket.manualChecklistError ? (
            <p className="text-muted">{ticket.manualChecklistError}</p>
          ) : (
            <>
              <p className="mb-2 text-xs text-muted">
                Tick each check after you have done it yourself. A smoke pass is the agent's local run, not your tick, and unticked checks block nothing.
              </p>
              <ul>
                {items.map((it) => (
                  <ChecklistItem key={`${it.id}:${it.verified?.checked}`} item={it} ticketId={m.ticketId} tick={ctx.tick} />
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Review findings */

export function ReviewTab({ ctx }: { ctx: TabCtx }) {
  return (
    <div>
      <SecHead
        title="Senior Review Findings"
        meta={<span className="text-xs text-faint">Blockers from /senior-review that /implement-ticket fixes on the same branch</span>}
        right={<EditBtn ctx={ctx} />}
      />
      <Markdown>
        {ctx.ticket.rawArtifacts?.reviewFindings || '_No review findings. `/senior-review` writes `review-findings.md` only when it finds a blocker._'}
      </Markdown>
    </div>
  );
}
