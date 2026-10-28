import { useId, useMemo, useState, type ReactNode } from 'react'
import type { FeatureModule, Stage } from '@/api/types'
import { useWorkspace } from '@/api/workspace'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  READINESS_OPTIONS,
  REPOSITORIES,
  STAGES,
  TICKET_TYPES,
  projectTicketList,
  type EpicGroup,
  type PhaseGroup,
  type RepositoryName,
  type RowProgress,
  type TicketFilters,
  type VisibleRow,
} from './model'

const storyTracks = {
  icon: 'col-start-2 row-start-1',
  id: 'col-start-3 row-start-1',
  title: 'col-start-4 row-start-1',
  status: 'col-start-5 row-start-1',
  points: 'col-start-6 row-start-1',
} as const

const epicTracks = {
  icon: 'col-start-1 row-start-1',
  id: 'col-start-2 row-start-1',
  title: 'col-start-3 row-start-1',
  status: 'col-start-4 row-start-1',
  points: 'col-start-5 row-start-1',
} as const

const rowGrid = 'grid-cols-[18px_16px_62px_minmax(0,1fr)_max-content_52px]'
const focusRing = 'focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-ink'
const ghostButtonClass =
  'h-auto min-h-8 rounded-none border-0 bg-transparent px-2 text-xs font-semibold text-secondary shadow-none hover:bg-transparent hover:text-ink'

function emptyFilters(): TicketFilters {
  return {
    search: '',
    types: [],
    stage: 'all',
    repository: 'all',
    epic: 'all',
    readiness: [],
    scope: 'all',
  }
}

function withFlag<T>(values: T[], value: T, on: boolean): T[] {
  if (on) return values.includes(value) ? values : [...values, value]
  return values.filter((item) => item !== value)
}

function toggleMember(current: ReadonlySet<string>, key: string): Set<string> {
  const next = new Set(current)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  return next
}

function optionLabels<T extends string>(selected: T[], options: { id: T; label: string }[]): string[] {
  return options.filter((option) => selected.includes(option.id)).map((option) => option.label)
}

function summaryOrAll(labels: string[]): string {
  return labels.length > 0 ? labels.join(', ') : 'All'
}

function epicName(epic: string, options: { id: string; title: string }[]): string {
  if (epic === 'standalone') return 'Standalone'
  const option = options.find((item) => item.id === epic)
  if (option && option.title && option.title !== option.id) return option.title
  return epic
}

function epicOptionText(option: { id: string; title: string }): string {
  return option.title && option.title !== option.id ? `${option.id} ${option.title}` : option.id
}

function advancedLabels(filters: TicketFilters, options: { id: string; title: string }[]): string[] {
  const labels: string[] = []
  if (filters.stage !== 'all') labels.push(STAGES.find((stage) => stage.id === filters.stage)?.label ?? filters.stage)
  if (filters.repository !== 'all') labels.push(filters.repository)
  if (filters.epic !== 'all') labels.push(epicName(filters.epic, options))
  return labels
}

function filtersAreActive(filters: TicketFilters): boolean {
  return (
    filters.search.trim().length > 0 ||
    filters.types.length > 0 ||
    filters.stage !== 'all' ||
    filters.repository !== 'all' ||
    filters.epic !== 'all' ||
    filters.readiness.length > 0 ||
    filters.scope === 'scaffolded'
  )
}

function countLine(count: number, filters: TicketFilters, options: { id: string; title: string }[]): string {
  const noun = `${count} ${count === 1 ? 'ticket' : 'tickets'}`
  const parts: string[] = []
  const types = optionLabels(filters.types, TICKET_TYPES)
  if (types.length > 0) parts.push(types.join(', '))
  const readiness = optionLabels(filters.readiness, READINESS_OPTIONS)
  if (readiness.length > 0) parts.push(readiness.join(', '))
  if (filters.scope === 'scaffolded') parts.push('Scaffolded')
  parts.push(...advancedLabels(filters, options))
  const query = filters.search.trim()
  if (query) parts.push(query)
  if (parts.length === 0) return noun
  return `${noun} · ${parts.join(' · ')}`
}

