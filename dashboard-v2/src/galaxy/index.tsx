import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Card, CardHeader, Inset, PageHeader, Pane } from '@/components/shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { api, ApiError, routes } from '@/lib/api';
import { useAppearance } from '@/lib/appearance';
import { readPalette } from './Scene';
import type { GalaxyData, Selection } from './types';

const Scene = lazy(() => import('./Scene'));

type State = { status: 'loading' } | { status: 'ready'; data: GalaxyData } | { status: 'empty'; message: string } | { status: 'error'; message: string };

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

function Details({ data, selection }: { data: GalaxyData; selection: Selection }) {
  const nameOf = useMemo(() => new Map(data.systems.map((s) => [s.id, s.name])), [data.systems]);
  if (!selection) {
    return (
      <p className="text-sm text-muted">
        Click a system or a domain in the map. Drag to orbit, scroll to zoom, right-drag to pan.
      </p>
    );
  }
  if (selection.type === 'domain') {
    const d = data.domains.find((x) => x.id === selection.id);
    if (!d) return null;
    const files = d.files.map((id) => data.files?.[id]).filter((f): f is NonNullable<typeof f> => !!f);
    return (
      <div className="space-y-3">
        <div>
          <div className="text-[15px] font-semibold">{d.name}</div>
          <div className="text-xs text-faint">Domain of {nameOf.get(d.system) ?? d.system}</div>
        </div>
        {d.about && <p className="text-sm text-muted">{d.about}</p>}
        <div className="text-xs text-faint">{files.length} files</div>
        <div className="max-h-64 space-y-1 overflow-auto">
          {files.slice(0, 80).map((f) => (
            <Inset key={f.path} className="px-2 py-1 font-mono text-[11px]">
              {f.path}
            </Inset>
          ))}
          {files.length > 80 && <div className="text-xs text-faint">and {files.length - 80} more</div>}
        </div>
      </div>
    );
  }
  const s = data.systems.find((x) => x.id === selection.id);
  if (!s) return null;
  const edges = data.edges.filter((e) => e.from === s.id || e.to === s.id);
  const domains = data.domains.filter((d) => d.system === s.id);
  return (
    <div className="space-y-3">
      <div>
        <div className="text-[15px] font-semibold">{s.name}</div>
        <Badge variant={s.kind === 'repo' ? 'accent' : s.kind === 'client' ? 'blue' : 'violet'}>{s.kind}</Badge>
      </div>
      {s.about && <p className="text-sm text-muted">{s.about}</p>}
      {domains.length > 0 && <div className="text-xs text-faint">{domains.length} domains</div>}
      <div className="space-y-1.5">
        {edges.map((e, i) => {
          const out = e.from === s.id;
          return (
            <Inset key={i} className="text-xs">
              <div className="font-medium">
                {out ? '→' : '←'} {nameOf.get(out ? e.to : e.from) ?? (out ? e.to : e.from)}
                {e.stale && <span className="ml-2 text-amber">stale</span>}
                {e.verified === false && <span className="ml-2 text-faint">unverified</span>}
              </div>
              <div className="mt-0.5 text-muted">{e.label}</div>
              {e.cite?.path && (
                <div className="mt-0.5 font-mono text-[10px] text-faint">
                  {e.cite.repo}/{e.cite.path}
                  {e.cite.lines ? `:${e.cite.lines}` : ''}
                </div>
              )}
            </Inset>
          );
        })}
      </div>
    </div>
  );
}

export default function GalaxyView() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [selection, setSelection] = useState<Selection>(null);
  const [showFiles, setShowFiles] = useState(true);
  const { theme } = useAppearance();

  const load = useCallback(() => {
    setState({ status: 'loading' });
    let live = true;
    api
      .get<GalaxyData>(routes.galaxy)
      .then((data) => {
        if (!live) return;
        setState(data.systems?.length ? { status: 'ready', data } : { status: 'empty', message: 'The galaxy map has no systems yet.' });
      })
      .catch((err: unknown) => {
        if (!live) return;
        if (err instanceof ApiError && err.status === 404) {
          setState({ status: 'empty', message: 'The galaxy map has not been built yet. Run `npm run galaxy` in the workspace, then reload.' });
        } else {
          const body = err instanceof ApiError ? (err.body as { error?: string } | undefined) : undefined;
          setState({ status: 'error', message: body?.error ?? (err instanceof Error ? err.message : 'The galaxy map could not be loaded.') });
        }
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => load(), [load]);

  // Tokens change with the theme, so read them again then.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const palette = useMemo(() => readPalette(), [theme]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <PageHeader
        title="Galaxy"
        description={state.status === 'ready' ? `${state.data.systems.length} systems, ${state.data.domains.length} domains, ${Object.keys(state.data.files ?? {}).length} files` : 'How the Brompton systems connect'}
        actions={
          <label className="flex items-center gap-2 text-xs text-muted">
            Files
            <Switch checked={showFiles} onCheckedChange={setShowFiles} />
          </label>
        }
      />
      <div className="flex min-h-0 flex-1 gap-3">
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-[14px]">
          {state.status === 'ready' && (
            <Suspense fallback={null}>
              <Scene data={state.data} palette={palette} selection={selection} showFiles={showFiles} onSelect={setSelection} />
            </Suspense>
          )}
          {state.status === 'loading' && <div className="flex h-full items-center justify-center text-sm text-muted">Loading the galaxy map...</div>}
          {state.status === 'empty' && (
            <div className="flex h-full">
              <Message title="Nothing to show" text={state.message} onRetry={load} />
            </div>
          )}
          {state.status === 'error' && (
            <div className="flex h-full">
              <Message title="Could not load the galaxy" text={state.message} onRetry={load} />
            </div>
          )}
        </div>
        <Pane className="hidden w-[340px] shrink-0 p-4 md:block">
          <CardHeader title="Details" />
          {state.status === 'ready' ? <Details data={state.data} selection={selection} /> : <p className="text-sm text-muted">No map loaded.</p>}
          {state.status === 'ready' && state.data.warnings && state.data.warnings.length > 0 && (
            <p className="mt-4 text-xs text-faint">{state.data.warnings.length} build warnings in galaxy.json</p>
          )}
        </Pane>
      </div>
    </div>
  );
}
