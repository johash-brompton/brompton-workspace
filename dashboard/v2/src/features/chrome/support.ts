export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message.trim()
  if (typeof error === 'string' && error.trim()) return error.trim()
  if (isRecord(error) && typeof error.message === 'string' && error.message.trim()) {
    return error.message.trim()
  }
  return 'Something went wrong. Try again.'
}

export function formatWhen(value: string): string {
  if (!value) return 'Not checked yet'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

export type JiraStatusView = {
  slotName: string
  lastCheckedAt: string
  lastError: string
}

export function readJiraStatus(value: unknown): JiraStatusView {
  const record = isRecord(value) ? value : {}
  const nextSlot = isRecord(record.nextSlot) ? record.nextSlot : null
  return {
    slotName: typeof nextSlot?.name === 'string' ? nextSlot.name : '',
    lastCheckedAt: typeof record.lastCheckedAt === 'string' ? record.lastCheckedAt : '',
    lastError: typeof record.lastError === 'string' ? record.lastError : '',
  }
}

export type HitChoice =
  | { kind: 'ticket'; ticketId: string }
  | { kind: 'wiki'; relPath: string }
  | { kind: 'commands' }

export function classifyHit(relPath: string): HitChoice {
  const ticket = relPath.match(/\.scratch[/\\]work[/\\](BS-\d+)[/\\]/)
  if (ticket?.[1]) return { kind: 'ticket', ticketId: ticket[1] }
  if (relPath.startsWith('.wiki/') || relPath.startsWith('.wiki\\')) {
    return { kind: 'wiki', relPath }
  }
  return { kind: 'commands' }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