function formatPoints(points: number): string {
  const rounded = Math.round(points * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function pointsLabel(points: number | null): string {
  if (points == null) return ''
  return `${formatPoints(points)} SP`
}

function statusTone(row: VisibleRow, selected: boolean): string {
  if (selected) return 'text-ink'
  if (row.statusKind === 'blocked') return 'text-blocked'
  if (row.statusKind === 'questions') return 'text-warn'
  if (row.statusKind === 'ready') return 'text-ready'
  return 'text-secondary'
}

function isStageValue(value: string): value is Stage | 'all' {
  return value === 'all' || STAGES.some((stage) => stage.id === value)
}

function isRepositoryValue(value: string): value is RepositoryName | 'all' {
  return value === 'all' || REPOSITORIES.some((repo) => repo === value)
}

function progressLabel(progress: RowProgress): string {
  return `${progress.red} blocked, ${progress.green} ready, ${progress.total} total`
}

function CollapseChevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" className={open ? 'rotate-90' : undefined}>
      <path d="M6 3.5 11 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function DownChevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" className={open ? 'rotate-180' : undefined}>
      <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function TypeGlyph({ type }: { type: VisibleRow['ticketType'] }) {
  if (type === 'EPIC') {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="1.5" y="1.5" width="8" height="8" />
        <rect x="6.5" y="6.5" width="8" height="8" />
      </svg>
    )
  }
  if (type === 'BUG') {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
        <ellipse cx="8" cy="9.2" rx="3" ry="3.3" />
        <path d="M8 5.8V3.2M5.6 4.4 4 2.8M10.4 4.4 12 2.8M5 8.4H2.6M13.4 8.4H11M5.4 12.2 3.6 14M10.6 12.2 12.4 14" />
      </svg>
    )
  }
  if (type === 'TASK') {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="2.25" y="2.25" width="11.5" height="11.5" />
        <path d="M4.8 8.2 7 10.3 11.3 5.8" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M4 1.75h5.2L13 5.5V14.25H4z" />
      <path d="M9.2 1.75V5.5H13" />
    </svg>
  )
}

function TypeIcon({ type, className, selected }: { type: VisibleRow['ticketType']; className: string; selected: boolean }) {
  const label = TICKET_TYPES.find((item) => item.id === type)?.label ?? 'Story'
  return (
    <span className={cn('relative inline-flex h-4 w-4 items-center justify-center', selected ? 'text-ink' : 'text-secondary', className)}>
      <span className="sr-only">{label}</span>
      <TypeGlyph type={type} />
    </span>
  )
}

function RowCells({
  row,
  selected,
  tracks,
}: {
  row: VisibleRow
  selected: boolean
  tracks: typeof storyTracks | typeof epicTracks
}) {
  return (
    <>
      <TypeIcon type={row.ticketType} selected={selected} className={tracks.icon} />
      <span className={cn(tracks.id, 'whitespace-nowrap text-xs font-semibold leading-[1.4] text-ink')}>{row.id}</span>
      {row.title && row.title.toUpperCase() !== row.id.toUpperCase() ? (
        <span className={cn(tracks.title, 'min-w-0 truncate text-[13px] font-semibold leading-[1.4] text-ink')}>{row.title}</span>
      ) : null}
      <span className={cn(tracks.status, 'whitespace-nowrap text-xs font-semibold leading-[1.4]', statusTone(row, selected))}>
        {row.statusWord}
      </span>
      <span className={cn(tracks.points, 'whitespace-nowrap text-xs font-semibold leading-[1.4] text-secondary')}>
        {pointsLabel(row.points)}
      </span>
    </>
  )
}

function ProgressBar({ progress, className }: { progress: RowProgress; className?: string }) {
  if (progress.total <= 0) return null
  return (
    <div className={cn('h-[3px] overflow-hidden rounded-none bg-line', className)} role="img" aria-label={progressLabel(progress)}>
      <div className="flex h-full">
        {progress.green > 0 ? <div className="h-full bg-ready" style={{ width: `${(progress.green / progress.total) * 100}%` }} /> : null}
        {progress.red > 0 ? <div className="h-full bg-blocked" style={{ width: `${(progress.red / progress.total) * 100}%` }} /> : null}
      </div>
    </div>
  )
}

function MapButton({ onClick }: { onClick: () => void }) {
  return (
    <div className={cn('grid gap-x-2 px-2', rowGrid)}>
      <Button type="button" variant="ghost" onClick={onClick} className={cn(ghostButtonClass, 'col-start-4 justify-start px-0')}>
        Map
      </Button>
    </div>
  )
}

