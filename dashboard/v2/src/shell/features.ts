import type { FeatureModule, SectionId } from '@/api/types'

type FeatureRouteModule = { feature?: FeatureModule }

const SECTION_LABELS: Record<SectionId, string> = {
  tickets: 'Tickets',
  wiki: 'Knowledge Base',
  todos: 'To do',
}

export function loadFeatures(): FeatureModule[] {
  const modules = import.meta.glob('../features/*/route.tsx', { eager: true }) as Record<
    string,
    FeatureRouteModule
  >
  return Object.values(modules)
    .map((mod) => mod.feature)
    .filter((feature): feature is FeatureModule => Boolean(feature))
    .sort((a, b) => a.order - b.order)
}

export function panelsFor(features: FeatureModule[]): Record<string, FeatureModule | undefined> {
  const panels: Record<string, FeatureModule | undefined> = {}
  for (const feature of features) {
    panels[feature.id] = feature
    if (panels[feature.slot] === undefined) panels[feature.slot] = feature
  }
  return panels
}

export function sectionForFeature(feature: FeatureModule): SectionId | null {
  if (!feature.navLabel) return null
  const label = feature.navLabel.trim().toLowerCase()
  if (label === 'tickets') return 'tickets'
  if (label === 'knowledge base' || label === 'wiki') return 'wiki'
  if (label === 'to do' || label === 'todo' || label === 'todos') return 'todos'
  if (feature.slot === 'sidebar' || feature.slot === 'detail') return 'tickets'
  if (feature.id === 'wiki' || feature.id === 'todos') return feature.id
  return null
}

export function navSections(features: FeatureModule[]): { section: SectionId; label: string }[] {
  const present = new Set<SectionId>()
  for (const feature of features) {
    const section = sectionForFeature(feature)
    if (section) present.add(section)
  }
  return (Object.keys(SECTION_LABELS) as SectionId[])
    .filter((section) => present.has(section))
    .map((section) => ({ section, label: SECTION_LABELS[section] }))
}

export function slotFeatures(features: FeatureModule[], slot: FeatureModule['slot']): FeatureModule[] {
  return features.filter((feature) => feature.slot === slot)
}
