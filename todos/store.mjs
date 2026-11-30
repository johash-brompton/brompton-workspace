import { randomUUID } from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STATUSES = new Set(['todo', 'doing', 'done']);
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const MIN_DURATION = 5;
const MAX_DURATION = 480;

export class TodoError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'TodoError';
    this.status = status;
  }
}

function hasOwn(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function normalizeTitle(value) {
  if (typeof value !== 'string') throw new TodoError('Add a title.', 400);
  const title = value.trim();
  if (!title) throw new TodoError('Add a title.', 400);
  if (title.length > 200) throw new TodoError('Keep the title to 200 characters or fewer.', 400);
  return title;
}

function normalizeNotes(value) {
  if (value == null) return '';
  if (typeof value !== 'string') throw new TodoError('Notes have to be plain text.', 400);
  if (value.length > 20000) throw new TodoError('Keep notes to 20,000 characters or fewer.', 400);
  return value;
}

function normalizeStatus(value) {
  if (!STATUSES.has(value)) throw new TodoError('Choose To do, Doing, or Done.', 400);
  return value;
}

function normalizeDate(value) {
  if (value == null) return '';
  if (typeof value !== 'string') throw new TodoError('Use a date as YYYY-MM-DD, or leave it empty.', 400);
  const date = value.trim();
  if (!date) return '';
  const match = DATE_PATTERN.exec(date);
  if (!match) throw new TodoError('Use a date as YYYY-MM-DD, or leave it empty.', 400);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    throw new TodoError('Use a real date as YYYY-MM-DD, or leave it empty.', 400);
  }
  return date;
}

function normalizeOrigin(value) {
  if (value == null || value === '') return 'manual';
  if (value === 'manual' || value === 'agent') return value;
  throw new TodoError('Origin must be manual or agent.', 400);
}

function normalizeTime(value) {
  if (value == null) return '';
  if (typeof value !== 'string') throw new TodoError('Use a time as HH:MM, or leave it empty.', 400);
  const time = value.trim();
  if (!time) return '';
  if (!TIME_PATTERN.test(time)) throw new TodoError('Use a time as HH:MM, or leave it empty.', 400);
  return time;
}

function isDuration(value) {
  return Number.isInteger(value) && value >= MIN_DURATION && value <= MAX_DURATION;
}

function normalizeDuration(value) {
  if (value == null) return null;
  if (!isDuration(value)) {
    throw new TodoError(`Use a length in whole minutes from ${MIN_DURATION} to ${MAX_DURATION}, or leave it empty.`, 400);
  }
  return value;
}

function normalizeNextStep(value) {
  if (value == null) return '';
  if (typeof value !== 'string') throw new TodoError('The next step has to be plain text.', 400);
  if (value.length > 200) throw new TodoError('Keep the next step to 200 characters or fewer.', 400);
  return value;
}

function normalizeOrder(value) {
  if (value == null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new TodoError('The order has to be a number.', 400);
  return value;
}

function present(task) {
  if (!task || typeof task !== 'object' || typeof task.id !== 'string' || !task.id) {
    throw new TodoError('The task file could not be read.', 500);
  }
  if (!STATUSES.has(task.status) || typeof task.title !== 'string') {
    throw new TodoError('The task file could not be read.', 500);
  }
  return {
    id: task.id,
    title: task.title,
    notes: typeof task.notes === 'string' ? task.notes : '',
    status: task.status,
    plannedFor: typeof task.plannedFor === 'string' ? task.plannedFor : '',
    createdAt: typeof task.createdAt === 'string' ? task.createdAt : '',
    updatedAt: typeof task.updatedAt === 'string' ? task.updatedAt : '',
    completedAt: typeof task.completedAt === 'string' ? task.completedAt : null,
    origin: task.origin === 'agent' ? 'agent' : 'manual',
    time: typeof task.time === 'string' && TIME_PATTERN.test(task.time) ? task.time : '',
    durationMin: isDuration(task.durationMin) ? task.durationMin : null,
    nextStep: typeof task.nextStep === 'string' ? task.nextStep : '',
    order: typeof task.order === 'number' && Number.isFinite(task.order) ? task.order : null,
    startedAt: typeof task.startedAt === 'string' ? task.startedAt : null,
  };
}

async function moveIntoPlace(tmp, dest) {
  let lastError = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      await fsp.rename(tmp, dest);
      return;
    } catch (err) {
      lastError = err;
      if (err.code !== 'EPERM' && err.code !== 'EEXIST' && err.code !== 'EBUSY') throw err;
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)));
    }
  }
  throw lastError;
}

