import type { EpicChild, EpicHierarchy, Manifest, Stage, Ticket, TicketType } from '@/api/types'

export type BriefStructured = {
  preamble?: string
  walkthrough?: string
  trailing?: string
  defendability?: {
    pitch30s?: string
    ponytailPath?: string
    qaPairs?: { question: string; answer: string }[]
  }
  matrixRows?: {
    id: string
    requestedBehavior: string
    codebaseReality: string
    technicalFeasibility: string
    blastRadius: string
    workingFallback: string
    statusText: string
    statusColor: 'GREEN' | 'RED'
  }[]
  triage?: {
    bucketA?: string
    bucketB?: string
    bucketC?: string
    counts?: { A?: number; B?: number; C?: number }
  }
}

export type CopyBlocks = {
  poQuestionsBlock?: string
  jiraTechAnalysisBlock?: string
  agentTechSpecBlock?: string
  branchAndCommitBlock?: string
  prDescriptionBlock?: string
  qaHandoverBlock?: string
}

export type RichManifest = Manifest & {
  workingFallbackAvailable?: boolean
  wikiStowed?: boolean
  verifiedCommit?: string
  lastUpdated?: string
}

export type RichAction = Ticket['recommendedAction'] & {
  frontierEscalationRecommended?: boolean
  frontierEscalationReason?: string | null
}

export type RichTicket = Ticket & {
  manifest: RichManifest
  recommendedAction: RichAction
  briefStructured?: BriefStructured
  copyBlocks?: CopyBlocks
}

export type BugTriage = {
  severity?: string
  priority?: string
  rcaConfidence?: string
  disposition?: string
}

export type PropertyDraft = {
  ticketType: TicketType
  green: string
  red: string
  openPo: string
  spTotal: string
  tier: string
  fallback: boolean
  wiki: boolean
}

export type TextTab = 'overview' | 'po' | 'tech' | 'pr'
export type TechMode = 'jira' | 'agent' | 'blueprint'
export type ArtifactKey = 'brief' | 'poQuestions' | 'jiraTechAnalysis' | 'agentTechSpec' | 'prAndQaHandover'
export type RequirementFilter = 'ALL' | 'RED' | 'GREEN'
export type BucketKey = 'A' | 'B' | 'C'

export const STAGES: { value: Stage; label: string }[] = [
  { value: 'REFINING', label: 'Refining' },
  { value: 'BLOCKED_ON_PO', label: 'Blocked on PO' },
  { value: 'READY_FOR_TECH_SPEC', label: 'Tech Spec' },
  { value: 'READY_TO_IMPLEMENT', label: 'Ready to Build' },
  { value: 'IN_REVIEW', label: 'In Review' },
  { value: 'DONE', label: 'Done' },
]

export const TICKET_TYPES: { value: TicketType; label: string }[] = [
  { value: 'STORY', label: 'Story' },
  { value: 'BUG', label: 'Bug' },
  { value: 'EPIC', label: 'Epic' },
  { value: 'TASK', label: 'Task' },
]

export const TIER_OPTIONS = ['S', 'M', 'L'] as const

export const BUCKETS: Record<'story' | 'bug', Record<BucketKey, { title: string; hint: string }>> = {
  story: {
    A: { title: 'Settled in code or Jira', hint: 'No Product action needed' },
    B: { title: 'Feasibility mismatch', hint: 'Escalated with a fallback' },
    C: { title: 'Product contradiction', hint: 'Either / or question' },
  },
  bug: {
    A: { title: 'Confirmed in code', hint: 'Ready for a fix plan' },
    B: { title: 'Missing evidence', hint: 'Ask QA or Product' },
    C: { title: 'Behaviour or priority call', hint: 'Either / or question' },
  },
}

const TABS: { id: TextTab; label: string }[] = [
  { id: 'overview', label: 'Overview and triage' },
  { id: 'po', label: 'PO questions' },
  { id: 'tech', label: 'Tech spec' },
  { id: 'pr', label: 'PR and QA handover' },
]

