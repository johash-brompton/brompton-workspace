import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useWorkspace } from '@/api/workspace'
import {
  ROLE_PRESETS,
  RUNTIME_HEIGHT,
  RUNTIME_WIDTH,
  STEP_HEIGHT,
  STEP_WIDTH,
  allItems,
  diagramEdges,
  layoutBlueprint,
  matchingItemIds,
  moveSelection,
  visiblePlan,
  type BlueprintModelItem,
} from './blueprint-model.js'
import './blueprint.css'

const STATUS_WORD: Record<string, string> = {
  ready: 'Ready',
  blocked: 'Blocked',
  depends_on: 'Depends on',
  complete: 'Complete',
}

const ARROW_DIRECTION = {
  ArrowRight: 'right',
  ArrowLeft: 'left',
  ArrowDown: 'down',
  ArrowUp: 'up',
} as const

function statusWord(status?: string) {
  if (!status) return ''
  return STATUS_WORD[status] || status
}

function readRequestedStepId(payload: unknown) {
  if (typeof payload === 'string' && payload.trim()) return payload
  if (!payload || typeof payload !== 'object') return null
  const record = payload as { stepId?: unknown; id?: unknown }
  if (typeof record.stepId === 'string' && record.stepId.trim()) return record.stepId
  if (typeof record.id === 'string' && record.id.trim()) return record.id
  return null
}

function boxFor(item: BlueprintModelItem | undefined) {
  if (item?.itemType === 'runtime') return { width: RUNTIME_WIDTH, height: RUNTIME_HEIGHT }
  return { width: STEP_WIDTH, height: STEP_HEIGHT }
}

function kindLabel(item: BlueprintModelItem) {
  if (item.itemType === 'runtime') return 'Runtime'
  return item.number ? `Step ${item.number}` : 'Step'
}

function port(
  id: string,
  positions: Record<string, { x: number; y: number }>,
  byId: Map<string, BlueprintModelItem>,
  towardX: number,
  towardY: number
) {
  const pos = positions[id]
  const { width, height } = boxFor(byId.get(id))
  const centerX = pos.x + width / 2
  const centerY = pos.y + height / 2
  const dx = towardX - centerX
  const dy = towardY - centerY
  if (Math.abs(dx) >= Math.abs(dy)) {
    return { x: dx >= 0 ? pos.x + width : pos.x, y: centerY }
  }
  return { x: centerX, y: dy >= 0 ? pos.y + height : pos.y }
}

function Frame({
  onClose,
  children,
}: {
  onClose: (() => void) | null
  children: ReactNode
}) {
  return (
    <section className="blueprint" aria-label="Implementation blueprint">
      {onClose ? (
        <div className="blueprint-toolbar">
          <button type="button" className="blueprint-close" onClick={onClose}>
            Close
          </button>
        </div>
      ) : null}
      {children}
    </section>
  )
}

