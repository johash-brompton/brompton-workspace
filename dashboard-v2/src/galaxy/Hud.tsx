// Floating glass chrome inside the Galaxy stage: mode switch, Jump-to search, Tours and Ticket
// overlay pickers, the legend, the health chip and the zoom buttons. Positions follow the approved
// mockup's `.hud` corners; surfaces are `.glass-popover` so both themes and the glass slider reach them.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Home, Minus, Plus, Search } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { api, routes } from '@/lib/api';
import { cn } from '@/lib/utils';
import { KIND_LABEL, WORKFLOW_LAYERS, plural, searchNodes, workflowEdgeKind, type Health, type WorkflowLayer } from './model';
import { SCENE, type SceneModel } from './scene-model';
import type { GalaxyMode, GalaxyTour, OverlayTicketSummary } from './types';
import { cometFlag, searchComets, type CometSet } from './comets';

/** Text tones over the glass. Muted tokens are too faint on the light popover over the dark sky. */
export const SOFT = 'text-fg opacity-75';
export const FAINT = 'text-fg opacity-60';

export const glassPill = 'glass-popover inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-full px-3 text-[12.5px] text-fg';

/** A node's colour for a dot, from the scene graph. */
export function nodeColor(model: SceneModel, id: string): string {
  const c = model.nodes.get(id)?.color;
  return c ? `#${c.getHexString()}` : 'var(--grey)';
}

export function Dot({ color }: { color: string }) {
  return <span className="status-dot !h-[7px] !w-[7px] ring-[.5px] ring-line-strong" style={{ ['--c' as string]: color }} />;
}

// ---------------------------------------------------------------------------------------------
// Top left: System | Workflow
// ---------------------------------------------------------------------------------------------

