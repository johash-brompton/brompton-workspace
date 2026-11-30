// The floating inspector for the Workflow map (step 3): the overview, a stage or station, a part
// (skill, subagent, template, rule, hook, wiki folder...) and a checklist step. Every value comes
// from GET /api/galaxy/workflow. The panel shell and building blocks are shared with Inspector.tsx.

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Dot, FAINT, SOFT, nodeColor } from './Hud';
import { About, Cite, Eyebrow, H5, INSPECTOR_WIDTH, Row, RowHead, Tag, Tiles, Title, TourRows } from './Inspector';
import {
  IN_TITLE,
  KIND_LABEL,
  OUT_TITLE,
  WORKFLOW_PART_KINDS,
  WORKSPACE_REPO,
  citeLine,
  edgeStaleReason,
  editorUrl,
  flowText,
  formatCite,
  groupEdgesByKind,
  plural,
  workflowStepKind,
  workflowUnit,
  type Health,
  type IndexedNode,
} from './model';
import type { SceneModel } from './scene-model';
import { CometView, TicketList, type CometsView } from './CometPanel';
import type { GalaxyEdge, WorkflowData } from './types';

interface Props {
  model: SceneModel;
  health: Health;
  selected: string | null;
  onSelect: (id: string | null) => void;
  comets: CometsView;
  onTour: (id: string) => void;
}

const short = (sha: string | undefined) => String(sha || '').slice(0, 8);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Step text with its `code` spans kept as code and **bold** as bold. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('`') ? (
          <code key={i} className="rounded bg-fill px-1 font-mono text-[11.5px]">
            {p.slice(1, -1)}
          </code>
        ) : p.startsWith('**') ? (
          <b key={i} className="font-semibold">
            {p.slice(2, -2)}
          </b>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(null), 1400);
    return () => window.clearTimeout(t);
  }, [copied]);
  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text).then(
      () => setCopied(text),
      () => setCopied(null),
    );
  };
  return { copied, copy };
}

/** A command in mono with its own Copy button, as the approved design shows it. */
export function Command({ text }: { text: string }) {
  const { copied, copy } = useCopy();
  return (
    <div className="mb-1 mt-2.5 flex items-center gap-2 rounded-[11px] bg-fill py-1.5 pl-3 pr-1.5 font-mono text-[12.5px] text-fg">
      <span className="min-w-0 flex-1 truncate">{text}</span>
      <Button variant="secondary" size="sm" className="h-6 px-2.5 text-[11.5px]" onClick={() => copy(text)}>
        {copied === text ? 'Copied' : 'Copy'}
      </Button>
    </div>
  );
}

function ModeTag({ mode }: { mode?: string }) {
  if (!mode) return null;
  return mode === 'ship' ? <Tag tone="amber">Ship mode</Tag> : <Tag tone="green">Scout mode</Tag>;
}

// ---- lines --------------------------------------------------------------------------------

function LineRow({ model, e, out, onSelect }: { model: SceneModel; e: GalaxyEdge; out: boolean; onSelect: (id: string) => void }) {
  const idx = model.index;
  const other = (out ? e.toDomain : e.fromDomain) || (out ? e.to : e.from);
  const n = idx.nodes.get(other);
  const step = !out && e.fromFile ? idx.nodes.get(e.fromFile) : null;
  const ft = flowText(e.flow, out);
  const cite = formatCite(e.cite);
  const href = e.cite ? editorUrl(idx.data.workspaceRoot, e.cite.repo, e.cite.path, citeLine(e.cite.lines)) : null;
  const r = edgeStaleReason(e);
  return (
    <Row onClick={n ? () => onSelect(other) : undefined} title={ft.text}>
      <RowHead em={e.stale ? 'Stale cite' : e.derived ? 'Derived' : 'Hand-written'} emClass={e.stale ? 'text-amber' : undefined}>
        <Dot color={nodeColor(model, other)} />
        <span className="shrink-0 font-mono opacity-80" aria-hidden>
          {ft.arrow}
        </span>
        <span className="truncate">{n?.name ?? other}</span>
      </RowHead>
      <div className={cn('mt-0.5 text-[12px]', SOFT)}>{e.label}</div>
      {step && (
        <div className={cn('mt-0.5 text-[11.5px]', FAINT)}>
          From{' '}
          {/* The row is already a button, so the step link is a span that acts like one. */}
          <span
            role="link"
            tabIndex={0}
            className="cursor-pointer underline-offset-2 hover:underline"
            onClick={(ev) => {
              ev.stopPropagation();
              onSelect(step.id);
            }}
            onKeyDown={(ev) => {
              if (ev.key !== 'Enter') return;
              ev.stopPropagation();
              ev.preventDefault();
              onSelect(step.id);
            }}
          >
            {step.name}
          </span>
          .
        </div>
      )}
      {cite && (
        <Cite>
          {href ? (
            <a href={href} onClick={(ev) => ev.stopPropagation()} className="hover:underline" title="Open the cited line in the editor">
              {cite}
            </a>
          ) : (
            cite
          )}
        </Cite>
      )}
      {r && <div className="mt-0.5 text-[11.5px] text-amber">{r.text}</div>}
    </Row>
  );
}

