import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Check, Copy, Eye, ImageIcon, GitPullRequest, RefreshCw, Shield, ShieldCheck, HelpCircle } from 'lucide-react';
import { Card, CardHeader, Inset, Pane } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { api, openEvents, routes } from '@/lib/api';
import { cn } from '@/lib/utils';
import { dayState } from '@/todos/model';
import { useNow, useTodos } from '@/todos/useTodos';
import { TodayCard } from './TodayCard';
import {
  PIPELINE,
  STAGE_COLOR,
  STAGE_LABEL,
  agentTone,
  ago,
  deriveEpics,
  deriveNeeds,
  leftOff,
  pipelineCounts,
  readyToBuild,
  recentAgents,
  toRows,
  type Need,
  type RawAgentState,
  type RawOverview,
  type Row,
  type Stage,
} from './model';

const OVERVIEW_KEY = ['home', 'overview'];
const dot = (c: string) => ({ ['--c' as string]: c });

const NEED_ICON = { sync: RefreshCw, shield: Shield, ask: HelpCircle, eye: Eye, image: ImageIcon } as const;
const NEED_COLOR = { red: 'var(--red)', amber: 'var(--amber)', violet: 'var(--violet)', blue: 'var(--blue)', grey: 'var(--grey)' } as const;

function greeting() {
  const h = new Date().getHours();
  return `Good ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}`;
}

function CopyCommand({ command, primary }: { command: string; primary?: boolean }) {
  const [done, setDone] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <Button
      size="sm"
      variant={primary ? 'default' : 'secondary'}
      title={`Copy ${command}`}
      onClick={() => {
        void navigator.clipboard?.writeText(command).catch(() => undefined);
        setDone(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setDone(false), 1800);
      }}
    >
      {done ? <Check /> : <Copy />}
      {done ? 'Copied' : <code className="font-mono text-[11.5px]">{command.split(' ')[0]}</code>}
    </Button>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-2 text-[12.5px] text-muted">{children}</p>;
}

/** Live data: the overview, refetched when the server says the workspace changed. */
function useOverview() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: OVERVIEW_KEY,
    queryFn: () => api.get<RawOverview>(routes.overview),
    refetchOnWindowFocus: false,
  });
  const [agents, setAgents] = useState<RawAgentState | undefined>();
  const [live, setLive] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const sse = openEvents({
      onOpen: () => setLive(true),
      onError: () => setLive(false),
      onMessage: (data) => {
        const msg = (data && typeof data === 'object' ? data : {}) as { type?: string; agentState?: RawAgentState };
        if (msg.type === 'agent-state-updated' && msg.agentState) {
          setAgents(msg.agentState);
          return;
        }
        // 'connected' means catch up; any other workspace change type means the manifests may have moved.
        window.clearTimeout(timer);
        timer = window.setTimeout(() => void qc.invalidateQueries({ queryKey: OVERVIEW_KEY }), 400);
      },
    });
    return () => {
      window.clearTimeout(timer);
      sse.close();
    };
  }, [qc]);

  // A fresh overview carries its own agent snapshot; take it, then let SSE keep it moving.
  useEffect(() => {
    if (q.data?.agentState) setAgents(q.data.agentState);
  }, [q.data]);

  return { ...q, agents, live };
}

/** Counts for the Elsewhere tiles. Each call is independent, so one slow or failed route only blanks its own tile. */
function useElsewhere() {
  const opts = { retry: false, refetchOnWindowFocus: false, staleTime: 60_000 } as const;
  const prs = useQuery({ queryKey: ['home', 'prs'], queryFn: () => api.get<{ needsReview?: unknown[] }>(routes.prs), ...opts });
  const sec = useQuery({
    queryKey: ['home', 'security'],
    queryFn: () => api.get<{ repos?: { tiers?: { P0?: number; P1?: number } }[] }>(routes.security),
    ...opts,
  });
  return { prs, sec };
}

