import type { JSX } from 'react'

export type TicketType = 'STORY' | 'BUG' | 'EPIC' | 'TASK'
export type Stage =
  | 'REFINING'
  | 'BLOCKED_ON_PO'
  | 'READY_FOR_TECH_SPEC'
  | 'READY_TO_IMPLEMENT'
  | 'IN_REVIEW'
  | 'DONE'

export type Manifest = {
  ticketId: string
  title: string
  ticketType: TicketType
  parentEpicId: string | null
  workflowStage: Stage
  jiraUrl?: string
  workingFallbackAvailable?: boolean
  wikiStowed?: boolean
  verifiedCommit?: string
  lastUpdated?: string
  recommendedModel?: string
  targetRepositories: string[]
  requirementsSummary?: { total: number; green: number; red: number }
  openPoQuestionsCount?: number
  implementationOrder?: number | null
  implementationPhase?: string | null
  dependsOn?: string[]
  devStoryPoints?: {
    total?: number
    tier?: string
    baseScopeSp?: number
    uiAndSdkSp?: number
    cmsAndExternalSp?: number
    ssrAndBlastRadiusSp?: number
    rationale?: string
    referenceTickets?: string[]
  } | null
  jiraSync?: { stale?: boolean; lastError?: string | null }
  bugTriage?: {
    severity?: string
    priority?: string
    rcaConfidence?: string
    disposition?: string
    duplicateOf?: string
    failureCategory?: string
    defectType?: string
  } | null
}

export type MatrixRow = {
  id: string
  requestedBehavior: string
  codebaseReality: string
  technicalFeasibility: string
  blastRadius: string
  workingFallback: string
  statusText: string
  statusColor: 'GREEN' | 'RED'
}

export type BriefStructured = {
  preamble?: string
  walkthrough?: string
  trailing?: string
  defendability?: {
    raw?: string
    pitch30s?: string
    ponytailPath?: string
    qaSection?: string
    qaPairs?: { question: string; answer: string }[]
  }
  matrixRows?: MatrixRow[]
  triage?: {
    raw?: string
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

export type Ticket = {
  manifest: Manifest
  recommendedAction: {
    slashCommand: string | null
    secondaryCommand?: string
    label: string
    guidance: string
    model?: string
    frontierEscalationRecommended?: boolean
    frontierEscalationReason?: string | null
    stageIndex: number
    stageCount: number
  }
  implementationPlan: { steps?: { id: string; title: string; outcome: string }[] } | null
  implementationPlanError: string
  rawArtifacts: {
    brief: string
    poQuestions: string
    jiraTechAnalysis: string
    agentTechSpec: string
    implementationPlan: string
    prAndQaHandover: string
  }
  templateArtifacts: Record<string, string>
  copyBlocks?: CopyBlocks
  briefStructured?: BriefStructured
}

export type EpicChild = {
  ticketId: string
  title: string
  parentEpicId: string
  scaffolded: boolean
  workflowStage: Stage | null
  ticketType: TicketType
  openPoQuestionsCount: number
  requirementsSummary: { total: number; green: number; red: number }
  implementationOrder: number
  implementationPhase: string
  dependsOn: string[]
  umlLayer: string
  umlLayerLabel: string
  statusColor: 'RED' | 'GREEN' | 'UNKNOWN'
  jiraUrl: string
  devStoryPoints: { total?: number } | null
  requestedBehavior?: string
  workingFallback?: string
}

export type EpicHierarchy = {
  epicId: string
  title: string
  scaffolded: boolean
  workflowStage: Stage | null
  requirementsSummary: { total: number; green: number; red: number }
  children: EpicChild[]
  phases: { name: string; stories: string[] }[]
  umlPackages?: { key: string; label: string; stereotype: string; stories: string[] }[]
  progress: { total: number; scaffolded: number; green: number; red: number }
  estimatedDevSpTotal?: number
}

export type WikiFile = {
  name: string
  relPath: string
  category: string
  immutable: boolean
  title: string
  preview: string
}

export type Skill = {
  id: string
  slash: string
  label: string
  mode: string
  description: string
  promptTemplate: string
}

export type Overview = {
  serverTime: string
  tickets: Ticket[]
  epicHierarchies: Record<string, EpicHierarchy>
  agentState: { agents?: { id: string; name?: string; activityState?: string; message?: string }[] }
  wiki: { files: WikiFile[] }
  layer3: { skills: Skill[]; repos: { name: string; present: boolean; location: string }[] }
}

export type SearchHit = { relPath: string; title: string; lineHits: { lineNumber: number; text: string }[] }

export type TodoTask = {
  id: string
  title: string
  notes: string
  status: 'todo' | 'doing' | 'done'
  plannedFor: string
  origin: 'manual' | 'agent'
}

export type FeatureModule = {
  id: string
  slot: 'sidebar' | 'detail' | 'main' | 'header' | 'overlay' | 'corner'
  order: number
  navLabel?: string
  Component: (props: Record<string, never>) => JSX.Element
}

export type ArtifactKey =
  | 'brief'
  | 'poQuestions'
  | 'jiraTechAnalysis'
  | 'agentTechSpec'
  | 'implementationPlan'
  | 'prAndQaHandover'

export type SectionId = 'tickets' | 'wiki' | 'todos'

export type WorkspaceTheme = 'dark' | 'light'