/** Every line that starts or ends here, grouped by kind in legend order. */
function Lines({
  model,
  isOut,
  isIn,
  onSelect,
  innerRef,
}: {
  model: SceneModel;
  isOut: (e: GalaxyEdge) => boolean;
  isIn: (e: GalaxyEdge) => boolean;
  onSelect: (id: string) => void;
  innerRef?: RefObject<HTMLHeadingElement>;
}) {
  const groups = groupEdgesByKind(model.index.data.edges, isOut, isIn);
  const count = groups.reduce((a, g) => a + g.out.length + g.in.length, 0);
  const sub = (title: string, n: number, color: string) => (
    <div className={cn('mb-1.5 mt-2.5 flex items-center gap-1.5 text-[11.5px] font-semibold', SOFT)}>
      <i className="inline-block w-3.5" style={{ borderTop: `1.5px solid ${color}` }} />
      {title}
      <span className={cn('ml-auto font-normal', FAINT)}>{n}</span>
    </div>
  );
  return (
    <>
      <H5 count={count} innerRef={innerRef}>
        Lines
      </H5>
      {count ? (
        groups.map((g) => (
          <div key={g.kind}>
            {g.out.length > 0 && (
              <>
                {sub(OUT_TITLE[g.kind] ?? g.label, g.out.length, g.color)}
                {g.out.map((e, i) => (
                  <LineRow key={`o${i}`} model={model} e={e} out onSelect={onSelect} />
                ))}
              </>
            )}
            {g.in.length > 0 && (
              <>
                {sub(IN_TITLE[g.kind] ?? g.label, g.in.length, g.color)}
                {g.in.map((e, i) => (
                  <LineRow key={`i${i}`} model={model} e={e} out={false} onSelect={onSelect} />
                ))}
              </>
            )}
          </div>
        ))
      ) : (
        <p className={cn('text-[12px]', SOFT)}>No lines start or end here.</p>
      )}
    </>
  );
}

// ---- views --------------------------------------------------------------------------------

