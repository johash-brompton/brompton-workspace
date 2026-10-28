import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { TicketType } from '@/api/types'
import { api } from '@/api/client'
import { useWorkspace } from '@/api/workspace'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { errorMessage } from './support'

const TICKET_ID = /^BS-\d+$/

const TICKET_TYPES: { value: TicketType; label: string }[] = [
  { value: 'STORY', label: 'Story' },
  { value: 'BUG', label: 'Bug' },
  { value: 'EPIC', label: 'Epic' },
  { value: 'TASK', label: 'Task' },
]

const MODELS = [
  { value: 'Tier Standard', label: 'Tier Standard (Default)' },
  { value: 'Tier Deep', label: 'Tier Deep (Complex / Multi-Story)' },
  { value: 'Tier Fast', label: 'Tier Fast (Quick / Lightweight)' },
  { value: 'Largest available model', label: 'Largest available model (Cross-Repo)' },
]

const REPOS = [
  { value: 'brompton-vsf', label: 'brompton-vsf (Storefront / Nuxt 2)' },
  { value: 'brompton-cornerstone', label: 'brompton-cornerstone (BigCommerce Checkout)' },
  { value: 'brompton-integrations', label: 'brompton-integrations (AWS Lambda)' },
]

function isTicketType(value: unknown): value is TicketType {
  return value === 'STORY' || value === 'BUG' || value === 'EPIC' || value === 'TASK'
}

function readSeed(payload: unknown) {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {}
  return {
    ticketId: typeof record.ticketId === 'string' ? record.ticketId.toUpperCase() : '',
    title: typeof record.title === 'string' ? record.title : '',
    parentEpicId: typeof record.parentEpicId === 'string' ? record.parentEpicId.toUpperCase() : '',
    ticketType: isTicketType(record.ticketType) ? record.ticketType : 'STORY',
  }
}

function Field({
  label,
  htmlFor,
  children,
  hint,
  error,
}: {
  label: string
  htmlFor: string
  children: ReactNode
  hint?: string
  error?: string
}) {
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={htmlFor} className="text-[12px] leading-[1.4] text-secondary">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      {error ? <p className="text-xs text-blocked">{error}</p> : null}
    </div>
  )
}