export const TECH_MODES: { id: TechMode; label: string }[] = [
  { id: 'blueprint', label: 'Implementation blueprint' },
  { id: 'jira', label: 'Jira technical analysis (Human / Three Amigos)' },
  { id: 'agent', label: 'AI agent spec (9-point implementation)' },
]

export function tabItems(): { id: TextTab; label: string }[] {
  return TABS
}

export function artifactKey(tab: TextTab, mode: TechMode): ArtifactKey | null {
  if (tab === 'overview') return 'brief'
  if (tab === 'po') return 'poQuestions'
  if (tab === 'pr') return 'prAndQaHandover'
  if (mode === 'jira') return 'jiraTechAnalysis'
  if (mode === 'agent') return 'agentTechSpec'
  return null
}

export function readArtifact(ticket: Ticket, key: ArtifactKey): { text: string; fromTemplate: boolean } {
  const raw = ticket.rawArtifacts[key]
  if (raw.length > 0) return { text: raw, fromTemplate: false }
  const template = ticket.templateArtifacts[key]
  if (typeof template === 'string' && template.length > 0) {
    return { text: template, fromTemplate: true }
  }
  return { text: '', fromTemplate: false }
}

export function errorText(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message
  return fallback
}

export function leadingTokens(command: string, count: number): string {
  return command.trim().split(/\s+/).slice(0, count).join(' ')
}

export function typeLabel(type: TicketType | undefined): string {
  return TICKET_TYPES.find((item) => item.value === type)?.label ?? 'Story'
}

export function readTier(points: Manifest['devStoryPoints']): string {
  if (!points || typeof points !== 'object') return ''
  const tier = (points as { tier?: unknown }).tier
  return typeof tier === 'string' ? tier : ''
}

export function copyStoryPoints(points: Manifest['devStoryPoints']): Record<string, unknown> | null {
  if (!points || typeof points !== 'object') return null
  return { ...(points as Record<string, unknown>) }
}

export function readBugTriage(manifest: Manifest): BugTriage | null {
  const value = manifest.bugTriage
  if (!value || typeof value !== 'object') return null
  return value as BugTriage
}

export function propertyDraft(manifest: RichManifest): PropertyDraft {
  const requirements = manifest.requirementsSummary
  const points = manifest.devStoryPoints
  return {
    ticketType: manifest.ticketType || 'STORY',
    green: String(requirements?.green ?? 0),
    red: String(requirements?.red ?? 0),
    openPo: String(manifest.openPoQuestionsCount ?? 0),
    spTotal: points && typeof points.total === 'number' ? String(points.total) : '',
    tier: readTier(points),
    fallback: manifest.workingFallbackAvailable === true,
    wiki: manifest.wikiStowed === true,
  }
}

export function draftSnapshot(draft: PropertyDraft): string {
  return JSON.stringify([
    draft.ticketType,
    normalizeCount(draft.green),
    normalizeCount(draft.red),
    normalizeCount(draft.openPo),
    normalizePoints(draft.spTotal),
    draft.tier,
    draft.fallback,
    draft.wiki,
  ])
}

function wholeCount(raw: string): number | undefined {
  const trimmed = raw.trim()
  if (trimmed === '') return 0
  if (!/^\d+$/.test(trimmed)) return undefined
  return Number(trimmed)
}

function normalizeCount(raw: string): string {
  const value = wholeCount(raw)
  return value === undefined ? raw.trim() : String(value)
}

function normalizePoints(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed === '') return ''
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return trimmed
  return String(Number(trimmed))
}