export function Blueprint() {
  const { overview, loading, selectedTicketId, overlay, closeOverlay } = useWorkspace()
  const canvasRef = useRef<HTMLDivElement>(null)
  const [role, setRole] = useState('overview')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [seenTicket, setSeenTicket] = useState<string | null>(null)
  const [payloadKey, setPayloadKey] = useState<string | null>(null)
  const [presenting, setPresenting] = useState(false)

  const onClose = overlay?.id === 'blueprint' ? closeOverlay : null
  const requestedId = overlay?.id === 'blueprint' ? readRequestedStepId(overlay.payload) : null

  const ticket = overview?.tickets.find((item) => item.manifest.ticketId === selectedTicketId) ?? null
  const ticketKey = ticket?.manifest.ticketId ?? ''

  if (seenTicket !== ticketKey) {
    setSeenTicket(ticketKey)
    setSelectedId(null)
    setQuery('')
    setRole('overview')
    setPayloadKey(null)
    setPresenting(false)
  }

  if (requestedId && requestedId !== payloadKey) {
    setPayloadKey(requestedId)
    setSelectedId(requestedId)
  }

  const plan = ticket?.implementationPlan ?? null
  const view = plan ? visiblePlan(plan, role) : null
  const layout = plan ? layoutBlueprint(plan, { role }) : null
  const items = view ? allItems(view) : []
  const needle = query.trim()
  const matches = view && needle ? matchingItemIds(view, needle) : []
  const matchSet = new Set(matches)
  const edges = plan ? diagramEdges(plan, role) : []
  const byId = new Map<string, BlueprintModelItem>(
    items.map((item) => [item.id, item] as [string, BlueprintModelItem])
  )
  const positions = layout?.positions ?? {}
  const drawn = items.filter((item) => positions[item.id])

  let selected: string | null = null
  if (selectedId && positions[selectedId]) selected = selectedId
  else if (!selectedId && requestedId && positions[requestedId]) selected = requestedId
  else selected = Object.keys(positions)[0] ?? null

  const selectedItem = selected ? byId.get(selected) ?? null : null

  useEffect(() => {
    if (!presenting) return
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setPresenting(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [presenting])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !selected) return
    const node = canvas.querySelector<HTMLElement>(`[data-step-id="${CSS.escape(selected)}"]`)
    if (!node) return
    const canvasRect = canvas.getBoundingClientRect()
    const nodeRect = node.getBoundingClientRect()
    if (nodeRect.top < canvasRect.top) canvas.scrollTop -= canvasRect.top - nodeRect.top + 16
    else if (nodeRect.bottom > canvasRect.bottom) canvas.scrollTop += nodeRect.bottom - canvasRect.bottom + 16
    if (nodeRect.left < canvasRect.left) canvas.scrollLeft -= canvasRect.left - nodeRect.left + 16
    else if (nodeRect.right > canvasRect.right) canvas.scrollLeft += nodeRect.right - canvasRect.right + 16
  }, [selected, role, ticketKey])

  function onDiagramKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const direction = ARROW_DIRECTION[event.key as keyof typeof ARROW_DIRECTION]
    if (!direction || !selected || !layout) return
    const next = moveSelection(items, layout.positions, selected, direction)
    if (!next || next === selected) return
    event.preventDefault()
    setSelectedId(next)
  }

  if (!overview) {
    return (
      <Frame onClose={onClose}>
        <p className="blueprint-empty">{loading ? 'Loading tickets…' : 'The workspace has not loaded yet.'}</p>
      </Frame>
    )
  }

  if (!selectedTicketId) {
    return (
      <Frame onClose={onClose}>
        <p className="blueprint-empty">Select a ticket to see its blueprint.</p>
      </Frame>
    )
  }

  if (!ticket) {
    return (
      <Frame onClose={onClose}>
        <p className="blueprint-empty">This ticket is no longer in the workspace.</p>
      </Frame>
    )
  }

  const planError = typeof ticket.implementationPlanError === 'string' ? ticket.implementationPlanError.trim() : ''
  if (plan == null || typeof plan !== 'object') {
    return (
      <Frame onClose={onClose}>
        <p className={planError ? 'blueprint-empty is-error' : 'blueprint-empty'}>
          {planError || 'This ticket has no blueprint yet.'}
        </p>
      </Frame>
    )
  }

  return (
    <section className={presenting ? 'blueprint blueprint-present' : 'blueprint'} aria-label="Implementation blueprint">
      <div className="blueprint-toolbar">
        <div className="blueprint-heading">
          <p className="blueprint-kicker">{ticket.manifest.ticketId}</p>
          <span className="blueprint-heading-title">{ticket.manifest.title}</span>
        </div>
        <div className="blueprint-roles" role="group" aria-label="Role">
          {ROLE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={role === preset.id ? 'blueprint-role is-active' : 'blueprint-role'}
              aria-pressed={role === preset.id}
              onClick={() => setRole(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <label className="blueprint-query-label">
          <span className="blueprint-sr">Find a step</span>
          <input
            className="blueprint-query"
            type="search"
            value={query}
            placeholder="Find a step"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {needle ? (
          <span className="blueprint-match-count" aria-live="polite">
            {matches.length === 1 ? '1 match' : `${matches.length} matches`}
          </span>
        ) : null}
        {presenting ? (
          <button type="button" className="blueprint-close blueprint-no-print" onClick={() => window.print()}>
            Print
          </button>
        ) : (
          <button type="button" className="blueprint-close blueprint-no-print" onClick={() => setPresenting(true)}>
            Present
          </button>
        )}
        {presenting ? (
          <button type="button" className="blueprint-close blueprint-no-print" onClick={() => setPresenting(false)}>
            Close
          </button>
        ) : null}
        {onClose && !presenting ? (
          <button type="button" className="blueprint-close" onClick={onClose}>
            Close
          </button>
        ) : null}
      </div>
      <div className="blueprint-body">
        <div
          ref={canvasRef}
          className="blueprint-canvas-scroll"
          tabIndex={0}
          aria-label="Blueprint diagram. Arrow keys move between steps."
          onKeyDown={onDiagramKeyDown}
        >
          {layout && drawn.length > 0 ? (
            <div className="blueprint-canvas" style={{ width: layout.width, height: layout.height }}>
              <svg className="blueprint-edges" width={layout.width} height={layout.height} aria-hidden="true">
                {edges.map((edge) => {
                  const from = positions[edge.from]
                  const to = positions[edge.to]
                  if (!from || !to) return null
                  const fromBox = boxFor(byId.get(edge.from))
                  const toBox = boxFor(byId.get(edge.to))
                  const start = port(
                    edge.from,
                    positions,
                    byId,
                    to.x + toBox.width / 2,
                    to.y + toBox.height / 2
                  )
                  const end = port(
                    edge.to,
                    positions,
                    byId,
                    from.x + fromBox.width / 2,
                    from.y + fromBox.height / 2
                  )
                  const linked = !needle || (matchSet.has(edge.from) && matchSet.has(edge.to))
                  return (
                    <g key={edge.id} opacity={linked ? 1 : 0.25}>
                      <line
                        x1={start.x}
                        y1={start.y}
                        x2={end.x}
                        y2={end.y}
                        stroke="var(--border-color)"
                        strokeWidth="1"
                      >
                        {edge.label ? <title>{edge.label}</title> : null}
                      </line>
                      {edge.edgeType === 'runtime' && edge.label ? (
                        <text
                          x={(start.x + end.x) / 2}
                          y={(start.y + end.y) / 2 - 6}
                          textAnchor="middle"
                          fill="var(--text-secondary)"
                          fontSize="11"
                          fontFamily="var(--font-sans)"
                        >
                          {edge.label}
                        </text>
                      ) : null}
                    </g>
                  )
                })}
              </svg>
              {drawn.map((item) => {
                const pos = positions[item.id]
                const box = boxFor(item)
                const className = [
                  'blueprint-node',
                  item.id === selected ? 'is-selected' : '',
                  needle && matchSet.has(item.id) ? 'is-match' : '',
                  needle && !matchSet.has(item.id) ? 'is-dim' : '',
                ]
                  .filter(Boolean)
                  .join(' ')
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={className}
                    data-step-id={item.id}
                    data-item-type={item.itemType || 'step'}
                    data-status={item.status || ''}
                    aria-pressed={item.id === selected}
                    style={{ left: pos.x, top: pos.y, width: box.width, height: box.height }}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <span className="blueprint-node-kind">{kindLabel(item)}</span>
                    <span className="blueprint-node-title">{item.title || 'Untitled step'}</span>
                    {item.outcome ? <span className="blueprint-node-outcome">{item.outcome}</span> : null}
                    {statusWord(item.status) ? (
                      <span className="blueprint-node-status">{statusWord(item.status)}</span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="blueprint-empty">This role has no steps to draw.</p>
          )}
        </div>
        <aside className="blueprint-detail" aria-label="Selected step">
          {selectedItem ? (
            <>
              <div>
                <p className="blueprint-kicker">
                  {kindLabel(selectedItem)}
                  {statusWord(selectedItem.status) ? ` · ${statusWord(selectedItem.status)}` : ''}
                </p>
                <h2 className="blueprint-detail-title">{selectedItem.title || 'Untitled step'}</h2>
              </div>
              <div>
                <p className="blueprint-kicker">Outcome</p>
                <p className="blueprint-outcome">
                  {selectedItem.outcome || 'No outcome recorded for this step.'}
                </p>
              </div>
            </>
          ) : (
            <p className="blueprint-empty">Select a step to see its title and outcome.</p>
          )}
          {needle ? (
            <div className="blueprint-matches">
              <p className="blueprint-kicker">Matches</p>
              {matches.length === 0 ? (
                <p className="blueprint-empty">No steps match.</p>
              ) : (
                matches.slice(0, 12).map((id) => {
                  const item = byId.get(id)
                  return (
                    <button
                      key={id}
                      type="button"
                      className={id === selected ? 'blueprint-match is-selected' : 'blueprint-match'}
                      onClick={() => setSelectedId(id)}
                    >
                      {item?.title || id}
                    </button>
                  )
                })
              )}
              {matches.length > 12 ? (
                <p className="blueprint-match-count">{matches.length - 12} more matches are on the diagram.</p>
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </section>
  )
}