function Overview({ model, health, onSelect, comets, onTour }: { model: SceneModel; health: Health; onSelect: (id: string) => void; comets: CometsView; onTour: (id: string) => void }) {
  const data = model.index.data as WorkflowData;
  const stages = data.systems.filter((s) => s.kind === 'stage').sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const stations = data.systems.filter((s) => s.kind !== 'stage');
  const partsOf = (id: string) => data.domains.filter((d) => d.system === id);
  const steps = Object.keys(data.files ?? {}).length;
  const derived = data.edges.filter((e) => e.derived).length;
  const rules = data.domains.filter((d) => d.kind === 'rule' && d.budget);
  const errors = data.errors ?? [];
  const warnings = data.warnings ?? [];
  const staleEdges = data.edges.filter((e) => e.stale);
  const staleRoad = (data.road ?? []).filter((r) => r.stale);
  return (
    <>
      <Eyebrow>Galaxy</Eyebrow>
      <Title>How a ticket moves</Title>
      <About>
        {stages.length} stages left to right along the road. Above it: who starts a run and what governs it. Below it: what a run reads and writes. Click a star
        to fly in and see its skills, subagents and checklist steps. Comets are your tickets.
      </About>
      <Tiles items={[[stages.length, 'Stages'], [data.domains.length, 'Parts'], [steps, 'Steps']]} />

      <H5 count={stages.length}>Lifecycle</H5>
      {stages.map((s) => (
        <Row key={s.id} onClick={() => onSelect(s.id)} title={s.about}>
          <RowHead em={plural(partsOf(s.id).length, 'skill')}>
            <Dot color={nodeColor(model, s.id)} />
            <span className="truncate">
              {s.order}. {s.name}
            </span>
          </RowHead>
          {s.command && (
            <div className={cn('mt-0.5 font-mono text-[11.5px]', SOFT)}>
              {s.command}
              {s.mode === 'ship' && <span className="ml-1.5 font-sans text-[11px] text-amber">Ship mode</span>}
            </div>
          )}
        </Row>
      ))}

      <H5 count={stations.length}>Stations</H5>
      <div className="flex flex-wrap gap-1.5">
        {stations.map((s) => (
          <button
            key={s.id}
            onClick={() => onSelect(s.id)}
            title={s.about}
            className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-fill px-2.5 text-[12px] text-fg transition-colors hover:bg-fill-strong"
          >
            <Dot color={nodeColor(model, s.id)} />
            {s.name}
          </button>
        ))}
      </div>

      <TicketList comets={comets} />

      <H5 count={data.tours?.length ?? 0}>Guided tours</H5>
      <TourRows tours={data.tours ?? []} onTour={onTour} empty="No workflow tours yet. Add one under .wiki/tours/workflow/." />

      <H5>Health</H5>
      <Tiles items={[[derived, 'Derived'], [data.edges.length - derived, 'Hand-written'], [health.staleCites, 'Stale cites']]} />
      <Row className="mt-2">
        <RowHead>
          <Dot color={health.warn ? 'var(--amber)' : 'var(--green)'} />
          {health.warn ? health.text : 'Map matches the working tree'}
        </RowHead>
        <div className={cn('mt-0.5 text-[12px]', SOFT)}>
          Built live from the workflow's own files on every visit. A hand-written cite turns amber when its text disappears.
        </div>
      </Row>
      {errors.map((e, i) => (
        <Row key={`e${i}`}>
          <RowHead>
            <Dot color="var(--red)" />
            <span className="text-red">Problem</span>
          </RowHead>
          <div className={cn('mt-0.5 text-[12px]', SOFT)}>{e}</div>
          <div className={cn('mt-1 text-[11.5px]', FAINT)}>The map still draws, but npm test fails until this is fixed.</div>
        </Row>
      ))}
      {[...staleEdges, ...staleRoad].map((e, i) => {
        const r = edgeStaleReason(e as GalaxyEdge);
        return (
          <Row key={`s${i}`} onClick={() => onSelect(e.from)}>
            <div className="text-[12px] text-amber">{r?.text ?? 'The cited text is gone.'}</div>
            <Cite>{formatCite(e.cite)}</Cite>
          </Row>
        );
      })}
      {warnings.map((w, i) => (
        <Row key={`w${i}`}>
          <RowHead>
            <Dot color="var(--amber)" />
            Warning
          </RowHead>
          <div className={cn('mt-0.5 text-[12px]', SOFT)}>{typeof w === 'string' ? w : JSON.stringify(w)}</div>
        </Row>
      ))}
      {rules.length > 0 && (
        <>
          <H5 count={rules.length}>Rule line budgets</H5>
          {rules.map((d) => {
            const over = (d.lines ?? 0) > (d.budget ?? 0);
            return (
              <Row key={d.id} onClick={() => onSelect(d.id)}>
                <RowHead em={`${d.lines}/${d.budget}`} emClass={over ? 'text-amber' : undefined}>
                  <Dot color={over ? 'var(--amber)' : nodeColor(model, d.id)} />
                  <span className="truncate">{d.name}</span>
                </RowHead>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-fill-strong">
                  <div className={cn('h-full rounded-full', over ? 'bg-amber' : 'bg-green')} style={{ width: `${Math.min(100, ((d.lines ?? 0) / (d.budget || 1)) * 100)}%` }} />
                </div>
              </Row>
            );
          })}
        </>
      )}
      <p className={cn('mt-3 text-[11px]', FAINT)}>
        Built from the working tree at <span className="font-mono">{short(data.builtAtCommit)}</span>
        {data.generatedAt ? `, ${new Date(data.generatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}` : ''}
      </p>
    </>
  );
}

