import type { FeatureModule } from '@/api/types'
import { Chrome } from './chrome-header'

export const feature: FeatureModule = {
  id: 'chrome',
  slot: 'header',
  order: 50,
  Component: Chrome,
}
