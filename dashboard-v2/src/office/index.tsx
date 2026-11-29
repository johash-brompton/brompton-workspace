import { Component, Suspense, lazy, useMemo, useState, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { Pane, Card, CardHeader, Inset, PageHeader } from '@/components/shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { castAgents } from './crew';
import { ROOMS } from './layout';
import { useOffice, type OfficeData } from './useOffice';
import { useSceneColors } from './useTokens';
import type { RoomBadge } from './Scene';

const OfficeScene = lazy(() => import('./Scene').then((m) => ({ default: m.OfficeScene })));

const STAGE_ROOM: Record<string, string> = {
  REFINING: 'refine',
  BLOCKED_ON_PO: 'refine',
  READY_FOR_TECH_SPEC: 'spec',
  READY_TO_IMPLEMENT: 'workshop',
  IN_REVIEW: 'review',
};
const STAGE_LABEL: Record<string, string> = {
  REFINING: 'Refining',
  BLOCKED_ON_PO: 'Blocked on PO',
  READY_FOR_TECH_SPEC: 'Tech spec',
  READY_TO_IMPLEMENT: 'Ready to build',
  IN_REVIEW: 'In review',
  DONE: 'Done',
  CLOSED: 'Closed',
};

function roomBadges(data: OfficeData | null): Record<string, RoomBadge> {
  const out: Record<string, RoomBadge> = {};
  if (!data) return out;
  const counts: Record<string, number> = {};
  for (const t of data.tickets) {
    const r = STAGE_ROOM[t.stage];
    if (r) counts[r] = (counts[r] || 0) + 1;
  }
  for (const [r, n] of Object.entries(counts)) out[r] = { text: String(n), tone: r === 'refine' && data.tickets.some((t) => t.stage === 'BLOCKED_ON_PO') ? 'amber' : 'accent' };
  out.library = { text: `${data.wiki.pages} pages`, tone: data.wiki.unverified ? 'amber' : 'green' };
  out.workflow = { text: `${data.rules.length} rules`, tone: 'accent' };
  const units = data.security.reduce((n, r) => n + r.units, 0);
  out.security = { text: units ? `${units} units` : 'clear', tone: units ? 'red' : 'green' };
  return out;
}

class SceneBoundary extends Component<{ children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { err: e instanceof Error ? e.message : String(e) }; }
  render() {
    if (this.state.err) {
      return (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted">
          The 3D office could not start ({this.state.err}). WebGL may be unavailable in this browser.
        </div>
      );
    }
    return this.props.children;
  }
}

function RoomDetail({ roomId, data }: { roomId: string; data: OfficeData | null }) {
  const room = ROOMS[roomId];
  if (!room) return null;
  const tickets = data?.tickets.filter((t) => STAGE_ROOM[t.stage] === roomId) ?? [];
  return (
    <Card>
      <CardHeader title={room.name} meta={room.skills} />
      {roomId === 'library' && data ? (
        <div className="space-y-1.5 text-xs">
          <div className="text-muted">{data.wiki.pages} pages, {data.wiki.unverified} open claims</div>
          {Object.entries(data.wiki.byStatus).map(([k, v]) => (
            <div key={k} className="flex justify-between"><span className="text-muted">{k}</span><span>{v}</span></div>
          ))}
          {data.wiki.recent.map((l) => <Inset key={l} className="py-1.5 text-[11px]">{l}</Inset>)}
        </div>
      ) : roomId === 'workflow' && data ? (
        <div className="space-y-1.5 text-xs">
          {data.rules.map((r) => (
            <div key={r.name} className="flex justify-between"><span>{r.name}</span><span className="text-muted">{r.lines} lines</span></div>
          ))}
          {data.evolve.map((e) => <Inset key={e} className="py-1.5 text-[11px]">{e}</Inset>)}
        </div>
      ) : roomId === 'security' && data ? (
        <div className="space-y-1.5 text-xs">
          {data.security.length === 0 ? <div className="text-muted">No scans recorded.</div> : null}
          {data.security.map((s) => (
            <Inset key={s.repo} className="py-2">
              <div className="font-medium">{s.repo}</div>
              <div className="text-muted">{s.units} fix units, {Object.entries(s.tiers).map(([k, v]) => `${k} ${v}`).join(', ') || 'no findings'}</div>
            </Inset>
          ))}
        </div>
      ) : tickets.length ? (
        <div className="space-y-1.5">
          {tickets.map((t) => (
            <Inset key={t.id} className="py-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold">{t.id}</span>
                <Badge variant={t.stage === 'BLOCKED_ON_PO' ? 'amber' : 'accent'}>{STAGE_LABEL[t.stage] || t.stage}</Badge>
                {t.stale ? <Badge variant="red">stale</Badge> : null}
              </div>
              <div className="mt-1 truncate text-[11.5px] text-muted">{t.title}</div>
            </Inset>
          ))}
        </div>
      ) : (
        <div className="text-xs text-muted">Nothing in this room right now.</div>
      )}
    </Card>
  );
}

