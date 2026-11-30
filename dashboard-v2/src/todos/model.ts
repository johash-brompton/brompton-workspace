import type { Task } from './types';

/**
 * Pure rules for the To do view and the Home Today card. No React, no fetch: every function takes the task
 * list and the current time, so both views read the day the same way.
 */

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The day strip runs from 09:00 to 18:00. */
export const STRIP_START = 9 * 60;
export const STRIP_END = 18 * 60;
/** Length given to a timed item typed without one. */
export const DEFAULT_LENGTH = 30;
export const MIN_LENGTH = 5;
export const MAX_LENGTH = 480;

/* ---------------------------------------------------------------- dates and times */

export function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function addDaysIso(iso: string, days: number) {
  const date = localDate(iso);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

/** The Monday after `now` (a week today when today is Monday). */
export function nextMondayIso(now: Date) {
  const date = new Date(now);
  const ahead = (8 - date.getDay()) % 7 || 7;
  date.setDate(date.getDate() + ahead);
  return isoDate(date);
}

function localDate(iso: string) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function minuteOfDay(date: Date) {
  return date.getHours() * 60 + date.getMinutes();
}

/** "14:05" -> 845. Anything else -> null. */
export function parseHm(value?: string | null) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value || '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function hm(minutes: number) {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Clock time of an ISO timestamp, "11:05". */
export function clockOf(iso?: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : hm(minuteOfDay(date));
}

/** 134 -> "2h 14m", 60 -> "1h", 40 -> "40 min". */
export function span(minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h}h ${r}m` : `${h}h`;
}

export function shortDate(iso: string) {
  const date = localDate(iso);
  return `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "Today", "Tomorrow", "Someday" for no day, else "Thu 3 Dec". */
export function dayLabel(iso: string | null | undefined, today: string) {
  if (!iso) return 'Someday';
  if (iso === today) return 'Today';
  if (iso === addDaysIso(today, 1)) return 'Tomorrow';
  return shortDate(iso);
}

/* ---------------------------------------------------------------- what a task is */

export const isTimed = (task: Task) => parseHm(task.time) != null;
export const lengthOf = (task: Task) => task.durationMin ?? DEFAULT_LENGTH;
export const startOf = (task: Task) => parseHm(task.time) ?? 0;
export const endOf = (task: Task) => startOf(task) + lengthOf(task);

export function linkedTicketIds(task: Pick<Task, 'title' | 'notes'>) {
  const text = `${task.title || ''}\n${task.notes || ''}`;
  return [...new Set((text.match(/\bBS-\d+\b/gi) || []).map((id) => id.toUpperCase()))];
}

/** The developer's own order: tasks with an order first, lowest first; the rest in the order they were made. */
export function compareOrder(a: Task, b: Task) {
  const ao = a.order ?? null;
  const bo = b.order ?? null;
  if (ao != null && bo != null && ao !== bo) return ao - bo;
  if (ao != null && bo == null) return -1;
  if (ao == null && bo != null) return 1;
  return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
}

/**
 * An open task planned for an earlier day shows in Today with the day it came from: "Fri" within the last
 * six days, "23 Nov" before that. Empty when the task is not carried over.
 */
export function carriedFrom(task: Task, today: string) {
  if (!task.plannedFor || task.plannedFor >= today || task.status === 'done' || isTimed(task)) return '';
  const date = localDate(task.plannedFor);
  const daysAgo = Math.round((localDate(today).getTime() - date.getTime()) / 86_400_000);
  return daysAgo <= 6 ? DAYS[date.getDay()] : `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** An untimed, open task that belongs to today: planned for today, carried over, or in focus. */
function onToday(task: Task, today: string) {
  if (isTimed(task) || task.status === 'done') return false;
  if (task.status === 'doing') return true;
  return !!task.plannedFor && task.plannedFor <= today;
}

/* ---------------------------------------------------------------- lists */

/** The one task in focus. The store allows several doing tasks; the latest started wins. */
export function focusTask(tasks: Task[]) {
  const doing = tasks.filter((t) => t.status === 'doing' && !isTimed(t));
  if (!doing.length) return null;
  return [...doing].sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')))[0];
}

/** Today's open tasks that are not in focus, in the developer's order. */
export function upNext(tasks: Task[], today: string) {
  const focus = focusTask(tasks);
  return tasks.filter((t) => t !== focus && t.status === 'todo' && onToday(t, today)).sort(compareOrder);
}

function completedOn(task: Task, today: string) {
  if (task.status !== 'done' || !task.completedAt) return false;
  const date = new Date(task.completedAt);
  return !Number.isNaN(date.getTime()) && isoDate(date) === today;
}

/** Untimed tasks finished today, first finished first. */
export function doneToday(tasks: Task[], today: string) {
  return tasks
    .filter((t) => !isTimed(t) && completedOn(t, today))
    .sort((a, b) => String(a.completedAt).localeCompare(String(b.completedAt)));
}

/** Tasks still to do today, the one in focus included. Drives the sidebar count and the greeting. */
export function leftToday(tasks: Task[], today: string) {
  return upNext(tasks, today).length + (focusTask(tasks) ? 1 : 0);
}

/** Meetings and fixed appointments on a day, earliest first. */
export function meetingsOn(tasks: Task[], iso: string) {
  return tasks.filter((t) => isTimed(t) && t.plannedFor === iso).sort((a, b) => startOf(a) - startOf(b) || compareOrder(a, b));
}

/** A timed item passes on its own once its end time is behind us. */
export function meetingGone(task: Task, now: Date) {
  const today = isoDate(now);
  if (!task.plannedFor || task.plannedFor > today) return false;
  return task.plannedFor < today || endOf(task) <= minuteOfDay(now);
}

/** The meeting under way, or the next one today. */
export function nextMeeting(tasks: Task[], now: Date) {
  const minute = minuteOfDay(now);
  return meetingsOn(tasks, isoDate(now)).find((m) => endOf(m) > minute) || null;
}

export type ClearTime =
  | { state: 'none' }
  | { state: 'clear'; meeting: Task; minutes: number }
  | { state: 'live'; meeting: Task; minutesLeft: number };

/** How long until the next meeting, or how long the current one has left. */
export function clearTime(tasks: Task[], now: Date): ClearTime {
  const meeting = nextMeeting(tasks, now);
  if (!meeting) return { state: 'none' };
  const minute = minuteOfDay(now);
  if (startOf(meeting) <= minute) return { state: 'live', meeting, minutesLeft: endOf(meeting) - minute };
  return { state: 'clear', meeting, minutes: startOf(meeting) - minute };
}

/** Open tasks with no day. */
export function inbox(tasks: Task[]) {
  return tasks.filter((t) => !t.plannedFor && t.status === 'todo').sort(compareOrder);
}

/** Open tasks and meetings on later days: by day, then meetings by time, then the developer's order. */
export function upcoming(tasks: Task[], today: string) {
  return tasks
    .filter((t) => !!t.plannedFor && t.plannedFor > today && t.status !== 'done' && !(t.status === 'doing' && !isTimed(t)))
    .sort((a, b) => {
      if (a.plannedFor !== b.plannedFor) return String(a.plannedFor) < String(b.plannedFor) ? -1 : 1;
      const at = isTimed(a) ? startOf(a) : Infinity;
      const bt = isTimed(b) ? startOf(b) : Infinity;
      if (at !== bt) return at - bt;
      return compareOrder(a, b);
    });
}

/** Every finished task, latest first. */
export function finished(tasks: Task[]) {
  return tasks
    .filter((t) => t.status === 'done')
    .sort((a, b) => String(b.completedAt || b.updatedAt || '').localeCompare(String(a.completedAt || a.updatedAt || '')));
}

/* ---------------------------------------------------------------- the day in words */

/** Right-hand side of the focus card: "Clear until 14:00 / 2h 14m / then Dev Refinement · 1h". */
export function clearText(clear: ClearTime) {
  if (clear.state === 'none') return { eyebrow: 'No more meetings', big: 'Clear', sub: 'for the rest of the day' };
  if (clear.state === 'live') {
    return {
      eyebrow: 'In a meeting',
      big: `${span(clear.minutesLeft)} left`,
      sub: `${clear.meeting.title} until ${hm(endOf(clear.meeting))}`,
    };
  }
  return {
    eyebrow: `Clear until ${hm(startOf(clear.meeting))}`,
    big: span(clear.minutes),
    sub: `then ${clear.meeting.title} · ${span(lengthOf(clear.meeting))}`,
  };
}

/** The greeting line after the date: "5 left today · Dev Refinement at 14:00". */
export function dayState(tasks: Task[], now: Date) {
  const today = isoDate(now);
  const parts = [`${leftToday(tasks, today)} left today`];
  const clear = clearTime(tasks, now);
  if (clear.state === 'live') parts.push(`in ${clear.meeting.title} until ${hm(endOf(clear.meeting))}`);
  else if (clear.state === 'clear') parts.push(`${clear.meeting.title} at ${hm(startOf(clear.meeting))}`);
  return parts;
}

/* ---------------------------------------------------------------- quick add */

export type QuickDay = 'today' | 'tomorrow' | 'someday';

export interface QuickAdd {
  title: string;
  /** The day word typed, or null when the text names no day. */
  day: QuickDay | null;
  /** HH:MM, or empty when the text has no time. */
  time: string;
  durationMin: number | null;
}

/**
 * Reads a day and a time out of a new task: "Refinement 2pm 1h" is a one-hour item at 14:00 today, and
 * "BS-3808 conflict tomorrow" is a task for tomorrow. Words it reads are removed from the title. A length is a
 * number followed by m, min, h or hr, and only counts when the text also has a time, so "Read the 30 page
 * report" and "Fix 3 bugs" stay as typed.
 */
export function parseQuickAdd(text: string): QuickAdd {
  let s = ` ${text} `;
  let day: QuickDay | null = null;
  let time = '';
  let durationMin: number | null = null;

  s = s.replace(/\s(today|tomorrow|someday)(?=\s)/i, (_m, word: string) => {
    day = word.toLowerCase() as QuickDay;
    return ' ';
  });
  s = s.replace(/\s(?:at\s+)?(\d{1,2})(?::([0-5]\d))?\s?(am|pm)(?=\s)/i, (match, h: string, m: string | undefined, ap: string) => {
    const hour = Number(h);
    if (time || hour < 1 || hour > 12) return match;
    time = hm(((hour % 12) + (ap.toLowerCase() === 'pm' ? 12 : 0)) * 60 + Number(m || 0));
    return ' ';
  });
  if (!time) {
    s = s.replace(/\s(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=\s)/, (_m, h: string, m: string) => {
      time = hm(Number(h) * 60 + Number(m));
      return ' ';
    });
  }
  if (time) {
    s = s.replace(/\s(\d{1,3})\s?(m|min|h|hr)(?=\s)/i, (match, n: string, unit: string) => {
      const minutes = unit.toLowerCase().startsWith('h') ? Number(n) * 60 : Number(n);
      if (durationMin != null || minutes < MIN_LENGTH || minutes > MAX_LENGTH) return match;
      durationMin = minutes;
      return ' ';
    });
    if (durationMin == null) durationMin = DEFAULT_LENGTH;
  }
  return { title: s.trim().replace(/\s+/g, ' '), day, time, durationMin };
}

/**
 * The day a quick-added task lands on. A typed day wins; a time with no day means today; otherwise the list
 * it was typed in decides (`fallback`, empty for Inbox).
 */
export function quickAddPlannedFor(parsed: QuickAdd, today: string, fallback: string) {
  if (parsed.day === 'today') return today;
  if (parsed.day === 'tomorrow') return addDaysIso(today, 1);
  if (parsed.day === 'someday') return '';
  if (parsed.time) return today;
  return fallback;
}

/* ---------------------------------------------------------------- order */

/** The list with `id` moved one place up (-1) or down (+1), as ids. Null when it cannot move. */
export function moveWithin(list: Task[], id: string, dir: -1 | 1) {
  const ids = list.map((t) => t.id);
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return null;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  return ids;
}

/** The list with `id` placed before `beforeId` (or at the end when `beforeId` is null), as ids. */
export function placeBefore(list: Task[], id: string, beforeId: string | null) {
  const ids = list.map((t) => t.id).filter((x) => x !== id);
  const at = beforeId ? ids.indexOf(beforeId) : -1;
  ids.splice(at < 0 ? ids.length : at, 0, id);
  return ids;
}

/** The order writes needed so `ids` reads top to bottom: position i gets order i, unchanged rows are skipped. */
export function orderPatches(ids: string[], tasks: Task[]) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  return ids.flatMap((id, i) => (byId.get(id) && byId.get(id)!.order !== i ? [{ id, order: i }] : []));
}

/** An order that puts a task above every task in `list`. */
export function orderAbove(list: Task[]) {
  const orders = list.map((t) => t.order).filter((o): o is number => typeof o === 'number');
  return orders.length ? Math.min(...orders) - 1 : -1;
}