export function manifestPatch(
  previous: PropertyDraft,
  next: PropertyDraft,
  existingPoints: Record<string, unknown> | null,
): Record<string, unknown> | null {
  const patch: Record<string, unknown> = {}
  if (next.ticketType !== previous.ticketType) patch.ticketType = next.ticketType

  if (next.green !== previous.green || next.red !== previous.red) {
    const green = wholeCount(next.green)
    const red = wholeCount(next.red)
    if (green !== undefined && red !== undefined) {
      patch.requirementsSummary = { total: green + red, green, red }
    }
  }

  if (next.openPo !== previous.openPo) {
    const openPo = wholeCount(next.openPo)
    if (openPo !== undefined) patch.openPoQuestionsCount = openPo
  }

  if (next.fallback !== previous.fallback) patch.workingFallbackAvailable = next.fallback
  if (next.wiki !== previous.wiki) patch.wikiStowed = next.wiki

  if (next.spTotal !== previous.spTotal || next.tier !== previous.tier) {
    const points = nextStoryPoints(existingPoints, next.spTotal, next.tier)
    if (points.include) patch.devStoryPoints = points.value
  }

  return Object.keys(patch).length > 0 ? patch : null
}

function nextStoryPoints(
  existing: Record<string, unknown> | null,
  totalRaw: string,
  tierRaw: string,
): { include: boolean; value: Record<string, unknown> | null } {
  const total = totalRaw.trim()
  const tier = tierRaw.trim()
  if (total !== '' && !/^\d+(\.\d+)?$/.test(total)) return { include: false, value: null }
  if (total === '' && tier === '') return { include: true, value: null }
  const base: Record<string, unknown> = { ...(existing ?? {}) }
  if (total === '') delete base.total
  else base.total = Number(total)
  if (tier === '') delete base.tier
  else base.tier = tier
  return { include: true, value: base }
}

export function briefIsStructured(brief: BriefStructured | undefined): boolean {
  if (!brief) return false
  const triage = brief.triage
  return Boolean(
    brief.walkthrough ||
      (brief.matrixRows?.length ?? 0) > 0 ||
      brief.defendability?.pitch30s ||
      triage?.bucketA ||
      triage?.bucketB ||
      triage?.bucketC,
  )
}

export function preambleText(preamble: string | undefined): string {
  return (preamble ?? '')
    .split(/\r?\n/)
    .filter((line) => !/^#\s/.test(line))
    .join('\n')
    .trim()
}

export function roadmapChild(
  hierarchies: Record<string, EpicHierarchy> | undefined,
  ticketId: string,
): EpicChild | null {
  for (const hierarchy of Object.values(hierarchies ?? {})) {
    const child = hierarchy.children?.find((item) => item.ticketId === ticketId)
    if (child) return child
  }
  return null
}

export function jiraHref(manifest: RichManifest): string {
  if (manifest.jiraUrl) return manifest.jiraUrl
  return `https://brompton.atlassian.net/browse/${manifest.ticketId}`
}

export function epicIdFor(manifest: RichManifest, ticketType: TicketType): string | null {
  if (ticketType === 'EPIC') return manifest.ticketId
  return manifest.parentEpicId || null
}

export function knownField(value: string | undefined): string | null {
  if (!value || value === 'UNKNOWN') return null
  return value
}

export type BadgeTone = 'neutral' | 'green' | 'red' | 'amber' | 'blue' | 'purple'

export function countTone(kind: 'severity' | 'priority' | 'confidence', value: string): BadgeTone {
  const token = value.toUpperCase()
  if (kind === 'severity') {
    if (token === 'CRITICAL' || token === 'HIGH') return 'red'
    if (token === 'MEDIUM') return 'amber'
    if (token === 'LOW') return 'green'
  }
  if (kind === 'priority') {
    if (token === 'P1') return 'red'
    if (token === 'P2') return 'amber'
    if (token === 'P3') return 'blue'
    if (token === 'P4') return 'neutral'
  }
  if (kind === 'confidence') {
    if (token === 'HIGH') return 'green'
    if (token === 'MEDIUM') return 'amber'
  }
  return 'neutral'
}

export function bucketTone(key: BucketKey, count: number): BadgeTone {
  if (count <= 0) return 'neutral'
  if (key === 'A') return 'green'
  if (key === 'B') return 'amber'
  return 'red'
}

export function bucketEdgeClass(key: BucketKey): string {
  if (key === 'A') return 'border-t-ready!'
  if (key === 'B') return 'border-t-warn!'
  return 'border-t-blocked!'
}
