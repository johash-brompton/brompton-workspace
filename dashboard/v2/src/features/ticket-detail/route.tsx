import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { api } from '@/api/client'
import type { EpicChild, FeatureModule, Stage, Ticket, TicketType } from '@/api/types'
import { useWorkspace } from '@/api/workspace'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import { copyJiraTechnicalAnalysis } from './jira-clipboard'
import { OverviewBody } from './overview'
import {
  STAGES,
  TECH_MODES,
  TICKET_TYPES,
  TIER_OPTIONS,
  artifactKey,
  briefIsStructured,
  copyStoryPoints,
  countTone,
  draftSnapshot,
  epicIdFor,
  errorText,
  jiraHref,
  knownField,
  leadingTokens,
  manifestPatch,
  propertyDraft,
  readArtifact,
  readBugTriage,
  roadmapChild,
  tabItems,
  typeLabel,
  type ArtifactKey,
  type PropertyDraft,
  type RequirementFilter,
  type RichAction,
  type RichManifest,
  type RichTicket,
  type TechMode,
  type TextTab,
} from './model'

const HANDOVER_EMPTY =
  'No handover yet. `/implement-ticket` writes `pr-and-qa-handover.md` after the Red-Green loop.'
const JIRA_EMPTY = 'No Jira Technical Analysis yet.'
const AGENT_EMPTY =
  'No AI Agent Spec yet. Run `/technical-analysis` to generate `agent-tech-spec.md`.'

function displayCount(raw: string): number {
  if (!/^\d+$/.test(raw.trim())) return 0
  return Number(raw)
}

function displayPoints(raw: string): number | null {
  if (!/^\d+(\.\d+)?$/.test(raw.trim())) return null
  return Number(raw)
}

function TicketDetail() {
  const workspace = useWorkspace()
  const selectedTicketId = workspace.selectedTicketId

  if (!workspace.overview) {
    return (
      <div className="h-full min-h-0 overflow-y-auto bg-surface px-6 py-8 text-ink">
        <p className="text-[14px] text-secondary">
          {workspace.loading ? 'Loading the story…' : 'The workspace is not available yet.'}
        </p>
      </div>
    )
  }

  if (!selectedTicketId) {
    return (
      <div className="h-full min-h-0 overflow-y-auto bg-surface px-6 py-8 text-ink">
        <p className="text-[14px] text-secondary">
          No ticket selected. Use + New Ticket in the top bar to create a ticket workspace.
        </p>
      </div>
    )
  }

  const ticket =
    workspace.overview.tickets.find((item) => item.manifest.ticketId === selectedTicketId) ?? null

  if (!ticket) {
    const child = roadmapChild(workspace.overview.epicHierarchies, selectedTicketId)
    if (!child) {
      return (
        <div className="h-full min-h-0 overflow-y-auto bg-surface px-6 py-8 text-ink">
          <p className="text-[14px] text-secondary">
            {selectedTicketId} is on the roadmap and has no local folder yet.
          </p>
        </div>
      )
    }
    return <RoadmapPreview child={child} />
  }

  return <TicketFolder key={ticket.manifest.ticketId} ticket={ticket} />
}

function RoadmapPreview({ child }: { child: EpicChild }) {
  const { openOverlay } = useWorkspace()
  return (
    <div className="h-full min-h-0 overflow-y-auto bg-surface px-6 py-8 text-ink">
      <p className="font-mono text-[13px] font-semibold text-accent">{child.ticketId}</p>
      <h2 className="mt-1 text-[16px] font-semibold leading-snug">{child.title}</h2>
      <p className="mt-1 text-[13px] text-secondary">Parent epic {child.parentEpicId}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          className="shadow-none"
          onClick={() =>
            openOverlay('new-ticket', {
              ticketId: child.ticketId,
              title: child.title,
              parentEpicId: child.parentEpicId,
              ticketType: child.ticketType,
            })
          }
        >
          Scaffold workspace
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="shadow-none"
          onClick={() => openOverlay('epic-diagram', { epicId: child.parentEpicId })}
        >
          Epic & UML map
        </Button>
      </div>
    </div>
  )
}

