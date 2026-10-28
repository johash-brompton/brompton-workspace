import { Button } from '@/components/ui/button'
import { useWorkspace } from '@/api/workspace'
import { BellMenu } from './bell-menu'
import { CommandsPanel } from './commands-panel'
import { NewTicketForm } from './new-ticket-form'
import { SearchBox } from './search-box'

export function Chrome() {
  const { overlay, openOverlay, closeOverlay } = useWorkspace()
  const commandsOpen = overlay?.id === 'chrome-commands'
  const ticketOpen = overlay?.id === 'new-ticket'
  const suspended = commandsOpen || ticketOpen

  return (
    <div className="flex h-8 min-w-0 items-center gap-2" data-feature="chrome">
      <SearchBox suspended={suspended} />
      <BellMenu suspended={suspended} />
      <Button
        type="button"
        variant="secondary"
        className="h-8 shrink-0 px-3"
        aria-expanded={commandsOpen}
        aria-haspopup="dialog"
        onClick={() => (commandsOpen ? closeOverlay() : openOverlay('chrome-commands'))}
      >
        Commands & Status
      </Button>
      <Button
        type="button"
        variant="primary"
        className="h-8 shrink-0 px-3"
        aria-haspopup="dialog"
        onClick={() => openOverlay('new-ticket')}
      >
        + New Ticket
      </Button>
      <CommandsPanel />
      {ticketOpen ? <NewTicketForm key={JSON.stringify(overlay?.payload ?? null)} /> : null}
    </div>
  )
}
