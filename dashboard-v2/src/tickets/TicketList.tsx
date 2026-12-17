import { useState, type ReactNode } from 'react';
import { ChevronRight, ListFilter, X } from 'lucide-react';
import { Pane } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { Empty } from './bits';
import {
  READINESS_LABELS,
  REPOS,
  STAGE_COLOR,
  STAGE_FILTER_LABELS,
  STAGE_LABELS,
  STAGE_ORDER,
  TYPE_LABELS,
  hasActiveFilters,
  isFinished,
  listTitle,
  rowSignal,
  stagePips,
  type Filters,
  type Row,
  type SignalTone,
  type TicketGroup,
  type WaveGroup,
} from './model';

/* Concept C, "Roadmap outline" (canvas 8d90a1bd, chosen 2026-12-17): one line per ticket with six stage pips,
   epics with a stage strip and a numbered wave rail, and tickets with no epic grouped by kind. */

const SIGNAL_CLS: Record<SignalTone, string> = {
  red: 'text-red bg-[color-mix(in_srgb,var(--red)_16%,transparent)]',
  amber: 'text-amber bg-[color-mix(in_srgb,var(--amber)_16%,transparent)]',
  violet: 'text-violet bg-[color-mix(in_srgb,var(--violet)_18%,transparent)]',
};
const PIP_BG = {
  past: 'color-mix(in srgb, var(--faint) 75%, transparent)',
  next: 'var(--fill-strong)',
};
const SELECTED_BG = 'bg-[color-mix(in_srgb,var(--accent)_22%,transparent)]';

function Pips({ stage, scaffolded }: { stage: string | null; scaffolded: boolean }) {
  const label = scaffolded ? STAGE_LABELS[stage || ''] || 'No stage' : 'Not scaffolded';
  return (
    <span role="img" aria-label={label} className="flex flex-none gap-[2px]">
      {stagePips(stage).map((p, i) => (
        <i
          key={i}
          className="block size-[5px] rounded-full"
          style={{ background: p === 'now' ? STAGE_COLOR[stage || ''] : PIP_BG[p] }}
        />
      ))}
    </span>
  );
}

function SignalChip({ row }: { row: Row }) {
  const s = rowSignal(row);
  if (!s) return null;
  return (
    <span title={s.why} className={cn('flex-none rounded-full px-[7px] py-px text-[11px] font-semibold', SIGNAL_CLS[s.tone])}>
      {s.text}
    </span>
  );
}

function RowItem({ row, selected, onSelect }: { row: Row; selected: boolean; onSelect: (r: Row) => void }) {
  const stageText = row.scaffolded ? STAGE_LABELS[row.stage || ''] || 'No stage' : 'Not scaffolded';
  const tip = [
    row.id,
    stageText,
    row.type !== 'STORY' ? TYPE_LABELS[row.type] || row.type : '',
    row.sp ? `${row.sp} SP` : '',
    row.order != null ? `step ${row.order}` : '',
    row.checklist ? `${row.checklist.verified} of ${row.checklist.total} checks verified` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <button
      type="button"
      data-ticket-id={row.id}
      aria-selected={selected}
      title={tip}
      onClick={() => onSelect(row)}
      className={cn(
        'flex h-[30px] w-full items-center gap-2.5 rounded-lg px-2 text-left transition-colors',
        selected ? SELECTED_BG : 'hover:bg-fill',
        !row.scaffolded && 'opacity-70',
      )}
    >
      <Pips stage={row.stage} scaffolded={row.scaffolded} />
      <span className="w-[62px] flex-none truncate font-mono text-[11.5px] text-muted">{row.id}</span>
      <span className={cn('min-w-0 flex-1 truncate text-[13px]', isFinished(row) ? 'text-muted' : 'text-fg')}>{listTitle(row.title) || row.id}</span>
      <SignalChip row={row} />
    </button>
  );
}