export default function OfficeView() {
  const { data, agents, error, loading, reload } = useOffice();
  const colors = useSceneColors();
  const [selected, setSelected] = useState<string | null>(null);
  const cast = useMemo(() => castAgents(agents), [agents]);
  const badges = useMemo(() => roomBadges(data), [data]);
  const stageCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const t of data?.tickets ?? []) m[t.stage] = (m[t.stage] || 0) + 1;
    return m;
  }, [data]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-0">
      <PageHeader
        title="Office"
        description={cast.length ? `${cast.length} Brommie${cast.length === 1 ? '' : 's'} at work` : 'Nobody at work'}
        actions={<Button variant="outline" size="sm" onClick={() => void reload()}><RefreshCw className="size-3.5" />Refresh</Button>}
      />
      <div className="flex min-h-0 flex-1 gap-3">
        <Pane className="relative min-w-0 flex-1 overflow-hidden">
          <SceneBoundary>
            <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-sm text-muted">Loading the office...</div>}>
              <OfficeScene cast={cast} colors={colors} badges={badges} selected={selected} onSelect={setSelected} />
            </Suspense>
          </SceneBoundary>
          {loading && !data ? (
            <div className="pointer-events-none absolute left-4 top-4 rounded-md px-2 py-1 text-xs text-muted glass-popover">Loading boards...</div>
          ) : null}
          {error ? (
            <div className="absolute left-4 top-4 flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs glass-popover">
              <span className="text-red">Boards unavailable: {error}</span>
              <button className="pill" onClick={() => void reload()}>Retry</button>
            </div>
          ) : null}
          {!loading && !error && data && data.tickets.length === 0 ? (
            <div className="pointer-events-none absolute bottom-4 left-4 rounded-md px-2.5 py-1.5 text-xs text-muted glass-popover">No tickets yet. The rooms are quiet.</div>
          ) : null}
        </Pane>
        <div className="flex w-[300px] shrink-0 flex-col gap-3 overflow-auto">
          <Card>
            <CardHeader title="Pipeline" meta={data ? `${data.tickets.length} tickets` : undefined} />
            <div className="space-y-1.5 text-xs">
              {Object.keys(STAGE_LABEL).map((s) => (
                <div key={s} className="flex justify-between"><span className="text-muted">{STAGE_LABEL[s]}</span><span className="font-medium">{stageCounts[s] || 0}</span></div>
              ))}
            </div>
          </Card>
          {selected ? <RoomDetail roomId={selected} data={data} /> : (
            <Card><div className="text-xs text-muted">Click a room to see its board. Drag to orbit, scroll to zoom.</div></Card>
          )}
          {cast.length ? (
            <Card>
              <CardHeader title="At work" />
              <div className="space-y-1.5">
                {cast.map((c) => (
                  <Inset key={c.id} className="py-2 text-xs">
                    <div className="font-medium">{ROOMS[c.room]?.short ?? c.room}{c.helper ? ' (helper)' : ''}</div>
                    <div className="truncate text-muted">{c.label || c.state}</div>
                  </Inset>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