function StarView({ model, n, onSelect, linesRef }: { model: SceneModel; n: IndexedNode; onSelect: (id: string) => void; linesRef: RefObject<HTMLHeadingElement> }) {
  const data = model.index.data;
  const s = n.system!;
  const parts = data.domains.filter((d) => d.system === n.id);
  const steps = parts.reduce((a, d) => a + d.files.length, 0);
  const lines = data.edges.filter((e) => e.from === n.id || e.to === n.id).length;
  const stages = data.systems.filter((x) => x.kind === 'stage').length;
  const stage = s.kind === 'stage';
  const kindLabel = stage ? 'Lifecycle stage' : s.kind === 'client' ? 'You' : s.kind === 'external' ? 'External service' : 'Station';
  const partWord = parts.every((d) => d.kind === 'skill') ? 'Skills' : 'Parts';
  return (
    <>
      <Eyebrow>{stage ? `Stage ${s.order} of ${stages}` : kindLabel}</Eyebrow>
      <Title>{s.name}</Title>
      <div className="flex flex-wrap gap-1.5">
        <Tag tone={stage ? 'blue' : 'plain'}>{kindLabel}</Tag>
        <ModeTag mode={s.mode} />
        {s.fence && <Tag tone="red">{s.fence.title}</Tag>}
        {model.stale.has(n.id) && <Tag tone="amber">Stale</Tag>}
      </div>
      {s.about && <About>{s.about}</About>}
      {s.command && <Command text={s.command} />}
      {s.produces && (
        <p className={cn('mt-1.5 text-[12.5px]', SOFT)}>
          Produces <span className="text-fg">{s.produces}</span>
          {stage && (s.mode === 'ship' ? ', and it is the only stage that edits product code.' : ', and leaves product code untouched.')}
        </p>
      )}
      {s.fence?.detail && (
        <Row className="mt-2">
          <RowHead>
            <Dot color="var(--red)" />
            <span className="text-red">Guard fence</span>
          </RowHead>
          <div className={cn('mt-0.5 text-[12px]', SOFT)}>{s.fence.detail}</div>
        </Row>
      )}
      <Tiles items={[[parts.length, partWord], [steps, 'Steps'], [lines, 'Lines']]} />

      {parts.length > 0 && (
        <>
          <H5 count={parts.length}>{partWord}</H5>
          <div className="flex flex-wrap gap-1.5">
            {parts.map((d) => (
              <button
                key={d.id}
                onClick={() => onSelect(d.id)}
                title={d.about}
                className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-fill px-2.5 text-[12px] text-fg transition-colors hover:bg-fill-strong"
              >
                <Dot color={model.stale.has(d.id) ? 'var(--amber)' : nodeColor(model, d.id)} />
                {d.name}
              </button>
            ))}
          </div>
        </>
      )}

      <Lines model={model} isOut={(e) => e.from === n.id} isIn={(e) => e.to === n.id} onSelect={onSelect} innerRef={linesRef} />
    </>
  );
}