function StageStrip({ rows }: { rows: Row[] }) {
  const ordered = rows.some((r) => r.order != null) ? [...rows].sort((a, b) => (a.order ?? 999) - (b.order ?? 999)) : rows;
  return (
    <span role="img" aria-label={`${rows.length} tickets coloured by stage`} className="flex flex-wrap gap-[3px]">
      {ordered.map((r) => (
        <i
          key={r.id}
          title={`${r.id} · ${r.scaffolded ? STAGE_LABELS[r.stage || ''] || 'No stage' : 'Not scaffolded'}`}
          className="block size-[9px] rounded-[2px]"
          style={r.stage ? { background: STAGE_COLOR[r.stage] } : { boxShadow: 'inset 0 0 0 1px var(--line-strong)' }}
        />
      ))}
    </span>
  );
}

function WaveHead({ w }: { w: WaveGroup }) {
  const done = w.all.filter(isFinished).length;
  const sp = w.all.reduce((a, r) => a + (r.sp || 0), 0);
  const unsized = w.all.filter((r) => !r.sp).length;
  const complete = done === w.all.length;
  return (
    <div className="flex items-center gap-2 px-2 pb-0.5 pt-2" title={w.name}>
      <span
        className={cn('grid size-5 flex-none place-items-center rounded-full text-[10.5px] font-bold', complete ? 'bg-green text-bg' : 'bg-fill text-fg')}
        aria-hidden="true"
      >
        {w.n ?? '·'}
      </span>
      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-fg">{w.label}</span>
      <span className="whitespace-nowrap text-[11px] tabular-nums text-faint">
        {done}/{w.all.length} · {sp} SP{unsized ? ` +${unsized} unsized` : ''}
        {w.rows.length < w.all.length ? ` · ${w.rows.length} shown` : ''}
      </span>
    </div>
  );
}