function TicketButton({
  row,
  selected,
  onSelect,
  className,
}: {
  row: VisibleRow
  selected: boolean
  onSelect: (id: string) => void
  className?: string
}) {
  return (
    <button
      type="button"
      data-ticket-id={row.id}
      data-scaffolded={row.scaffolded ? 'true' : 'false'}
      aria-current={selected ? 'true' : undefined}
      title={row.title}
      onClick={() => onSelect(row.id)}
      className={cn(
        'col-span-6 row-start-1 grid min-w-0 grid-cols-subgrid items-center gap-x-2 gap-y-0.5 rounded-none border-0 bg-transparent p-0 text-left shadow-none hover:bg-transparent',
        focusRing,
        className,
      )}
    >
      <RowCells row={row} selected={selected} tracks={storyTracks} />
    </button>
  )
}

function RowEntry({
  row,
  selected,
  onSelect,
  onMap,
}: {
  row: VisibleRow
  selected: boolean
  onSelect: (id: string) => void
  onMap: (id: string) => void
}) {
  const showBar = row.progress != null && row.progress.total > 0
  return (
    <li>
      <div
        className={cn(
          'grid w-full items-center gap-x-2 gap-y-0.5 px-2 py-1.5',
          rowGrid,
          selected ? 'bg-accent-soft hover:bg-accent-soft' : 'bg-transparent hover:bg-hover',
        )}
      >
        <TicketButton row={row} selected={selected} onSelect={onSelect} />
        {showBar && row.progress ? <ProgressBar progress={row.progress} className="col-start-4 row-start-2" /> : null}
      </div>
      {selected && row.ticketType === 'EPIC' ? <MapButton onClick={() => onMap(row.id)} /> : null}
    </li>
  )
}

function WaveBlock({
  epicId,
  phase,
  collapsed,
  onToggle,
  selectedTicketId,
  onSelect,
  onMap,
}: {
  epicId: string
  phase: PhaseGroup
  collapsed: boolean
  onToggle: (key: string) => void
  selectedTicketId: string | null
  onSelect: (id: string) => void
  onMap: (id: string) => void
}) {
  const waveKey = `${epicId}::${phase.key}`
  return (
    <div>
      <button
        type="button"
        aria-expanded={!collapsed}
        onClick={() => onToggle(waveKey)}
        className={cn(
          'grid w-full items-center gap-x-2 gap-y-0.5 rounded-none border-0 border-t border-line bg-transparent px-2 py-1.5 text-left shadow-none hover:bg-hover',
          rowGrid,
          focusRing,
        )}
      >
        <span className="col-start-1 row-start-1 flex h-4 w-[18px] items-center justify-center text-secondary">
          <CollapseChevron open={!collapsed} />
        </span>
        <span className="col-start-4 row-start-1 min-w-0 whitespace-normal break-words text-xs font-semibold leading-[1.4] text-secondary normal-case">
          {phase.label}
        </span>
        <span
          className={cn(
            'col-start-5 row-start-1 whitespace-nowrap text-xs font-semibold leading-[1.4]',
            phase.statusKind === 'blocked' ? 'text-blocked' : 'text-secondary',
          )}
        >
          {phase.statusWord}
        </span>
      </button>
      {collapsed ? null : (
        <ul className="m-0 list-none p-0">
          {phase.rows.map((row) => (
            <RowEntry key={row.id} row={row} selected={selectedTicketId === row.id} onSelect={onSelect} onMap={onMap} />
          ))}
        </ul>
      )}
    </div>
  )
}

