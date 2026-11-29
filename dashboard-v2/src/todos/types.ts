export type TaskStatus = 'todo' | 'doing' | 'done';

export interface Task {
  id: string;
  title: string;
  notes?: string;
  status: TaskStatus;
  plannedFor?: string | null;
  origin?: string;
  createdAt?: string;
  updatedAt?: string;
  completedAt?: string | null;
}

/** The editable fields sent in a PATCH. */
export interface TaskDraft {
  title: string;
  notes: string;
  status: TaskStatus;
  plannedFor: string;
}

export interface LinkedTicket {
  ticketId: string;
  title: string;
  sp: number | null;
  state: string;
  stateLabel: string;
}