function Group({
  g,
  open,
  toggle,
  selectedId,
  onSelect,
}: {
  g: TicketGroup;
  open: boolean;
  toggle: () => void;
  selectedId: string | null;
  onSelect: (r: Row) => void;
}) {
  const isEpic = g.kind === 'epic';
  const titled = g.title && g.title.toUpperCase() !== (g.epicId || '').toUpperCase();
  const name = isEpic ? (titled ? g.title : `Epic ${g.epicId}`) : g.title;
  const sub = isEpic ? (titled ? g.epicId : 'title not synced') : 'no epic';
  const done = g.all.filter(isFinished).length;
  const filtered = g.shown.length < g.all.length;
  const epicSelected = !!g.epicRow && g.epicRow.id === selectedId;
  return (
    <section className="border-b border-line pb-1 last:border-b-0">
      <div className="flex items-start gap-1 px-1 pb-1.5 pt-3">
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${open ? 'Collapse' : 'Expand'} ${name}`}
          onClick={toggle}
          className="grid size-6 flex-none place-items-center rounded-md text-faint hover:bg-fill hover:text-fg"
        >
          <ChevronRight className={cn('size-3 transition-transform', open && 'rotate-90')} />
        </button>
        <button
          type="button"
          data-ticket-id={g.epicRow ? g.epicRow.id : undefined}
          aria-selected={g.epicRow ? epicSelected : undefined}
          title={g.epicRow ? `Open epic ${g.epicRow.id}` : undefined}
          onClick={() => (g.epicRow ? onSelect(g.epicRow) : toggle())}
          className={cn('grid min-w-0 flex-1 gap-1.5 rounded-lg px-1.5 py-1 text-left', epicSelected ? SELECTED_BG : 'hover:bg-fill')}
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[13px] font-semibold">{name}</span>
            <span className="flex-none whitespace-nowrap text-[11.5px] text-faint">{sub}</span>
            <span className="flex-1" />
            {g.epicRow && <SignalChip row={g.epicRow} />}
          </span>
          <span className="flex min-w-0 items-center gap-2">
            {g.all.length > 0 && (
              <span className="min-w-0 flex-1">
                <StageStrip rows={g.all} />
              </span>
            )}
            <span className="ml-auto flex-none whitespace-nowrap text-[11.5px] tabular-nums text-muted">
              {done} of {g.all.length} done{filtered ? ` · ${g.shown.length} shown` : ''}
            </span>
          </span>
        </button>
      </div>
      {open &&
        (g.waves.length > 0
          ? g.waves.map((w) => (
              <div key={w.key}>
                <WaveHead w={w} />
                <div className="ml-[19px] pl-1.5 shadow-[inset_1px_0_0_var(--line-strong)]">
                  {w.rows.map((r) => (
                    <RowItem key={r.id} row={r} selected={r.id === selectedId} onSelect={onSelect} />
                  ))}
                </div>
              </div>
            ))
          : g.flat.map((r) => <RowItem key={r.id} row={r} selected={r.id === selectedId} onSelect={onSelect} />))}
    </section>
  );
}

function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 py-1 text-[13px]">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      {label}
    </label>
  );
}

function FilterChip({ children, onRemove }: { children: ReactNode; onRemove: () => void }) {
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-fill pl-2.5 pr-1 text-[12px]">
      {children}
      <button type="button" aria-label={`Remove filter ${String(children)}`} onClick={onRemove} className="grid size-4 place-items-center rounded-full text-muted hover:bg-fill-strong hover:text-fg">
        <X className="size-3" />
      </button>
    </span>
  );
}

const toggleIn = (list: string[], v: string, on: boolean) => (on ? [...new Set([...list, v])] : list.filter((x) => x !== v));
const selectCls = 'h-8 w-full rounded-md border-0 bg-fill px-2 text-[13px] text-fg';
const groupHasSelected = (g: TicketGroup, id: string | null) => !!id && (g.epicRow?.id === id || g.shown.some((r) => r.id === id));

interface Props {
  groups: TicketGroup[];
  visible: number;
  rows: Row[];
  filters: Filters;
  setFilters: (patch: Partial<Filters>) => void;
  reset: () => void;
  selectedId: string | null;
  onSelect: (r: Row) => void;
  epicIds: string[];
  loading: boolean;
  error: string;
}

export function TicketList({ groups, visible, filters, setFilters, reset, selectedId, onSelect, epicIds, loading, error }: Props) {
  /** Explicit open/closed choices; without one, epics start open and the kind groups start closed. */
  const [openState, setOpenState] = useState<Record<string, boolean>>({});
  const active = hasActiveFilters(filters);
  const isOpen = (g: TicketGroup) => openState[g.key] ?? (g.kind === 'epic' || active || groupHasSelected(g, selectedId));
  const toggle = (g: TicketGroup) => setOpenState((s) => ({ ...s, [g.key]: !isOpen(g) }));

  const chips: { key: string; label: string; remove: () => void }[] = [
    ...filters.readiness.map((k) => ({ key: `r:${k}`, label: READINESS_LABELS[k], remove: () => setFilters({ readiness: filters.readiness.filter((x) => x !== k) }) })),
    ...filters.types.map((t) => ({ key: `t:${t}`, label: TYPE_LABELS[t] || t, remove: () => setFilters({ types: filters.types.filter((x) => x !== t) }) })),
    ...(filters.stage !== 'ALL' ? [{ key: 'stage', label: STAGE_FILTER_LABELS[filters.stage], remove: () => setFilters({ stage: 'ALL' }) }] : []),
    ...(filters.repo !== 'ALL' ? [{ key: 'repo', label: filters.repo, remove: () => setFilters({ repo: 'ALL' }) }] : []),
    ...(filters.epic !== 'ALL' ? [{ key: 'epic', label: filters.epic === 'NONE' ? 'No epic' : filters.epic, remove: () => setFilters({ epic: 'ALL' }) }] : []),
    ...(filters.scope === 'scaffolded' ? [{ key: 'scope', label: 'Scaffolded only', remove: () => setFilters({ scope: 'all' }) }] : []),
  ];

  return (
    <Pane className="flex min-h-0 flex-col overflow-hidden">
      <div className="flex-none space-y-2.5 border-b border-line p-3">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-semibold">Tickets</h2>
          <span className="text-xs tabular-nums text-muted">{visible}</span>
          <span className="flex-1" />
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="sm">
                <ListFilter /> Filter{chips.length ? <b className="tabular-nums">{chips.length}</b> : null}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-3">
              <fieldset className="grid grid-cols-2 gap-x-3">
                <legend className="mb-1 text-xs text-muted">Status</legend>
                {Object.entries(READINESS_LABELS).map(([k, l]) => (
                  <CheckRow key={k} label={l} checked={filters.readiness.includes(k)} onChange={(v) => setFilters({ readiness: toggleIn(filters.readiness, k, v) })} />
                ))}
              </fieldset>
              <fieldset className="grid grid-cols-2 gap-x-3">
                <legend className="mb-1 text-xs text-muted">Type</legend>
                {Object.entries(TYPE_LABELS).map(([k, l]) => (
                  <CheckRow key={k} label={l} checked={filters.types.includes(k)} onChange={(v) => setFilters({ types: toggleIn(filters.types, k, v) })} />
                ))}
              </fieldset>
              <label className="grid gap-1 text-xs text-muted">
                Stage
                <select id="ticketStageFilter" className={selectCls} value={filters.stage} onChange={(e) => setFilters({ stage: e.target.value })}>
                  <option value="ALL">All stages</option>
                  {STAGE_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {STAGE_FILTER_LABELS[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs text-muted">
                Repository
                <select id="ticketRepoFilter" className={selectCls} value={filters.repo} onChange={(e) => setFilters({ repo: e.target.value })}>
                  <option value="ALL">All repositories</option>
                  {REPOS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs text-muted">
                Epic
                <select id="ticketEpicFilter" className={selectCls} value={filters.epic} onChange={(e) => setFilters({ epic: e.target.value })}>
                  <option value="ALL">All epics</option>
                  <option value="NONE">No epic</option>
                  {epicIds.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </label>
              <CheckRow
                label="Scaffolded tickets only (hide roadmap children with no workspace yet)"
                checked={filters.scope === 'scaffolded'}
                onChange={(v) => setFilters({ scope: v ? 'scaffolded' : 'all' })}
              />
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex gap-2">
          <Input
            type="search"
            id="ticketFilterSearch"
            value={filters.q}
            onChange={(e) => setFilters({ q: e.target.value })}
            placeholder="Search by ID or title"
            aria-label="Filter tickets by ID or title"
            autoComplete="off"
            className="min-w-0 flex-1"
          />
          <div className="flex flex-none gap-0.5 rounded-[9px] bg-fill p-0.5" role="group" aria-label="Layout">
            {(
              [
                [true, 'Outline', 'Epic stories on a numbered wave rail'],
                [false, 'Flat', 'Epic stories in one list, blocked first'],
              ] as const
            ).map(([wave, label, why]) => (
              <button
                key={label}
                type="button"
                title={why}
                aria-pressed={filters.wave === wave}
                onClick={() => setFilters({ wave })}
                className={cn('rounded-[7px] px-2.5 text-[12.5px] text-muted', filters.wave === wave && 'bg-seg-on text-fg shadow-[0_1px_3px_rgba(0,0,0,.2)]')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {(chips.length > 0 || active) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {chips.map((c) => (
              <FilterChip key={c.key} onRemove={c.remove}>
                {c.label}
              </FilterChip>
            ))}
            <button type="button" className="ml-auto text-[12px] text-muted hover:text-fg" onClick={reset} title="Clear every filter">
              Clear
            </button>
          </div>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-1.5 pb-2">
        {error && <p className="px-3 py-2 text-red">{error}</p>}
        {loading && !groups.length ? (
          <Empty>Loading tickets…</Empty>
        ) : groups.length === 0 ? (
          <div className="px-4 py-7 text-center text-muted">
            <p>No ticket matches these filters.</p>
            {active && (
              <Button variant="secondary" size="sm" className="mt-3" onClick={reset}>
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          groups.map((g) => <Group key={g.key} g={g} open={isOpen(g)} toggle={() => toggle(g)} selectedId={selectedId} onSelect={onSelect} />)
        )}
      </div>
      <div className="flex flex-none items-center gap-2.5 border-t border-line px-3.5 py-2 text-[11px] text-muted">
        <Pips stage="READY_FOR_TECH_SPEC" scaffolded />
        <span>Pips: refining, PO, tech spec, build, review, done. The coloured pip is where the ticket is now.</span>
      </div>
    </Pane>
  );
}