function EpicBlock({
  group,
  collapsed,
  collapsedWaves,
  selectedTicketId,
  onToggleEpic,
  onToggleWave,
  onSelect,
  onMap,
}: {
  group: EpicGroup
  collapsed: boolean
  collapsedWaves: ReadonlySet<string>
  selectedTicketId: string | null
  onToggleEpic: (id: string) => void
  onToggleWave: (key: string) => void
  onSelect: (id: string) => void
  onMap: (id: string) => void
}) {
  const row = group.epic
  const selected = selectedTicketId === row.id
  return (
    <section aria-label={row.title || row.id} className="flex flex-col border border-line">
      <div
        className={cn(
          'grid w-full items-center gap-x-2 gap-y-0.5 px-2 py-1.5',
          rowGrid,
          selected ? 'bg-accent-soft hover:bg-accent-soft' : 'bg-transparent hover:bg-hover',
        )}
      >
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-label={`${collapsed ? 'Expand' : 'Collapse'} ${row.title || row.id}`}
          onClick={() => onToggleEpic(row.id)}
          className={cn(
            'col-start-1 row-start-1 flex h-4 w-[18px] items-center justify-center self-start rounded-none border-0 bg-transparent p-0 shadow-none hover:bg-transparent',
            selected ? 'text-ink' : 'text-secondary',
            focusRing,
          )}
        >
          <CollapseChevron open={!collapsed} />
        </button>
        <button
          type="button"
          data-ticket-id={row.id}
          data-scaffolded={row.scaffolded ? 'true' : 'false'}
          aria-current={selected ? 'true' : undefined}
          title={row.title}
          onClick={() => onSelect(row.id)}
          className={cn(
            'col-span-5 col-start-2 row-start-1 grid min-w-0 grid-cols-subgrid items-center gap-x-2 gap-y-0.5 rounded-none border-0 bg-transparent p-0 text-left shadow-none hover:bg-transparent',
            focusRing,
          )}
        >
          <RowCells row={row} selected={selected} tracks={epicTracks} />
        </button>
        {row.progress && row.progress.total > 0 ? (
          <ProgressBar progress={row.progress} className="col-start-4 row-start-2" />
        ) : null}
      </div>
      {selected ? <MapButton onClick={() => onMap(row.id)} /> : null}
      {collapsed
        ? null
        : group.phases.map((phase) => (
            <WaveBlock
              key={`${row.id}-${phase.key}`}
              epicId={row.id}
              phase={phase}
              collapsed={collapsedWaves.has(`${row.id}::${phase.key}`)}
              onToggle={onToggleWave}
              selectedTicketId={selectedTicketId}
              onSelect={onSelect}
              onMap={onMap}
            />
          ))}
    </section>
  )
}

function ResetButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" onClick={onClick} className={ghostButtonClass}>
      Reset
    </Button>
  )
}

function ChoiceButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'h-auto min-h-8 w-full justify-start rounded-none border-0 bg-transparent px-2 text-left text-xs shadow-none hover:bg-hover hover:text-ink',
        pressed ? 'font-semibold text-ink' : 'font-normal text-secondary',
      )}
    >
      {children}
    </Button>
  )
}

function CheckRow({ label, checked, onCheckedChange }: { label: string; checked: boolean; onCheckedChange: (on: boolean) => void }) {
  const id = useId()
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex min-h-8 cursor-pointer items-center gap-2 rounded-none px-2 text-xs hover:bg-hover',
        checked ? 'font-semibold text-ink' : 'font-normal text-secondary',
      )}
    >
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(next === true)}
        className="size-4 shrink-0 border-line bg-transparent text-ink shadow-none data-[state=checked]:border-line data-[state=checked]:bg-transparent data-[state=checked]:text-ink"
      />
      <span className="min-w-0 leading-[1.4]">{label}</span>
    </label>
  )
}

function keepSelectOpen(event: { target: EventTarget | null; preventDefault: () => void }) {
  const target = event.target
  if (target instanceof Element && target.closest('[role="listbox"], [data-radix-select-content]')) {
    event.preventDefault()
  }
}

