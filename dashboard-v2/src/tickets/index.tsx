import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Inset, Pane } from '@/components/shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { copyText } from './clip';
import { EpicMapDialog, NewTicketDialog, type NewTicketSeed } from './dialogs';
import { TicketDetail, type EditGuard } from './TicketDetail';
import { TicketList } from './TicketList';
import { DEFAULT_FILTERS, allRows, buildGroups, type Filters, type Json, type Row } from './model';
import { useTicketsData, useToast } from './useTicketsData';

/**
 * Tickets view (Lane C). Routes /tickets and /tickets/:id. The shell drives three query params:
 *   ?q=<text>             toolbar search (also written by the list's own filter box)
 *   ?seg=READY|BLOCKED|PO status pills
 *   ?new=1                New ticket button: opens the dialog, then the param is cleared
 * Every mutating call goes through @/lib/api (see useTicketsData and dialogs). Run authorisation
 * (POST /api/runs/authorise) needs the ship secret, which only the production server page has.
 */
export default function TicketsView() {
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { toast, node: toastNode } = useToast();
  const data = useTicketsData(toast);
  const { overview } = data;
  const guard = useRef<EditGuard>({ editing: false, dirty: false });

  /* ---- filters: q and seg live in the URL (shell contract); the rest is local ---- */
  const q = params.get('q') || '';
  const [other, setOther] = useState<Omit<Filters, 'q'>>(() => {
    const { q: _q, ...rest } = DEFAULT_FILTERS;
    return rest;
  });
  const seg = params.get('seg');
  useEffect(() => {
    if (seg === 'READY' || seg === 'BLOCKED' || seg === 'PO') setOther((o) => ({ ...o, readiness: [seg] }));
  }, [seg]);
  const filters: Filters = useMemo(() => ({ ...other, q }), [other, q]);
  const setFilters = useCallback(
    (patch: Partial<Filters>) => {
      const { q: nq, ...rest } = patch;
      if (Object.keys(rest).length) setOther((o) => ({ ...o, ...rest }));
      if (nq !== undefined || rest.readiness !== undefined) {
        setParams(
          (p) => {
            const n = new URLSearchParams(p);
            if (nq !== undefined) {
              if (nq) n.set('q', nq);
              else n.delete('q');
            }
            if (rest.readiness !== undefined) {
              if (rest.readiness.length === 1) n.set('seg', rest.readiness[0]);
              else n.delete('seg');
            }
            return n;
          },
          { replace: true },
        );
      }
    },
    [setParams],
  );
  const reset = useCallback(() => {
    const { q: _q, ...rest } = DEFAULT_FILTERS;
    setOther(rest);
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.delete('q');
        n.delete('seg');
        return n;
      },
      { replace: true },
    );
  }, [setParams]);

  const rows = useMemo(() => allRows(overview), [overview]);
  const { groups, visible } = useMemo(() => buildGroups(overview, filters), [overview, filters]);
  const epicIds = useMemo(() => {
    const s = new Set<string>();
    for (const r of rows) {
      if (r.epicId) s.add(r.epicId);
      if (r.type === 'EPIC') s.add(r.id);
    }
    return [...s].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [rows]);
  const order = useMemo(() => {
    const out: Row[] = [];
    for (const g of groups) {
      if (g.epicRow) out.push(g.epicRow);
      if (g.waves.length) g.waves.forEach((w) => out.push(...w.rows));
      else out.push(...g.flat);
    }
    return out;
  }, [groups]);

  /* ---- selection ---- */
  const tickets: Json[] = overview?.tickets || [];
  const ticket = tickets.find((t) => t.manifest?.ticketId === routeId) || (!routeId ? tickets[0] : undefined) || null;
  const roadmapChild = !ticket && routeId ? rows.find((r) => r.id === routeId && !r.scaffolded)?.child || null : null;
  const selectedId: string | null = ticket?.manifest?.ticketId || roadmapChild?.ticketId || routeId || null;

  const confirmDiscard = useCallback(() => {
    const g = guard.current;
    return !(g.editing && g.dirty) || window.confirm('You have unsaved changes. Discard them?');
  }, []);
  const open = useCallback(
    (id: string) => {
      if (!id || !confirmDiscard()) return;
      navigate({ pathname: `/tickets/${id}`, search: location.search });
    },
    [confirmDiscard, navigate, location.search],
  );

  // [ and ] (or Alt+Up / Alt+Down) step through the visible list, as in app.js.
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable);
      const alt = e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown');
      if (!alt && (typing || e.ctrlKey || e.metaKey || e.altKey)) return;
      if (typing && !alt) return;
      if (document.querySelector('[role="dialog"]')) return;
      const delta = e.key === ']' || e.key === 'ArrowDown' ? 1 : e.key === '[' || e.key === 'ArrowUp' ? -1 : 0;
      if (!delta || (!alt && e.key !== '[' && e.key !== ']')) return;
      if (alt) e.preventDefault();
      const i = order.findIndex((r) => r.id === selectedId);
      const next = order[Math.min(order.length - 1, Math.max(0, (i < 0 ? (delta > 0 ? -1 : order.length) : i) + delta))];
      if (next) open(next.id);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [order, selectedId, open]);

  /* ---- dialogs ---- */
  const [newOpen, setNewOpen] = useState(false);
  const [seed, setSeed] = useState<NewTicketSeed>({});
  useEffect(() => {
    if (params.get('new')) {
      setSeed({});
      setNewOpen(true);
      setParams(
        (p) => {
          const n = new URLSearchParams(p);
          n.delete('new');
          n.delete('t');
          return n;
        },
        { replace: true },
      );
    }
  }, [params, setParams]);
  const scaffoldChild = (c: Json) => {
    setSeed({ ticketId: c.ticketId, title: c.title || '', parentEpicId: c.parentEpicId || '', ticketType: c.ticketType || 'STORY', child: c });
    setNewOpen(true);
  };
  const [mapOpen, setMapOpen] = useState(false);
  const [mapEpic, setMapEpic] = useState<string | null>(null);
  const [mapSel, setMapSel] = useState<string | null>(null);
  const openEpicMap = (epicId: string, sel: string) => {
    if (!overview?.epicHierarchies?.[epicId]) return toast('No Epic hierarchy available for this ticket yet.');
    setMapEpic(epicId);
    setMapSel(sel);
    setMapOpen(true);
  };

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(300px,380px)_minmax(0,1fr)] gap-2.5 xl:grid-cols-[minmax(300px,380px)_minmax(0,1fr)_300px]">
      <TicketList
        groups={groups}
        visible={visible}
        rows={rows}
        filters={filters}
        setFilters={setFilters}
        reset={reset}
        selectedId={selectedId}
        onSelect={(r) => open(r.id)}
        epicIds={epicIds}
        loading={data.loading}
        error={data.error}
      />
      {ticket && overview ? (
        <TicketDetail
          key={ticket.manifest.ticketId}
          ticket={ticket}
          overview={overview}
          data={data}
          guard={guard}
          toast={toast}
          onOpen={open}
          openEpicMap={openEpicMap}
        />
      ) : roadmapChild ? (
        <>
          <Pane className="min-w-0 px-6 pb-7 pt-5">
            <div className="mb-3 flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-semibold">{roadmapChild.ticketId} · Not scaffolded yet</h2>
                <p className="text-xs text-muted">
                  Step {String(roadmapChild.implementationOrder)} · {roadmapChild.implementationPhase || ''} · Epic {roadmapChild.parentEpicId}
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => openEpicMap(roadmapChild.parentEpicId, roadmapChild.ticketId)}>
                Epic &amp; UML map
              </Button>
              <Button size="sm" id="scaffoldRoadmapChildBtn" onClick={() => scaffoldChild(roadmapChild)}>
                Scaffold {roadmapChild.ticketId} workspace
              </Button>
            </div>
            <h1 className="mb-3 text-[22px] font-semibold tracking-[-.02em]">{roadmapChild.title}</h1>
            <div className="grid gap-2 md:grid-cols-3">
              <Inset>
                <div className="text-xs font-semibold text-green">Requested behaviour</div>
                <p className="mt-1">{roadmapChild.requestedBehavior || 'See the parent Epic brief matrix.'}</p>
              </Inset>
              <Inset>
                <div className="text-xs font-semibold text-amber">Depends on</div>
                <p className="mt-1 flex flex-wrap gap-1">
                  {(roadmapChild.dependsOn || []).length ? (
                    (roadmapChild.dependsOn as string[]).map((d) => (
                      <Badge key={d} onClick={() => open(d)} className="cursor-pointer">
                        {d}
                      </Badge>
                    ))
                  ) : (
                    'None'
                  )}
                </p>
                <p className="mt-2 text-xs text-muted">UML: {roadmapChild.umlLayerLabel || roadmapChild.umlLayer || ''}</p>
              </Inset>
              <Inset>
                <div className="text-xs font-semibold text-red">Working fallback</div>
                <p className="mt-1">{roadmapChild.workingFallback || 'Will be filled when you run /refine-story.'}</p>
              </Inset>
            </div>
          </Pane>
          <Pane className="hidden xl:block" aria-hidden />
        </>
      ) : (
        <>
          <Pane className="flex-1 p-6">
            {data.loading ? (
              <p className="text-muted">Loading…</p>
            ) : (
              <div className="grid h-full place-items-center text-center">
                <div>
                  <h2 className="text-[15px] font-semibold">{routeId ? `${routeId} is not in this workspace` : 'No ticket selected'}</h2>
                  <p className="mt-1 text-muted">
                    {routeId ? 'It may have been renamed or not scaffolded yet.' : 'Use New ticket in the top bar to create a ticket workspace.'}
                  </p>
                  {routeId && (
                    <Button
                      className="mt-3"
                      variant="secondary"
                      onClick={async () => {
                        await copyText(routeId);
                        toast(`Copied ${routeId}`);
                      }}
                    >
                      Copy ID
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Pane>
          <Pane className="hidden xl:block" aria-hidden />
        </>
      )}

      <NewTicketDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        seed={seed}
        onCreate={data.scaffold}
        onCreated={async (id, cmd) => {
          navigate({ pathname: `/tickets/${id}`, search: location.search });
          toast((await copyText(cmd)) ? `Created ${id} & copied "${cmd}"` : `Created ${id}`);
        }}
      />
      <EpicMapDialog
        open={mapOpen}
        onOpenChange={setMapOpen}
        hierarchy={mapEpic ? overview?.epicHierarchies?.[mapEpic] || null : null}
        initialId={mapSel}
        onOpenTicket={open}
        onScaffold={scaffoldChild}
        onCopied={toast}
      />
      {toastNode}
    </div>
  );
}
