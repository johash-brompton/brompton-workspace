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
  /** HH:MM start time. A task with a time is a meeting or a fixed appointment. */
  time?: string;
  durationMin?: number | null;
  nextStep?: string;
  order?: number | null;
  /** Set by the store when the status becomes doing. */
  startedAt?: string | null;
}

/** The fields a client may send in a PATCH or POST. */
export type EditableField = 'title' | 'notes' | 'status' | 'plannedFor' | 'time' | 'durationMin' | 'nextStep' | 'order';
export type TaskPatch = Partial<Pick<Task, EditableField>>;

export interface LinkedTicket {
  ticketId: string;
  title: string;
  sp: number | null;
  state: string;
  stateLabel: string;
}