function FilterOpener({
  label,
  value,
  active,
  children,
}: {
  label: string
  value: string
  active: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-expanded={open}
          className="flex h-auto min-h-8 w-full items-center justify-between gap-2 rounded-none border-0 bg-transparent px-2 text-left text-xs font-semibold text-secondary shadow-none hover:bg-transparent hover:text-ink data-[state=open]:bg-transparent data-[state=open]:text-ink"
        >
          <span className="shrink-0">{label}</span>
          <span className="flex min-w-0 items-center gap-2">
            <span className={cn('min-w-0 truncate font-normal', active ? 'text-ink' : 'text-secondary')}>{value}</span>
            <DownChevron open={open} />
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        onFocusOutside={keepSelectOpen}
        onInteractOutside={keepSelectOpen}
        className="w-[var(--radix-popover-trigger-width)] rounded-none border border-line bg-surface p-1 text-ink shadow-none"
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}

function FilterSelect({
  label,
  value,
  onValueChange,
  children,
}: {
  label: string
  value: string
  onValueChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className="flex flex-col gap-1 px-2 py-1 text-xs text-secondary">
      {label}
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger aria-label={label} className="h-8 w-full rounded-none border border-line bg-elevated text-xs text-ink shadow-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="rounded-none border border-line bg-surface text-ink shadow-none">
          {children}
        </SelectContent>
      </Select>
    </label>
  )
}

const selectItemClass =
  'min-h-8 text-xs focus:bg-hover focus:text-ink data-[highlighted]:bg-hover data-[highlighted]:text-ink'

export const TicketList: FeatureModule['Component'] = function TicketList() {
  const baseId = useId()
  const { overview, loading, selectedTicketId, selectTicket, openOverlay } = useWorkspace()
  const [filters, setFilters] = useState<TicketFilters>(emptyFilters)
  const [view, setView] = useState<'grouped' | 'flat'>('grouped')
  const [collapsedEpics, setCollapsedEpics] = useState<ReadonlySet<string>>(() => new Set())
  const [collapsedWaves, setCollapsedWaves] = useState<ReadonlySet<string>>(() => new Set())

  const projection = useMemo(() => {
    if (!overview) return null
    return projectTicketList(overview.tickets ?? [], overview.epicHierarchies ?? {}, filters)
  }, [overview, filters])

  const count = projection == null ? null : view === 'flat' ? projection.flatCount : projection.groupedCount
  const hasAny = overview != null && ((overview.tickets?.length ?? 0) > 0 || Object.keys(overview.epicHierarchies ?? {}).length > 0)
  const epicOptions = projection?.epicOptions ?? []
  const active = filtersAreActive(filters)
  const countText =
    projection == null || count == null ? (loading ? '…' : '0 tickets') : countLine(count, filters, projection.epicOptions)

  function patch(next: Partial<TicketFilters>) {
    setFilters((current) => ({ ...current, ...next }))
  }

  function reset() {
    setFilters(emptyFilters())
  }

  function openMap(epicId: string) {
    openOverlay('epic-diagram', { epicId })
  }

  const knownEpic =
    filters.epic === 'all' || filters.epic === 'standalone' || epicOptions.some((option) => option.id === filters.epic)
  const advanced = advancedLabels(filters, epicOptions)
  const quietLine = 'm-0 px-2 py-2 text-xs leading-[1.4] text-secondary'

  let body: ReactNode
  if (projection == null) {
    body = <p className={quietLine}>{loading ? 'Loading tickets' : 'No tickets yet'}</p>
  } else if (count === 0) {
    body = <p className={quietLine}>{hasAny ? 'No tickets match these filters.' : 'No tickets yet'}</p>
  } else if (view === 'flat') {
    body = (
      <ul className="m-0 list-none p-2">
        {projection.flat.map((row) => (
          <RowEntry key={row.id} row={row} selected={selectedTicketId === row.id} onSelect={selectTicket} onMap={openMap} />
        ))}
      </ul>
    )
  } else {
    body = (
      <div className="flex flex-col gap-2 p-2">
        {projection.groups.map((group) => (
          <EpicBlock
            key={group.epic.id}
            group={group}
            collapsed={collapsedEpics.has(group.epic.id)}
            collapsedWaves={collapsedWaves}
            selectedTicketId={selectedTicketId}
            onToggleEpic={(id) => setCollapsedEpics((current) => toggleMember(current, id))}
            onToggleWave={(key) => setCollapsedWaves((current) => toggleMember(current, key))}
            onSelect={selectTicket}
            onMap={openMap}
          />
        ))}
        {projection.standalone.length > 0 ? (
          <section aria-label="Standalone">
            <h3 className="m-0 px-2 pb-1 pt-1 text-xs font-semibold leading-[1.4] text-secondary">Standalone</h3>
            <ul className="m-0 list-none p-0">
              {projection.standalone.map((row) => (
                <RowEntry key={row.id} row={row} selected={selectedTicketId === row.id} onSelect={selectTicket} onMap={openMap} />
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    )
  }

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden bg-surface text-ink" aria-labelledby={`${baseId}-heading`}>
      <div className="shrink-0 border-b border-line">
        <div className="flex items-start justify-between gap-2 px-2 pt-2">
          <h2 id={`${baseId}-heading`} className="m-0 text-sm font-semibold leading-[1.4] text-ink">
            Tickets
          </h2>
          {active ? <ResetButton onClick={reset} /> : null}
        </div>
        <p className="m-0 break-words px-2 pb-2 text-xs font-normal leading-[1.4] text-secondary" aria-live="polite">
          {countText}
        </p>
        <div className="px-2 pb-2">
          <Input
            id={`${baseId}-search`}
            type="search"
            value={filters.search}
            placeholder="Search by ID or title"
            aria-label="Search tickets by ID or title"
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => patch({ search: event.target.value })}
            className="h-8 w-full appearance-none rounded-none border border-line bg-elevated px-2 text-xs text-ink shadow-none placeholder:text-muted focus:bg-elevated"
          />
        </div>
        <div className="flex flex-col">
          <FilterOpener label="Type" active={filters.types.length > 0} value={summaryOrAll(optionLabels(filters.types, TICKET_TYPES))}>
            <div role="group" aria-label="Type">
              {TICKET_TYPES.map((type) => (
                <CheckRow
                  key={type.id}
                  label={type.label}
                  checked={filters.types.includes(type.id)}
                  onCheckedChange={(on) => patch({ types: withFlag(filters.types, type.id, on) })}
                />
              ))}
            </div>
          </FilterOpener>
          <FilterOpener
            label="Status"
            active={filters.readiness.length > 0}
            value={summaryOrAll(optionLabels(filters.readiness, READINESS_OPTIONS))}
          >
            <div role="group" aria-label="Status">
              {READINESS_OPTIONS.map((option) => (
                <CheckRow
                  key={option.id}
                  label={option.label}
                  checked={filters.readiness.includes(option.id)}
                  onCheckedChange={(on) => patch({ readiness: withFlag(filters.readiness, option.id, on) })}
                />
              ))}
            </div>
          </FilterOpener>
          <FilterOpener label="Scope" active={filters.scope === 'scaffolded'} value={filters.scope === 'scaffolded' ? 'Scaffolded' : 'All roadmap'}>
            <div role="group" aria-label="Scope">
              <ChoiceButton pressed={filters.scope === 'all'} onClick={() => patch({ scope: 'all' })}>
                All roadmap
              </ChoiceButton>
              <ChoiceButton pressed={filters.scope === 'scaffolded'} onClick={() => patch({ scope: 'scaffolded' })}>
                Scaffolded
              </ChoiceButton>
            </div>
          </FilterOpener>
          <FilterOpener label="Filters" active={advanced.length > 0} value={summaryOrAll(advanced)}>
            <div role="group" aria-label="Filters" className="flex flex-col gap-1">
              <FilterSelect
                label="Stage"
                value={filters.stage}
                onValueChange={(value) => {
                  if (isStageValue(value)) patch({ stage: value })
                }}
              >
                <SelectItem value="all" className={selectItemClass}>
                  All stages
                </SelectItem>
                {STAGES.map((stage) => (
                  <SelectItem key={stage.id} value={stage.id} className={selectItemClass}>
                    {stage.label}
                  </SelectItem>
                ))}
              </FilterSelect>
              <FilterSelect
                label="Repository"
                value={filters.repository}
                onValueChange={(value) => {
                  if (isRepositoryValue(value)) patch({ repository: value })
                }}
              >
                <SelectItem value="all" className={selectItemClass}>
                  All repositories
                </SelectItem>
                {REPOSITORIES.map((repo) => (
                  <SelectItem key={repo} value={repo} className={selectItemClass}>
                    {repo}
                  </SelectItem>
                ))}
              </FilterSelect>
              <FilterSelect label="Epic" value={filters.epic} onValueChange={(value) => patch({ epic: value })}>
                <SelectItem value="all" className={selectItemClass}>
                  All epics
                </SelectItem>
                <SelectItem value="standalone" className={selectItemClass}>
                  Standalone
                </SelectItem>
                {epicOptions.map((option) => (
                  <SelectItem key={option.id} value={option.id} className={selectItemClass}>
                    {epicOptionText(option)}
                  </SelectItem>
                ))}
                {!knownEpic ? (
                  <SelectItem value={filters.epic} className={selectItemClass}>
                    {filters.epic}
                  </SelectItem>
                ) : null}
              </FilterSelect>
            </div>
          </FilterOpener>
        </div>
        <div className="mt-2 border-t border-line-subtle pt-1">
          <FilterOpener label="List" active={view === 'flat'} value={view === 'grouped' ? 'By wave' : 'Flat'}>
            <div role="group" aria-label="List">
              <ChoiceButton pressed={view === 'grouped'} onClick={() => setView('grouped')}>
                By wave
              </ChoiceButton>
              <ChoiceButton pressed={view === 'flat'} onClick={() => setView('flat')}>
                Flat
              </ChoiceButton>
            </div>
          </FilterOpener>
        </div>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="pb-2">{body}</div>
      </ScrollArea>
    </section>
  )
}
