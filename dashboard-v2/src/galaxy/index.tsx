import { Fragment, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, RefreshCw } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Card, Pane } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { api, ApiError, routes } from '@/lib/api';
import { useAppearance } from '@/lib/appearance';
import { cn } from '@/lib/utils';
import { CometsToggle, HealthChip, JumpTo, LayerSwitch, Legend, ModeSwitch, OverlayButton, ToursButton, ZoomButtons, glassPill } from './Hud';
import { buildComets } from './comets';
import type { CometsView } from './CometPanel';
import { INSPECTOR_INSET, Inspector, type OverlayView } from './Inspector';
import {
  WORKFLOW_LAYERS,
  crumbs,
  healthOf,
  overlayHome,
  overlayState,
  parentOf,
  tourStopEdge,
  tourStopFocus,
  workflowHealthOf,
  type WorkflowLayer,
} from './model';
import type { SceneControls, SceneTour } from './Scene';
import { buildSystemScene, buildWorkflowScene, readPalette } from './scene-model';
import type { CometResponse, GalaxyData, GalaxyMode, TicketOverlay, WorkflowData } from './types';
import { TourCard } from './TourCard';
import { WorkflowInspector } from './WorkflowInspector';

const Scene = lazy(() => import('./Scene'));

type State = { status: 'loading' } | { status: 'ready'; data: GalaxyData } | { status: 'empty'; message: string } | { status: 'error'; message: string };

const MODE_KEY = 'dash.galaxy.mode';
const LAYER_KEY = 'dash.galaxy.layer';
const COMETS_KEY = 'dash.galaxy.comets';

/** A remembered choice, or the fallback when storage is blocked or holds something else. */
function readSaved<T extends string>(key: string, ok: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key) as T | null;
    return v && ok.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked; the choice then lasts for this visit only.
  }
}

function Message({ title, text, onRetry }: { title: string; text: string; onRetry?: () => void }) {
  return (
    <Card className="m-auto max-w-md text-center">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted">{text}</p>
      {onRetry && (
        <Button className="mt-4" variant="outline" onClick={onRetry}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Try again
        </Button>
      )}
    </Card>
  );
}

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

const EMPTY_TEXT: Record<GalaxyMode, string> = {
  system: 'The galaxy map has not been built yet. Run `npm run galaxy` in the workspace, then reload.',
  workflow: 'The workflow map could not be built from the workspace files.',
};

