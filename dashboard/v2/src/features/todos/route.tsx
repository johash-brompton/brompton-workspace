import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { FormEvent, JSX } from 'react'
import { api } from '@/api/client'
import type { FeatureModule, TodoTask } from '@/api/types'
import { useWorkspace } from '@/api/workspace'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'

type TaskStatus = TodoTask['status']

type TodoWrite = Partial<Pick<TodoTask, 'title' | 'notes' | 'status' | 'plannedFor'>>

type Draft = {
  title: string
  notes: string
  status: TaskStatus
  plannedFor: string
}

const GROUPS: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'To do' },
  { status: 'doing', label: 'Doing' },
  { status: 'done', label: 'Done' },
]

const STATUSES: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: 'To do' },
  { value: 'doing', label: 'Doing' },
  { value: 'done', label: 'Done' },
]

function messageFrom(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

function dateValue(plannedFor: string): string {
  if (!plannedFor) return ''
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(plannedFor)
  return match ? match[1] : ''
}

function plannedLabel(plannedFor: string): string {
  const value = dateValue(plannedFor)
  if (!value) return ''
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return value
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function isStatus(value: string): value is TaskStatus {
  return value === 'todo' || value === 'doing' || value === 'done'
}

function statusLabel(status: TaskStatus): string {
  return STATUSES.find((item) => item.value === status)?.label ?? 'To do'
}

function normalizeTask(task: TodoTask): TodoTask {
  return {
    id: String(task.id),
    title: task.title ?? '',
    notes: task.notes ?? '',
    status: isStatus(task.status) ? task.status : 'todo',
    plannedFor: task.plannedFor ?? '',
    origin: task.origin === 'agent' ? 'agent' : 'manual',
  }
}

function readTasks(payload: { tasks: TodoTask[] }): TodoTask[] {
  if (!payload || !Array.isArray(payload.tasks)) {
    throw new Error('The task list did not come back in the expected shape.')
  }
  return payload.tasks.map(normalizeTask)
}

function changedFields(task: TodoTask, draft: Draft): { patch: TodoWrite; titleMissing: boolean } {
  const patch: TodoWrite = {}
  const nextTitle = draft.title.trim()
  const titleMissing = nextTitle.length === 0
  if (!titleMissing && nextTitle !== task.title) patch.title = nextTitle
  if (draft.notes !== task.notes) patch.notes = draft.notes
  if (draft.status !== task.status) patch.status = draft.status
  if (draft.plannedFor !== dateValue(task.plannedFor)) patch.plannedFor = draft.plannedFor
  return { patch, titleMissing }
}

function StatusSelect({
  id,
  value,
  disabled,
  onChange,
}: {
  id: string
  value: TaskStatus
  disabled?: boolean
  onChange: (status: TaskStatus) => void
}): JSX.Element {
  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (isStatus(next)) onChange(next)
      }}
    >
      <SelectTrigger id={id} className="h-8 w-full">
        <SelectValue>{statusLabel(value)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {STATUSES.map((status) => (
          <SelectItem key={status.value} value={status.value}>
            {status.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function Composer({
  disabled,
  onCreate,
}: {
  disabled: boolean
  onCreate: (body: Required<TodoWrite>) => Promise<void>
}): JSX.Element {
  const titleId = useId()
  const notesId = useId()
  const dateId = useId()
  const statusId = useId()
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [plannedFor, setPlannedFor] = useState('')
  const [status, setStatus] = useState<TaskStatus>('todo')
  const [titleMissing, setTitleMissing] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextTitle = title.trim()
    if (!nextTitle) {
      setTitleMissing(true)
      return
    }
    await onCreate({ title: nextTitle, notes, status, plannedFor })
    setTitle('')
    setNotes('')
    setPlannedFor('')
    setStatus('todo')
    setTitleMissing(false)
  }

  return (
    <form className="mb-4 min-w-0 border border-line bg-surface p-3" onSubmit={onSubmit}>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_10.5rem_9rem_auto] items-end gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={titleId} className="text-xs text-secondary">
            Title
          </label>
          <Input
            id={titleId}
            value={title}
            disabled={disabled}
            autoComplete="off"
            className="h-8"
            onChange={(event) => {
              setTitle(event.target.value)
              if (event.target.value.trim()) setTitleMissing(false)
            }}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={dateId} className="text-xs text-secondary">
            Planned date
          </label>
          <Input
            id={dateId}
            type="date"
            value={plannedFor}
            disabled={disabled}
            className="h-8 min-w-0"
            onChange={(event) => setPlannedFor(event.target.value)}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={statusId} className="text-xs text-secondary">
            Status
          </label>
          <StatusSelect id={statusId} value={status} disabled={disabled} onChange={setStatus} />
        </div>
        <Button type="submit" variant="primary" className="h-8" disabled={disabled || title.trim().length === 0}>
          Add task
        </Button>
      </div>
      {titleMissing ? <p className="mt-1 text-xs text-blocked">A task needs a title.</p> : null}
      <div className="mt-2 flex flex-col gap-1">
        <label htmlFor={notesId} className="text-xs text-secondary">
          Notes
        </label>
        <Textarea
          id={notesId}
          value={notes}
          disabled={disabled}
          rows={3}
          className="min-h-0 resize-y border border-line bg-elevated font-sans text-[12.5px] leading-normal field-sizing-fixed"
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>
    </form>
  )
}

function TaskCard({
  task,
  draft,
  pending,
  confirming,
  onEdit,
  onCancel,
  onChange,
  onSave,
  onStatus,
  onAskRemove,
  onCancelRemove,
  onRemove,
}: {
  task: TodoTask
  draft: Draft | null
  pending: boolean
  confirming: boolean
  onEdit: () => void
  onCancel: () => void
  onChange: (draft: Draft) => void
  onSave: () => void
  onStatus: (status: TaskStatus) => void
  onAskRemove: () => void
  onCancelRemove: () => void
  onRemove: () => void
}): JSX.Element {
  const baseId = useId()
  const editing = draft !== null
  const { patch, titleMissing } = draft ? changedFields(task, draft) : { patch: {}, titleMissing: false }
  const dirty = Object.keys(patch).length > 0
  const planned = plannedLabel(editing ? draft.plannedFor : task.plannedFor)

  return (
    <article className="border border-line bg-elevated p-3" data-status={task.status} aria-busy={pending}>
      {editing && draft ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            onSave()
          }}
        >
          <div className="flex flex-col gap-1">
            <label htmlFor={`${baseId}-title`} className="text-xs text-secondary">
              Title
            </label>
            <Input
              id={`${baseId}-title`}
              value={draft.title}
              disabled={pending}
              autoComplete="off"
              className="h-8"
              onChange={(event) => onChange({ ...draft, title: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Escape') onCancel()
              }}
            />
            {titleMissing ? <p className="text-xs text-blocked">A task needs a title.</p> : null}
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${baseId}-notes`} className="text-xs text-secondary">
              Notes
            </label>
            <Textarea
              id={`${baseId}-notes`}
              value={draft.notes}
              disabled={pending}
              rows={3}
              className="min-h-0 resize-y border border-line bg-elevated font-sans text-[12.5px] leading-normal field-sizing-fixed"
              onChange={(event) => onChange({ ...draft, notes: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Escape') onCancel()
              }}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${baseId}-date`} className="text-xs text-secondary">
              Planned date
            </label>
            <Input
              id={`${baseId}-date`}
              type="date"
              value={draft.plannedFor}
              disabled={pending}
              className="h-8"
              onChange={(event) => onChange({ ...draft, plannedFor: event.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${baseId}-status`} className="text-xs text-secondary">
              Status
            </label>
            <StatusSelect
              id={`${baseId}-status`}
              value={draft.status}
              disabled={pending}
              onChange={(status) => onChange({ ...draft, status })}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="secondary" disabled={pending || titleMissing || !dirty}>
              Save
            </Button>
            <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          <h3 className={`text-sm font-semibold ${task.status === 'done' ? 'text-secondary' : 'text-ink'}`}>{task.title}</h3>
          {task.notes ? <p className="mt-2 whitespace-pre-wrap text-sm text-secondary">{task.notes}</p> : null}
          {planned || task.origin === 'agent' ? (
            <p className="mt-2 flex flex-wrap gap-2 text-xs text-muted">
              {planned ? <span>Planned {planned}</span> : null}
              {task.origin === 'agent' ? <span>Added by an agent</span> : null}
            </p>
          ) : null}
          <div className="mt-3 flex flex-col gap-1">
            <label htmlFor={`${baseId}-status`} className="text-xs text-secondary">
              Status
            </label>
            <StatusSelect id={`${baseId}-status`} value={task.status} disabled={pending} onChange={onStatus} />
          </div>
        </>
      )}
      <div className="mt-3 flex min-h-8 flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <span className="text-sm text-secondary">Remove this task?</span>
            <Button type="button" variant="secondary" className="text-blocked" disabled={pending} onClick={onRemove}>
              Confirm remove
            </Button>
            <Button type="button" variant="secondary" disabled={pending} onClick={onCancelRemove}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            {editing ? null : (
              <Button type="button" variant="secondary" disabled={pending} onClick={onEdit}>
                Edit
              </Button>
            )}
            <Button type="button" variant="ghost" disabled={pending} onClick={onAskRemove}>
              Remove
            </Button>
          </>
        )}
      </div>
    </article>
  )
}

function Todos(): JSX.Element {
  const workspace = useWorkspace()
  const { toast } = workspace
  const refreshCount = (workspace as { refreshTodoCount?: () => void }).refreshTodoCount
  const refreshCountRef = useRef(refreshCount)
  refreshCountRef.current = refreshCount
  const toastRef = useRef(toast)
  const requestId = useRef(0)
  const [tasks, setTasks] = useState<TodoTask[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [creating, setCreating] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  useEffect(() => {
    toastRef.current = toast
  }, [toast])

  const reload = useCallback(async () => {
    const id = ++requestId.current
    try {
      const next = readTasks(await api.listTodos())
      if (id !== requestId.current) return
      setTasks(next)
      setLoadError(null)
    } catch (error: unknown) {
      if (id !== requestId.current) return
      throw error
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    reload()
      .then(() => {
        if (cancelled) return
        refreshCountRef.current?.()
      })
      .catch((error: unknown) => {
        if (cancelled) return
        const message = messageFrom(error, 'Could not load tasks.')
        setLoadError(message)
        toastRef.current(message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reload])

  const grouped = useMemo(() => {
    return {
      todo: tasks.filter((task) => task.status === 'todo'),
      doing: tasks.filter((task) => task.status === 'doing'),
      done: tasks.filter((task) => task.status === 'done'),
    }
  }, [tasks])

  async function refresh() {
    setRefreshing(true)
    try {
      await reload()
      refreshCountRef.current?.()
    } catch (error: unknown) {
      const message = messageFrom(error, 'Could not load tasks.')
      setLoadError(message)
      toast(message)
    } finally {
      setRefreshing(false)
    }
  }

  async function onCreate(body: Required<TodoWrite>) {
    setCreating(true)
    try {
      await api.createTodo(body)
      try {
        await reload()
        refreshCountRef.current?.()
      } catch (error: unknown) {
        toast(messageFrom(error, 'The task was added, but the list could not refresh.'))
      }
    } catch (error: unknown) {
      toast(messageFrom(error, 'Could not add that task.'))
      throw error
    } finally {
      setCreating(false)
    }
  }

  function beginEdit(task: TodoTask) {
    setConfirmingId((current) => (current === task.id ? null : current))
    setDrafts((current) => ({
      ...current,
      [task.id]: {
        title: task.title,
        notes: task.notes,
        status: task.status,
        plannedFor: dateValue(task.plannedFor),
      },
    }))
  }

  function updateDraft(id: string, draft: Draft) {
    setDrafts((current) => ({ ...current, [id]: draft }))
  }

  function closeDraft(id: string) {
    setDrafts((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  async function saveDraft(task: TodoTask) {
    const draft = drafts[task.id]
    if (!draft) return
    const { patch, titleMissing } = changedFields(task, draft)
    if (titleMissing) {
      toast('A task needs a title.')
      return
    }
    if (Object.keys(patch).length === 0) {
      closeDraft(task.id)
      return
    }
    setPendingId(task.id)
    try {
      await api.patchTodo(task.id, patch)
      try {
        await reload()
        refreshCountRef.current?.()
      } catch (error: unknown) {
        setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, ...patch } : item)))
        toast(messageFrom(error, 'Saved, but the list could not refresh.'))
      }
      closeDraft(task.id)
    } catch (error: unknown) {
      toast(messageFrom(error, 'Could not save that task.'))
    } finally {
      setPendingId(null)
    }
  }

  async function changeStatus(task: TodoTask, status: TaskStatus) {
    if (status === task.status || drafts[task.id]) return
    setPendingId(task.id)
    try {
      await api.patchTodo(task.id, { status })
      try {
        await reload()
        refreshCountRef.current?.()
      } catch (error: unknown) {
        setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, status } : item)))
        toast(messageFrom(error, 'Saved, but the list could not refresh.'))
      }
    } catch (error: unknown) {
      toast(messageFrom(error, 'Could not move that task.'))
    } finally {
      setPendingId(null)
    }
  }

  async function removeTask(task: TodoTask) {
    setPendingId(task.id)
    try {
      await api.deleteTodo(task.id)
      setTasks((current) => current.filter((item) => item.id !== task.id))
      closeDraft(task.id)
      setConfirmingId(null)
      try {
        await reload()
        refreshCountRef.current?.()
      } catch (error: unknown) {
        toast(messageFrom(error, 'Removed, but the list could not refresh.'))
      }
    } catch (error: unknown) {
      toast(messageFrom(error, 'Could not remove that task.'))
    } finally {
      setPendingId(null)
    }
  }

  return (
    <div className="h-full min-w-0 overflow-x-hidden overflow-y-auto bg-app px-5 py-4 text-ink">
      <header className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[14.5px] font-bold text-ink">To do</h1>
        <Button type="button" variant="secondary" onClick={() => void refresh()} disabled={refreshing || loading}>
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </Button>
      </header>

      <Composer
        disabled={creating}
        onCreate={async (body) => {
          await onCreate(body)
        }}
      />

      {loadError ? (
        <p className="mb-3 text-sm text-blocked" role="alert">
          {loadError}
        </p>
      ) : null}

      {loading && tasks.length === 0 ? (
        <p className="text-[13px] text-secondary" role="status">
          Loading tasks.
        </p>
      ) : (
        <div className="grid grid-cols-3 items-start gap-3">
          {GROUPS.map((group) => {
            const items = grouped[group.status]
            return (
              <section key={group.status} className="min-w-0 border border-line bg-surface p-3" aria-labelledby={`todos-group-${group.status}`}>
                <h2 id={`todos-group-${group.status}`} className="mb-3 flex items-baseline justify-between gap-2 text-[13px] font-semibold text-ink">
                  <span className="min-w-0">{group.label}</span>
                  <span className="shrink-0 text-xs font-medium text-muted">{items.length}</span>
                </h2>
                <div className="flex flex-col gap-2">
                  {items.length === 0 ? <p className="text-[13px] text-secondary">Nothing in this column.</p> : null}
                  {items.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      draft={drafts[task.id] ?? null}
                      pending={pendingId === task.id}
                      confirming={confirmingId === task.id}
                      onEdit={() => beginEdit(task)}
                      onCancel={() => closeDraft(task.id)}
                      onChange={(draft) => updateDraft(task.id, draft)}
                      onSave={() => void saveDraft(task)}
                      onStatus={(status) => void changeStatus(task, status)}
                      onAskRemove={() => setConfirmingId(task.id)}
                      onCancelRemove={() => setConfirmingId((current) => (current === task.id ? null : current))}
                      onRemove={() => void removeTask(task)}
                    />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

export const feature: FeatureModule = {
  id: 'todos',
  slot: 'main',
  order: 40,
  navLabel: 'To do',
  Component: Todos,
}
