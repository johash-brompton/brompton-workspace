import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import type { SearchHit } from '@/api/types'
import { api } from '@/api/client'
import { useWorkspace } from '@/api/workspace'
import { Input } from '@/components/ui/input'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { classifyHit, errorMessage } from './support'

type SearchPhase = 'idle' | 'waiting' | 'loading' | 'done' | 'error'

type SearchBoxProps = {
  suspended: boolean
}

export function SearchBox({ suspended }: SearchBoxProps) {
  const { selectTicket, showSection, openOverlay, closeOverlay, toast } = useWorkspace()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [hits, setHits] = useState<SearchHit[]>([])
  const [phase, setPhase] = useState<SearchPhase>('idle')
  const [live, setLive] = useState('')
  const [active, setActive] = useState(0)
  const wrapRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const toastRef = useRef(toast)
  const listId = useId()
  toastRef.current = toast

  const showResults = open && query.trim().length > 0 && !suspended

  useEffect(() => {
    if (suspended) setOpen(false)
  }, [suspended])

  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setHits([])
      setPhase('idle')
      setLive('')
      setActive(0)
      return
    }

    setHits([])
    setActive(0)
    setPhase('waiting')
    setLive('Searching the workspace.')
    let cancelled = false
    const timer = window.setTimeout(() => {
      setPhase('loading')
      api
        .search(q)
        .then((payload) => {
          if (cancelled) return
          const results = Array.isArray(payload.results) ? payload.results : []
          setHits(results)
          setPhase('done')
          setLive(results.length === 1 ? '1 match.' : `${results.length} matches.`)
        })
        .catch((error: unknown) => {
          if (cancelled) return
          const message = errorMessage(error)
          setHits([])
          setPhase('error')
          setLive(message)
          toastRef.current(message)
        })
    }, 150)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query])

  useEffect(() => {
    if (!showResults) return
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, showResults, listId])

  function choose(hit: SearchHit) {
    const choice = classifyHit(hit.relPath)
    setQuery('')
    setOpen(false)
    if (choice.kind === 'ticket') {
      closeOverlay()
      selectTicket(choice.ticketId)
      showSection('tickets')
      return
    }
    if (choice.kind === 'wiki') {
      showSection('wiki')
      openOverlay('wiki-file', { relPath: choice.relPath })
      return
    }
    openOverlay('chrome-commands')
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setOpen(false)
      setQuery('')
      return
    }
    if (!showResults || hits.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => Math.min(index + 1, hits.length - 1))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => Math.max(index - 1, 0))
      return
    }
    if (event.key === 'Enter' && hits[active]) {
      event.preventDefault()
      choose(hits[active])
    }
  }

  const pending = phase === 'waiting' || phase === 'loading'

  return (
    <div ref={wrapRef} className="h-8 w-[260px] max-w-[260px] min-w-0 shrink">
      <Popover open={showResults} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div className="h-8">
            <Input
              ref={inputRef}
              className="h-8 w-full"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={showResults}
              aria-controls={listId}
              aria-activedescendant={showResults && hits[active] ? `${listId}-${active}` : undefined}
              aria-label="Search tickets and docs (Ctrl+K)"
              placeholder="Search tickets & docs (Ctrl+K)..."
              value={query}
              spellCheck={false}
              autoComplete="off"
              onChange={(event) => {
                setQuery(event.target.value)
                setOpen(true)
              }}
              onFocus={() => setOpen(true)}
              onBlur={(event) => {
                const next = event.relatedTarget
                const list = document.getElementById(listId)
                if (next instanceof Node && (wrapRef.current?.contains(next) || list?.contains(next))) return
                setOpen(false)
              }}
              onKeyDown={onKeyDown}
            />
          </div>
        </PopoverAnchor>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="z-50 w-[260px] overflow-hidden border border-line bg-surface p-0 text-ink shadow-none"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onFocusOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (wrapRef.current?.contains(event.target as Node)) event.preventDefault()
          }}
          onMouseDown={(event) => event.preventDefault()}
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <p className="text-[12px] font-semibold text-secondary">Search results</p>
            <button
              type="button"
              aria-label="Close"
              className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent text-muted hover:bg-hover hover:text-ink"
              onClick={() => setOpen(false)}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <div id={listId} role="listbox" aria-label="Search results" className="max-h-80 overflow-auto">
          {pending ? <p className="px-4 py-3 text-[13px] text-secondary">Searching the workspace.</p> : null}
          {phase === 'done' && hits.length === 0 ? (
            <p className="px-4 py-3 text-[13px] text-secondary">No matches for that search.</p>
          ) : null}
          {phase === 'error' ? <p className="px-4 py-3 text-[13px] text-blocked">{live}</p> : null}
          {hits.map((hit, index) => {
            const lines = Array.isArray(hit.lineHits) ? hit.lineHits.slice(0, 4) : []
            const title = hit.title && hit.title !== hit.relPath ? hit.title : hit.relPath
            const showPath = Boolean(hit.title) && hit.title !== hit.relPath
            return (
              <div
                key={`${hit.relPath}-${index}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={`grid cursor-pointer gap-0.5 px-4 py-2 text-left hover:bg-hover ${index === active ? 'bg-hover' : ''}`}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(event) => {
                  event.preventDefault()
                  choose(hit)
                }}
              >
                <span className="text-sm font-semibold text-ink">{title}</span>
                {showPath ? <span className="break-all text-xs text-secondary">{hit.relPath}</span> : null}
                {lines.map((line, lineIndex) => (
                  <span key={`${line.lineNumber}-${lineIndex}`} className="whitespace-pre-wrap break-words text-xs text-muted">
                    {line.lineNumber}: {line.text}
                  </span>
                ))}
              </div>
            )
          })}
          </div>
        </PopoverContent>
      </Popover>
      <span className="sr-only" aria-live="polite">
        {live}
      </span>
    </div>
  )
}