export default function GalaxyView() {
  const [mode, setModeState] = useState<GalaxyMode>(() => readSaved<GalaxyMode>(MODE_KEY, ['system', 'workflow'], 'system'));
  const [layer, setLayerState] = useState<WorkflowLayer>(() => readSaved<WorkflowLayer>(LAYER_KEY, WORKFLOW_LAYERS.map((l) => l.id), 'journey'));
  const [states, setStates] = useState<Record<GalaxyMode, State>>({ system: { status: 'loading' }, workflow: { status: 'loading' } });
  const [selected, setSelectedState] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [showComets, setShowComets] = useState(() => readSaved(COMETS_KEY, ['1', '0'], '1') === '1');
  // Picking a star, part or step leaves the comet; picking a comet keeps the overview still.
  const setSelected = useCallback((id: string | null | ((cur: string | null) => string | null)) => {
    setPicked(null);
    setSelectedState(id);
  }, []);
  const { theme } = useAppearance();
  const controls = useRef<SceneControls | null>(null);
  const state = states[mode];

  // A guided tour (one at a time, on the map it belongs to) and the ticket overlay (System map only).
  const [tour, setTour] = useState<{ mode: GalaxyMode; id: string; i: number } | null>(null);
  const [overlayId, setOverlayId] = useState<string | null>(null);
  // What the person picks (a body, a row, a search hit) ends a running tour; the tour's own steps do not.
  const userSelect = useCallback(
    (id: string | null) => {
      setTour(null);
      setSelected(id);
    },
    [setSelected],
  );

  const setMode = (m: GalaxyMode) => {
    if (m === mode) return;
    save(MODE_KEY, m);
    setTour(null);
    setOverlayId(null);
    setSelected(null);
    setModeState(m);
  };
  const setLayer = (l: WorkflowLayer) => {
    save(LAYER_KEY, l);
    setLayerState(l);
  };

  const load = useCallback((m: GalaxyMode) => {
    setStates((s) => ({ ...s, [m]: { status: 'loading' } }));
    let live = true;
    api
      .get<GalaxyData>(m === 'workflow' ? routes.galaxyWorkflow : routes.galaxy)
      .then((data) => {
        if (!live) return;
        const next: State = data.systems?.length ? { status: 'ready', data } : { status: 'empty', message: m === 'workflow' ? 'The workflow map has no stages yet.' : 'The galaxy map has no systems yet.' };
        setStates((s) => ({ ...s, [m]: next }));
      })
      .catch((err: unknown) => {
        if (!live) return;
        let next: State;
        if (err instanceof ApiError && err.status === 404) next = { status: 'empty', message: EMPTY_TEXT[m] };
        else {
          const body = err instanceof ApiError ? (err.body as { error?: string } | undefined) : undefined;
          next = { status: 'error', message: body?.error ?? (err instanceof Error ? err.message : 'The galaxy map could not be loaded.') };
        }
        setStates((s) => ({ ...s, [m]: next }));
      });
    return () => {
      live = false;
    };
  }, []);

  // Each map loads the first time it is shown, then stays for the visit.
  const statesRef = useRef(states);
  statesRef.current = states;
  useEffect(() => {
    if (statesRef.current[mode].status !== 'loading') return;
    return load(mode);
  }, [mode, load]);

  // Tokens change with the theme, so read them again then.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const palette = useMemo(() => readPalette(), [theme]);
  const ticketsQ = useQuery({
    queryKey: ['galaxy', 'workflow-tickets'],
    queryFn: () => api.get<CometResponse>(routes.galaxyWorkflowTickets),
    enabled: mode === 'workflow',
    staleTime: 30_000,
  });
  const data = state.status === 'ready' ? state.data : null;
  const model = useMemo(() => {
    if (!data) return null;
    return mode === 'workflow' ? buildWorkflowScene(data as WorkflowData, palette) : buildSystemScene(data, palette);
  }, [data, palette, mode]);

  const cometSet = useMemo(
    () => (mode === 'workflow' && model?.mode === 'workflow' && ticketsQ.data ? buildComets(ticketsQ.data.tickets ?? [], model) : null),
    [mode, model, ticketsQ.data],
  );
  const pickComet = useCallback((id: string) => {
    setTour(null);
    setSelectedState(null);
    setPicked(id);
    setShowComets(true);
    save(COMETS_KEY, '1');
  }, []);
  const toggleComets = () => {
    const on = !showComets;
    setShowComets(on);
    save(COMETS_KEY, on ? '1' : '0');
    if (!on) setPicked(null);
  };
  const ticketsErr = ticketsQ.error;
  const cometsView: CometsView = {
    set: cometSet,
    loading: ticketsQ.isLoading,
    error: ticketsErr ? `The ticket comets could not be loaded (${ticketsErr instanceof Error ? ticketsErr.message : 'unknown error'}).` : null,
    problems: ticketsQ.data?.problems ?? [],
    shown: showComets,
    picked: picked ? (cometSet?.byId.get(picked) ?? null) : null,
    onPick: pickComet,
    onClear: () => setPicked(null),
  };

  const goHome = useCallback(() => {
    setSelected(null);
    controls.current?.home();
  }, [setSelected]);

  // ---- guided tours --------------------------------------------------------------------------
  const tours = useMemo(() => data?.tours ?? [], [data]);
  const tourDef = tour && tour.mode === mode ? (tours.find((t) => t.id === tour.id) ?? null) : null;
  const stop = tourDef ? (tourDef.stops[tour!.i] ?? null) : null;
  const stopFocus = model && stop ? tourStopFocus(model.index, stop) : null;
  const stopEdgeData = data && stop ? tourStopEdge(data, stop) : null;
  const sceneTour = useMemo<SceneTour | null>(() => {
    if (!model || !stop) return null;
    const e = stopEdgeData ? model.edges.find((x) => x.data === stopEdgeData) : null;
    // A line between two different stars is framed end to end; a line inside one star is seen by
    // flying into it, where both ends show.
    const frame: [string, string] | null = e && e.from !== e.to && model.nodes.has(e.from) && model.nodes.has(e.to) ? [e.from, e.to] : null;
    return { edgeKey: e?.key ?? null, frame };
  }, [model, stop, stopEdgeData]);
  // Each stop selects its node, so the inspector, the crumbs and the camera follow the tour.
  useEffect(() => {
    if (!stop) return;
    setPicked(null);
    setSelectedState(stopFocus);
  }, [stop, stopFocus, tour]);
  const startTour = useCallback(
    (id: string) => {
      // A tour and the ticket overlay never run together.
      setOverlayId(null);
      setPicked(null);
      setTour({ mode, id, i: 0 });
    },
    [mode],
  );
  const exitTour = useCallback(() => {
    setTour(null);
    goHome();
  }, [goHome]);
  const stepTour = useCallback(
    (d: number) => {
      if (!tourDef || !tour) return;
      const i = tour.i + d;
      if (i < 0) return;
      if (i >= tourDef.stops.length) exitTour();
      else setTour({ ...tour, i });
    },
    [tour, tourDef, exitTour],
  );

  // ---- ticket overlay (System map) ---------------------------------------------------------
  // GET /api/galaxy/ticket/:id is not in `routes` yet, so the path is written out here.
  const overlayQ = useQuery({
    queryKey: ['galaxy', 'ticket', overlayId],
    queryFn: () => api.get<TicketOverlay>(`/api/galaxy/ticket/${encodeURIComponent(overlayId!)}`),
    enabled: !!overlayId && mode === 'system',
    staleTime: 60_000,
    retry: false,
  });
  const overlayData = overlayId && overlayQ.data?.ticketId === overlayId ? overlayQ.data : null;
  const ovState = useMemo(() => (model && mode === 'system' && overlayData ? overlayState(model.index, overlayData) : null), [model, mode, overlayData]);
  const pickOverlay = useCallback((id: string) => {
    setTour(null);
    setOverlayId(id);
  }, []);
  const clearOverlay = useCallback(() => setOverlayId(null), []);
  // When a ticket's files arrive, fly to the system it touches most.
  const flownFor = useRef<string | null>(null);
  useEffect(() => {
    if (!overlayId) flownFor.current = null;
    if (!model || !overlayData || flownFor.current === overlayData.ticketId) return;
    flownFor.current = overlayData.ticketId;
    const home = overlayHome(model.index, overlayData);
    if (home) setSelected(home);
  }, [model, overlayData, overlayId, setSelected]);
  const overlayErr = overlayQ.error;
  const overlayView: OverlayView | null =
    overlayId && mode === 'system'
      ? {
          id: overlayId,
          data: overlayData,
          state: ovState,
          error: overlayErr
            ? overlayErr instanceof ApiError && overlayErr.status === 404
              ? `${overlayId} has no agent-tech-spec.md the overlay can read.`
              : `The overlay could not be loaded (${overlayErr instanceof Error ? overlayErr.message : 'unknown error'}).`
            : null,
          retry: () => void overlayQ.refetch(),
          clear: clearOverlay,
        }
      : null;

  // Keys: Esc leaves a tour, then clears a picked comet, then goes up one level (file or step →
  // domain or part → system or star → overview), and on the overview clears the ticket overlay.
  // ← and → step through a tour.
  const keyState = useRef({ picked, tour: !!tourDef, overlay: !!overlayId, selected, exitTour, stepTour, clearOverlay });
  keyState.current = { picked, tour: !!tourDef, overlay: !!overlayId, selected, exitTour, stepTour, clearOverlay };
  useEffect(() => {
    if (!model) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key !== 'Escape' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      // An open popover (Tours, Ticket overlay) or dialog takes the key for itself.
      if (e.defaultPrevented || document.querySelector('[data-radix-popper-content-wrapper], [role="dialog"]')) return;
      const s = keyState.current;
      if (e.key !== 'Escape') {
        if (!s.tour) return;
        e.preventDefault();
        s.stepTour(e.key === 'ArrowRight' ? 1 : -1);
        return;
      }
      if (s.tour) s.exitTour();
      else if (s.picked) setPicked(null);
      else if (s.selected) setSelected((cur) => parentOf(model.index, cur));
      else if (s.overlay) s.clearOverlay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [model, setSelected]);

  const health = useMemo(() => (data ? (mode === 'workflow' ? workflowHealthOf(data as WorkflowData) : healthOf(data)) : null), [data, mode]);
  const trail = model ? crumbs(model.index, selected) : [];
  const wf = mode === 'workflow';
  const touring = !!tourDef && !!stop;

  // The bottom row holds the legend, the layer switch, health and zoom. When the stage is too
  // narrow for all of them in one row, the legend moves up a row so nothing overlaps.
  const sizer = useRef<HTMLDivElement>(null);
  const [stageW, setStageW] = useState(1600);
  useEffect(() => {
    const el = sizer.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setStageW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // During a tour the layer switch hides, so the legend keeps the bottom row and the card sits above it.
  const stackLegend = wf && !touring && stageW - INSPECTOR_INSET < 1000;
  // The tour card sits bottom centre; on a narrow stage it rises above the legend and health row.
  const liftCard = stageW - INSPECTOR_INSET < 1240;
  const goHomeUser = () => {
    setTour(null);
    goHome();
  };

  return (
    <div className="flex min-h-0 flex-1">
      <Pane className="relative min-h-0 flex-1 overflow-hidden">
        <div ref={sizer} className="pointer-events-none absolute inset-0" aria-hidden />
        {model && (
          <Suspense fallback={null}>
            {/* A fresh scene per map, so each arrives from its own home view. */}
            <Scene
              key={mode}
              model={model}
              palette={palette}
              selected={selected}
              onSelect={userSelect}
              rightInset={INSPECTOR_INSET}
              controls={controls}
              layer={layer}
              comets={cometSet}
              showComets={showComets}
              pickedComet={picked}
              onPickComet={pickComet}
              tour={touring ? sceneTour : null}
              overlay={ovState}
            />
          </Suspense>
        )}
        <div className="absolute left-3.5 top-3.5 z-10 flex min-w-0 items-center gap-2" style={{ maxWidth: `calc(100% - ${INSPECTOR_INSET}px - 410px)` }}>
          <ModeSwitch mode={mode} onMode={setMode} />
          {model && (
            <nav className={cn(glassPill, 'min-w-0 overflow-hidden')} aria-label="Galaxy level">
              <button className="shrink-0 opacity-75 hover:opacity-100" onClick={goHomeUser}>
                Overview
              </button>
              {trail.map((id, i) => {
                const last = i === trail.length - 1;
                const name = model.index.nodes.get(id)?.name ?? id;
                return (
                  <Fragment key={id}>
                    <ChevronRight className="-mx-1 h-3 w-3 shrink-0 opacity-50" />
                    {last ? (
                      <b className="min-w-[3rem] truncate font-semibold text-fg">{name}</b>
                    ) : (
                      <button className="min-w-[1.5rem] max-w-[8rem] shrink-[3] truncate opacity-75 hover:opacity-100" title={name} onClick={() => userSelect(id)}>
                        {name}
                      </button>
                    )}
                  </Fragment>
                );
              })}
            </nav>
          )}
        </div>
        {model && health && (
          <>
            <div className="absolute top-3.5 z-10 flex items-center gap-2" style={{ right: INSPECTOR_INSET + 4 }}>
              <JumpTo model={model} onGo={userSelect} comets={wf ? cometSet : null} onComet={wf ? pickComet : undefined} />
              <ToursButton tours={tours} active={touring ? tour!.id : null} onStart={startTour} />
              {/* The ticket overlay belongs to the System map; the Workflow map has the ticket comets. */}
              {wf ? (
                <CometsToggle on={showComets} count={cometSet ? cometSet.live : null} onToggle={toggleComets} />
              ) : (
                <OverlayButton active={overlayId} loading={!!overlayId && overlayQ.isFetching && !overlayData} onPick={pickOverlay} onClear={clearOverlay} />
              )}
            </div>
            <div className={cn('absolute left-3.5 z-10 flex items-center gap-2', stackLegend ? 'bottom-[56px]' : 'bottom-3.5')}>
              <Legend mode={mode} layer={layer} comets={wf && showComets && !selected && !touring && !!cometSet?.list.length} overlay={!wf && !!ovState} />
            </div>
            {touring && tourDef && (
              <div
                className="absolute z-20 -translate-x-1/2"
                style={{ left: `calc((100% - ${INSPECTOR_INSET}px) / 2)`, bottom: liftCard ? 56 : 14 }}
              >
                <TourCard
                  key={tourDef.id}
                  tour={tourDef}
                  index={tour!.i}
                  workspaceRoot={data?.workspaceRoot}
                  onBack={() => stepTour(-1)}
                  onNext={() => stepTour(1)}
                  onExit={exitTour}
                />
              </div>
            )}
            {wf && !touring && (
              <div
                className={cn('absolute bottom-3.5 z-10 flex items-center gap-2', !stackLegend && '-translate-x-1/2')}
                style={{ left: stackLegend ? 14 : `calc((100% - ${INSPECTOR_INSET}px) / 2)` }}
              >
                <LayerSwitch layer={layer} onLayer={setLayer} />
              </div>
            )}
            <div className="absolute bottom-3.5 z-10 flex items-center gap-2" style={{ right: INSPECTOR_INSET + 4 }}>
              <HealthChip health={health} onClick={() => userSelect(null)} />
              <ZoomButtons onZoom={(f) => controls.current?.zoom(f)} onHome={goHomeUser} />
            </div>
            {wf ? (
              <WorkflowInspector model={model} health={health} selected={selected} onSelect={userSelect} comets={cometsView} onTour={startTour} />
            ) : (
              <Inspector model={model} health={health} selected={selected} onSelect={userSelect} onTour={startTour} overlay={overlayView} />
            )}
          </>
        )}
        {state.status === 'loading' && <div className="flex h-full items-center justify-center text-sm text-muted">Loading the {wf ? 'workflow' : 'galaxy'} map...</div>}
        {state.status === 'empty' && (
          <div className="flex h-full">
            <Message title="Nothing to show" text={state.message} onRetry={() => load(mode)} />
          </div>
        )}
        {state.status === 'error' && (
          <div className="flex h-full">
            <Message title="Could not load the galaxy" text={state.message} onRetry={() => load(mode)} />
          </div>
        )}
      </Pane>
    </div>
  );
}