/** Home is one column below 1280px (the xl grid). */
function useWide() {
  const query = '(min-width: 1280px)';
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

/** "Monday 30 November · 5 left today · Dev Refinement at 14:00" */
function DayLine({ live }: { live: boolean }) {
  const { tasks, loading } = useTodos();
  const now = useNow();
  const [left, ...rest] = loading ? [] : dayState(tasks, now);
  return (
    <p className="mt-0.5 text-muted">
      {now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
      {left ? (
        <>
          {' · '}
          <b className="font-medium text-fg">{left}</b>
        </>
      ) : null}
      {rest.map((part) => ` · ${part}`).join('')}
      {live ? '' : ' · live updates paused'}
    </p>
  );
}

export default function HomeView() {
  const nav = useNavigate();
  const ov = useOverview();
  const rows = useMemo(() => (ov.data ? toRows(ov.data) : []), [ov.data]);
  const openTicket = (id: string) => nav(`/tickets/${encodeURIComponent(id)}`);
  const openTask = (taskId?: string) => nav(taskId ? `/todos?task=${encodeURIComponent(taskId)}` : '/todos');
  const wide = useWide();

  if (ov.isLoading) {
    return (
      <Pane className="flex-1 p-5">
        <p className="text-[13px] text-muted">Loading the workspace…</p>
      </Pane>
    );
  }
  if (ov.isError || !ov.data) {
    return (
      <Pane className="flex-1 p-5">
        <Card className="max-w-xl">
          <CardHeader title="The dashboard server did not answer" />
          <p className="mb-3 text-[13px] text-muted">{ov.error instanceof Error ? ov.error.message : 'GET /api/overview failed.'}</p>
          <Button size="sm" onClick={() => void ov.refetch()}>
            <RefreshCw /> Try again
          </Button>
        </Card>
      </Pane>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <div className="grid items-start gap-3 p-1 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          <div className="px-1.5 pb-0.5 pt-1.5">
            <h1 className="text-[25px] font-semibold tracking-[-.02em]">{greeting()}</h1>
            <DayLine live={ov.live} />
          </div>
          {wide ? null : <TodayCard onOpen={openTask} />}
          <NeedsCard rows={rows} onOpen={openTicket} onTickets={() => nav('/tickets')} />
          <PipelineCard rows={rows} onStage={(s) => nav(s === 'READY_TO_IMPLEMENT' ? '/tickets?seg=READY' : s === 'BLOCKED_ON_PO' ? '/tickets?seg=BLOCKED' : '/tickets')} />
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
            <ReadyCard rows={rows} onOpen={openTicket} />
            <EpicCard overview={ov.data} rows={rows} onOpen={openTicket} />
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
          {wide ? <TodayCard onOpen={openTask} /> : null}
          <LeftOffCard rows={rows} onOpen={openTicket} />
          <AgentsCard state={ov.agents} onOffice={() => nav('/office')} />
          <ElsewhereCard overview={ov.data} nav={nav} />
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Needs you */
function NeedsCard({ rows, onOpen, onTickets }: { rows: Row[]; onOpen: (id: string) => void; onTickets: () => void }) {
  const needs = useMemo(() => deriveNeeds(rows), [rows]);
  return (
    <Card>
      <CardHeader title="Needs you" meta="what stops work from moving today" />
      {needs.length === 0 ? (
        <Empty>Nothing is waiting on you. No ticket is out of sync, blocked on DevOps, or in review.</Empty>
      ) : (
        <div className="grid gap-0.5">
          {needs.map((n) => (
            <NeedRow key={n.key} need={n} onOpen={onOpen} onTickets={onTickets} />
          ))}
        </div>
      )}
    </Card>
  );
}

function NeedRow({ need, onOpen, onTickets }: { need: Need; onOpen: (id: string) => void; onTickets: () => void }) {
  const Icon = NEED_ICON[need.icon];
  const c = NEED_COLOR[need.tone];
  return (
    <div className="grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] p-2.5 hover:bg-fill">
      <span
        className="grid size-[34px] place-items-center rounded-[11px]"
        style={{ color: c, background: `color-mix(in srgb, ${c} 15%, transparent)` }}
      >
        <Icon className="size-[18px]" />
      </span>
      <div className="min-w-0">
        <h3 className="text-[13.5px] font-semibold">{need.title}</h3>
        <p className="truncate text-[12.5px] text-muted" title={need.text}>
          {need.text}
        </p>
      </div>
      <div className="flex gap-1.5">
        {need.command ? <CopyCommand command={need.command} primary={need.tone === 'red'} /> : null}
        {need.open ? (
          <Button size="sm" variant="secondary" onClick={() => (need.key === 'po' ? onTickets() : onOpen(need.open!))}>
            {need.actionLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Pipeline */
function PipelineCard({ rows, onStage }: { rows: Row[]; onStage: (s: Stage) => void }) {
  const { counts, closed, max } = useMemo(() => pipelineCounts(rows), [rows]);
  return (
    <Card>
      <CardHeader title="Pipeline" meta={`${rows.length} tickets${closed ? ` · ${closed} closed in Jira` : ''}`} />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 2xl:grid-cols-6">
        {PIPELINE.map((s) => (
          <button
            key={s}
            type="button"
            title={`Show ${STAGE_LABEL[s]} tickets`}
            onClick={() => onStage(s)}
            className="glass-inset block rounded-[14px] border border-transparent px-3 pb-3 pt-3 text-left hover:border-line-strong"
          >
            <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted">
              <span className="status-dot" style={dot(STAGE_COLOR[s])} />
              {STAGE_LABEL[s]}
            </span>
            <div className="num mt-1 text-[26px] font-semibold leading-[1.25] tracking-[-.02em]">{counts[s]}</div>
            <div className="mt-2 h-1 overflow-hidden rounded-sm bg-fill">
              <i className="block h-full rounded-sm" style={{ width: `${(counts[s] / max) * 100}%`, background: STAGE_COLOR[s] }} />
            </div>
          </button>
        ))}
      </div>
    </Card>
  );
}

/* ---------------------------------------------------------------- Ready to build */
function ReadyCard({ rows, onOpen }: { rows: Row[]; onOpen: (id: string) => void }) {
  const ready = useMemo(() => readyToBuild(rows), [rows]);
  const shown = ready.slice(0, 6);
  return (
    <Card>
      <CardHeader title="Ready to build" meta="in implementation order" right={ready.length > shown.length ? <span className="text-xs text-faint">{shown.length} of {ready.length}</span> : null} />
      {shown.length === 0 ? (
        <Empty>No ticket is ready to build yet.</Empty>
      ) : (
        <div>
          {shown.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onOpen(r.id)}
              className="grid w-full grid-cols-[62px_minmax(0,1fr)_auto_auto] items-center gap-2.5 rounded-xl p-2 text-left hover:bg-fill"
            >
              <span className="font-mono text-[11.5px] text-muted">{r.id}</span>
              <span className="truncate" title={r.title}>
                {r.title}
              </span>
              <span className="num text-xs text-faint">{r.sp != null ? `${r.sp} SP` : ''}</span>
              <span className="rounded-full bg-fill px-2 py-0.5 text-[11.5px] text-muted">
                {r.order != null ? (
                  <>
                    Step <b className="num font-semibold text-fg">{r.order}</b>
                  </>
                ) : (
                  'Unordered'
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------------- Epic by wave */
function EpicCard({ overview, rows, onOpen }: { overview: RawOverview; rows: Row[]; onOpen: (id: string) => void }) {
  const epics = useMemo(() => deriveEpics(overview, rows), [overview, rows]);
  const [pick, setPick] = useState<string | null>(null);
  const epic = epics.find((e) => e.id === pick) || epics[0];
  if (!epic) {
    return (
      <Card>
        <CardHeader title="Epic by wave" />
        <Empty>No epic with child tickets in the workspace yet.</Empty>
      </Card>
    );
  }
  const parts = (['DONE', 'READY_TO_IMPLEMENT', 'IN_REVIEW', 'READY_FOR_TECH_SPEC', 'REFINING', 'BLOCKED_ON_PO'] as Stage[])
    .map((s) => [s, epic.counts[s]] as const)
    .filter(([, n]) => n > 0);
  return (
    <Card>
      <CardHeader
        title={epic.title.length > 28 ? epic.id : epic.title}
        meta={epic.id}
        right={
          <button type="button" className="text-xs text-accent-text hover:underline" onClick={() => onOpen(epic.id)}>
            Open epic
          </button>
        }
      />
      {epics.length > 1 ? (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {epics.slice(0, 5).map((e) => (
            <button
              key={e.id}
              type="button"
              aria-pressed={e.id === epic.id}
              onClick={() => setPick(e.id)}
              className={cn('pill', e.id === epic.id && 'bg-fill-strong text-fg')}
            >
              {e.id}
            </button>
          ))}
        </div>
      ) : null}
      <div className="mb-2.5 mt-1 flex h-2.5 gap-0.5 overflow-hidden rounded-[5px]">
        {parts.map(([s, n]) => (
          <i key={s} className="block rounded-sm" style={{ flex: n, background: STAGE_COLOR[s] }} />
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
        {parts.map(([s, n]) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className="status-dot" style={dot(STAGE_COLOR[s])} />
            {STAGE_LABEL[s]} <b className="num font-semibold text-fg">{n}</b>
          </span>
        ))}
        <span>
          of <b className="num font-semibold text-fg">{epic.rows.length}</b> stories
        </span>
      </div>
      <div className="grid gap-1">
        {epic.waves.map((w) => (
          <div key={w.name} className="grid grid-cols-[54px_minmax(0,1fr)] items-center gap-2.5 py-1" title={w.name}>
            <span className="truncate text-xs text-faint">{w.label}</span>
            <div className="flex flex-wrap gap-1.5">
              {w.rows.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onOpen(r.id)}
                  title={`${r.id} · ${STAGE_LABEL[r.stage]} · ${r.title}`}
                  className="grid h-6 place-items-center rounded-[7px] border px-2 font-mono text-[11px] font-semibold"
                  style={{
                    color: STAGE_COLOR[r.stage],
                    background: `color-mix(in srgb, ${STAGE_COLOR[r.stage]} 16%, transparent)`,
                    borderColor: `color-mix(in srgb, ${STAGE_COLOR[r.stage]} 30%, transparent)`,
                  }}
                >
                  {r.id.slice(-4)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* ---------------------------------------------------------------- Where you left off */
function LeftOffCard({ rows, onOpen }: { rows: Row[]; onOpen: (id: string) => void }) {
  const r = useMemo(() => leftOff(rows), [rows]);
  return (
    <Card>
      <CardHeader title="Where you left off" meta="most recently touched open ticket" />
      {!r ? (
        <Empty>No open ticket has been touched yet.</Empty>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11.5px] text-muted">{r.id}</span>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted">
              <span className="status-dot" style={dot(STAGE_COLOR[r.stage])} />
              {STAGE_LABEL[r.stage]}
            </span>
            <span className="ml-auto text-xs text-faint">{r.updated}</span>
          </div>
          <h3 className="mb-1 mt-1 text-[15px] font-semibold tracking-[-.01em]">{r.title}</h3>
          <p className="mb-3.5 text-[12.5px] text-muted">
            {r.guidance || `${r.green} of ${r.total} criteria ready.`}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" onClick={() => onOpen(r.id)}>
              Resume ticket
            </Button>
            {r.command ? <CopyCommand command={r.command.includes(' ') ? r.command : `${r.command} ${r.id}`} /> : null}
          </div>
        </>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------------- Agents */
function AgentsCard({ state, onOffice }: { state?: RawAgentState; onOffice: () => void }) {
  const agents = useMemo(() => recentAgents(state), [state]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <Card>
      <CardHeader
        title="Agents"
        meta="live"
        right={
          <button type="button" className="text-xs text-accent-text hover:underline" onClick={onOffice}>
            Office
          </button>
        }
      />
      {agents.length === 0 ? (
        <Empty>No agent has run yet.</Empty>
      ) : (
        <ol className="grid gap-3">
          {agents.map((a) => (
            <li key={a.id} className="grid grid-cols-[8px_minmax(0,1fr)] items-start gap-2.5">
              <span className="status-dot mt-1.5" style={dot(agentTone(a))} />
              <div className="min-w-0">
                <p className="text-[12.5px]">{a.message || a.actionLabel || a.slashCommand || 'Waiting'}</p>
                <span className="text-[11.5px] text-faint">
                  {[a.name, a.ticketId, ago(a.updatedAt || a.createdAt, now)].filter(Boolean).join(' · ')}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

/* ---------------------------------------------------------------- Elsewhere */
function ElsewhereCard({ overview, nav }: { overview: RawOverview; nav: (to: string) => void }) {
  const { prs, sec } = useElsewhere();
  const drifted = (overview.wiki?.files || []).filter((f) => f.status === 'drifted').length;
  const tiles: { key: string; label: string; icon: typeof BookOpen; value: string; sub: string; to: string }[] = [
    {
      key: 'prs',
      label: 'PRs',
      icon: GitPullRequest,
      value: prs.data ? String((prs.data.needsReview || []).length) : prs.isError ? '–' : '…',
      sub: prs.isError ? 'could not load' : 'to review',
      to: '/prs',
    },
    {
      key: 'security',
      label: 'Security',
      icon: sec.data && !(sec.data.repos || []).some((r) => (r.tiers?.P0 || 0) + (r.tiers?.P1 || 0) > 0) ? ShieldCheck : Shield,
      value: sec.data ? String((sec.data.repos || []).reduce((a, r) => a + (r.tiers?.P0 || 0) + (r.tiers?.P1 || 0), 0)) : sec.isError ? '–' : '…',
      sub: sec.isError ? 'could not load' : 'P0 and P1',
      to: '/security',
    },
    { key: 'wiki', label: 'Wiki', icon: BookOpen, value: String(drifted), sub: 'drifted', to: '/wiki' },
  ];
  return (
    <Card>
      <CardHeader title="Elsewhere" />
      <div className="grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <Inset key={t.key} className="min-w-0 overflow-hidden p-0">
            <button
              type="button"
              onClick={() => nav(t.to)}
              className="block w-full rounded-[14px] border border-transparent px-3 py-3 text-left hover:border-line-strong"
            >
              <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted">
                <t.icon className="size-3.5 flex-none" />
                <span className="truncate">{t.label}</span>
              </span>
              <div className="num mt-0.5 text-xl font-semibold">{t.value}</div>
              <span className="block truncate text-[11.5px] text-faint">{t.sub}</span>
            </button>
          </Inset>
        ))}
      </div>
    </Card>
  );
}