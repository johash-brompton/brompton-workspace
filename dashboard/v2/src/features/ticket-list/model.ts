import type {
  EpicChild,
  EpicHierarchy,
  Stage,
  Ticket,
  TicketType,
} from '@/api/types'

export const TICKET_TYPES: { id: TicketType; label: string }[] = [
  { id: 'STORY', label: 'Story' },
  { id: 'BUG', label: 'Bug' },
  { id: 'EPIC', label: 'Epic' },
  { id: 'TASK', label: 'Task' },
]

export const STAGES: { id: Stage; label: string }[] = [
  { id: 'REFINING', label: 'Refining' },
  { id: 'BLOCKED_ON_PO', label: 'Blocked on PO' },
  { id: 'READY_FOR_TECH_SPEC', label: 'Ready for tech spec' },
  { id: 'READY_TO_IMPLEMENT', label: 'Ready to implement' },
  { id: 'IN_REVIEW', label: 'In review' },
  { id: 'DONE', label: 'Done' },
]

export const REPOSITORIES = [
  'brompton-vsf',
  'brompton-cornerstone',
  'brompton-integrations',
] as const

export type RepositoryName = (typeof REPOSITORIES)[number]

export type ReadinessFlag = 'blocked' | 'questions' | 'ready'

export const READINESS_OPTIONS: { id: ReadinessFlag; label: string }[] = [
  { id: 'blocked', label: 'Blocked' },
  { id: 'questions', label: 'Open questions' },
  { id: 'ready', label: 'Ready' },
]

export type TicketFilters = {
  search: string
  types: TicketType[]
  stage: Stage | 'all'
  repository: RepositoryName | 'all'
  epic: string
  readiness: ReadinessFlag[]
  scope: 'all' | 'scaffolded'
}

export type RowProgress = { total: number; green: number; red: number }

export type VisibleRow = {
  id: string
  title: string
  ticketType: TicketType
  statusWord: string
  statusKind: 'blocked' | 'questions' | 'ready' | 'none'
  scaffolded: boolean
  points: number | null
  progress: RowProgress | null
}

export type PhaseGroup = {
  key: string
  label: string
  rows: VisibleRow[]
  statusWord: string
  statusKind: 'blocked' | 'ready' | 'none'
}

export type EpicGroup = {
  epic: VisibleRow
  phases: PhaseGroup[]
}

export type TicketListProjection = {
  epicOptions: { id: string; title: string }[]
  groups: EpicGroup[]
  standalone: VisibleRow[]
  flat: VisibleRow[]
  groupedCount: number
  flatCount: number
}

type Item = {
  id: string
  title: string
  ticketType: TicketType
  parentEpicId: string | null
  phase: string
  stage: Stage | null
  statusColor: 'RED' | 'GREEN' | 'UNKNOWN' | null
  openPoQuestionsCount: number
  scaffolded: boolean
  repositories: string[]
  hasManifest: boolean
  implementationOrder: number | null
  points: number | null
  progress: RowProgress | null
  sourceIndex: number
  blocked: boolean
  ready: boolean
}

const READY_STAGES = new Set<Stage>(['READY_FOR_TECH_SPEC', 'READY_TO_IMPLEMENT', 'DONE'])

function blankItem(id: string, sourceIndex: number): Item {
  return {
    id,
    title: id,
    ticketType: 'STORY',
    parentEpicId: null,
    phase: '',
    stage: null,
    statusColor: null,
    openPoQuestionsCount: 0,
    scaffolded: false,
    repositories: [],
    hasManifest: false,
    implementationOrder: null,
    points: null,
    progress: null,
    sourceIndex,
    blocked: false,
    ready: false,
  }
}

function headerOnly(id: string): Item {
  const item = blankItem(id, Number.MAX_SAFE_INTEGER)
  item.ticketType = 'EPIC'
  item.title = id
  return item
}

function classify(item: Item): void {
  item.blocked = item.statusColor === 'RED' || item.stage === 'BLOCKED_ON_PO'
  item.ready = !item.blocked && (item.statusColor === 'GREEN' || (item.stage != null && READY_STAGES.has(item.stage)))
}