/** A glass segmented control, as the mode and layer switches use. */
function Segmented<T extends string>({ value, items, onChange, label }: { value: T; items: { id: T; label: string; title?: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="glass-popover inline-flex h-8 items-center rounded-[10px] p-0.5">
      {items.map((it) => (
        <button
          key={it.id}
          role="radio"
          aria-checked={value === it.id}
          title={it.title}
          onClick={() => onChange(it.id)}
          className={cn(
            'h-7 rounded-[8px] px-3.5 text-[12.5px] font-medium transition-colors',
            value === it.id ? 'bg-seg-on text-fg shadow-[0_1px_3px_rgba(0,0,0,.3)]' : 'text-fg opacity-75 hover:opacity-100',
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function ModeSwitch({ mode, onMode }: { mode: GalaxyMode; onMode: (m: GalaxyMode) => void }) {
  return (
    <Segmented
      label="Map"
      value={mode}
      onChange={onMode}
      items={[
        { id: 'system', label: 'System', title: 'The platform: repositories, domains, files and the data flows between them' },
        { id: 'workflow', label: 'Workflow', title: 'How a ticket moves through the skills, subagents, artifacts and guardrails' },
      ]}
    />
  );
}

/** Bottom centre on the Workflow map: Journey | Data | Safety. */
export function LayerSwitch({ layer, onLayer }: { layer: WorkflowLayer; onLayer: (l: WorkflowLayer) => void }) {
  const TITLES: Record<WorkflowLayer, string> = {
    journey: 'The road, the hand-offs between stages, and what starts a run',
    data: 'What each stage reads, writes and delegates',
    safety: 'What agents may not do, and what you do instead',
  };
  return <Segmented label="Lines shown" value={layer} onChange={onLayer} items={WORKFLOW_LAYERS.map((l) => ({ ...l, title: TITLES[l.id] }))} />;
}

// ---------------------------------------------------------------------------------------------
// Top right: Jump to, Tours, Ticket overlay
// ---------------------------------------------------------------------------------------------

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

export function JumpTo({ model, onGo, comets, onComet }: { model: SceneModel; onGo: (id: string) => void; comets?: CometSet | null; onComet?: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  // Tickets first (by id or title), then the map's own stars, parts and steps.
  const cometHits = useMemo(() => (onComet ? searchComets(comets ?? null, q) : []), [comets, onComet, q]);
  const nodeHits = useMemo(() => searchNodes(model.index, q), [model, q]);
  const total = cometHits.length + nodeHits.length;

  // "/" focuses the search. The toolbar search uses Ctrl K, so the two do not clash.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => setActive(0), [q]);

  const pick = (i: number) => {
    if (i < cometHits.length) {
      onComet?.(cometHits[i].id);
      setQ('');
      setOpen(false);
      input.current?.blur();
    } else if (nodeHits[i - cometHits.length]) go(nodeHits[i - cometHits.length].id);
  };
  const go = (id: string) => {
    onGo(id);
    setQ('');
    setOpen(false);
    input.current?.blur();
  };

  return (
    <div className="relative">
      <label className={cn(glassPill, 'w-[230px] cursor-text max-[1600px]:w-[190px] max-[1180px]:w-[160px]')}>
        <Search className="h-3.5 w-3.5 shrink-0 opacity-60" />
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(total - 1, a + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === 'Enter' && active < total) {
              pick(active);
            } else if (e.key === 'Escape') {
              setQ('');
              setOpen(false);
              input.current?.blur();
            }
          }}
          placeholder="Jump to…"
          aria-label={model.mode === 'workflow' ? 'Jump to a ticket, stage, station, part or step' : 'Jump to a system, domain or file'}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[12.5px] text-fg outline-none placeholder:text-fg placeholder:opacity-55"
        />
        <kbd className="rounded border border-line-strong px-1 font-mono text-[10.5px] opacity-60">/</kbd>
      </label>
      {open && q.trim() && (
        <div className="glass-popover absolute right-0 top-10 z-20 w-[300px] rounded-[14px] p-1.5 text-fg" role="listbox">
          {cometHits.map((c, i) => {
            const f = cometFlag(c);
            return (
              <button
                key={`c:${c.id}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(i)}
                className={cn('flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-1.5 text-left text-[12.5px]', i === active && 'bg-fill')}
              >
                <Dot color={c.css} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-[12px]">{c.id}</span>
                  {c.ticket.title && <span className={cn('block truncate text-[11px]', FAINT)}>{c.ticket.title}</span>}
                </span>
                <small className={cn('shrink-0 text-[11px]', f.tone === 'amber' ? 'text-amber' : f.tone === 'violet' ? 'text-violet' : FAINT)}>Ticket</small>
              </button>
            );
          })}
          {total ? (
            nodeHits.map((n, j) => {
              const i = j + cometHits.length;
              return (
              <button
                key={n.id}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(i)}
                className={cn('flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-1.5 text-left text-[12.5px]', i === active && 'bg-fill')}
              >
                <Dot color={nodeColor(model, n.id)} />
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate', n.level === 2 && 'font-mono text-[12px]')}>{n.name}</span>
                  {n.level > 0 && <span className={cn('block truncate text-[11px]', FAINT)}>{n.file?.path ?? model.index.nodes.get(n.systemId)?.name}</span>}
                </span>
                <small className={cn('shrink-0 text-[11px]', FAINT)}>{KIND_LABEL[n.kind] ?? n.kind}</small>
              </button>
              );
            })
          ) : (
            <div className={cn('px-2.5 py-2 text-[12px]', SOFT)}>Nothing matches “{q.trim()}”.</div>
          )}
        </div>
      )}
    </div>
  );
}

function PopHead({ children }: { children: ReactNode }) {
  return <h6 className={cn('mx-2.5 mb-1 mt-1.5 text-[10.5px] font-semibold uppercase tracking-[.06em]', FAINT)}>{children}</h6>;
}

export function ToursButton({ tours, active, onStart }: { tours: GalaxyTour[]; active: string | null; onStart: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(glassPill, 'hover:[&>span]:opacity-100', active && 'ring-1 ring-inset ring-line-strong')}>
        <span className="opacity-85">Tours</span>
        {tours.length > 0 && <span className={FAINT}>{tours.length}</span>}
      </PopoverTrigger>
      <PopoverContent className="w-[300px] rounded-[14px] p-1.5">
        <PopHead>Guided tours</PopHead>
        {tours.length ? (
          tours.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setOpen(false);
                onStart(t.id);
              }}
              className={cn('flex w-full items-start gap-2.5 rounded-[9px] px-2.5 py-1.5 text-left text-[12.5px] hover:bg-fill', t.id === active && 'bg-fill')}
            >
              <span className="mt-px opacity-70" aria-hidden>
                ▶
              </span>
              <span className="min-w-0 flex-1">
                <span className="block">{t.title}</span>
                {t.summary && <span className={cn('line-clamp-2 text-[11.5px]', SOFT)}>{t.summary}</span>}
              </span>
              <small className={cn('shrink-0 text-[11px]', FAINT)}>{plural(t.stops.length, 'stop')}</small>
            </button>
          ))
        ) : (
          <p className={cn('px-2.5 py-2 text-[12px]', SOFT)}>No tours yet. Add one under .wiki/tours/.</p>
        )}
        {tours.length > 0 && <p className={cn('mx-2.5 mb-1 mt-1 border-t border-line pt-2 text-[11px]', FAINT)}>← and → step through a tour, Esc leaves it.</p>}
      </PopoverContent>
    </Popover>
  );
}

/** Top right on the Workflow map: shows or hides the ticket comets. */
export function CometsToggle({ on, count, onToggle }: { on: boolean; count: number | null; onToggle: () => void }) {
  return (
    <button
      className={cn(glassPill, on ? 'ring-1 ring-inset ring-line-strong' : 'opacity-80')}
      aria-pressed={on}
      onClick={onToggle}
      title={on ? 'Hide the ticket comets' : 'Show each ticket as a comet at its stage'}
    >
      <Dot color={on ? 'var(--amber)' : 'var(--grey)'} />
      <span className={on ? undefined : 'opacity-85'}>Tickets</span>
      {count != null && <span className={FAINT}>{count}</span>}
    </button>
  );
}

/** Top right on the System map: picks a ticket whose agent-tech-spec.md files light up the map. */
export function OverlayButton({ active, loading, onPick, onClear }: { active: string | null; loading: boolean; onPick: (id: string) => void; onClear: () => void }) {
  const [open, setOpen] = useState(false);
  const q = useQuery({
    queryKey: ['galaxy', 'overlay-tickets'],
    queryFn: () => api.get<{ tickets: OverlayTicketSummary[] }>(routes.galaxyTickets),
    enabled: open,
    staleTime: 60_000,
  });
  const tickets = q.data?.tickets ?? [];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(glassPill, active && 'ring-1 ring-inset ring-line-strong')} title={active ? `Showing ${active}'s files. Click to pick another ticket or clear it.` : undefined}>
        {active ? (
          <span>
            <b className="font-semibold">{active}</b> <span className="opacity-85">{loading ? 'loading…' : 'overlay'}</span>
          </span>
        ) : (
          <span className="opacity-85">Ticket overlay</span>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-[320px] rounded-[14px] p-1.5">
        <PopHead>Tickets with a tech spec</PopHead>
        <div className="max-h-[320px] overflow-auto">
          {q.isLoading && <p className={cn('px-2.5 py-2 text-[12px]', SOFT)}>Loading tickets…</p>}
          {q.isError && <p className="px-2.5 py-2 text-[12px] text-red">The ticket list could not be loaded.</p>}
          {q.isSuccess && !tickets.length && <p className={cn('px-2.5 py-2 text-[12px]', SOFT)}>No ticket has an agent-tech-spec.md yet.</p>}
          {tickets.map((t) => (
            <button
              key={t.ticketId}
              onClick={() => {
                setOpen(false);
                onPick(t.ticketId);
              }}
              aria-pressed={t.ticketId === active}
              className={cn('flex w-full items-start gap-2.5 rounded-[9px] px-2.5 py-1.5 text-left text-[12.5px] hover:bg-fill', t.ticketId === active && 'bg-fill')}
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t.ticketId}</span>
                {t.title && <span className={cn('block truncate text-[11.5px]', SOFT)}>{t.title}</span>}
              </span>
              <small className={cn('shrink-0 pt-px text-[10.5px]', FAINT)}>{(t.workflowStage ?? '').replace(/_/g, ' ').toLowerCase()}</small>
            </button>
          ))}
        </div>
        {active ? (
          <div className="mx-1 mb-0.5 mt-1 border-t border-line pt-1.5">
            <button
              onClick={() => {
                setOpen(false);
                onClear();
              }}
              className="w-full rounded-[9px] px-2.5 py-1.5 text-left text-[12.5px] hover:bg-fill"
            >
              Clear the {active} overlay
            </button>
          </div>
        ) : (
          tickets.length > 0 && <p className={cn('mx-2.5 mb-1 mt-1 border-t border-line pt-2 text-[11px]', FAINT)}>Pick a ticket to light up the files its spec plans to change.</p>
        )}
      </PopoverContent>
    </Popover>
  );
}

// ---------------------------------------------------------------------------------------------
// Bottom: legend, health, zoom
// ---------------------------------------------------------------------------------------------

export function Legend({ mode = 'system', layer = 'journey', comets = false, overlay = false }: { mode?: GalaxyMode; layer?: WorkflowLayer; comets?: boolean; overlay?: boolean }) {
  const line = (color: string, dashed?: boolean) => <i className="inline-block w-4" style={{ borderTop: `1.5px ${dashed ? 'dashed' : 'solid'} ${color}` }} />;
  const ring = (color: string, dashed?: boolean) => (
    <i className="inline-block h-[9px] w-[9px] rounded-full" style={{ border: `1.5px ${dashed ? 'dashed' : 'solid'} ${color}` }} />
  );
  // Workflow swatches are the scene's own line colours, pulled a little toward the text token so
  // the pale ones still read on the light glass.
  const ink = (c: string) => `color-mix(in srgb, ${c} 72%, var(--text))`;
  const kind = (k: string): [string, ReactNode] => {
    const w = workflowEdgeKind(k)!;
    return [w.short, line(ink(w.color))];
  };
  const items: [string, ReactNode][] =
    mode === 'workflow'
      ? layer === 'journey'
        ? [
            ['Road', line('var(--text)')],
            kind('handoff'),
            kind('runs'),
            ['Ship mode', ring(ink(SCENE.gold), true)],
            ...(comets ? ([['Waiting on PO', ring(ink(SCENE.cometPo))], ['Folder ahead', ring(ink(SCENE.cometAhead), true)]] as [string, ReactNode][]) : []),
          ]
        : layer === 'data'
          ? [kind('reads'), kind('writes'), kind('delegates'), kind('uses')]
          : [kind('blocked'), kind('you'), ['Fence', ring(ink(SCENE.fence), true)]]
      : overlay
        ? [
            ['Modify', <i key="m" className="inline-block h-[9px] w-[9px] rounded-full bg-fg shadow-[0_0_6px_var(--text)]" />],
            ['New file', ring('var(--text)', true)],
            ['Leave unchanged', ring('var(--text)')],
            ['Stale', ring('var(--amber)', true)],
          ]
        : [
          ['Data flow', line('var(--blue)')],
          ['Unverified', line('var(--grey)', true)],
          ['Stale cite', line('var(--amber)')],
          ['Selected', <i key="r" className="inline-block h-[9px] w-[9px] rounded-full border-[1.5px] border-current" />],
        ];
  return (
    <div className="glass-popover flex h-8 items-center gap-3.5 rounded-xl px-3 text-[11.5px] text-fg" aria-label="Legend">
      {items.map(([label, mark]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          {mark}
          <span className="opacity-80">{label}</span>
        </span>
      ))}
    </div>
  );
}

export function HealthChip({ health, onClick }: { health: Health; onClick: () => void }) {
  const tip = (
    health.mode === 'workflow'
      ? [
          `${plural(health.errors ?? 0, 'build problem')}: npm test fails until they are fixed.`,
          `${plural(health.staleCites, 'stale cite')}: the cited text is gone from the working tree.`,
          `${plural(health.warnings ?? 0, 'build warning')}.`,
          'Click for the overview health section.',
        ]
      : [
          `${plural(health.verified, 'verified flow')}, ${health.unverified} unverified (dashed: the sender or the call was assumed, not read).`,
          `${plural(health.staleCites, 'stale cite')}: a cited file changed on origin/dev since it was checked.`,
          `${plural(health.staleGraphs, 'graph')} out of date.`,
          'Click for the overview health section.',
        ]
  ).join('\n');
  return (
    <button className={glassPill} onClick={onClick} title={tip} aria-label={`Map health: ${health.text}`}>
      <Dot color={health.warn ? 'var(--amber)' : 'var(--green)'} />
      <span className="opacity-85">{health.text}</span>
    </button>
  );
}

export function ZoomButtons({ onZoom, onHome }: { onZoom: (f: number) => void; onHome: () => void }) {
  const icon = 'glass-popover grid h-8 w-8 place-items-center rounded-full text-fg [&>svg]:opacity-75 hover:[&>svg]:opacity-100';
  return (
    <>
      <button className={icon} onClick={() => onZoom(0.72)} title="Zoom in" aria-label="Zoom in">
        <Plus className="h-4 w-4" />
      </button>
      <button className={icon} onClick={() => onZoom(1.38)} title="Zoom out" aria-label="Zoom out">
        <Minus className="h-4 w-4" />
      </button>
      <button className={icon} onClick={onHome} title="Back to the overview (Esc)" aria-label="Back to the overview">
        <Home className="h-4 w-4" />
      </button>
    </>
  );
}
