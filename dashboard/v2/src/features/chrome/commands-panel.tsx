import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { useWorkspace } from '@/api/workspace'
import { Button } from '@/components/ui/button'
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { errorMessage } from './support'

export function CommandsPanel() {
  const { overview, loading, selectedTicketId, toast, closeOverlay, overlay } = useWorkspace()
  const panelRef = useRef<HTMLDivElement>(null)
  const open = overlay?.id === 'chrome-commands'
  const skills = overview?.layer3.skills ?? []
  const repos = overview?.layer3.repos ?? []

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLButtonElement>('[data-skill]')?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  async function copySkill(promptTemplate: string, label: string) {
    const template = promptTemplate ?? ''
    if (!template) {
      toast(`${label} has no text to copy.`)
      return
    }
    const text = selectedTicketId ? template.replaceAll('{{TICKET_ID}}', selectedTicketId) : template
    try {
      await navigator.clipboard.writeText(text)
      if (selectedTicketId) toast(`Copied ${label} for ${selectedTicketId}.`)
      else if (text.includes('{{TICKET_ID}}')) toast(`Copied ${label}. Select a ticket to fill in the id.`)
      else toast(`Copied ${label}.`)
    } catch (error) {
      toast(errorMessage(error))
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next && overlay?.id === 'chrome-commands') closeOverlay()
      }}
    >
      <SheetContent
        side="right"
        className="flex w-[min(100vw,420px)] flex-col gap-0 overflow-hidden border-line bg-surface p-0 shadow-none sm:max-w-[420px]"
        onOpenAutoFocus={(event) => {
          const skill = panelRef.current?.querySelector<HTMLButtonElement>('[data-skill]')
          if (!skill) return
          event.preventDefault()
          skill.focus()
        }}
      >
        <SheetHeader className="h-[52px] shrink-0 flex-row items-center justify-between gap-2 border-b border-line px-[18px]">
          <SheetTitle className="text-[14.5px] font-bold text-ink">Commands & Workspace Status</SheetTitle>
          <SheetClose
            type="button"
            aria-label="Close"
            className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent text-muted hover:bg-hover hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </SheetClose>
        </SheetHeader>
        <div ref={panelRef} className="grid min-h-0 flex-1 gap-4 overflow-y-auto px-4 py-3">
          <div className="grid gap-1">
            <p className="text-[13px] text-secondary">Click any command to copy it for Agent Chat.</p>
            <p className="text-[13px] text-secondary">
              {selectedTicketId
                ? `Selected ticket: ${selectedTicketId}. Copy a command and its id is filled in.`
                : 'No ticket selected. Copy a command and the ticket placeholder stays as it is.'}
            </p>
          </div>
          {loading && !overview ? <p className="text-[13px] text-secondary">Workspace is still loading.</p> : null}
          {overview && skills.length === 0 ? <p className="text-[13px] text-secondary">No commands are available.</p> : null}
          {skills.length > 0 ? (
            <ul className="m-0 list-none border border-line p-0">
              {skills.map((skill) => (
                <li key={skill.id} className="border-b border-line-subtle last:border-b-0">
                  <Button
                    type="button"
                    variant="ghost"
                    data-skill="copy"
                    className="h-auto w-full items-start justify-start gap-0 rounded-none px-3 py-2 text-left font-normal whitespace-normal hover:bg-hover"
                    onClick={() => void copySkill(skill.promptTemplate, skill.label)}
                  >
                    <span className="grid w-full gap-0.5">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-semibold text-ink">{skill.label}</span>
                        <span className="text-[12px] text-muted">{skill.mode}</span>
                      </span>
                      <span className="text-[12px] leading-[1.4] text-secondary">{skill.description}</span>
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
          <section className="grid gap-2 border-t border-line pt-3">
            <h3 className="text-[12px] font-semibold text-secondary">Repositories</h3>
            {overview && repos.length === 0 ? <p className="text-[13px] text-secondary">No repositories are listed.</p> : null}
            {repos.length > 0 ? (
              <ul className="m-0 list-none border border-line p-0">
                {repos.map((repo) => (
                  <li
                    key={`${repo.name}-${repo.location}`}
                    className="grid gap-0.5 border-b border-line-subtle px-3 py-2 last:border-b-0"
                  >
                    <span className="font-semibold text-ink">{repo.name}</span>
                    <span className={repo.present ? 'text-[12px] text-ready' : 'text-[12px] text-muted'}>
                      {repo.present ? 'In this workspace' : 'Not in this workspace'}
                    </span>
                    {repo.location ? <span className="break-all text-[12px] leading-[1.4] text-secondary">{repo.location}</span> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </div>
      </SheetContent>
    </Sheet>
  )
}
