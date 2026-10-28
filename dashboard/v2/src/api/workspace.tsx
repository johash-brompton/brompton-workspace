import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { toast as notify, Toaster } from 'sonner'
import { api } from '@/api/client'
import type { FeatureModule, Overview, SectionId, WorkspaceTheme } from '@/api/types'
import 'sonner/dist/styles.css'

const THEME_KEY = 'brommie-v2-theme'

export type Workspace = {
  overview: Overview | null
  loading: boolean
  selectedTicketId: string | null
  selectTicket: (id: string | null) => void
  section: SectionId
  showSection: (section: SectionId) => void
  overlay: { id: string; payload?: unknown } | null
  openOverlay: (id: string, payload?: unknown) => void
  closeOverlay: () => void
  panels: Record<string, FeatureModule | undefined>
  theme: WorkspaceTheme
  setTheme: (theme: WorkspaceTheme) => void
  toast: (message: string) => void
  live: boolean
  todoCount: number
  refreshTodoCount: () => Promise<void>
}

const WorkspaceContext = createContext<Workspace | null>(null)

function storedTheme(): WorkspaceTheme {
  return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'
}

function applyTheme(theme: WorkspaceTheme) {
  document.documentElement.dataset.theme = theme
  localStorage.setItem(THEME_KEY, theme)
}

export function WorkspaceProvider({
  panels,
  children,
}: {
  panels: Record<string, FeatureModule | undefined>
  children: ReactNode
}) {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [section, setSection] = useState<SectionId>('tickets')
  const [overlay, setOverlay] = useState<Workspace['overlay']>(null)
  const [theme, setThemeState] = useState<WorkspaceTheme>(storedTheme)
  const [live, setLive] = useState(false)
  const [todoCount, setTodoCount] = useState(0)

  const refreshTodoCount = useCallback(async () => {
    try {
      const result = await api.listTodos()
      setTodoCount(result.tasks.length)
    } catch {
      setTodoCount((count) => count)
    }
  }, [])

  const loadOverview = useCallback(async () => {
    try {
      const [next] = await Promise.all([api.getOverview(), refreshTodoCount()])
      setOverview(next)
    } catch {
      setOverview((current) => current)
    } finally {
      setLoading(false)
    }
  }, [refreshTodoCount])

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    void loadOverview()
    const source = new EventSource('/api/events')
    const refresh = () => {
      void loadOverview()
    }
    source.onopen = () => setLive(true)
    source.onerror = () => setLive(false)
    source.addEventListener('workspace-updated', refresh)
    source.onmessage = (event) => {
      if (String(event.data).includes('workspace-updated')) refresh()
    }
    return () => {
      source.onopen = null
      source.onerror = null
      source.onmessage = null
      source.removeEventListener('workspace-updated', refresh)
      source.close()
    }
  }, [loadOverview])

  const toast = useCallback((message: string) => {
    notify(message)
  }, [])

  const setTheme = useCallback((next: WorkspaceTheme) => {
    setThemeState(next)
    applyTheme(next)
  }, [])

  const value = useMemo<Workspace>(
    () => ({
      overview,
      loading,
      selectedTicketId,
      selectTicket: setSelectedTicketId,
      section,
      showSection: setSection,
      overlay,
      openOverlay: (id, payload) => setOverlay({ id, payload }),
      closeOverlay: () => setOverlay(null),
      panels,
      theme,
      setTheme,
      toast,
      live,
      todoCount,
      refreshTodoCount,
    }),
    [
      overview,
      loading,
      selectedTicketId,
      section,
      overlay,
      panels,
      theme,
      setTheme,
      toast,
      live,
      todoCount,
      refreshTodoCount,
    ],
  )

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
      <Toaster
        theme={theme}
        position="bottom-right"
        toastOptions={{
          unstyled: false,
          classNames: {
            toast: 'border border-line bg-surface text-ink shadow-none',
          },
        }}
      />
    </WorkspaceContext.Provider>
  )
}

export function useWorkspace(): Workspace {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('useWorkspace must be used within WorkspaceProvider')
  return value
}
