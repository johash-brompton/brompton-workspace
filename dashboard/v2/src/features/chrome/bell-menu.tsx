import { useCallback, useEffect, useState } from 'react'
import { Bell, X } from 'lucide-react'
import { api } from '@/api/client'
import { useWorkspace } from '@/api/workspace'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { errorMessage, formatWhen, readJiraStatus } from './support'
import type { JiraStatusView } from './support'

type BellMenuProps = {
  suspended: boolean
}

const emptyStatus: JiraStatusView = { slotName: '', lastCheckedAt: '', lastError: '' }

export function BellMenu({ suspended }: BellMenuProps) {
  const { overview, toast } = useWorkspace()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<JiraStatusView>(emptyStatus)
  const [statusNote, setStatusNote] = useState('')
  const [ready, setReady] = useState(false)
  const [checking, setChecking] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [hiddenIds, setHiddenIds] = useState<string[]>([])

  const loadStatus = useCallback(async () => {
    try {
      const body = await api.jiraStatus()
      setStatus(readJiraStatus(body))
      setStatusNote('')
    } catch (error) {
      setStatusNote(errorMessage(error))
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  useEffect(() => {
    if (suspended) setOpen(false)
  }, [suspended])

  useEffect(() => {
    if (!open) return
    void loadStatus()
  }, [open, loadStatus])

  const notifications = (overview?.tickets ?? [])
    .filter((ticket) => ticket.manifest.jiraSync?.stale === true)
    .filter((ticket) => !hiddenIds.includes(ticket.manifest.ticketId))
    .slice()
    .sort((a, b) => a.manifest.ticketId.localeCompare(b.manifest.ticketId))

  async function checkNow() {
    setChecking(true)
    try {
      await api.jiraCheck({})
      await loadStatus()
      toast('Jira check requested.')
    } catch (error) {
      toast(errorMessage(error))
    } finally {
      setChecking(false)
    }
  }

  async function acknowledge(ticketId: string) {
    setBusyId(ticketId)
    try {
      await api.acknowledgeJira(ticketId)
      setHiddenIds((ids) => (ids.includes(ticketId) ? ids : [...ids, ticketId]))
      toast(`Acknowledged ${ticketId}.`)
      await loadStatus()
    } catch (error) {
      toast(errorMessage(error))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (suspended) {
          setOpen(false)
          return
        }
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="icon"
          size="icon"
          className="relative shrink-0"
          aria-label="Story update notifications"
        >
          <Bell className="size-4" aria-hidden="true" />
          {notifications.length > 0 ? (
            <Badge className="pointer-events-none absolute -top-1 -right-1 h-4 min-w-4 justify-center border-transparent bg-warn-soft px-1 text-[10px] text-warn">
              {notifications.length}
            </Badge>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={6}
        aria-labelledby="bell-panel-title"
        className="w-[360px] overflow-hidden border border-line bg-surface p-0 text-ink shadow-none"
      >
        <div className="flex h-[52px] items-center justify-between gap-2 border-b border-line px-[18px]">
          <p id="bell-panel-title" className="text-[14.5px] font-bold text-ink">
            Story update notifications
          </p>
          <button
            type="button"
            aria-label="Close"
            className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent text-muted hover:bg-hover hover:text-ink"
            onClick={() => setOpen(false)}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="grid gap-3 px-4 py-3">
          {!ready ? <p className="text-[12px] text-secondary">Loading Jira status.</p> : null}
          <p className="text-[12px] leading-[1.4] text-secondary">Next check: {status.slotName || 'No upcoming check'}</p>
          <p className="text-[12px] leading-[1.4] text-secondary">Last checked: {formatWhen(status.lastCheckedAt)}</p>
          {status.lastError ? <p className="text-[13px] text-blocked">{status.lastError}</p> : null}
          {statusNote ? <p className="text-[13px] text-blocked">{statusNote}</p> : null}
          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              className="h-8 px-3"
              onClick={() => void checkNow()}
              disabled={checking}
              aria-busy={checking}
            >
              Check now
            </Button>
          </div>
          {notifications.length === 0 ? (
            <p className="text-[13px] text-secondary">No Jira updates to acknowledge.</p>
          ) : (
            <ul className="-mx-4 list-none border-t border-line p-0">
              {notifications.map((ticket) => (
                <li
                  key={ticket.manifest.ticketId}
                  className="flex items-center justify-between gap-3 border-b border-line-subtle px-4 py-2 last:border-b-0 hover:bg-hover"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-ink">{ticket.manifest.ticketId}</div>
                    <div className="text-[12px] leading-[1.4] text-secondary">{ticket.manifest.title}</div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-8 shrink-0 px-3"
                    disabled={busyId === ticket.manifest.ticketId}
                    onClick={() => void acknowledge(ticket.manifest.ticketId)}
                  >
                    Acknowledge
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
