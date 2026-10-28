import { useEffect, useRef, useState } from 'react'
import type { FeatureModule } from '@/api/types'
import { useWorkspace } from '@/api/workspace'
import { Button } from '@/components/ui/button'
import { MermaidBlock } from '@/components/markdown/MarkdownView'
import { epicMermaidSource, type DiagramChild, type DiagramHierarchy } from './epic-source'

type DiagramView = 'flow' | 'uml'

function readEpicId(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null
  const epicId = (payload as { epicId?: unknown }).epicId
  return typeof epicId === 'string' && epicId.length > 0 ? epicId : null
}

function statusWord(color: DiagramChild['statusColor']): string {
  if (color === 'RED') return 'Blocked'
  if (color === 'GREEN') return 'Ready'
  return 'Unknown'
}

function Inspector({
  hierarchy,
  selectedId,
  onSelect,
  onOpen,
  onScaffold,
}: {
  hierarchy: DiagramHierarchy
  selectedId: string | null
  onSelect: (ticketId: string) => void
  onOpen: (ticketId: string) => void
  onScaffold: (child: DiagramChild) => void
}) {
  const child = hierarchy.children.find((item) => item.ticketId === selectedId)
  if (!child) {
    const progress = hierarchy.progress
    return (
      <div className="flex flex-col gap-2">
        <p className="font-mono text-[13px] font-semibold text-ink">{hierarchy.epicId}</p>
        <h3 className="text-[14px] font-semibold leading-snug text-ink">{hierarchy.title}</h3>
        <p className="text-[13px] text-secondary">
          {progress.total} stories · {progress.scaffolded} scaffolded · {progress.green} ready · {progress.red} blocked
        </p>
        <p className="text-[13px] text-muted">Select a story here to read it. A node on the diagram opens that ticket.</p>
        <div className="mt-2 flex flex-col gap-1">
          {hierarchy.children.map((item) => (
            <button
              key={item.ticketId}
              type="button"
              className="truncate text-left text-[13px] text-secondary hover:text-ink"
              onClick={() => onSelect(item.ticketId)}
            >
              {item.ticketId} {item.title}
            </button>
          ))}
        </div>
      </div>
    )
  }

  const dependents = hierarchy.children.filter((item) => (item.dependsOn ?? []).includes(child.ticketId))
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <span className="text-secondary">Step {child.implementationOrder}</span>
        <span className={child.statusColor === 'RED' ? 'text-blocked' : child.statusColor === 'GREEN' ? 'text-ready' : 'text-muted'}>
          {statusWord(child.statusColor)}
        </span>
        <span className="text-muted">{child.scaffolded ? 'Scaffolded' : 'On the roadmap'}</span>
      </div>
      <div>
        <p className="font-mono text-[13px] font-semibold text-ink">{child.ticketId}</p>
        <h3 className="text-[14px] font-semibold leading-snug text-ink">{child.title}</h3>
        {child.implementationPhase ? <p className="mt-1 text-[13px] text-secondary">{child.implementationPhase}</p> : null}
        {child.umlLayerLabel ? <p className="text-[13px] text-secondary">UML: {child.umlLayerLabel}</p> : null}
      </div>
      <div>
        <h4 className="text-[12px] font-semibold text-muted">Depends on</h4>
        <div className="mt-1 flex flex-wrap gap-1">
          {(child.dependsOn ?? []).length === 0 ? <span className="text-[13px] text-muted">None</span> : null}
          {(child.dependsOn ?? []).map((dep) => (
            <Button key={dep} type="button" variant="secondary" size="sm" className="shadow-none" onClick={() => onSelect(dep)}>
              {dep}
            </Button>
          ))}
        </div>
      </div>
      <div>
        <h4 className="text-[12px] font-semibold text-muted">Dependents</h4>
        <div className="mt-1 flex flex-wrap gap-1">
          {dependents.length === 0 ? <span className="text-[13px] text-muted">None</span> : null}
          {dependents.map((item) => (
            <Button
              key={item.ticketId}
              type="button"
              variant="secondary"
              size="sm"
              className="shadow-none"
              onClick={() => onSelect(item.ticketId)}
            >
              {item.ticketId}
            </Button>
          ))}
        </div>
      </div>
      <div>
        <h4 className="text-[12px] font-semibold text-muted">Requested behavior</h4>
        <p className="mt-1 text-[13px] text-secondary">{child.requestedBehavior || 'See the epic brief once this story has a folder.'}</p>
      </div>
      <div>
        <h4 className="text-[12px] font-semibold text-muted">Working fallback</h4>
        <p className="mt-1 text-[13px] text-secondary">{child.workingFallback || '—'}</p>
      </div>
      {child.scaffolded ? (
        <Button type="button" size="sm" className="w-fit shadow-none" onClick={() => onOpen(child.ticketId)}>
          Open ticket
        </Button>
      ) : (
        <Button type="button" size="sm" className="w-fit shadow-none" onClick={() => onScaffold(child)}>
          Scaffold workspace
        </Button>
      )}
    </div>
  )
}

