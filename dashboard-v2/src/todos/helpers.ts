import type { LinkedTicket, Task, TaskDraft, TaskStatus } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const STATUS_OPTIONS: Array<{ value: TaskStatus; label: string }> = [
  { value: 'todo', label: 'To do' },
  { value: 'doing', label: 'Doing' },
  { value: 'done', label: 'Done' },
];

export const TICKET_STATE_ORDER = ['done', 'ready', 'progress', 'blocked', 'todo', 'draft'] as const;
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

export function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function offsetIso(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

export function nextMondayIso() {
  const date = new Date();
  const ahead = (8 - date.getDay()) % 7 || 7;
  date.setDate(date.getDate() + ahead);
  return isoDate(date);
}

export function endOfWeekIso() {
  const date = new Date();
  date.setDate(date.getDate() + ((7 - date.getDay()) % 7));
  return isoDate(date);
}

function localDate(iso: string) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayLabel() {
  const now = new Date();
  return `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
}

export function plannedLabel(iso?: string | null) {
  if (!iso) return '';
  if (iso === offsetIso(0)) return 'Today';
  if (iso === offsetIso(1)) return 'Tomorrow';
  if (iso === offsetIso(-1)) return 'Yesterday';
  const date = localDate(iso);
  const base = `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === new Date().getFullYear() ? base : `${base} ${date.getFullYear()}`;
}

export function stampLabel(iso?: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  if (isoDate(date) === offsetIso(0)) return `Today at ${time}`;
  if (isoDate(date) === offsetIso(-1)) return `Yesterday at ${time}`;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${time}`;
}

export function savedLabel(iso?: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `Saved ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function linkedTicketIds(task: Pick<Task, 'title' | 'notes'>) {
  const text = `${task.title || ''}\n${task.notes || ''}`;
  return [...new Set((text.match(/\bBS-\d+\b/gi) || []).map((id) => id.toUpperCase()))];
}

export function snapshot(task: Task): TaskDraft {
  return {
    title: (task.title || '').trim(),
    notes: task.notes || '',
    status: task.status || 'todo',
    plannedFor: task.plannedFor || '',
  };
}

export function comparePlanned(a: Task, b: Task) {
  if (!a.plannedFor && !b.plannedFor) return String(a.createdAt).localeCompare(String(b.createdAt));
  if (!a.plannedFor) return 1;
  if (!b.plannedFor) return -1;
  if (a.plannedFor !== b.plannedFor) return a.plannedFor < b.plannedFor ? -1 : 1;
  return String(a.createdAt).localeCompare(String(b.createdAt));
}

export function compareDone(a: Task, b: Task) {
  if (!a.completedAt && !b.completedAt) return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  if (!a.completedAt) return 1;
  if (!b.completedAt) return -1;
  if (a.completedAt === b.completedAt) return 0;
  return a.completedAt < b.completedAt ? 1 : -1;
}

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
