import type { LinkedTicket } from './types';

export const TICKET_STATE_LABELS: Record<string, string> = {
  done: 'Done',
  closed: 'Closed in Jira',
  ready: 'Ready',
  progress: 'In review',
  blocked: 'Blocked',
  todo: 'Refining',
  draft: 'Not scaffolded',
};
/** Token colour per ticket state (CSS variable names from index.css). */
export const TICKET_STATE_COLOR: Record<string, string> = {
  done: 'var(--green)',
  closed: 'var(--grey)',
  ready: 'var(--blue)',
  progress: 'var(--violet)',
  blocked: 'var(--red)',
  todo: 'var(--amber)',
  draft: 'var(--grey)',
};

/** Same state rules as dashboard/public/app.js rowStateKey, on a loose manifest. */
export function ticketStateKey(item: Record<string, any>): string {
  const stage = item.workflowStage || null;
  if (stage === 'DONE') return 'done';
  if (stage === 'CLOSED') return 'closed';
  if (item.statusColor === 'RED' || stage === 'BLOCKED_ON_PO' || Number(item.requirementsSummary?.red || 0) > 0) return 'blocked';
  if (stage === 'IN_REVIEW') return 'progress';
  if (stage === 'READY_TO_IMPLEMENT') return 'ready';
  if (item.scaffolded === false) return item.statusColor === 'GREEN' ? 'ready' : 'draft';
  if (item.statusColor === 'GREEN' && !stage) return 'ready';
  return 'todo';
}

/** Light ticket index from /api/overview (manifests plus unscaffolded epic children). */
export function buildTicketIndex(overview: any): LinkedTicket[] {
  const items: Array<Record<string, any>> = Array.isArray(overview?.tickets)
    ? overview.tickets.map((t: any) => t?.manifest).filter(Boolean)
    : [];
  const known = new Set(items.map((m) => m.ticketId));
  for (const h of Object.values<any>(overview?.epicHierarchies || {})) {
    for (const c of h?.children || []) {
      if (!c.scaffolded && !known.has(c.ticketId)) {
        known.add(c.ticketId);
        items.push(c);
      }
    }
  }
  return items.map((item) => {
    const state = ticketStateKey(item);
    return {
      ticketId: String(item.ticketId),
      title: item.title || '',
      sp: typeof item.devStoryPoints?.total === 'number' ? item.devStoryPoints.total : null,
      state,
      stateLabel: TICKET_STATE_LABELS[state] || '',
    };
  });
}