function collectItems(tickets: Ticket[], hierarchies: Record<string, EpicHierarchy>): Item[] {
  const byId = new Map<string, Item>()
  let nextIndex = 0

  const create = (id: string): Item => {
    const item = blankItem(id, nextIndex)
    nextIndex += 1
    byId.set(id, item)
    return item
  }

  for (const ticket of tickets) {
    const manifest = ticket.manifest
    if (!manifest?.ticketId) continue
    const item = create(manifest.ticketId)
    item.title = manifest.title || manifest.ticketId
    item.ticketType = manifest.ticketType
    item.parentEpicId = manifest.parentEpicId
    item.phase = manifest.implementationPhase ?? ''
    item.stage = manifest.workflowStage ?? null
    item.openPoQuestionsCount = manifest.openPoQuestionsCount ?? 0
    item.scaffolded = true
    item.repositories = manifest.targetRepositories ?? []
    item.hasManifest = true
    item.implementationOrder = manifest.implementationOrder ?? null
    item.points = positivePoints(manifest.devStoryPoints?.total)
  }

  for (const [epicId, hierarchy] of Object.entries(hierarchies)) {
    const item = byId.get(epicId) ?? create(epicId)
    item.ticketType = 'EPIC'
    item.progress = {
      total: hierarchy.progress?.total ?? 0,
      green: hierarchy.progress?.green ?? 0,
      red: hierarchy.progress?.red ?? 0,
    }
    const estimate = (hierarchy as EpicHierarchy & { estimatedDevSpTotal?: number }).estimatedDevSpTotal
    const epicPoints = positivePoints(estimate)
    if (epicPoints != null) item.points = epicPoints
    if (!item.title || item.title === epicId) item.title = hierarchy.title || epicId
    if (!item.hasManifest) {
      item.stage = hierarchy.workflowStage
      item.scaffolded = hierarchy.scaffolded
    }
  }

  for (const [epicId, hierarchy] of Object.entries(hierarchies)) {
    for (const child of hierarchy.children ?? []) {
      applyChild(byId.get(child.ticketId) ?? create(child.ticketId), child, epicId)
    }
  }

  for (const item of byId.values()) classify(item)
  return [...byId.values()]
}

function applyChild(item: Item, child: EpicChild, epicId: string): void {
  item.statusColor = child.statusColor
  item.parentEpicId = child.parentEpicId || item.parentEpicId || epicId
  if (child.implementationPhase) item.phase = child.implementationPhase
  item.implementationOrder = child.implementationOrder
  item.scaffolded = child.scaffolded
  if (!item.hasManifest) {
    item.title = child.title || item.title
    if (item.ticketType !== 'EPIC') item.ticketType = child.ticketType
    item.stage = child.workflowStage
    item.openPoQuestionsCount = child.openPoQuestionsCount ?? 0
  }
  if (item.points == null) item.points = positivePoints(child.devStoryPoints?.total)
}

function matches(item: Item, filters: TicketFilters, query: string): boolean {
  if (query) {
    const fields = [item.id, item.title, item.parentEpicId ?? '', item.ticketType, item.phase]
    if (!fields.some((field) => field.toLowerCase().includes(query))) return false
  }
  if (filters.types.length > 0 && !filters.types.includes(item.ticketType)) return false
  if (filters.stage !== 'all' && item.stage !== filters.stage) return false
  if (filters.repository !== 'all') {
    const childWithoutManifest = item.parentEpicId != null && !item.hasManifest
    if (!childWithoutManifest && !item.repositories.includes(filters.repository)) return false
  }
  if (filters.epic === 'standalone') {
    if (item.parentEpicId != null || item.ticketType === 'EPIC') return false
  } else if (filters.epic !== 'all' && item.id !== filters.epic && item.parentEpicId !== filters.epic) {
    return false
  }
  if (filters.scope === 'scaffolded' && !item.scaffolded) return false
  if (filters.readiness.length > 0) {
    const hit = filters.readiness.some((flag) => {
      if (flag === 'blocked') return item.blocked
      if (flag === 'questions') return item.openPoQuestionsCount > 0
      return item.ready
    })
    if (!hit) return false
  }
  return true
}

function stageLabel(stage: Stage | null): string {
  if (!stage) return ''
  return STAGES.find((item) => item.id === stage)?.label ?? ''
}

function statusOf(item: Item): Pick<VisibleRow, 'statusWord' | 'statusKind'> {
  if (item.ticketType === 'EPIC' && item.progress) {
    if (item.progress.red > 0) return { statusWord: `${item.progress.red} blocked`, statusKind: 'blocked' }
    if (item.progress.green > 0) return { statusWord: `${item.progress.green} ready`, statusKind: 'ready' }
    return { statusWord: '', statusKind: 'none' }
  }
  if (item.blocked) return { statusWord: 'Blocked', statusKind: 'blocked' }
  if (item.openPoQuestionsCount > 0) return { statusWord: 'Open questions', statusKind: 'questions' }
  const label = stageLabel(item.stage)
  if (!label) return { statusWord: '', statusKind: 'none' }
  return { statusWord: label, statusKind: item.ready ? 'ready' : 'none' }
}

function positivePoints(total: number | null | undefined): number | null {
  return typeof total === 'number' && total > 0 ? total : null
}

function phaseStatus(children: Item[]): Pick<PhaseGroup, 'statusWord' | 'statusKind'> {
  const blocked = children.filter((child) => child.blocked).length
  if (blocked > 0) return { statusWord: `${blocked} blocked`, statusKind: 'blocked' }
  const ready = children.filter((child) => child.ready).length
  if (ready > 0) return { statusWord: `${ready} ready`, statusKind: 'ready' }
  return { statusWord: '', statusKind: 'none' }
}

