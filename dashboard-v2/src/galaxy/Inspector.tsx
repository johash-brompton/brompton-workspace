// The floating inspector on the right of the Galaxy stage (the mockup's `.insp`, 352px). It shows
// the overview, a system, a domain or a file, every value read from GET /api/galaxy.

import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Dot, FAINT, SOFT, nodeColor } from './Hud';
import {
  KIND_LABEL,
  citeLine,
  editorUrl,
  fileName,
  flowText,
  formatCite,
  graphStaleReason,
  edgeStaleReason,
  plural,
  staleReasons,
  type Health,
  OVERLAY_TITLE,
  type IndexedNode,
  type OverlayState,
  type StaleReason,
} from './model';
import type { SceneModel } from './scene-model';
import type { GalaxyEdge, GalaxyTour, TicketOverlay } from './types';
import { OverlayLoading, OverlayPanel } from './OverlayPanel';

export const INSPECTOR_WIDTH = 352;
/** Width plus the 10px gap on each side, which the camera and the right-hand HUD keep clear of. */
export const INSPECTOR_INSET = INSPECTOR_WIDTH + 20;

/** The ticket overlay as the inspector needs it: the id, and the loaded response or its error. */
export interface OverlayView {
  id: string;
  data: TicketOverlay | null;
  state: OverlayState | null;
  error: string | null;
  retry: () => void;
  clear: () => void;
}

interface Props {
  model: SceneModel;
  health: Health;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onTour: (id: string) => void;
  overlay: OverlayView | null;
}

const short = (sha: string | undefined) => String(sha || '').slice(0, 8);

// ---- small building blocks -------------------------------------------------------------------

export function Eyebrow({ children }: { children: ReactNode }) {
  return <div className={cn('text-[10.5px] font-semibold uppercase tracking-[.07em]', FAINT)}>{children}</div>;
}

export function Title({ children }: { children: ReactNode }) {
  return <h2 className="mb-1.5 mt-1 break-words text-[22px] font-[650] leading-[1.15] tracking-[-.022em] text-fg">{children}</h2>;
}

export function About({ children }: { children: ReactNode }) {
  return <p className={cn('mb-3 mt-2.5 text-[13px] leading-[1.45]', SOFT)}>{children}</p>;
}

export function H5({ children, count, innerRef }: { children: ReactNode; count?: number; innerRef?: RefObject<HTMLHeadingElement> }) {
  return (
    <h5 ref={innerRef} className={cn('mb-[7px] mt-4 flex justify-between text-[10.5px] font-semibold uppercase tracking-[.07em]', FAINT)}>
      <span>{children}</span>
      {count != null && <span>{count}</span>}
    </h5>
  );
}

export function Tiles({ items }: { items: [number | string, string][] }) {
  return (
    <div className="mb-0.5 mt-3 grid grid-cols-3 gap-2">
      {items.map(([v, label]) => (
        <div key={label} className="rounded-xl bg-fill px-[11px] py-[9px]">
          <b className="block text-[19px] font-semibold tabular-nums tracking-[-.02em] text-fg">{v}</b>
          <span className={cn('text-[11px]', FAINT)}>{label}</span>
        </div>
      ))}
    </div>
  );
}

export const TONE: Record<string, string> = {
  accent: 'bg-[color-mix(in_srgb,var(--accent-text)_16%,transparent)] text-accent-text',
  violet: 'bg-[color-mix(in_srgb,var(--violet)_16%,transparent)] text-violet',
  blue: 'bg-[color-mix(in_srgb,var(--blue)_16%,transparent)] text-blue',
  amber: 'bg-[color-mix(in_srgb,var(--amber)_16%,transparent)] text-amber',
  green: 'bg-[color-mix(in_srgb,var(--green)_16%,transparent)] text-green',
  red: 'bg-[color-mix(in_srgb,var(--red)_16%,transparent)] text-red',
  plain: 'bg-fill text-fg',
};
const KIND_TONE: Record<string, string> = { repo: 'accent', external: 'violet', client: 'blue', domain: 'plain', file: 'plain' };

