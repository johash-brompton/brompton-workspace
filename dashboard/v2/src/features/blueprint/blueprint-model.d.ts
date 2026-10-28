export const ROLE_PRESETS: { id: string; label: string }[]
export const RUNTIME_WIDTH: number
export const RUNTIME_HEIGHT: number
export const STEP_WIDTH: number
export const STEP_HEIGHT: number

export type BlueprintModelItem = {
  id: string
  title?: string
  outcome?: string
  status?: string
  itemType?: string
  number?: number
  order?: number
}

export type BlueprintModelEdge = {
  id: string
  from: string
  to: string
  label?: string
  edgeType?: string
}

export function layoutBlueprint(
  plan: unknown,
  options?: { role?: string; collapsedStepIds?: string[] }
): {
  positions: Record<string, { x: number; y: number }>
  width: number
  height: number
  view: unknown
}

export function visiblePlan(plan: unknown, role?: string): unknown

export function allItems(plan: unknown): BlueprintModelItem[]

export function matchingItemIds(plan: unknown, query: string): string[]

export function diagramEdges(plan: unknown, role?: string): BlueprintModelEdge[]

export function moveSelection(
  items: { id: string }[],
  positions: Record<string, { x: number; y: number }>,
  selectedId: string | null,
  direction: 'left' | 'right' | 'up' | 'down'
): string | null