function EpicDiagram() {
  const { overview, loading, overlay, selectTicket, showSection, closeOverlay, openOverlay, toast } = useWorkspace()
  const dialogRef = useRef<HTMLDivElement>(null)
  const open = overlay?.id === 'epic-diagram'
  const epicId = open ? readEpicId(overlay?.payload) : null
  const [view, setView] = useState<DiagramView>('flow')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [viewEpicId, setViewEpicId] = useState<string | null>(epicId)

  if (epicId !== viewEpicId) {
    setViewEpicId(epicId)
    setView('flow')
    setSelectedId(null)
  }

  useEffect(() => {
    if (!open) return
    dialogRef.current?.focus()
  }, [open, epicId])

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeOverlay()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, closeOverlay])

  if (!open || !overlay) return <></>

  const hierarchy = (epicId ? overview?.epicHierarchies?.[epicId] : undefined) as DiagramHierarchy | undefined
  const source = hierarchy ? epicMermaidSource(hierarchy, view) : ''

  function openChild(ticketId: string) {
    selectTicket(ticketId)
    showSection('tickets')
    closeOverlay()
  }

  function scaffoldChild(child: DiagramChild) {
    openOverlay('new-ticket', {
      ticketId: child.ticketId,
      title: child.title,
      parentEpicId: child.parentEpicId,
      ticketType: child.ticketType,
    })
  }

  async function copySource() {
    if (!source) {
      toast('This epic has no diagram to copy.')
      return
    }
    try {
      await navigator.clipboard.writeText(source)
      toast('Copied the diagram source.')
    } catch {
      toast('Could not copy the diagram source.')
    }
  }

  const heading = hierarchy ? `${hierarchy.epicId} — Epic map` : epicId || 'Epic diagram'

  return (
    <div
      ref={dialogRef}
      className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden bg-app text-ink outline-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="epic-diagram-title"
      tabIndex={-1}
      data-feature="epic-diagram"
    >
      <header className="flex h-[52px] shrink-0 items-center gap-3 border-b border-line bg-surface px-[18px]">
        <h2 id="epic-diagram-title" className="min-w-0 truncate text-[14.5px] font-bold text-ink">
          {heading}
        </h2>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <div className="flex h-8 items-center" role="group" aria-label="Diagram view">
            <button
              type="button"
              className={`h-8 border-0 border-b-2 bg-transparent px-3 text-[13px] ${view === 'flow' ? 'border-ink font-semibold text-ink' : 'border-transparent font-normal text-secondary'}`}
              aria-pressed={view === 'flow'}
              onClick={() => setView('flow')}
            >
              Flow
            </button>
            <button
              type="button"
              className={`h-8 border-0 border-b-2 bg-transparent px-3 text-[13px] ${view === 'uml' ? 'border-ink font-semibold text-ink' : 'border-transparent font-normal text-secondary'}`}
              aria-pressed={view === 'uml'}
              onClick={() => setView('uml')}
            >
              UML
            </button>
          </div>
          <Button type="button" variant="secondary" className="h-8 px-3 shadow-none" onClick={() => void copySource()} disabled={!hierarchy}>
            Copy source
          </Button>
          <Button type="button" variant="secondary" className="h-8 px-3 shadow-none" onClick={closeOverlay}>
            Close
          </Button>
        </div>
      </header>
      {!hierarchy ? (
        <p className="px-[18px] py-4 text-[13px] text-secondary">
          {loading ? 'Loading the epic…' : 'That epic is not on the board yet.'}
        </p>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-h-0 overflow-auto bg-app p-4 [&_.node]:cursor-pointer">
            <p className="mb-3 text-[13px] text-secondary">
              {hierarchy.title} · {hierarchy.progress.total} stories in build order
            </p>
            <MermaidBlock source={source} plain onNodeClick={openChild} />
          </div>
          <aside className="min-h-0 overflow-auto border-l border-line bg-surface p-4" aria-label="Story inspector">
            <Inspector
              hierarchy={hierarchy}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onOpen={openChild}
              onScaffold={scaffoldChild}
            />
          </aside>
        </div>
      )}
    </div>
  )
}

export const feature: FeatureModule = {
  id: 'epic-diagram',
  slot: 'overlay',
  order: 70,
  Component: EpicDiagram,
}