export function createTodoStore(directory) {
  const root = path.resolve(directory);
  const filePath = path.join(root, 'tasks.json');
  let chain = Promise.resolve();

  function enqueue(work) {
    const run = chain.then(work, work);
    chain = run.then(() => undefined, () => undefined);
    return run;
  }

  async function readTasks() {
    let raw;
    try {
      raw = await fsp.readFile(filePath, 'utf8');
    } catch (err) {
      if (err && err.code === 'ENOENT') return [];
      throw err;
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new TodoError('The task file could not be read.', 500);
    }
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tasks)) {
      throw new TodoError('The task file could not be read.', 500);
    }
    return parsed.tasks.map(present);
  }

  async function writeTasks(tasks) {
    await fsp.mkdir(root, { recursive: true });
    const tmp = path.join(root, `.tasks-${process.pid}-${randomUUID()}.tmp`);
    const payload = `${JSON.stringify({ tasks: tasks.map(present) }, null, 2)}\n`;
    try {
      await fsp.writeFile(tmp, payload, 'utf8');
      await moveIntoPlace(tmp, filePath);
    } catch (err) {
      await fsp.rm(tmp, { force: true });
      throw err;
    }
  }

  function listTasks() {
    return enqueue(async () => (await readTasks()).map(present));
  }

  function createTask(input = {}) {
    return enqueue(async () => {
      if (!input || typeof input !== 'object' || Array.isArray(input)) {
        throw new TodoError('Send the task as a JSON object.', 400);
      }
      const now = new Date().toISOString();
      const status = hasOwn(input, 'status') ? normalizeStatus(input.status) : 'todo';
      const stored = present({
        id: randomUUID(),
        title: normalizeTitle(input.title),
        notes: hasOwn(input, 'notes') ? normalizeNotes(input.notes) : '',
        status,
        plannedFor: hasOwn(input, 'plannedFor') ? normalizeDate(input.plannedFor) : '',
        createdAt: now,
        updatedAt: now,
        completedAt: status === 'done' ? now : null,
        origin: hasOwn(input, 'origin') ? normalizeOrigin(input.origin) : 'manual',
        time: hasOwn(input, 'time') ? normalizeTime(input.time) : '',
        durationMin: hasOwn(input, 'durationMin') ? normalizeDuration(input.durationMin) : null,
        nextStep: hasOwn(input, 'nextStep') ? normalizeNextStep(input.nextStep) : '',
        order: hasOwn(input, 'order') ? normalizeOrder(input.order) : null,
        startedAt: status === 'doing' ? now : null,
      });
      const tasks = await readTasks();
      tasks.push(stored);
      await writeTasks(tasks);
      return present(stored);
    });
  }

  function updateTask(id, patch = {}) {
    if (typeof id !== 'string' || !id) throw new TodoError('That task is not on the list.', 404);
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new TodoError('Send the task as a JSON object.', 400);
    }
    return enqueue(async () => {
      const tasks = await readTasks();
      const index = tasks.findIndex((task) => task.id === id);
      if (index < 0) throw new TodoError('That task is not on the list.', 404);
      const current = tasks[index];
      const next = { ...current, updatedAt: new Date().toISOString() };
      if (hasOwn(patch, 'title')) next.title = normalizeTitle(patch.title);
      if (hasOwn(patch, 'notes')) next.notes = normalizeNotes(patch.notes);
      if (hasOwn(patch, 'status')) next.status = normalizeStatus(patch.status);
      if (hasOwn(patch, 'plannedFor')) next.plannedFor = normalizeDate(patch.plannedFor);
      if (hasOwn(patch, 'time')) next.time = normalizeTime(patch.time);
      if (hasOwn(patch, 'durationMin')) next.durationMin = normalizeDuration(patch.durationMin);
      if (hasOwn(patch, 'nextStep')) next.nextStep = normalizeNextStep(patch.nextStep);
      if (hasOwn(patch, 'order')) next.order = normalizeOrder(patch.order);
      if (next.status === 'done' && current.status !== 'done') next.completedAt = next.updatedAt;
      else if (next.status !== 'done') next.completedAt = null;
      if (next.status === 'doing' && current.status !== 'doing') next.startedAt = next.updatedAt;
      else if (next.status !== 'doing') next.startedAt = null;
      const stored = present(next);
      tasks[index] = stored;
      await writeTasks(tasks);
      return present(stored);
    });
  }

  function deleteTask(id) {
    if (typeof id !== 'string' || !id) throw new TodoError('That task is not on the list.', 404);
    return enqueue(async () => {
      const tasks = await readTasks();
      const next = tasks.filter((task) => task.id !== id);
      if (next.length === tasks.length) throw new TodoError('That task is not on the list.', 404);
      await writeTasks(next);
    });
  }

  return { listTasks, createTask, updateTask, deleteTask };
}

const defaultDirectory = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.scratch', 'todos');
const defaultStore = createTodoStore(defaultDirectory);

export function listTasks() {
  return defaultStore.listTasks();
}

export function createTask(input) {
  return defaultStore.createTask(input);
}

export function updateTask(id, patch) {
  return defaultStore.updateTask(id, patch);
}

export function deleteTask(id) {
  return defaultStore.deleteTask(id);
}