export function NewTicketForm() {
  const { overlay, selectTicket, showSection, toast, closeOverlay } = useWorkspace()
  const seed = readSeed(overlay?.payload)
  const firstField = useRef<HTMLInputElement>(null)
  const [ticketId, setTicketId] = useState(seed.ticketId)
  const [title, setTitle] = useState(seed.title)
  const [ticketType, setTicketType] = useState<TicketType>(seed.ticketType)
  const [parentEpicId, setParentEpicId] = useState(seed.parentEpicId)
  const [criteria, setCriteria] = useState('4')
  const [recommendedModel, setRecommendedModel] = useState('Tier Standard')
  const [selectedRepos, setSelectedRepos] = useState<string[]>(['brompton-vsf'])
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    firstField.current?.focus()
  }, [])

  const idError = TICKET_ID.test(ticketId.trim().toUpperCase()) ? '' : 'Ticket id looks like BS-1234.'
  const titleError = title.trim() ? '' : 'Title is required.'
  const parentError =
    parentEpicId.trim() && !TICKET_ID.test(parentEpicId.trim().toUpperCase()) ? 'Parent epic looks like BS-1234.' : ''
  const slash = ticketType === 'BUG' ? '/triage-bug' : '/refine-story'

  function toggleRepo(value: string, checked: boolean) {
    setSelectedRepos((current) => {
      if (checked) return current.includes(value) ? current : [...current, value]
      return current.filter((item) => item !== value)
    })
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    const id = ticketId.trim().toUpperCase()
    const nextTitle = title.trim()
    const parent = parentEpicId.trim().toUpperCase()
    if (!TICKET_ID.test(id) || !nextTitle || (parent && !TICKET_ID.test(parent))) return

    const parsed = Number(criteria)
    const totalRequirements = criteria.trim() === '' || !Number.isFinite(parsed) ? 4 : Math.min(30, Math.max(0, parsed))
    const targetRepositories = REPOS.map((repo) => repo.value).filter((value) => selectedRepos.includes(value))

    setSaving(true)
    try {
      await api.createTicket({
        ticketId: id,
        title: nextTitle,
        ticketType,
        targetRepositories,
        ...(parent ? { parentEpicId: parent } : {}),
        ...({ recommendedModel, totalRequirements } as object),
      })
      const command = ticketType === 'BUG' ? `/triage-bug ${id}` : `/refine-story ${id}`
      try {
        await navigator.clipboard.writeText(command)
        toast(`Created ${id} & copied "${command}"`)
      } catch (error) {
        toast(`Created ${id}. ${errorMessage(error)}`)
      }
      selectTicket(id)
      showSection('tickets')
      closeOverlay()
    } catch (error) {
      toast(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) closeOverlay()
      }}
    >
      <DialogContent
        className="flex max-h-[min(90vh,760px)] max-w-xl flex-col gap-0 overflow-hidden border border-line bg-surface p-0 shadow-none"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          firstField.current?.focus()
        }}
      >
        <DialogHeader className="h-[52px] shrink-0 flex-row items-center justify-between gap-2 border-b border-line px-[18px]">
          <DialogTitle className="text-[14.5px] font-bold text-ink">New Ticket Workspace</DialogTitle>
          <DialogClose
            type="button"
            aria-label="Close"
            className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent text-muted hover:bg-hover hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </DialogHeader>
        <form className="flex min-h-0 flex-col" onSubmit={(event) => void onSubmit(event)}>
          <div className="grid max-h-[min(60vh,560px)] content-start gap-3 overflow-y-auto px-4 py-3">
          <div className="grid grid-cols-2 items-start gap-3">
            <Field
              label="Jira ticket id"
              htmlFor="new-ticket-id"
              hint="Creates .scratch/work/BS-XXXX/"
              error={submitted ? idError : ''}
            >
              <Input
                ref={firstField}
                id="new-ticket-id"
                className="h-8"
                value={ticketId}
                placeholder="BS-3801"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={submitted && Boolean(idError)}
                onChange={(event) => setTicketId(event.target.value.toUpperCase())}
              />
            </Field>
            <Field label="Parent epic" htmlFor="new-ticket-parent" error={submitted ? parentError : ''}>
              <Input
                id="new-ticket-parent"
                className="h-8"
                value={parentEpicId}
                placeholder="BS-3798 (optional)"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={submitted && Boolean(parentError)}
                onChange={(event) => setParentEpicId(event.target.value.toUpperCase())}
              />
            </Field>
          </div>
          <Field label="Story title" htmlFor="new-ticket-title" error={submitted ? titleError : ''}>
            <Input
              id="new-ticket-title"
              className="h-8"
              value={title}
              placeholder="e.g., Test ride request form: layout and store selector"
              aria-invalid={submitted && Boolean(titleError)}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 items-start gap-3">
            <Field label="Type" htmlFor="new-ticket-type">
              <Select value={ticketType} onValueChange={(value) => { if (isTicketType(value)) setTicketType(value) }}>
                <SelectTrigger id="new-ticket-type" className="h-8 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-none border border-line bg-surface p-1 shadow-none">
                  {TICKET_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Acceptance criteria count" htmlFor="new-ticket-criteria">
              <Input
                id="new-ticket-criteria"
                className="h-8"
                type="number"
                min={0}
                max={30}
                value={criteria}
                onChange={(event) => setCriteria(event.target.value)}
              />
            </Field>
          </div>
          <Field label="Recommended model" htmlFor="new-ticket-model">
            <Select value={recommendedModel} onValueChange={setRecommendedModel}>
              <SelectTrigger id="new-ticket-model" className="h-8 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-none border border-line bg-surface p-1 shadow-none">
                {MODELS.map((model) => (
                  <SelectItem key={model.value} value={model.value}>
                    {model.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <fieldset className="m-0 grid gap-2 border-0 p-0">
            <legend className="text-[12px] leading-[1.4] text-secondary">Target repositories</legend>
            {REPOS.map((repo) => (
              <label key={repo.value} className="flex items-center gap-2 text-sm text-ink">
                <Checkbox
                  checked={selectedRepos.includes(repo.value)}
                  className="data-[state=checked]:border-ink data-[state=checked]:bg-elevated data-[state=checked]:text-ink"
                  onCheckedChange={(checked) => toggleRepo(repo.value, checked === true)}
                />
                <span>{repo.label}</span>
              </label>
            ))}
          </fieldset>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-4 py-3">
            <Button type="button" variant="secondary" className="h-8 px-3" onClick={closeOverlay}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" className="h-8 px-3" disabled={saving}>
              {saving ? 'Creating…' : `Create & Copy ${slash}`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
