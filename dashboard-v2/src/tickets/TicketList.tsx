import { useState } from 'react';
import { ChevronRight, ListFilter, RotateCcw } from 'lucide-react';
import { Pane } from '@/components/shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { ChecklistChip, DevopsChip, Dot, Empty, StageBar } from './bits';
import {
  READINESS_LABELS,
  REPOS,
  ROW_STATE_COLOR,
  STAGE_COLOR,
  STAGE_FILTER_LABELS,
  STAGE_LABELS,
  STAGE_ORDER,
  TYPE_LABELS,
  filterSummary,
  hasActiveFilters,
  readinessCounts,
  stageCounts,
  rowState,
  type Filters,
  type Row,
  type TicketGroup,
} from './model';

function RowItem({ row, selected, onSelect }: { row: Row; selected: boolean; onSelect: (r: Row) => void }) {
  const color = STAGE_COLOR[row.stage || ''] || ROW_STATE_COLOR[rowState(row)];
  const stageText = row.scaffolded ? STAGE_LABELS[row.stage || ''] || 'No stage' : 'Not scaffolded';
  const meta = [
    row.sp ? `${row.sp} SP` : '',
    row.scaffolded ? (row.red + row.green > 0 ? `${row.green} of ${row.green + row.red} criteria ready` : 'Not refined yet') : '',
  ].filter(Boolean);
  const title = row.title.trim();
  const showTitle = title && title.toUpperCase() !== row.id.toUpperCase();
  return (
    <button
      type="button"
      data-ticket-id={row.id}
      aria-selected={selected}
      onClick={() => onSelect(row)}
      className={cn(
        'flex w-full items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors',
        selected ? 'bg-accent text-accent-ink' : 'hover:bg-fill',
        !row.scaffolded && !selected && 'opacity-80',
      )}
    >
      {row.order != null && (
        <span
          title={`Implementation step ${row.order}`}
          className={cn('mt-px grid size-6 flex-none place-items-center rounded-lg font-mono text-[11px] font-semibold', selected ? 'bg-white/25' : '')}
          style={selected ? undefined : { background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}
        >
          {row.order}
        </span>
      )}
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[12px] font-semibold">{row.id}</span>
          {row.type !== 'STORY' && (
            <Badge variant={selected ? 'default' : 'accent'} className={selected ? 'bg-white/25 text-inherit' : 'bg-fill text-accent-text'}>
              {(TYPE_LABELS[row.type] || row.type).toUpperCase()}
            </Badge>
          )}
          {row.jiraStale && <Badge variant="red" title="Jira changed after refinement">JIRA</Badge>}
          {row.siblingStale && <Badge variant="amber" title="A sibling story's contract changed">CONTRACT</Badge>}
          {!selected && <DevopsChip row={row} />}
          {!selected && <ChecklistChip checklist={row.checklist} />}
          <span className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap text-[11.5px] font-semibold" style={selected ? undefined : { color }}>
            {selected ? <span className="size-2 rounded-full bg-current" /> : <Dot color={color} />}
            {stageText}
          </span>
        </span>
        {showTitle && <span className="line-clamp-2 text-[13px] leading-snug">{title}</span>}
        <span className={cn('text-[11.5px] tabular-nums', selected ? 'text-white/80' : 'text-faint')}>
          {meta.join(' · ')}
          {row.po > 0 && (
            <>
              {meta.length ? ' · ' : ''}
              <span style={selected ? undefined : { color: 'var(--violet)' }}>
                {row.po} PO {row.po === 1 ? 'question' : 'questions'}
              </span>
            </>
          )}
        </span>
      </span>
    </button>
  );
}

function Group({
  g,
  filters,
  collapsed,
  toggle,
  selectedId,
  onSelect,
}: {
  g: TicketGroup;
  filters: Filters;
  collapsed: Set<string>;
  toggle: (k: string) => void;
  selectedId: string | null;
  onSelect: (r: Row) => void;
}) {
  const open = !collapsed.has(g.key);
  const isEpic = g.epicId !== null;
  const counts = stageCounts(g.all);
  const noun = isEpic ? (g.all.length === 1 ? 'story' : 'stories') : g.all.length === 1 ? 'ticket' : 'tickets';
  const filtered = g.shown.length < g.all.length;
  return (
    <section className="my-2 rounded-2xl border border-line px-1 pb-1.5 pt-1">
      <div className="px-2 pb-2.5 pt-2">
        <button type="button" className="flex w-full items-start gap-2 text-left" aria-expanded={open} onClick={() => toggle(g.key)}>
          <ChevronRight className={cn('mt-1 size-3 flex-none text-faint transition-transform', open && 'rotate-90')} />
          <span className="grid min-w-0 flex-1 gap-px">
            <span className="text-[10.5px] font-bold uppercase tracking-[.06em] text-accent-text">{isEpic ? `Epic ${g.epicId}` : 'Group'}</span>
            <span className="text-[13.5px] font-semibold leading-snug">{g.title || (isEpic ? 'Epic not in this workspace' : 'Standalone')}</span>
          </span>
          <span className="mt-0.5 whitespace-nowrap text-[11.5px] tabular-nums text-faint">
            {g.all.length} {noun}
            {filtered ? ` · ${g.shown.length} shown` : ''}
          </span>
        </button>
        {counts.length > 0 && (
          <>
            <StageBar counts={counts} className="my-2" />
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-muted">
              {counts.map((c) => (
                <span key={c.stage} className="inline-flex items-center gap-1.5">
                  <Dot color={STAGE_COLOR[c.stage]} />
                  <b className="font-semibold tabular-nums text-fg">{c.n}</b> {STAGE_LABELS[c.stage].toLowerCase()}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
      {open && (
        <>
          {g.epicRow && <RowItem row={g.epicRow} selected={g.epicRow.id === selectedId} onSelect={onSelect} />}
          {g.waves.length > 0
            ? g.waves.map((w) => {
                const wo = !collapsed.has(w.key);
                const done = w.all.filter((r) => r.stage === 'DONE').length;
                const sp = w.all.reduce((a, r) => a + (r.sp || 0), 0);
                const unsized = w.all.filter((r) => !r.sp).length;
                return (
                  <div key={w.key}>
                    <button
                      type="button"
                      aria-expanded={wo}
                      onClick={() => toggle(w.key)}
                      className="mt-1.5 grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 rounded-[10px] bg-surface-2 px-2.5 py-2 text-left hover:bg-surface-3"
                    >
                      <span className="whitespace-nowrap rounded-md bg-surface-3 px-1.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[.05em]">Wave</span>
                      <span className="text-[12.5px] font-semibold leading-snug">{w.name}</span>
                      <ChevronRight className={cn('size-3 text-faint transition-transform', wo && 'rotate-90')} />
                      <span className="col-span-full flex items-center gap-2 text-[11.5px] tabular-nums text-faint">
                        <StageBar counts={stageCounts(w.all)} className="h-1 w-16 flex-none" />
                        {done} of {w.all.length} done · {sp} SP{unsized ? ` + ${unsized} not sized` : ''}
                        {w.rows.length < w.all.length ? ` · ${w.rows.length} shown` : ''}
                      </span>
                    </button>
                    {wo && (
                      <div className="ml-3.5 mt-0.5 border-l border-line pl-1">
                        {w.rows.map((r) => (
                          <RowItem key={r.id} row={r} selected={r.id === selectedId} onSelect={onSelect} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            : g.flat.map((r) => <RowItem key={r.id} row={r} selected={r.id === selectedId} onSelect={onSelect} />)}
        </>
      )}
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

const toggleIn = (list: string[], v: string, on: boolean) => (on ? [...new Set([...list, v])] : list.filter((x) => x !== v));
const selectCls = 'h-8 w-full rounded-md border-0 bg-fill px-2 text-[13px] text-fg';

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

export function TicketList({ groups, visible, rows, filters, setFilters, reset, selectedId, onSelect, epicIds, loading, error }: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const toggle = (k: string) =>
    setCollapsed((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const counts = readinessCounts(rows);
  const activeSeg = filters.readiness.length === 0 ? 'ALL' : filters.readiness.length === 1 ? filters.readiness[0] : null;
  const active = hasActiveFilters(filters);
  const advancedCount = [filters.stage !== 'ALL', filters.repo !== 'ALL', filters.epic !== 'ALL'].filter(Boolean).length;

  return (
    <Pane className="flex min-h-0 flex-col overflow-hidden">
      <div className="flex-none space-y-2.5 border-b border-line p-3">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-semibold">Tickets</h2>
          <span className="rounded-full bg-fill px-2 py-px text-xs tabular-nums text-muted">{visible}</span>
          <button
            type="button"
            className="ml-auto text-xs text-muted hover:text-fg"
            title="Group epic children by implementation wave, or show a flat list"
            onClick={() => setFilters({ wave: !filters.wave })}
          >
            Group by <b className="text-fg">{filters.wave ? 'epic and wave' : 'epic only'}</b>
          </button>
        </div>
        <Input
          type="search"
          id="ticketFilterSearch"
          value={filters.q}
          onChange={(e) => setFilters({ q: e.target.value })}
          placeholder="Filter by ID or title"
          aria-label="Filter tickets by ID or title"
          autoComplete="off"
        />
        <div className="flex gap-0.5 rounded-[9px] bg-fill p-0.5" role="group" aria-label="Show tickets by status">
          {(
            [
              ['ALL', 'All'],
              ['READY', 'Ready'],
              ['BLOCKED', 'Blocked'],
              ['PO', 'PO'],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              aria-pressed={activeSeg === k}
              onClick={() => setFilters({ readiness: k === 'ALL' ? [] : [k] })}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-[7px] py-1 text-[12.5px] text-muted',
                activeSeg === k && 'bg-seg-on text-fg shadow-[0_1px_3px_rgba(0,0,0,.2)]',
              )}
            >
              {l}
              <span className={cn('tabular-nums text-faint', k === 'BLOCKED' && counts.BLOCKED > 0 && 'text-red')}>{counts[k]}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="sm">
                Type{filters.types.length ? <b>{filters.types.map((t) => TYPE_LABELS[t]).join(', ')}</b> : null}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-52">
              {Object.entries(TYPE_LABELS).map(([k, l]) => (
                <CheckRow key={k} label={l} checked={filters.types.includes(k)} onChange={(v) => setFilters({ types: toggleIn(filters.types, k, v) })} />
              ))}
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="sm">
                Status{filters.readiness.length ? <b>{filters.readiness.map((k) => READINESS_LABELS[k]).join(', ')}</b> : null}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-56">
              {Object.entries(READINESS_LABELS).map(([k, l]) => (
                <CheckRow key={k} label={l} checked={filters.readiness.includes(k)} onChange={(v) => setFilters({ readiness: toggleIn(filters.readiness, k, v) })} />
              ))}
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="sm">
                Scope <b>{filters.scope === 'all' ? 'All roadmap' : 'Scaffolded'}</b>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-56 space-y-1">
              <p className="text-xs text-muted">Roadmap children appear before their workspace is scaffolded.</p>
              <Button variant={filters.scope === 'all' ? 'default' : 'secondary'} size="sm" className="w-full" onClick={() => setFilters({ scope: 'all' })}>
                All roadmap
              </Button>
              <Button variant={filters.scope === 'scaffolded' ? 'default' : 'secondary'} size="sm" className="w-full" onClick={() => setFilters({ scope: 'scaffolded' })}>
                Scaffolded only
              </Button>
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" size="sm">
                <ListFilter /> Filters{advancedCount ? <b>{advancedCount}</b> : null}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 space-y-3">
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
                  <option value="NONE">Standalone</option>
                  {epicIds.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </label>
            </PopoverContent>
          </Popover>
          {active && (
            <Button variant="ghost" size="sm" onClick={reset} title="Clear every filter">
              <RotateCcw /> Reset
            </Button>
          )}
        </div>
        {active && <p className="text-[11.5px] text-faint">{filterSummary(filters, visible)}</p>}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-2">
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
          groups.map((g) => <Group key={g.key} g={g} filters={filters} collapsed={collapsed} toggle={toggle} selectedId={selectedId} onSelect={onSelect} />)
        )}
      </div>
    </Pane>
  );
}
