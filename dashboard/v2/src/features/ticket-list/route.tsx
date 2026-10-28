import type { FeatureModule } from '@/api/types'
import { TicketList } from './TicketList'

export const feature: FeatureModule = {
  id: 'ticket-list',
  slot: 'sidebar',
  order: 10,
  navLabel: 'Tickets',
  Component: TicketList,
}