function PartView({ model, n, onSelect, linesRef }: { model: SceneModel; n: IndexedNode; onSelect: (id: string) => void; linesRef: RefObject<HTMLHeadingElement> }) {
  const data = model.index.data;
  const d = n.domain!;
  const star = model.index.nodes.get(d.system);
  const ids = d.files ?? [];
  const unit = workflowUnit(d.kind);
  const kindLabel = WORKFLOW_PART_KINDS[d.kind ?? ''] ?? d.kind ?? 'Part';
  const lines = data.edges.filter((e) => e.fromDomain === n.id || e.toDomain === n.id).length;
  const over = d.budget != null && (d.lines ?? 0) > d.budget;
  const details: [string, ReactNode][] = (
    [
      ['Source', d.source ? <span className="break-all font-mono text-[11.5px]">{d.source}</span> : null],
      ['Model tier', d.tier ? `Tier ${d.tier}` : null],
      ['Read-only', d.kind === 'agent' ? (d.readonly ? 'Yes' : 'No, it may write') : null],
      ['Wired in', d.kind === 'hook' ? (d.wiredIn?.length ? d.wiredIn.join(' and ') : 'Not wired in Cursor or Claude Code') : null],
      ['Lines', d.lines ? (d.budget ? `${d.lines} of ${d.budget} allowed` : String(d.lines)) : null],
    ] as [string, ReactNode][]
  ).filter(([, v]) => v != null);
  return (
    <>
      <Eyebrow>
        {kindLabel} in {star?.name ?? d.system}
      </Eyebrow>
      <Title>{d.name}</Title>
      <div className="flex flex-wrap gap-1.5">
        <Tag tone="violet">{kindLabel}</Tag>
        {d.tier && <Tag>Tier {d.tier}</Tag>}
        <ModeTag mode={d.runMode} />
        {d.kind === 'agent' && d.readonly && <Tag tone="green">Read-only</Tag>}
        {over && <Tag tone="amber">Over the {d.budget}-line cap</Tag>}
        {model.stale.has(n.id) && <Tag tone="amber">Stale</Tag>}
      </div>
      {d.about && <About>{d.about}</About>}
      {d.slash && <Command text={d.slash} />}
      <Tiles items={[[ids.length, `${cap(unit)}s`], [lines, 'Lines'], [d.lines ?? '–', 'File lines']]} />

      <H5 count={ids.length}>{d.kind === 'skill' ? 'Checklist' : `${cap(unit)}s`}</H5>
      {ids.length ? (
        ids.map((id) => {
          const f = model.index.nodes.get(id)?.file;
          if (!f) return null;
          const k = workflowStepKind(f.stepKind);
          const out = data.edges.filter((e) => e.fromFile === id).length;
          return (
            <Row key={id} onClick={() => onSelect(id)} title={k.label}>
              <RowHead em={out ? plural(out, 'line') : f.stepKind && f.stepKind !== 'step' ? k.label.replace(/^Step that /, '') : undefined}>
                <Dot color={k.color} />
                <span className="truncate">{f.name}</span>
              </RowHead>
              {f.text && (
                <div className={cn('mt-0.5 line-clamp-2 text-[12px]', SOFT)}>
                  <Rich text={f.text} />
                </div>
              )}
            </Row>
          );
        })
      ) : (
        <p className={cn('text-[12px]', SOFT)}>The build found no {unit}s in this file.</p>
      )}

      {details.length > 0 && (
        <>
          <H5>Details</H5>
          <div className="rounded-[11px] bg-fill px-[11px] py-1.5 text-[12.5px]">
            {details.map(([k, v]) => (
              <div key={k} className="flex gap-3 py-1">
                <span className={cn('w-[84px] shrink-0', FAINT)}>{k}</span>
                <span className="min-w-0 flex-1 text-fg">{v}</span>
              </div>
            ))}
          </div>
          {d.kind === 'hook' && !d.wiredIn?.length && (
            <p className="mt-1.5 text-[12px] text-amber">No hook config names this file, so it may not run. Check scripts/hooks/hooks.json and .claude/settings.json.</p>
          )}
        </>
      )}

      <Lines model={model} isOut={(e) => e.fromDomain === n.id} isIn={(e) => e.toDomain === n.id} onSelect={onSelect} innerRef={linesRef} />
    </>
  );
}

function StepView({ model, n, onSelect, linesRef }: { model: SceneModel; n: IndexedNode; onSelect: (id: string) => void; linesRef: RefObject<HTMLHeadingElement> }) {
  const f = n.file!;
  const part = model.index.nodes.get(f.domain);
  const k = workflowStepKind(f.stepKind);
  const siblings = part?.domain?.files ?? [];
  const at = siblings.indexOf(n.id);
  const prev = at > 0 ? siblings[at - 1] : null;
  const next = at >= 0 && at < siblings.length - 1 ? siblings[at + 1] : null;
  const name = (id: string) => model.index.nodes.get(id)?.name ?? id;
  return (
    <>
      <Eyebrow>
        {k.label} · {part?.name ?? f.domain}
      </Eyebrow>
      <Title>{n.name}</Title>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex h-5 items-center gap-1.5 rounded-full bg-fill px-2 text-[11px] font-semibold text-fg">
          <Dot color={k.color} />
          {k.label}
        </span>
        {at >= 0 && <Tag>{`${at + 1} of ${siblings.length}`}</Tag>}
        {model.stale.has(n.id) && <Tag tone="amber">Stale</Tag>}
      </div>
      {f.text ? (
        <p className="mb-3 mt-2.5 text-[13px] leading-[1.5] text-fg">
          <Rich text={f.text} />
        </p>
      ) : (
        <About>{KIND_LABEL.step}, cited to its own line in the file.</About>
      )}
      <div className={cn('mb-2 break-all rounded-[11px] bg-fill px-2.5 py-2 font-mono text-[12px]', SOFT)}>
        {f.path}
        {f.stepKind !== 'page' && f.line ? `:${f.line}` : ''}
      </div>
      {(prev || next) && (
        <div className="mt-2 flex gap-2">
          <Button variant="secondary" size="sm" className="min-w-0 flex-1" disabled={!prev} onClick={() => prev && onSelect(prev)}>
            <span className="truncate">← {prev ? name(prev) : 'First'}</span>
          </Button>
          <Button variant="secondary" size="sm" className="min-w-0 flex-1" disabled={!next} onClick={() => next && onSelect(next)}>
            <span className="truncate">{next ? name(next) : 'Last'} →</span>
          </Button>
        </div>
      )}
      <Lines model={model} isOut={(e) => e.fromFile === n.id} isIn={(e) => e.toFile === n.id} onSelect={onSelect} innerRef={linesRef} />
    </>
  );
}