function toVisible(item: Item): VisibleRow {
  return {
    id: item.id,
    title: item.title,
    ticketType: item.ticketType,
    scaffolded: item.scaffolded,
    points: item.points,
    progress: item.ticketType === 'EPIC' ? item.progress : null,
    ...statusOf(item),
  }
}

function byPhaseOrder(a: Item, b: Item): number {
  const ao = a.implementationOrder ?? Number.POSITIVE_INFINITY
  const bo = b.implementationOrder ?? Number.POSITIVE_INFINITY
  if (ao !== bo) return ao - bo
  return a.id.localeCompare(b.id, undefined, { numeric: true })
}

function flatBucket(item: Item): number {
  if (item.blocked) return 0
  if (item.stage === 'DONE') return 2
  return 1
}

function phaseLabel(phase: string): string {
  return phase.trim() ? phase : 'No phase'
}

function orderedPhaseKeys(hierarchy: EpicHierarchy | undefined, present: string[]): string[] {
  const preferred = hierarchy?.phases?.map((phase) => phase.name) ?? []
  const seen = new Set<string>()
  const ordered: string[] = []
  for (const name of preferred) {
    if (!present.includes(name) || seen.has(name)) continue
    seen.add(name)
    ordered.push(name)
  }
  const rest = present.filter((name) => !seen.has(name))
  rest.sort((a, b) => {
    if (!a) return 1
    if (!b) return -1
    return a.localeCompare(b, undefined, { numeric: true })
  })
  return [...ordered, ...rest]
}

function epicOptionsFrom(items: Item[]): { id: string; title: string }[] {
  const titles = new Map<string, string>()
  for (const item of items) {
    if (item.ticketType === 'EPIC') titles.set(item.id, item.title || item.id)
    if (item.parentEpicId && !titles.has(item.parentEpicId)) titles.set(item.parentEpicId, item.parentEpicId)
  }
  return [...titles.entries()]
    .map(([id, title]) => ({ id, title }))
    .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
}

export function projectTicketList(
  tickets: Ticket[],
  hierarchies: Record<string, EpicHierarchy>,
  filters: TicketFilters,
): TicketListProjection {
  const items = collectItems(tickets, hierarchies)
  const query = filters.search.trim().toLowerCase()
  const match = (item: Item) => matches(item, filters, query)

  const byParent = new Map<string, Item[]>()
  const groupIds = new Set<string>(Object.keys(hierarchies))
  for (const item of items) {
    if (item.ticketType === 'EPIC') groupIds.add(item.id)
    if (item.parentEpicId) {
      groupIds.add(item.parentEpicId)
      const siblings = byParent.get(item.parentEpicId)
      if (siblings) siblings.push(item)
      else byParent.set(item.parentEpicId, [item])
    }
  }

  const byId = new Map(items.map((item) => [item.id, item]))
  const hierarchyOrder = Object.keys(hierarchies)
  const restIds = [...groupIds].filter((id) => !hierarchyOrder.includes(id))
  restIds.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  const groupOrder = [...hierarchyOrder, ...restIds]

  const visibleGroupIds = groupOrder.filter((epicId) => {
    const epic = byId.get(epicId)
    const kids = byParent.get(epicId) ?? []
    return (epic != null && match(epic)) || kids.some(match)
  })
  const visibleSet = new Set(visibleGroupIds)

  const groups: EpicGroup[] = []
  for (const epicId of visibleGroupIds) {
    const epic = byId.get(epicId) ?? headerOnly(epicId)
    const kids = (byParent.get(epicId) ?? []).filter((child) => match(child) && !visibleSet.has(child.id))
    const present = [...new Set(kids.map((child) => child.phase))]
    const phases: PhaseGroup[] = orderedPhaseKeys(hierarchies[epicId], present)
      .map((phase) => {
        const children = kids.filter((child) => child.phase === phase).sort(byPhaseOrder)
        return {
          key: phase || 'none',
          label: phaseLabel(phase),
          rows: children.map(toVisible),
          ...phaseStatus(children),
        }
      })
      .filter((phase) => phase.rows.length > 0)
    groups.push({ epic: toVisible(epic), phases })
  }

  const standalone = items
    .filter((item) => match(item) && item.parentEpicId == null && item.ticketType !== 'EPIC' && !visibleSet.has(item.id))
    .sort((a, b) => a.sourceIndex - b.sourceIndex)
    .map(toVisible)

  const flat = items
    .filter(match)
    .sort((a, b) => flatBucket(a) - flatBucket(b) || a.sourceIndex - b.sourceIndex)
    .map(toVisible)

  const groupedCount = groups.reduce((sum, group) => sum + 1 + group.phases.reduce((phaseSum, phase) => phaseSum + phase.rows.length, 0), standalone.length)

  return {
    epicOptions: epicOptionsFrom(items),
    groups,
    standalone,
    flat,
    groupedCount,
    flatCount: flat.length,
  }
}