export function Tag({ tone = 'plain', children }: { tone?: string; children: ReactNode }) {
  return <span className={cn('inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold', TONE[tone])}>{children}</span>;
}

/** One row: a button when it goes somewhere, a plain block otherwise. */
export function Row({ onClick, href, title, children, className }: { onClick?: () => void; href?: string | null; title?: string; children: ReactNode; className?: string }) {
  const cls = cn('mb-1.5 block w-full rounded-[11px] bg-fill px-[11px] py-2 text-left text-[12.5px] text-fg transition-colors', (onClick || href) && 'hover:bg-fill-strong', className);
  if (href) {
    return (
      <a href={href} title={title} className={cls}>
        {children}
      </a>
    );
  }
  if (onClick) {
    return (
      <button onClick={onClick} title={title} className={cls}>
        {children}
      </button>
    );
  }
  return (
    <div title={title} className={cls}>
      {children}
    </div>
  );
}

export function RowHead({ children, em, emClass }: { children: ReactNode; em?: ReactNode; emClass?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-[7px] font-medium">
      {children}
      {em != null && <em className={cn('ml-auto shrink-0 pl-2 text-[10.5px] font-semibold not-italic', emClass ?? FAINT)}>{em}</em>}
    </div>
  );
}

export const Cite = ({ children }: { children: ReactNode }) => <div className={cn('mt-[3px] truncate font-mono text-[10.5px]', FAINT)}>{children}</div>;

function Reasons({ reasons, fresh }: { reasons: StaleReason[]; fresh: string }) {
  if (!reasons.length) {
    return (
      <Row>
        <RowHead>
          <Dot color="var(--green)" />
          Fresh
        </RowHead>
        <div className={cn('mt-0.5 text-[12px]', SOFT)}>{fresh}</div>
      </Row>
    );
  }
  return (
    <>
      {reasons.map((r, i) => (
        <Row key={i}>
          <RowHead>
            <Dot color="var(--amber)" />
            <span className="text-amber">{r.kind === 'graph' ? 'Graph behind' : 'Stale cite'}</span>
          </RowHead>
          <div className={cn('mt-0.5 text-[12px]', SOFT)}>{r.text}</div>
          <div className={cn('mt-1 text-[11.5px]', FAINT)}>{r.next}</div>
        </Row>
      ))}
    </>
  );
}

// ---- data flows ----------------------------------------------------------------------------

/** A flow row seen from `here` (a system or domain id): arrow, the other end, label, cite. */
function FlowRow({ model, edge, out, otherId, onSelect }: { model: SceneModel; edge: GalaxyEdge; out: boolean; otherId: string; onSelect: (id: string) => void }) {
  const ft = flowText(edge.flow, out);
  const other = model.index.nodes.get(otherId);
  const root = model.index.data.workspaceRoot;
  const cite = formatCite(edge.cite);
  const citeHref = edge.cite ? editorUrl(root, edge.cite.repo, edge.cite.path, citeLine(edge.cite.lines)) : null;
  return (
    <Row onClick={other ? () => onSelect(otherId) : undefined} title={ft.text}>
      <RowHead
        em={edge.stale ? 'Stale cite' : edge.verified === false ? 'Unverified' : undefined}
        emClass={edge.stale ? 'text-amber' : undefined}
      >
        <Dot color={nodeColor(model, otherId)} />
        <span className="shrink-0 font-mono opacity-80" aria-hidden>
          {ft.arrow}
        </span>
        <span className="truncate">{other?.name ?? otherId}</span>
      </RowHead>
      <div className={cn('mt-0.5 text-[12px]', SOFT)}>{edge.label}</div>
      <div className={cn('mt-0.5 text-[11.5px]', FAINT)}>{ft.text}</div>
      {cite && (
        <Cite>
          {citeHref ? (
            <a href={citeHref} onClick={(e) => e.stopPropagation()} className="hover:underline" title="Open the cited lines in the editor">
              {cite}
            </a>
          ) : (
            cite
          )}
        </Cite>
      )}
    </Row>
  );
}

