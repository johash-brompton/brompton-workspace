import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '@/api/client'
import type { FeatureModule } from '@/api/types'
import { useWorkspace } from '@/api/workspace'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { ScrollArea } from '@/components/ui/scroll-area'
import { MarkdownView } from '@/components/markdown/MarkdownView'

function relPathFromPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null
  const relPath = (payload as { relPath?: unknown }).relPath
  return typeof relPath === 'string' ? relPath : null
}

function safeWikiPath(relPath: string, mode: 'read' | 'write'): string | null {
  const normalized = relPath.trim().replace(/\\/g, '/')
  if (!normalized.startsWith('.wiki/')) return null
  const parts = normalized.split('/')
  if (parts.some((part) => part === '' || part === '.' || part === '..')) return null
  if (mode === 'write' && parts[1] === 'raw') return null
  return normalized
}

function plainPreview(preview: string): string {
  return preview
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`+/g, '')
    .replace(/!\[[^\]]*]\([^)\n]*/g, ' ')
    .replace(/\[([^\]]*)]\([^)\n]*/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/-{3,}/g, ' ')
    .replace(/[*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const Wiki: FeatureModule['Component'] = () => {
  const workspace = useWorkspace()
  const wikiFiles = workspace.overview?.wiki.files
  const files = Array.isArray(wikiFiles) ? wikiFiles : []
  const repoList = workspace.overview?.layer3.repos
  const repos = Array.isArray(repoList) ? repoList : []
  const toastRef = useRef(workspace.toast)
  toastRef.current = workspace.toast

  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [content, setContent] = useState('')
  const [immutable, setImmutable] = useState(true)
  const [loadingFile, setLoadingFile] = useState(false)
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const requestSeq = useRef(0)
  const selectedPathRef = useRef<string | null>(null)
  const loadedRef = useRef(false)
  const loadedContentRef = useRef('')

  const categories = useMemo(() => {
    const seen = new Set<string>()
    for (const file of files) {
      if (file.category) seen.add(file.category)
    }
    return Array.from(seen).sort((a, b) => a.localeCompare(b))
  }, [files])

  useEffect(() => {
    if (category !== 'all' && !categories.includes(category)) setCategory('all')
  }, [category, categories])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return files.filter((file) => {
      if (category !== 'all' && file.category !== category) return false
      if (!needle) return true
      return (
        file.title.toLowerCase().includes(needle) ||
        file.preview.toLowerCase().includes(needle)
      )
    })
  }, [files, category, query])

  const openFile = useCallback(async (relPath: string) => {
    const safe = safeWikiPath(relPath, 'read')
    if (!safe) {
      toastRef.current('That page is outside the knowledge base.')
      return
    }
    if (selectedPathRef.current === safe && loadedRef.current) return
    const seq = ++requestSeq.current
    selectedPathRef.current = safe
    loadedRef.current = false
    loadedContentRef.current = ''
    setSelectedPath(safe)
    setContent('')
    setImmutable(true)
    setReady(false)
    setEditing(false)
    setLoadingFile(true)
    try {
      const result = await api.getFile(safe)
      if (seq !== requestSeq.current) return
      const returned = safeWikiPath(result.relPath, 'read')
      const raw = Boolean(returned && returned.split('/')[1] === 'raw')
      loadedContentRef.current = result.content
      setContent(result.content)
      setImmutable(result.immutable || raw || !returned)
      setReady(true)
      loadedRef.current = true
    } catch {
      if (seq !== requestSeq.current) return
      loadedContentRef.current = ''
      setContent('')
      setImmutable(true)
      setReady(false)
      setEditing(false)
      toastRef.current('Could not open that page.')
    } finally {
      if (seq === requestSeq.current) setLoadingFile(false)
    }
  }, [])

  const overlayId = workspace.overlay?.id ?? null
  const overlayRelPath = relPathFromPayload(workspace.overlay?.payload)

  useEffect(() => {
    if (overlayId !== 'wiki-file' || !overlayRelPath) return
    void openFile(overlayRelPath)
  }, [overlayId, overlayRelPath, openFile])

  const writePath = selectedPath ? safeWikiPath(selectedPath, 'write') : null
  const writable = ready && !immutable && Boolean(writePath)

  async function save() {
    if (!writePath || immutable || !ready || saving) return
    setSaving(true)
    try {
      await api.putFile(writePath, content)
      loadedContentRef.current = content
      setEditing(false)
      toastRef.current('Saved.')
    } catch {
      toastRef.current('Could not save that page.')
    } finally {
      setSaving(false)
    }
  }

  function cancelEdit() {
    if (saving) return
    setContent(loadedContentRef.current)
    setEditing(false)
  }

  const selectedFile = files.find((file) => file.relPath === selectedPath)
  const heading = selectedFile?.title || selectedFile?.name || selectedPath || 'Page'
  const sectionLabel = category === 'all' ? 'All' : category

  let listMessage: string | null = null
  if (!workspace.overview && workspace.loading) listMessage = 'Loading the knowledge base.'
  else if (!workspace.overview) listMessage = 'The knowledge base is not available.'
  else if (files.length === 0) listMessage = 'No pages in the knowledge base.'
  else if (filtered.length === 0) listMessage = 'No pages match.'

  return (
    <div className="grid h-full min-h-0 grid-cols-[330px_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden bg-app text-ink">
      <section className="flex min-h-0 min-w-0 flex-col border-r border-line bg-surface" aria-labelledby="wiki-documents-heading">
        <div className="flex shrink-0 flex-col gap-2 border-b border-line-subtle px-3 py-3">
          <h2 id="wiki-documents-heading" className="text-[13px] font-semibold text-ink">
            Documents
          </h2>
          <div className="flex items-center gap-2">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="wiki-section" aria-label="Section" className="h-8 w-[9.5rem] shrink-0">
                <SelectValue>{sectionLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {categories.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="min-w-0 flex-1">
              <Input
                type="search"
                value={query}
                placeholder="Filter documents"
                autoComplete="off"
                aria-label="Filter documents"
                className="h-8"
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </div>
        </div>
        <ScrollArea className="min-h-0 flex-1">
          {listMessage ? <p className="px-3 py-2 text-[13px] text-secondary">{listMessage}</p> : null}
          <ul className="m-0 list-none p-0">
            {filtered.map((file) => {
              const selected = file.relPath === selectedPath
              const preview = file.preview ? plainPreview(file.preview) : ''
              return (
                <li key={file.relPath}>
                  <button
                    type="button"
                    className={`flex w-full flex-col items-start gap-0.5 border-b border-line-subtle px-3 py-2.5 text-left ${
                      selected ? 'bg-accent-soft' : 'bg-transparent hover:bg-hover'
                    }`}
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => void openFile(file.relPath)}
                  >
                    <span className="text-sm font-semibold leading-snug text-ink">{plainPreview(file.title || file.name) || file.name}</span>
                    {file.category ? <span className="text-xs text-muted">{file.category}</span> : null}
                    {preview ? <span className="line-clamp-2 text-xs leading-snug text-secondary">{preview}</span> : null}
                  </button>
                </li>
              )
            })}
          </ul>
        </ScrollArea>
        <p className="border-t border-line-subtle px-3 py-2 text-xs text-muted">
          {repos.length === 0
            ? 'No repositories reported.'
            : repos.map((repo, index) => (
                <span key={`${repo.name}-${index}`}>
                  {index > 0 ? ' · ' : null}
                  {repo.name}{' '}
                  <span className={repo.present ? 'text-ready' : 'text-blocked'}>
                    {repo.present ? 'present' : 'missing'}
                  </span>
                </span>
              ))}
        </p>
      </section>
      <section className="flex min-h-0 min-w-0 flex-col" aria-busy={loadingFile}>
        {selectedPath ? (
          <>
            <div className="shrink-0 border-b border-line px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="min-w-0 truncate text-[14.5px] font-bold text-ink">{heading}</h2>
                {writable && editing ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <Button type="button" variant="primary" disabled={saving} onClick={() => void save()}>
                      {saving ? 'Saving…' : 'Save'}
                    </Button>
                    <Button type="button" variant="secondary" disabled={saving} onClick={cancelEdit}>
                      Cancel
                    </Button>
                  </div>
                ) : writable ? (
                  <Button type="button" variant="secondary" onClick={() => setEditing(true)}>
                    Edit
                  </Button>
                ) : ready ? (
                  <span className="shrink-0 text-xs text-muted">Read only</span>
                ) : null}
              </div>
              <p className="mt-1 break-all font-mono text-xs text-muted">{selectedPath}</p>
            </div>
            {loadingFile && !ready ? <p className="px-4 py-4 text-[13px] text-secondary">This page is still loading.</p> : null}
            {ready && !(writable && editing) ? (
              <div className="min-h-0 flex-1 overflow-auto px-4 py-4">
                <MarkdownView text={content} />
              </div>
            ) : null}
            {writable && editing ? (
              <div className="flex min-h-0 flex-1 flex-col p-4">
                <Textarea
                  id="wiki-editor"
                  aria-label={heading}
                  value={content}
                  spellCheck
                  className="h-full min-h-0 flex-1 resize-none overflow-auto border border-line bg-code p-3 font-mono text-[13px] leading-[1.45]"
                  onChange={(event) => setContent(event.target.value)}
                />
              </div>
            ) : null}
          </>
        ) : (
          <p className="m-0 flex min-h-0 flex-1 items-center justify-center px-4 text-[13px] text-secondary">Select a page.</p>
        )}
      </section>
    </div>
  )
}

export const feature: FeatureModule = {
  id: 'wiki',
  slot: 'main',
  order: 30,
  navLabel: 'Knowledge Base',
  Component: Wiki,
}
