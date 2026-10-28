import type { EpicChild, EpicHierarchy } from '@/api/types'

export type UmlPackage = {
  key: string
  label: string
  stereotype: string
  stories: string[]
}

export type DiagramChild = EpicChild & {
  requestedBehavior?: string
  workingFallback?: string
}

export type DiagramHierarchy = EpicHierarchy & {
  umlPackages?: UmlPackage[]
  children: DiagramChild[]
}

function nodeId(ticketId: string): string {
  return ticketId.replace(/[^a-zA-Z0-9]/g, '_')
}

function quote(value: string): string {
  return value.replace(/"/g, "'")
}

function statusClass(color: EpicChild['statusColor']): string {
  if (color === 'RED') return 'statusRed'
  if (color === 'GREEN') return 'statusGreen'
  return 'statusMuted'
}

function classLines(children: EpicChild[], drawn: Set<string>): string[] {
  const lines = [
    '  classDef statusRed fill:#3f1d24,stroke:#f43f5e,color:#fff',
    '  classDef statusGreen fill:#143028,stroke:#10b981,color:#fff',
    '  classDef statusMuted fill:#1f1f1f,stroke:#707070,color:#dbdbdb',
  ]
  for (const child of children) {
    if (!drawn.has(child.ticketId)) continue
    lines.push(`  class ${nodeId(child.ticketId)} ${statusClass(child.statusColor)}`)
  }
  return lines
}

function edgeLines(children: EpicChild[], drawn: Set<string>): string[] {
  const lines: string[] = []
  for (const child of children) {
    if (!drawn.has(child.ticketId)) continue
    for (const dep of child.dependsOn ?? []) {
      if (!drawn.has(dep)) continue
      lines.push(`  ${nodeId(dep)} --> ${nodeId(child.ticketId)}`)
    }
  }
  return lines
}

function packagesFromLayers(hierarchy: DiagramHierarchy): UmlPackage[] {
  const order: string[] = []
  const groups = new Map<string, string[]>()
  for (const child of hierarchy.children) {
    const label = child.umlLayerLabel || 'Page'
    const stories = groups.get(label)
    if (stories) stories.push(child.ticketId)
    else {
      groups.set(label, [child.ticketId])
      order.push(label)
    }
  }
  return order.map((label) => ({
    key: label.replace(/[^a-zA-Z0-9]/g, '_'),
    label,
    stereotype: 'component',
    stories: groups.get(label) ?? [],
  }))
}

export function epicMermaidSource(hierarchy: DiagramHierarchy, view: 'flow' | 'uml'): string {
  const children = hierarchy.children ?? []
  const drawn = new Set<string>()
  if (view === 'uml') {
    const lines = ['flowchart TB']
    const packages = (hierarchy.umlPackages ?? packagesFromLayers(hierarchy)).filter((pkg) => pkg.stories.length > 0)
    for (const pkg of packages) {
      const safeId = pkg.key.replace(/[^a-zA-Z0-9]/g, '_') || 'layer'
      lines.push(`  subgraph ${safeId}["«${quote(pkg.stereotype)}» ${quote(pkg.label)}"]`)
      for (const sid of pkg.stories) {
        const child = children.find((item) => item.ticketId === sid)
        if (!child) continue
        drawn.add(sid)
        const title = quote(String(child.title || '')).slice(0, 40)
        lines.push(`    ${nodeId(sid)}["${sid}: ${title}"]`)
      }
      lines.push('  end')
    }
    lines.push(...edgeLines(children, drawn), ...classLines(children, drawn))
    return lines.join('\n')
  }

  const lines = ['flowchart LR']
  ;(hierarchy.phases ?? []).forEach((phase, index) => {
    lines.push(`  subgraph wave_${index}["${quote(String(phase.name))}"]`)
    for (const sid of phase.stories) {
      const child = children.find((item) => item.ticketId === sid)
      if (!child) continue
      drawn.add(sid)
      lines.push(`    ${nodeId(sid)}["Step ${child.implementationOrder}: ${sid}"]`)
    }
    lines.push('  end')
  })
  lines.push(...edgeLines(children, drawn), ...classLines(children, drawn))
  return lines.join('\n')
}