function TicketFolder({ ticket }: { ticket: Ticket }) {
  const rich = ticket as RichTicket
  const workspace = useWorkspace()
  const initialDraft = propertyDraft(rich.manifest)
  const [tab, setTab] = useState<TextTab>('overview')
  const [techMode, setTechMode] = useState<TechMode>('jira')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [stage, setStage] = useState<Stage>(ticket.manifest.workflowStage)
  const [stageBusy, setStageBusy] = useState(false)
  const [held, setHeld] = useState<{ key: ArtifactKey; text: string } | null>(null)
  const [propsOpen, setPropsOpen] = useState(false)
  const [fields, setFields] = useState<PropertyDraft>(initialDraft)
  const [propsBusy, setPropsBusy] = useState(false)
  const [requirementFilter, setRequirementFilter] = useState<RequirementFilter>('ALL')
  const rawAtSave = useRef<Partial<Record<ArtifactKey, string>>>({})
  const pendingStage = useRef<Stage | null>(null)
  const pendingProps = useRef<string | null>(null)
  const savedFields = useRef(initialDraft)
  const fieldsRef = useRef(initialDraft)
  const spRef = useRef(copyStoryPoints(rich.manifest.devStoryPoints))
  const dirtyFields = useRef(false)
  fieldsRef.current = fields

  useEffect(() => {
    const incoming = ticket.manifest.workflowStage
    if (pendingStage.current && incoming !== pendingStage.current) return
    pendingStage.current = null
    setStage(incoming)
  }, [ticket.manifest.workflowStage])

  useEffect(() => {
    if (dirtyFields.current) return
    const incoming = propertyDraft((ticket as RichTicket).manifest)
    if (pendingProps.current && draftSnapshot(incoming) !== pendingProps.current) return
    pendingProps.current = null
    savedFields.current = incoming
    spRef.current = copyStoryPoints(ticket.manifest.devStoryPoints)
    setFields(incoming)
  }, [ticket])

  const key = artifactKey(tab, techMode)

  useEffect(() => {
    if (!held) return
    const baseline = rawAtSave.current[held.key]
    if (baseline === undefined) return
    const incoming = ticket.rawArtifacts[held.key]
    if (incoming !== baseline || incoming === held.text) setHeld(null)
  }, [ticket, held])

  const server = key ? readArtifact(ticket, key) : null
  const showingHeld = Boolean(key && held && held.key === key)
  const viewText = showingHeld && held ? held.text : (server?.text ?? '')
  const fromTemplate = showingHeld ? false : Boolean(server?.fromTemplate)
  const manifest = rich.manifest
  const openPoCount = displayCount(fields.openPo)
  const isBug = fields.ticketType === 'BUG'
  const relatedEpicId = epicIdFor(manifest, fields.ticketType)
  const structured = Boolean(rich.briefStructured && briefIsStructured(rich.briefStructured))

  function leaveEditor() {
    setEditing(false)
    setError(null)
  }

  function openTab(next: TextTab) {
    setTab(next)
    leaveEditor()
  }

  function openMode(next: TechMode) {
    setTechMode(next)
    leaveEditor()
  }

  function startEdit() {
    setDraft(viewText)
    setEditing(true)
    setError(null)
  }

  async function save() {
    if (!key || saving) return
    const ticketId = ticket.manifest.ticketId
    setSaving(true)
    setError(null)
    try {
      await api.putArtifact(ticketId, key, draft)
      rawAtSave.current[key] = ticket.rawArtifacts[key]
      setHeld({ key, text: draft })
      setEditing(false)
      workspace.toast('Saved.')
    } catch (err) {
      setError(errorText(err, 'Save failed.'))
    } finally {
      setSaving(false)
    }
  }

  async function changeStage(next: Stage) {
    if (next === stage || stageBusy) return
    const previous = stage
    const ticketId = ticket.manifest.ticketId
    pendingStage.current = next
    setStage(next)
    setStageBusy(true)
    try {
      await api.patchManifest(ticketId, { workflowStage: next })
      workspace.toast('Stage updated.')
    } catch (err) {
      pendingStage.current = null
      setStage(previous)
      workspace.toast(errorText(err, 'Stage update failed.'))
    } finally {
      setStageBusy(false)
    }
  }

  async function copyText(value: string) {
    if (!value) {
      workspace.toast('Nothing to copy.')
      return
    }
    try {
      await navigator.clipboard.writeText(value)
      workspace.toast('Copied.')
    } catch {
      workspace.toast('Select the command and copy it.')
    }
  }

  async function copyJira(value: string) {
    const markdown = value.trim()
    if (!markdown) {
      workspace.toast('Nothing to copy in this block yet.')
      return
    }
    try {
      const mode = await copyJiraTechnicalAnalysis(markdown, {
        clipboard: navigator.clipboard,
        ClipboardItem: window.ClipboardItem,
      })
      workspace.toast(mode === 'rich' ? 'Copied for Jira.' : 'Copied as plain text.')
    } catch {
      workspace.toast('Select the analysis and copy it.')
    }
  }

  function updateFields(partial: Partial<PropertyDraft>, commit: boolean) {
    if (commit && propsBusy) return
    const next = { ...fieldsRef.current, ...partial }
    fieldsRef.current = next
    setFields(next)
    if (commit) void persistFields(next)
  }

  async function persistFields(next: PropertyDraft) {
    if (propsBusy) return
    const patch = manifestPatch(savedFields.current, next, spRef.current)
    if (!patch) return
    const previousSp = spRef.current
    pendingProps.current = draftSnapshot(next)
    if ('devStoryPoints' in patch) {
      const value = patch.devStoryPoints
      spRef.current = value && typeof value === 'object' ? { ...(value as Record<string, unknown>) } : null
    }
    setPropsBusy(true)
    try {
      await api.patchManifest(ticket.manifest.ticketId, patch)
      savedFields.current = next
      workspace.toast('Updated.')
    } catch (err) {
      pendingProps.current = null
      spRef.current = previousSp
      fieldsRef.current = savedFields.current
      setFields(savedFields.current)
      workspace.toast(errorText(err, 'Update failed.'))
    } finally {
      setPropsBusy(false)
    }
  }

  function blurFields() {
    if (propsBusy) return
    dirtyFields.current = false
    void persistFields(fieldsRef.current)
  }

  const meta = documentMeta(tab, techMode, isBug)
  const note = fromTemplate && !editing ? 'Showing the template. Save to store it on this story.' : null

  return (
    <div className="h-full min-h-0 min-w-0 overflow-y-auto bg-surface text-ink">
      <header className="mx-4 mt-4 mb-3 border border-line bg-surface px-4 py-3 shadow-none md:mx-5 md:mt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1.5">
              <a
                href={jiraHref(manifest)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 font-mono text-[13px] font-semibold text-accent underline-offset-2 hover:underline"
                title="Open in Jira"
              >
                {manifest.ticketId} <span aria-hidden="true">↗</span>
              </a>
              <h2 className="min-w-0 text-[16px] font-semibold leading-snug text-ink">{manifest.title}</h2>
              <div className="flex flex-wrap items-center gap-1">
                <StatusBadges manifest={manifest} fields={fields} />
              </div>
            </div>
            <div className="flex shrink-0 items-start gap-2">
              {relatedEpicId ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="shadow-none"
                  title="Open chronological epic map and UML architecture diagram"
                  onClick={() => workspace.openOverlay('epic-diagram', { epicId: relatedEpicId })}
                >
                  Epic & UML map
                </Button>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className={`shadow-none ${propsOpen ? 'border-accent text-accent' : ''}`}
                aria-expanded={propsOpen}
                aria-controls="ticket-properties"
                title="Edit counts, flags, and metadata"
                onClick={() => setPropsOpen((open) => !open)}
              >
                Properties
              </Button>
            </div>
          </div>

          <StageStepper ticketId={manifest.ticketId} stage={stage} busy={stageBusy} onChange={(next) => void changeStage(next)} />
          <NextStep action={rich.recommendedAction} onCopy={(value) => void copyText(value)} />
          {propsOpen ? (
            <PropertiesPanel
              manifest={manifest}
              fields={fields}
              busy={propsBusy}
              onChange={updateFields}
              onBlurNumber={() => {
                dirtyFields.current = true
              }}
              onCommitNumber={blurFields}
            />
          ) : null}
      </header>

      <div className="sticky top-0 z-10 bg-surface">
        <div className="flex flex-wrap gap-1 border-b border-line px-4 md:px-5" role="tablist" aria-label="Story documents">
          {tabItems().map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`td-tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls="td-panel"
              className={`-mb-px inline-flex items-center gap-1.5 border-0 border-b-2 bg-transparent px-3 py-2.5 text-[13px] font-semibold shadow-none hover:bg-transparent ${
                tab === item.id ? 'border-accent text-accent' : 'border-transparent text-secondary hover:text-ink'
              }`}
              onClick={() => openTab(item.id)}
            >
              {item.label}
              {item.id === 'po' && openPoCount > 0 ? <Badge variant="amber">{openPoCount}</Badge> : null}
              {item.id === 'tech' && fields.tier ? <Badge variant="neutral">Tier {fields.tier}</Badge> : null}
            </button>
          ))}
        </div>
        {tab === 'tech' ? (
          <div className="px-4 md:px-5">
            <TechModes mode={techMode} onMode={openMode} />
          </div>
        ) : null}
      </div>

      <div className="px-4 py-3 md:px-5 md:pb-5">
        <div id="td-panel" role="tabpanel" aria-labelledby={`td-tab-${tab}`}>
          {tab === 'tech' && techMode === 'blueprint' ? (
            <BlueprintPane />
          ) : (
            <DocumentSurface
              title={meta.title}
              subtitle={meta.subtitle}
              note={note}
              error={error}
              actions={
                editing ? (
                  <>
                    <Button type="button" variant="secondary" size="sm" className="shadow-none" disabled={saving} onClick={leaveEditor}>
                      Cancel
                    </Button>
                    <Button type="button" size="sm" className="shadow-none" disabled={saving} onClick={() => void save()}>
                      {saving ? 'Saving…' : 'Save'}
                    </Button>
                  </>
                ) : (
                  <RestActions
                    tab={tab}
                    techMode={techMode}
                    ticketId={manifest.ticketId}
                    openPoCount={openPoCount}
                    copyBlocks={rich.copyBlocks}
                    jiraMarkdown={rich.copyBlocks?.jiraTechAnalysisBlock || rich.rawArtifacts.jiraTechAnalysis}
                    onEdit={startEdit}
                    onCopy={(value) => void copyText(value)}
                    onCopyJira={(value) => void copyJira(value)}
                  />
                )
              }
            >
              {editing ? (
                <Textarea
                  className="min-h-80 w-full font-mono text-[13px] shadow-none"
                  value={draft}
                  aria-label={meta.title}
                  spellCheck
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && !saving) leaveEditor()
                  }}
                />
              ) : tab === 'overview' ? (
                structured && rich.briefStructured ? (
                  <OverviewBody
                    brief={rich.briefStructured}
                    rawBrief={viewText}
                    isBug={isBug}
                    openPoCount={openPoCount}
                    filter={requirementFilter}
                    onFilter={setRequirementFilter}
                    onOpenPo={() => openTab('po')}
                  />
                ) : (
                  <MarkdownView text={viewText} />
                )
              ) : tab === 'po' ? (
                <PoBody copyText={rich.copyBlocks?.poQuestionsBlock} notes={viewText} />
              ) : tab === 'pr' ? (
                <MarkdownView text={viewText.trim() ? viewText : HANDOVER_EMPTY} />
              ) : (
                <MarkdownView text={viewText.trim() ? viewText : techMode === 'agent' ? AGENT_EMPTY : JIRA_EMPTY} />
              )}
            </DocumentSurface>
          )}
        </div>
      </div>
    </div>
  )
}

function documentMeta(tab: TextTab, mode: TechMode, isBug: boolean): { title: string; subtitle: string } {
  if (tab === 'overview') {
    return {
      title: isBug ? 'Bug walkthrough, RCA and fix feasibility' : 'Feature walkthrough and feasibility',
      subtitle: isBug
        ? 'Symptom versus probable root cause, severity and priority, and disposition buckets'
        : 'Question triage, requirement matrix, refinement pitch, and walkthrough',
    }
  }
  if (tab === 'po') {
    return {
      title: 'Product owner questions',
      subtitle: 'Ready to paste into Jira comments or Slack without internal code details',
    }
  }
  if (tab === 'pr') {
    return {
      title: 'Pull request and QA handover',
      subtitle: 'Branch name, commit message, PR description, and QA test notes',
    }
  }
  if (mode === 'agent') {
    return {
      title: 'AI Agent Technical Spec',
      subtitle: 'Full 9-Point implementation detail for /implement-ticket and /senior-review',
    }
  }
  return {
    title: 'Jira Technical Analysis',
    subtitle:
      'Recommendation, then each system and file to change. Copy for Jira pastes this into the Technical Analysis field.',
  }
}

function StageStepper({
  ticketId,
  stage,
  busy,
  onChange,
}: {
  ticketId: string
  stage: Stage
  busy: boolean
  onChange: (next: Stage) => void
}) {
  const current = Math.max(0, STAGES.findIndex((item) => item.value === stage))
  return (
    <nav
      className="mt-3 flex w-full min-w-0 flex-nowrap items-center overflow-x-auto border-t border-line-subtle pt-3"
      aria-label={`Workflow stage for ${ticketId}`}
    >
      {STAGES.map((item, index) => {
        const status = index < current ? 'done' : index === current ? 'current' : 'todo'
        return (
          <Fragment key={item.value}>
            {index > 0 ? <span aria-hidden="true" className="mx-0.5 h-px w-3.5 shrink-0 bg-line" /> : null}
            <button
              type="button"
              disabled={busy}
              aria-current={status === 'current' ? 'step' : undefined}
              title={status === 'current' ? 'Current stage' : `Move ${ticketId} to ${item.label}`}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border px-2 py-1 text-[12.5px] font-semibold shadow-none disabled:opacity-60 ${
                status === 'current'
                  ? 'rounded-full border-accent bg-accent-soft text-accent hover:bg-accent-soft'
                  : status === 'done'
                    ? 'rounded-full border-transparent bg-transparent text-secondary hover:bg-hover hover:text-ink'
                    : 'rounded-full border-transparent bg-transparent text-muted hover:bg-hover hover:text-ink'
              }`}
              onClick={() => onChange(item.value)}
            >
              <span
                className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
                  status === 'done'
                    ? 'bg-ready-soft text-ready'
                    : status === 'current'
                      ? 'bg-accent text-white'
                      : 'border border-line text-muted'
                }`}
              >
                {status === 'done' ? '✓' : index + 1}
              </span>
              {item.label}
            </button>
          </Fragment>
        )
      })}
    </nav>
  )
}

function NextStep({ action, onCopy }: { action: RichAction; onCopy: (value: string) => void }) {
  const command = action.slashCommand
  const secondary = action.secondaryCommand || ''
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border border-line bg-elevated p-2.5 shadow-none">
      <div className="min-w-0 flex-1 basis-80">
        <p className="text-[11px] leading-normal text-muted">Next step</p>
        <p className="text-[14px] font-semibold leading-snug text-ink">{action.label || 'Review ticket'}</p>
        {action.guidance ? <p className="text-[12.5px] leading-snug text-secondary">{action.guidance}</p> : null}
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        <Badge variant="neutral">Model: {action.model || 'Tier Standard'}</Badge>
        {secondary ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="shadow-none"
            title={secondary}
            onClick={() => onCopy(secondary)}
          >
            Copy {leadingTokens(secondary, 1)}
          </Button>
        ) : null}
        {command ? (
          <Button type="button" size="sm" className="shadow-none" title={command} onClick={() => onCopy(command)}>
            Copy Prompt: {leadingTokens(command, 2)}
          </Button>
        ) : null}
      </div>
      {action.frontierEscalationRecommended ? (
        <p
          role="alert"
          className="basis-full border border-line-subtle bg-warn-soft px-3 py-2 text-[12.5px] text-ink shadow-none"
        >
          <span className="font-semibold">Frontier model recommended.</span>{' '}
          {action.frontierEscalationReason || 'Use the largest model available for this ticket.'}
        </p>
      ) : null}
    </div>
  )
}

function StatusBadges({ manifest, fields }: { manifest: RichManifest; fields: PropertyDraft }) {
  const green = displayCount(fields.green)
  const red = displayCount(fields.red)
  const points = displayPoints(fields.spTotal)
  const bug = fields.ticketType === 'BUG' ? readBugTriage(manifest) : null
  const severity = knownField(bug?.severity)
  const priority = knownField(bug?.priority)
  const confidence = knownField(bug?.rcaConfidence)
  const disposition = knownField(bug?.disposition)
  return (
    <>
      <Badge variant="neutral">{typeLabel(fields.ticketType)}</Badge>
      {manifest.implementationOrder != null ? (
        <Badge variant="blue">Step {manifest.implementationOrder}</Badge>
      ) : null}
      {manifest.parentEpicId ? <Badge variant="neutral">Epic: {manifest.parentEpicId}</Badge> : null}
      {red > 0 ? (
        <Badge variant="red">{red} Blocked</Badge>
      ) : green > 0 ? (
        <Badge variant="green">{green} Ready</Badge>
      ) : null}
      {points != null ? <Badge variant="neutral">{points} SP</Badge> : null}
      {fields.tier ? <Badge variant="blue">Tier {fields.tier}</Badge> : null}
      {severity ? (
        <Badge variant={countTone('severity', severity)} title="Technical severity">
          Sev: {severity}
        </Badge>
      ) : null}
      {priority ? (
        <Badge variant={countTone('priority', priority)} title="Business priority">
          Pri: {priority}
        </Badge>
      ) : null}
      {confidence ? (
        <Badge variant={countTone('confidence', confidence)} title="Probable RCA confidence">
          RCA: {confidence}
        </Badge>
      ) : null}
      {disposition ? (
        <Badge variant="purple" title="Triage disposition">
          {disposition}
        </Badge>
      ) : null}
    </>
  )
}

function PropertiesPanel({
  manifest,
  fields,
  busy,
  onChange,
  onBlurNumber,
  onCommitNumber,
}: {
  manifest: RichManifest
  fields: PropertyDraft
  busy: boolean
  onChange: (partial: Partial<PropertyDraft>, commit: boolean) => void
  onBlurNumber: () => void
  onCommitNumber: () => void
}) {
  const baseId = useId()
  const repos = manifest.targetRepositories ?? []
  const commit = (manifest.verifiedCommit || 'dev').slice(0, 22)
  const tierChoices = fields.tier && !TIER_OPTIONS.includes(fields.tier as (typeof TIER_OPTIONS)[number])
    ? [...TIER_OPTIONS, fields.tier]
    : [...TIER_OPTIONS]
  const tierValue = fields.tier || 'none'

  function numberProps(key: 'green' | 'red' | 'openPo' | 'spTotal', max: number, step: number) {
    return {
      type: 'number' as const,
      min: 0,
      max,
      step,
      value: fields[key],
      disabled: busy,
      className: 'h-8 w-16 shadow-none',
      onChange: (event: { target: { value: string } }) => {
        onBlurNumber()
        onChange({ [key]: event.target.value }, false)
      },
      onBlur: onCommitNumber,
    }
  }

  return (
    <div
      id="ticket-properties"
      className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border border-line bg-elevated px-3 py-2.5 text-[12px] text-muted shadow-none"
      aria-busy={busy}
    >
      <div className="flex h-8 items-center gap-2">
        <span id={`${baseId}-type`}>Type</span>
        <Select
          value={fields.ticketType}
          disabled={busy}
          onValueChange={(value) => onChange({ ticketType: value as TicketType }, true)}
        >
          <SelectTrigger aria-labelledby={`${baseId}-type`} className="h-8 w-28 shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TICKET_TYPES.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label className="flex h-8 items-center gap-2" htmlFor={`${baseId}-ready`}>
        Ready
        <Input id={`${baseId}-ready`} {...numberProps('green', 50, 1)} />
      </label>
      <label className="flex h-8 items-center gap-2" htmlFor={`${baseId}-blocked`}>
        Blocked
        <Input id={`${baseId}-blocked`} {...numberProps('red', 50, 1)} />
      </label>
      <label className="flex h-8 items-center gap-2" htmlFor={`${baseId}-po`}>
        Open PO questions
        <Input id={`${baseId}-po`} {...numberProps('openPo', 20, 1)} />
      </label>
      <div className="flex min-h-8 flex-wrap items-center gap-1.5">
        <span>Repositories</span>
        {repos.length > 0 ? (
          repos.map((repo) => (
            <Badge key={repo} variant="neutral">
              {repo}
            </Badge>
          ))
        ) : (
          <span className="text-muted">None</span>
        )}
      </div>
      <label className="flex h-8 items-center gap-2" htmlFor={`${baseId}-sp`}>
        Dev story points
        <Input id={`${baseId}-sp`} {...numberProps('spTotal', 20, 0.5)} />
      </label>
      <div className="flex h-8 items-center gap-2">
        <span id={`${baseId}-tier`}>Tier</span>
        <Select value={tierValue} disabled={busy} onValueChange={(value) => onChange({ tier: value === 'none' ? '' : value }, true)}>
          <SelectTrigger aria-labelledby={`${baseId}-tier`} className="h-8 w-24 shadow-none">
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">—</SelectItem>
            {tierChoices.map((tier) => (
              <SelectItem key={tier} value={tier}>
                {tier}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <label className="flex h-8 items-center gap-2">
        <Checkbox
          checked={fields.fallback}
          disabled={busy}
          onCheckedChange={(checked) => onChange({ fallback: checked === true }, true)}
        />
        Fallback ready
      </label>
      <label className="flex h-8 items-center gap-2">
        <Checkbox
          checked={fields.wiki}
          disabled={busy}
          onCheckedChange={(checked) => onChange({ wiki: checked === true }, true)}
        />
        Saved to knowledge base
      </label>
      <p className="basis-full text-[12px] text-muted">
        Commit: <code className="font-mono">{commit}</code>
        {manifest.lastUpdated ? ` · Updated ${manifest.lastUpdated}` : null}
      </p>
    </div>
  )
}

function TechModes({ mode, onMode }: { mode: TechMode; onMode: (next: TechMode) => void }) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-line" role="tablist" aria-label="Tech spec">
      {TECH_MODES.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={mode === item.id}
          className={`-mb-px border-0 border-b-2 bg-transparent px-3 py-2 text-left text-[13px] font-semibold shadow-none hover:bg-transparent ${
            mode === item.id ? 'border-accent text-accent' : 'border-transparent text-secondary hover:text-ink'
          }`}
          onClick={() => onMode(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

function DocumentSurface({
  title,
  subtitle,
  note,
  error,
  actions,
  children,
}: {
  title: string
  subtitle: string
  note: string | null
  error: string | null
  actions: ReactNode
  children: ReactNode
}) {
  return (
    <section className="border border-line bg-surface p-5 shadow-none">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-line-subtle pb-3">
        <div className="min-w-0">
          <h3 className="text-[14px] font-semibold leading-snug text-ink">{title}</h3>
          <p className="mt-1 text-[13px] text-secondary">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>
      {note ? <p className="mb-3 text-[12px] text-muted">{note}</p> : null}
      {error ? (
        <p role="alert" className="mb-3 text-[13px] text-blocked">
          {error}
        </p>
      ) : null}
      {children}
    </section>
  )
}

function RestActions({
  tab,
  techMode,
  ticketId,
  openPoCount,
  copyBlocks,
  jiraMarkdown,
  onEdit,
  onCopy,
  onCopyJira,
}: {
  tab: TextTab
  techMode: TechMode
  ticketId: string
  openPoCount: number
  copyBlocks: RichTicket['copyBlocks']
  jiraMarkdown: string
  onEdit: () => void
  onCopy: (value: string) => void
  onCopyJira: (value: string) => void
}) {
  const edit = (
    <Button type="button" variant="secondary" size="sm" className="shadow-none" onClick={onEdit}>
      {tab === 'overview' ? 'Edit brief' : 'Edit'}
    </Button>
  )
  if (tab === 'overview') return edit
  if (tab === 'po') {
    return (
      <>
        {edit}
        <Button
          type="button"
          size="sm"
          className="shadow-none"
          onClick={() => onCopy(copyBlocks?.poQuestionsBlock || 'No open PO questions.')}
        >
          Copy PO questions ({openPoCount})
        </Button>
      </>
    )
  }
  if (tab === 'pr') {
    return (
      <>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="shadow-none"
          onClick={() => onCopy(copyBlocks?.branchAndCommitBlock || '')}
        >
          Copy branch and commit
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="shadow-none"
          onClick={() => onCopy(copyBlocks?.prDescriptionBlock || '')}
        >
          Copy PR description
        </Button>
        <Button type="button" size="sm" className="shadow-none" onClick={() => onCopy(copyBlocks?.qaHandoverBlock || '')}>
          Copy @QA comment
        </Button>
        {edit}
      </>
    )
  }
  const analysisCommand = `/technical-analysis ${ticketId}`
  return (
    <>
      {edit}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="shadow-none"
        title={analysisCommand}
        onClick={() => onCopy(analysisCommand)}
      >
        Copy /technical-analysis
      </Button>
      {techMode === 'agent' ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="shadow-none"
          onClick={() => onCopy(copyBlocks?.agentTechSpecBlock || '')}
        >
          Copy agent spec
        </Button>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="shadow-none"
          onClick={() => onCopyJira(jiraMarkdown)}
        >
          Copy for Jira
        </Button>
      )}
    </>
  )
}

function PoBody({ copyText, notes }: { copyText: string | undefined; notes: string }) {
  return (
    <div>
      <pre className="overflow-x-auto whitespace-pre-wrap border border-line bg-code p-3 font-mono text-[12.5px] leading-[1.45] text-ink shadow-none">
        {copyText || 'No open PO questions.'}
      </pre>
      <details className="mt-4 border border-line-subtle">
        <summary className="cursor-pointer px-3 py-2 text-[12px] font-medium text-muted">
          View engineering notes and recommended fallbacks
        </summary>
        <div className="px-3 pb-3">
          <MarkdownView text={notes} />
        </div>
      </details>
    </div>
  )
}

function BlueprintPane() {
  const { panels } = useWorkspace()
  const module = panels.blueprint
  if (!module) {
    return <p className="px-1 py-8 text-[14px] text-secondary">Blueprint is a separate lane.</p>
  }
  const Panel = module.Component
  return <Panel />
}

export const feature: FeatureModule = {
  id: 'ticket-detail',
  slot: 'detail',
  order: 20,
  Component: TicketDetail,
}
