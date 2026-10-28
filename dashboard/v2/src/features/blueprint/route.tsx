import type { FeatureModule } from '@/api/types'
import { Blueprint as Component } from './Blueprint'

// Ticket detail mounts this component in the blueprint tech-spec mode.
// The shell mounts the same component when the overlay id is "blueprint".
export const feature: FeatureModule = {
  id: 'blueprint',
  slot: 'overlay',
  order: 60,
  Component,
}