// ---- views -------------------------------------------------------------------------------

/** The overview's tour list: each row starts its tour. */
export function TourRows({ tours, onTour, empty }: { tours: GalaxyTour[]; onTour: (id: string) => void; empty: string }) {
  if (!tours.length) return <p className={cn('text-[12px]', SOFT)}>{empty}</p>;
  return (
    <>
      {tours.map((t) => (
        <Row key={t.id} onClick={() => onTour(t.id)} title="Start this guided tour">
          <RowHead em={plural(t.stops.length, 'stop')}>
            <span className="opacity-70" aria-hidden>
              ▶
            </span>
            <span className="truncate">{t.title}</span>
          </RowHead>
          {t.summary && <div className={cn('mt-0.5 line-clamp-2 text-[12px]', SOFT)}>{t.summary}</div>}
        </Row>
      ))}
    </>
  );
}

function Overview({ model, health, onSelect, onTour }: { model: SceneModel; health: Health; onSelect: (id: string) => void; onTour: (id: string) => void }) {
  const data = model.index.data;
  const repos = data.systems.filter((s) => s.kind === 'repo');
  const clients = data.systems.filter((s) => s.kind === 'client').length;
  const externals = data.systems.filter((s) => s.kind !== 'repo' && s.kind !== 'client').length;
  const files = Object.keys(data.files ?? {}).length;
  const graphs = Object.entries(data.graphs ?? {});
  const staleEdges = data.edges.filter((e) => e.stale);
  return (
    <>
      <Eyebrow>Galaxy</Eyebrow>
      <Title>The Brompton platform</Title>
      <About>
        {repos.length === 1 ? 'One repository' : `${repos.length} repositories`}
        {clients ? `, ${clients === 1 ? 'the visitor' : `${clients} clients`}` : ''} and {plural(externals, 'external service')} they talk to, joined by{' '}
        {plural(data.edges.length, 'data flow')} each cited to a file and a commit. Click a star to fly in.
      </About>
      <Tiles items={[[data.systems.length, 'Systems'], [data.domains.length, 'Domains'], [files, 'Files']]} />

      <H5 count={repos.length}>Repositories</H5>
      {repos.map((s) => (
        <Row key={s.id} onClick={() => onSelect(s.id)}>
          <RowHead em={plural(data.domains.filter((d) => d.system === s.id).length, 'domain')}>
            <Dot color={nodeColor(model, s.id)} />
            <span className="truncate">{s.name}</span>
          </RowHead>
        </Row>
      ))}

      <H5 count={data.tours?.length ?? 0}>Guided tours</H5>
      <TourRows tours={data.tours ?? []} onTour={onTour} empty="No tours yet. Add one under .wiki/tours/." />

      <H5>Health</H5>
      <Row>
        <RowHead>
          <Dot color={health.staleCites ? 'var(--amber)' : 'var(--green)'} />
          {health.staleCites ? plural(health.staleCites, 'stale cite') : 'No stale cites'}
        </RowHead>
        <div className={cn('mt-0.5 text-[12px]', SOFT)}>Amber marks a cite behind origin/dev whose file changed since it was checked.</div>
      </Row>
      {staleEdges.map((e, i) => {
        const r = edgeStaleReason(e);
        return r ? (
          <Row key={i} onClick={() => onSelect(e.from)}>
            <div className="text-[12px] text-amber">{r.text}</div>
            <Cite>{formatCite(e.cite)}</Cite>
          </Row>
        ) : null;
      })}
      <Row>
        <RowHead>
          <Dot color={health.unverified ? 'var(--grey)' : 'var(--green)'} />
          {plural(health.unverified, 'unverified flow')}
        </RowHead>
        <div className={cn('mt-0.5 text-[12px]', SOFT)}>Dashed lines: the sender or the call was assumed, not read in code.</div>
      </Row>
      {graphs.map(([k, g]) => {
        const r = graphStaleReason(g);
        const warn = g.stale || g.fetchOld;
        return (
          <Row key={k} onClick={model.index.nodes.has(k) ? () => onSelect(k) : undefined}>
            <RowHead em={g.stale ? 'Graph behind' : g.fetchOld ? 'Fetch old' : 'Current'} emClass={warn ? 'text-amber' : 'text-green'}>
              <Dot color={nodeColor(model, k)} />
              <span className="truncate">{k} graph</span>
            </RowHead>
            <div className={cn('mt-0.5 text-[12px]', SOFT)}>
              {g.files != null ? `${plural(g.files, 'file')}, ` : ''}built at <span className="font-mono">{short(g.builtAtCommit)}</span>
              {g.originDev?.sha ? (
                <>
                  , {g.originDev.ref || 'origin/dev'} <span className="font-mono">{short(g.originDev.sha)}</span>
                </>
              ) : null}
            </div>
            {r && <div className="mt-0.5 text-[12px] text-amber">{r.text}</div>}
          </Row>
        );
      })}
      {(data.warnings ?? []).length > 0 && (
        <details className="mt-2">
          <summary className={cn('cursor-pointer text-[12px]', SOFT)}>{plural(data.warnings!.length, 'build warning')}</summary>
          {data.warnings!.map((w, i) => (
            <div key={i} className="mt-1 break-words font-mono text-[10.5px] text-amber">
              {typeof w === 'string' ? w : JSON.stringify(w)}
            </div>
          ))}
        </details>
      )}
      {data.generatedAt && <p className={cn('mt-3 text-[11px]', FAINT)}>Generated {new Date(data.generatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>}
    </>
  );
}

function SystemView({ model, n, onSelect, flowsRef }: { model: SceneModel; n: IndexedNode; onSelect: (id: string) => void; flowsRef: RefObject<HTMLHeadingElement> }) {
  const data = model.index.data;
  const s = n.system!;
  const domains = data.domains.filter((d) => d.system === n.id).sort((a, b) => (b.files?.length ?? 0) - (a.files?.length ?? 0));
  const files = domains.reduce((a, d) => a + (d.files?.length ?? 0), 0);
  const flows = data.edges.filter((e) => e.from === n.id || e.to === n.id);
  const reasons = staleReasons(model.index, n.id);
  const sha = s.repo ? data.verifiedAt?.[s.repo] : undefined;
  return (
    <>
      <Eyebrow>{KIND_LABEL[s.kind] ?? s.kind}</Eyebrow>
      <Title>{s.name}</Title>
      <div className="flex flex-wrap gap-1.5">
        <Tag tone={KIND_TONE[s.kind]}>{KIND_LABEL[s.kind] ?? s.kind}</Tag>
        {reasons.length > 0 && <Tag tone="amber">Stale</Tag>}
        {s.repo && <Tag>{s.repo}</Tag>}
      </div>
      {s.about && <About>{s.about}</About>}
      {s.kind === 'repo' || domains.length ? (
        <Tiles items={[[domains.length, 'Domains'], [files, 'Files'], [flows.length, 'Flows']]} />
      ) : null}
      {sha && (
        <p className={cn('mt-2 text-[11.5px]', FAINT)}>
          Cites verified at <span className="font-mono">{short(sha)}</span>
        </p>
      )}

      {domains.length > 0 && (
        <>
          <H5 count={domains.length}>Domains</H5>
          <div className="flex flex-wrap gap-1.5">
            {domains.map((d) => (
              <button
                key={d.id}
                onClick={() => onSelect(d.id)}
                title={plural(d.files?.length ?? 0, 'file')}
                className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-fill px-2.5 text-[12px] text-fg transition-colors hover:bg-fill-strong"
              >
                <Dot color={model.stale.has(d.id) ? 'var(--amber)' : nodeColor(model, d.id)} />
                {d.name}
              </button>
            ))}
          </div>
        </>
      )}

      <H5 count={flows.length} innerRef={flowsRef}>
        Data flows
      </H5>
      {flows.length ? (
        flows.map((e, i) => {
          const out = e.from === n.id;
          return <FlowRow key={i} model={model} edge={e} out={out} otherId={out ? e.to : e.from} onSelect={onSelect} />;
        })
      ) : (
        <p className={cn('text-[12px]', SOFT)}>No cited flows touch this system.</p>
      )}

      <H5>Health</H5>
      <Reasons reasons={reasons} fresh="Every connection cite is unchanged on origin/dev." />
    </>
  );
}

function DomainView({ model, n, onSelect, flowsRef }: { model: SceneModel; n: IndexedNode; onSelect: (id: string) => void; flowsRef: RefObject<HTMLHeadingElement> }) {
  const data = model.index.data;
  const d = n.domain!;
  const sys = model.index.nodes.get(d.system);
  const ids = d.files ?? [];
  const fileNodes = ids.map((id) => model.index.nodes.get(id)).filter((x): x is IndexedNode => Boolean(x));
  const fns = fileNodes.reduce((a, f) => a + (f.file?.functions?.length ?? 0), 0);
  const flows = data.edges.filter((e) => e.fromDomain === n.id || e.toDomain === n.id);
  const reasons = staleReasons(model.index, n.id);
  return (
    <>
      <Eyebrow>Domain in {sys?.name ?? d.system}</Eyebrow>
      <Title>{d.name}</Title>
      <div className="flex flex-wrap gap-1.5">
        <Tag>Domain</Tag>
        {reasons.length > 0 && <Tag tone="amber">Stale</Tag>}
        {d.generated && <Tag>Generated</Tag>}
      </div>
      {d.about && <About>{d.about}</About>}
      <Tiles items={[[ids.length, 'Files'], [fns, 'Functions'], [flows.length, 'Flows']]} />

      <H5 count={fileNodes.length}>Files</H5>
      {fileNodes.length ? (
        fileNodes
          .slice()
          .sort((a, b) => (b.file?.functions?.length ?? 0) - (a.file?.functions?.length ?? 0) || a.name.localeCompare(b.name))
          .map((f) => (
            <Row key={f.id} onClick={() => onSelect(f.id)} title={f.file?.path}>
              <RowHead em={`${f.file?.functions?.length ?? 0} fn`}>
                {model.stale.has(f.id) && <Dot color="var(--amber)" />}
                <span className="truncate font-mono text-[12px]">{f.name}</span>
              </RowHead>
            </Row>
          ))
      ) : (
        <p className={cn('text-[12px]', SOFT)}>No files matched this domain's globs.</p>
      )}

      {flows.length > 0 && (
        <>
          <H5 count={flows.length} innerRef={flowsRef}>
            Data flows
          </H5>
          {flows.map((e, i) => {
            const out = e.fromDomain === n.id;
            const other = out ? e.toDomain || e.to : e.fromDomain || e.from;
            return <FlowRow key={i} model={model} edge={e} out={out} otherId={other} onSelect={onSelect} />;
          })}
        </>
      )}

      <H5>Health</H5>
      <Reasons reasons={reasons} fresh="No file or cite in this domain changed since it was mapped." />
    </>
  );
}

function FileList({ model, ids, onSelect }: { model: SceneModel; ids: string[]; onSelect: (id: string) => void }) {
  return (
    <>
      {ids.map((id) => {
        const f = model.index.nodes.get(id);
        return (
          <Row key={id} onClick={f ? () => onSelect(id) : undefined} title={f?.file?.path ?? id}>
            <RowHead em={f ? model.index.nodes.get(f.domainId ?? '')?.name : undefined}>
              <span className="truncate font-mono text-[12px]">{f?.name ?? fileName(id.split(':').slice(1).join(':') || id)}</span>
            </RowHead>
          </Row>
        );
      })}
    </>
  );
}

function FileView({ model, n, onSelect, overlay }: { model: SceneModel; n: IndexedNode; onSelect: (id: string) => void; overlay: OverlayView | null }) {
  const planned = overlay?.state?.fileKind.get(n.id);
  const data = model.index.data;
  const f = n.file!;
  const domain = model.index.nodes.get(n.domainId ?? '');
  const repo = data.systems.find((s) => s.id === n.systemId)?.repo;
  const fns = f.functions ?? [];
  const imports = model.index.imports.get(n.id) ?? [];
  const callers = model.index.callers.get(n.id) ?? [];
  const reasons = staleReasons(model.index, n.id);
  return (
    <>
      <Eyebrow>File in {domain?.name ?? f.domain}</Eyebrow>
      <Title>{n.name}</Title>
      <div className="flex flex-wrap gap-1.5">
        <Tag>File</Tag>
        {reasons.length > 0 && <Tag tone="amber">Stale</Tag>}
      </div>
      <About>A source file in this domain. Functions, imports and callers come from the Graphify graph.</About>
      {planned && overlay && (
        <Row onClick={() => onSelect(n.domainId ?? n.systemId)} title="Back to the ticket overlay">
          <span className="font-mono">{overlay.id}</span> plans to <b className="font-semibold">{OVERLAY_TITLE[planned].toLowerCase()}</b> this file.
        </Row>
      )}
      <div className={cn('mb-2 break-all rounded-[11px] bg-fill px-2.5 py-2 font-mono text-[12px]', SOFT)}>
        {repo ? `${repo}/` : ''}
        {f.path}
      </div>
      <Tiles items={[[fns.length, 'Functions'], [imports.length, 'Imports'], [callers.length, 'Callers']]} />

      <H5 count={fns.length}>Functions</H5>
      {fns.length ? (
        fns.map((fn, i) => {
          const href = editorUrl(data.workspaceRoot, repo, f.path, fn.line);
          return (
            <Row key={`${fn.name}-${i}`} href={href} title={href ? `Open at line ${fn.line}` : undefined}>
              <RowHead em={fn.line != null ? `line ${fn.line}` : undefined}>
                <span className="truncate font-mono text-[12px]">{fn.name}</span>
              </RowHead>
            </Row>
          );
        })
      ) : (
        <p className={cn('text-[12px]', SOFT)}>The graph found no functions in this file.</p>
      )}

      <H5 count={imports.length}>Imports</H5>
      {imports.length ? <FileList model={model} ids={imports} onSelect={onSelect} /> : <p className={cn('text-[12px]', SOFT)}>No import links to other mapped files.</p>}

      <H5 count={callers.length}>Used by</H5>
      {callers.length ? <FileList model={model} ids={callers} onSelect={onSelect} /> : <p className={cn('text-[12px]', SOFT)}>No mapped file imports this one.</p>}

      <H5>Health</H5>
      <Reasons reasons={reasons} fresh="This file has not changed since the graph was built." />
    </>
  );
}

// ---- the panel -----------------------------------------------------------------------------

export function Inspector({ model, health, selected, onSelect, onTour, overlay }: Props) {
  const navigate = useNavigate();
  const scroll = useRef<HTMLDivElement>(null);
  const flowsRef = useRef<HTMLHeadingElement>(null);
  const n = selected ? model.index.nodes.get(selected) ?? null : null;
  // The overlay takes the panel on the overview, a system or a domain; a file keeps its own view.
  const showOverlay = !!overlay && (!n || n.level < 2);

  useEffect(() => {
    scroll.current?.scrollTo({ top: 0 });
  }, [selected, showOverlay, overlay?.id]);

  const go = (id: string | null) => onSelect(id);
  const data = model.index.data;

  let wiki: string | undefined;
  let editor: string | null = null;
  let hasFlows = false;
  if (n?.level === 0) {
    wiki = n.system?.wiki;
    hasFlows = data.edges.some((e) => e.from === n.id || e.to === n.id);
  } else if (n?.level === 1) {
    wiki = n.domain?.wiki || model.index.nodes.get(n.systemId)?.system?.wiki;
    hasFlows = data.edges.some((e) => e.fromDomain === n.id || e.toDomain === n.id);
  } else if (n?.level === 2) {
    wiki = model.index.nodes.get(n.domainId ?? '')?.domain?.wiki || model.index.nodes.get(n.systemId)?.system?.wiki;
    editor = editorUrl(data.workspaceRoot, data.systems.find((s) => s.id === n.systemId)?.repo, n.file?.path, null);
  }

  return (
    <aside
      className="glass-popover absolute bottom-2.5 right-2.5 top-2.5 z-[15] flex flex-col overflow-hidden rounded-[18px] text-fg"
      style={{ width: INSPECTOR_WIDTH }}
      aria-label="Galaxy inspector"
    >
      <div ref={scroll} className="min-h-0 flex-1 overflow-auto px-[18px] pb-3.5 pt-[18px]">
        {showOverlay &&
          overlay &&
          (overlay.data && overlay.state ? (
            <OverlayPanel model={model} overlay={overlay.data} state={overlay.state} onSelect={go} />
          ) : (
            <OverlayLoading id={overlay.id} error={overlay.error} onRetry={overlay.retry} />
          ))}
        {!showOverlay && !n && <Overview model={model} health={health} onSelect={go} onTour={onTour} />}
        {!showOverlay && n?.level === 0 && <SystemView model={model} n={n} onSelect={go} flowsRef={flowsRef} />}
        {!showOverlay && n?.level === 1 && <DomainView model={model} n={n} onSelect={go} flowsRef={flowsRef} />}
        {n?.level === 2 && <FileView model={model} n={n} onSelect={go} overlay={overlay} />}
      </div>
      <div className="flex gap-2 border-t border-line px-3.5 py-2.5">
        {showOverlay && overlay ? (
          <>
            {n && (
              <Button variant="secondary" size="sm" className="flex-1" onClick={() => go(null)} title="Back to the overview, keeping the overlay">
                Overview
              </Button>
            )}
            <Button variant="secondary" size="sm" className="flex-1" onClick={overlay.clear} title="Hide this ticket's files (Esc on the overview)">
              Clear overlay
            </Button>
          </>
        ) : n ? (
          <>
            <Button
              variant="secondary"
              size="sm"
              className="flex-1"
              disabled={!wiki}
              title={wiki ?? 'No wiki page is linked for this yet.'}
              onClick={() => wiki && navigate(`/wiki?path=${encodeURIComponent(wiki)}`)}
            >
              Open wiki page
            </Button>
            {n.level === 2 ? (
              editor ? (
                <Button asChild variant="secondary" size="sm" className="flex-1">
                  <a href={editor} title={n.file?.path}>
                    Open in editor
                  </a>
                </Button>
              ) : (
                <Button variant="secondary" size="sm" className="flex-1" disabled title="The workspace root or repository is unknown.">
                  Open in editor
                </Button>
              )
            ) : (
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                disabled={!hasFlows}
                title={hasFlows ? 'Scroll to the cited data flows' : 'No cited flows here.'}
                onClick={() => flowsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              >
                Show citations
              </Button>
            )}
          </>
        ) : (
          <span className={cn('py-1 text-[11px]', FAINT)}>Drag to orbit · scroll to zoom · / to jump · Esc goes up a level</span>
        )}
      </div>
    </aside>
  );
}