// ---- the panel ---------------------------------------------------------------------------

export function WorkflowInspector({ model, health, selected, onSelect, comets, onTour }: Props) {
  const navigate = useNavigate();
  const comet = !selected && comets.set ? comets.picked : null;
  const scroll = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLHeadingElement>(null);
  const { copied, copy } = useCopy();
  const n = selected ? (model.index.nodes.get(selected) ?? null) : null;
  const data = model.index.data;

  useEffect(() => {
    scroll.current?.scrollTo({ top: 0 });
  }, [selected, comet]);

  const go = (id: string | null) => onSelect(id);
  let editor: string | null = null;
  let command: string | undefined;
  if (n?.level === 0) command = n.system?.command;
  if (n?.level === 1) {
    command = n.domain?.slash;
    editor = n.domain?.source ? editorUrl(data.workspaceRoot, WORKSPACE_REPO, n.domain.source, null) : null;
  }
  if (n?.level === 2 && n.file) editor = editorUrl(data.workspaceRoot, WORKSPACE_REPO, n.file.path, n.file.stepKind === 'page' ? null : (n.file.line ?? null));
  const showLines = (
    <Button variant="secondary" size="sm" className="flex-1" onClick={() => linesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
      Show lines
    </Button>
  );

  return (
    <aside
      className="glass-popover absolute bottom-2.5 right-2.5 top-2.5 z-[15] flex flex-col overflow-hidden rounded-[18px] text-fg"
      style={{ width: INSPECTOR_WIDTH }}
      aria-label="Galaxy inspector"
    >
      <div ref={scroll} className="min-h-0 flex-1 overflow-auto px-[18px] pb-3.5 pt-[18px]">
        {!n && comet && comets.set && <CometView model={model} c={comet} set={comets.set} onSelect={go} command={(text) => <Command text={text} />} />}
        {!n && !comet && <Overview model={model} health={health} onSelect={go} comets={comets} onTour={onTour} />}
        {n?.level === 0 && <StarView model={model} n={n} onSelect={go} linesRef={linesRef} />}
        {n?.level === 1 && <PartView model={model} n={n} onSelect={go} linesRef={linesRef} />}
        {n?.level === 2 && <StepView model={model} n={n} onSelect={go} linesRef={linesRef} />}
      </div>
      <div className="flex gap-2 border-t border-line px-3.5 py-2.5">
        {comet ? (
          <>
            <Button size="sm" className="flex-1" onClick={() => navigate(`/tickets/${encodeURIComponent(comet.id)}`)}>
              Open in Tickets
            </Button>
            <Button variant="secondary" size="sm" className="flex-1" onClick={comets.onClear}>
              All tickets
            </Button>
          </>
        ) : !n ? (
          <span className={cn('py-1 text-[11px]', FAINT)}>Drag to orbit · scroll to zoom · / to jump · Esc goes up a level</span>
        ) : (
          <>
            {n.level > 0 &&
              (editor ? (
                <Button asChild variant="secondary" size="sm" className="flex-1">
                  <a href={editor} title={n.file?.path ?? n.domain?.source}>
                    Open in editor
                  </a>
                </Button>
              ) : (
                <Button variant="secondary" size="sm" className="flex-1" disabled title="This part has no source file.">
                  Open in editor
                </Button>
              ))}
            {command ? (
              <Button variant="secondary" size="sm" className="flex-1" onClick={() => copy(command!)}>
                {copied === command ? 'Copied' : 'Copy command'}
              </Button>
            ) : (
              showLines
            )}
            {n.level === 0 && command && showLines}
          </>
        )}
      </div>
    </aside>
  );
}
