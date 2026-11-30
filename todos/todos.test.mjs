import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { createTodoStore, TodoError } from './store.mjs';

function makeStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brompton-todos-'));
  return {
    dir,
    store: createTodoStore(dir),
    cleanup() {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('create and update keep the task fields', async () => {
  const { dir, store, cleanup } = makeStore();
  try {
    assert.equal(path.resolve(dir).includes(`${path.sep}.scratch${path.sep}work`), false);
    const created = await store.createTask({
      title: '  Pack the bike  ',
      notes: 'Front bag',
      plannedFor: '2026-10-27',
      ticketId: 'BS-1',
      sourceNote: 'later',
    });
    assert.equal(created.title, 'Pack the bike');
    assert.equal(created.notes, 'Front bag');
    assert.equal(created.status, 'todo');
    assert.equal(created.plannedFor, '2026-10-27');
    assert.equal(created.origin, 'manual');
    assert.equal(created.completedAt, null);
    assert.equal(Object.hasOwn(created, 'ticketId'), false);
    assert.equal(Object.hasOwn(created, 'sourceNote'), false);
    assert.equal(fs.existsSync(path.join(dir, 'tasks.json')), true);

    const updated = await store.updateTask(created.id, { notes: 'Rear rack', status: 'doing', mystery: true });
    assert.equal(updated.notes, 'Rear rack');
    assert.equal(updated.status, 'doing');
    assert.equal(updated.title, 'Pack the bike');
    assert.equal(updated.completedAt, null);
    assert.equal(Object.hasOwn(updated, 'mystery'), false);

    await assert.rejects(
      () => store.createTask({ title: '   ' }),
      (err) => err instanceof TodoError && err.status === 400,
    );
  } finally {
    cleanup();
  }
});

test('marks Done with a timestamp and clears it when the task moves back', async () => {
  const { store, cleanup } = makeStore();
  try {
    const created = await store.createTask({ title: 'Call the shop' });
    assert.equal(created.completedAt, null);
    const done = await store.updateTask(created.id, { status: 'done' });
    assert.equal(done.status, 'done');
    assert.match(done.completedAt, /^\d{4}-\d{2}-\d{2}T/);
    const stillDone = await store.updateTask(created.id, { notes: 'Left a message' });
    assert.equal(stillDone.completedAt, done.completedAt);
    const reopened = await store.updateTask(created.id, { status: 'todo' });
    assert.equal(reopened.status, 'todo');
    assert.equal(reopened.completedAt, null);
    const finishedAgain = await store.updateTask(created.id, { status: 'done' });
    assert.match(finishedAgain.completedAt, /^\d{4}-\d{2}-\d{2}T/);
  } finally {
    cleanup();
  }
});

test('rejects a bad date and leaves the stored date in place', async () => {
  const { store, cleanup } = makeStore();
  try {
    const created = await store.createTask({ title: 'Day', plannedFor: '2026-10-27' });
    await assert.rejects(
      () => store.updateTask(created.id, { plannedFor: '2026-02-31' }),
      (err) => err instanceof TodoError && err.status === 400,
    );
    await assert.rejects(
      () => store.createTask({ title: 'Other', plannedFor: '13-01-2026' }),
      (err) => err instanceof TodoError && err.status === 400,
    );
    const listed = await store.listTasks();
    assert.equal(listed.length, 1);
    assert.equal(listed[0].plannedFor, '2026-10-27');
    const cleared = await store.updateTask(created.id, { plannedFor: '' });
    assert.equal(cleared.plannedFor, '');
  } finally {
    cleanup();
  }
});

test('drops unknown fields, including a note meant for a later caller', async () => {
  const { store, cleanup } = makeStore();
  try {
    const manual = await store.createTask({ title: 'Page', ticketId: 'BS-1', sourceNote: 'nope' });
    assert.equal(manual.origin, 'manual');
    assert.equal(Object.hasOwn(manual, 'ticketId'), false);
    assert.equal(Object.hasOwn(manual, 'sourceNote'), false);

    const agent = await store.createTask({ title: 'Command', origin: 'agent', sourceNote: 'later' });
    assert.equal(agent.origin, 'agent');
    assert.equal(Object.hasOwn(agent, 'sourceNote'), false);

    const patched = await store.updateTask(manual.id, { notes: 'kept', ticketId: 'BS-2', sourceNote: 'nope' });
    assert.equal(patched.notes, 'kept');
    assert.equal(patched.origin, 'manual');
    assert.equal(Object.hasOwn(patched, 'ticketId'), false);
    assert.equal(Object.hasOwn(patched, 'sourceNote'), false);

    const listed = await store.listTasks();
    for (const task of listed) {
      assert.deepEqual(Object.keys(task).sort(), [
        'completedAt',
        'createdAt',
        'durationMin',
        'id',
        'nextStep',
        'notes',
        'order',
        'origin',
        'plannedFor',
        'startedAt',
        'status',
        'time',
        'title',
        'updatedAt',
      ]);
    }
  } finally {
    cleanup();
  }
});

test('two writes keep both tasks', async () => {
  const { dir, store, cleanup } = makeStore();
  try {
    const [alpha, beta] = await Promise.all([
      store.createTask({ title: 'Alpha' }),
      store.createTask({ title: 'Beta' }),
    ]);
    let listed = await store.listTasks();
    assert.deepEqual(listed.map((task) => task.title).sort(), ['Alpha', 'Beta']);

    await Promise.all([
      store.updateTask(alpha.id, { notes: 'from alpha' }),
      store.updateTask(beta.id, { notes: 'from beta' }),
    ]);
    listed = await store.listTasks();
    assert.equal(listed.find((task) => task.id === alpha.id).notes, 'from alpha');
    assert.equal(listed.find((task) => task.id === beta.id).notes, 'from beta');

    await Promise.all(Array.from({ length: 8 }, (_, index) => store.createTask({ title: `Extra ${index}` })));
    listed = await store.listTasks();
    assert.equal(listed.length, 10);
    const names = fs.readdirSync(dir);
    assert.equal(names.includes('tasks.json'), true);
    assert.equal(names.filter((name) => name.endsWith('.tmp')).length, 0);
  } finally {
    cleanup();
  }
});

const rejects400 = (err) => err instanceof TodoError && err.status === 400;

test('a new task starts with the optional fields empty', async () => {
  const { store, cleanup } = makeStore();
  try {
    const created = await store.createTask({ title: 'Plain' });
    assert.equal(created.time, '');
    assert.equal(created.durationMin, null);
    assert.equal(created.nextStep, '');
    assert.equal(created.order, null);
    assert.equal(created.startedAt, null);
  } finally {
    cleanup();
  }
});

test('time accepts HH:MM or empty and rejects anything else', async () => {
  const { store, cleanup } = makeStore();
  try {
    const created = await store.createTask({ title: 'Dev Refinement', time: '14:00' });
    assert.equal(created.time, '14:00');
    assert.equal((await store.updateTask(created.id, { time: '00:00' })).time, '00:00');
    assert.equal((await store.updateTask(created.id, { time: '23:59' })).time, '23:59');
    for (const bad of ['24:00', '9:00', '14:60', '2pm', '14:00:00', 1400, true]) {
      await assert.rejects(() => store.updateTask(created.id, { time: bad }), rejects400, String(bad));
    }
    await assert.rejects(() => store.createTask({ title: 'Bad', time: '25:00' }), rejects400);
    assert.equal((await store.listTasks()).find((t) => t.id === created.id).time, '23:59');
    assert.equal((await store.updateTask(created.id, { time: '' })).time, '');
    assert.equal((await store.updateTask(created.id, { time: null })).time, '');
  } finally {
    cleanup();
  }
});

test('durationMin accepts whole minutes from 5 to 480 or null', async () => {
  const { store, cleanup } = makeStore();
  try {
    const created = await store.createTask({ title: 'Stand-up', time: '10:00', durationMin: 15 });
    assert.equal(created.durationMin, 15);
    assert.equal((await store.updateTask(created.id, { durationMin: 5 })).durationMin, 5);
    assert.equal((await store.updateTask(created.id, { durationMin: 480 })).durationMin, 480);
    for (const bad of [4, 481, 0, -15, 30.5, '30', Number.NaN, Infinity]) {
      await assert.rejects(() => store.updateTask(created.id, { durationMin: bad }), rejects400, String(bad));
    }
    assert.equal((await store.listTasks())[0].durationMin, 480);
    assert.equal((await store.updateTask(created.id, { durationMin: null })).durationMin, null);
  } finally {
    cleanup();
  }
});

test('nextStep keeps plain text up to 200 characters', async () => {
  const { store, cleanup } = makeStore();
  try {
    const created = await store.createTask({ title: 'Conflict', nextStep: 'Compare the contract rows' });
    assert.equal(created.nextStep, 'Compare the contract rows');
    const long = 'x'.repeat(200);
    assert.equal((await store.updateTask(created.id, { nextStep: long })).nextStep, long);
    await assert.rejects(() => store.updateTask(created.id, { nextStep: 'x'.repeat(201) }), rejects400);
    await assert.rejects(() => store.updateTask(created.id, { nextStep: 42 }), rejects400);
    await assert.rejects(() => store.createTask({ title: 'Bad', nextStep: ['a'] }), rejects400);
    assert.equal((await store.listTasks())[0].nextStep, long);
    assert.equal((await store.updateTask(created.id, { nextStep: null })).nextStep, '');
  } finally {
    cleanup();
  }
});

test('order accepts any finite number or null', async () => {
  const { store, cleanup } = makeStore();
  try {
    const created = await store.createTask({ title: 'First', order: 2 });
    assert.equal(created.order, 2);
    assert.equal((await store.updateTask(created.id, { order: -1.5 })).order, -1.5);
    assert.equal((await store.updateTask(created.id, { order: 0 })).order, 0);
    for (const bad of ['1', Number.NaN, Infinity, -Infinity, {}]) {
      await assert.rejects(() => store.updateTask(created.id, { order: bad }), rejects400, String(bad));
    }
    assert.equal((await store.listTasks())[0].order, 0);
    assert.equal((await store.updateTask(created.id, { order: null })).order, null);
  } finally {
    cleanup();
  }
});

test('startedAt is set by the store when a task becomes Doing and cleared when it leaves', async () => {
  const { store, cleanup } = makeStore();
  try {
    const created = await store.createTask({ title: 'Focus', startedAt: '2020-01-01T00:00:00.000Z' });
    assert.equal(created.startedAt, null);
    const doing = await store.updateTask(created.id, { status: 'doing', startedAt: '2020-01-01T00:00:00.000Z' });
    assert.match(doing.startedAt, /^\d{4}-\d{2}-\d{2}T/);
    assert.notEqual(doing.startedAt, '2020-01-01T00:00:00.000Z');
    const edited = await store.updateTask(created.id, { nextStep: 'Keep going', status: 'doing' });
    assert.equal(edited.startedAt, doing.startedAt);
    const paused = await store.updateTask(created.id, { status: 'todo' });
    assert.equal(paused.startedAt, null);
    await store.updateTask(created.id, { status: 'doing' });
    const done = await store.updateTask(created.id, { status: 'done' });
    assert.equal(done.startedAt, null);
    const startedOnCreate = await store.createTask({ title: 'Already going', status: 'doing' });
    assert.match(startedOnCreate.startedAt, /^\d{4}-\d{2}-\d{2}T/);
  } finally {
    cleanup();
  }
});

test('a V1-shaped save leaves the new fields intact', async () => {
  const { store, cleanup } = makeStore();
  try {
    const created = await store.createTask({ title: 'Refinement', time: '14:00', durationMin: 60, nextStep: 'Bring the conflict', order: 3 });
    const started = await store.updateTask(created.id, { status: 'doing' });
    // todos/public/todos.js sends exactly these four fields on every save.
    const v1 = await store.updateTask(created.id, { title: 'Dev Refinement', notes: 'From V1', status: 'doing', plannedFor: '2026-11-30' });
    assert.equal(v1.title, 'Dev Refinement');
    assert.equal(v1.notes, 'From V1');
    assert.equal(v1.time, '14:00');
    assert.equal(v1.durationMin, 60);
    assert.equal(v1.nextStep, 'Bring the conflict');
    assert.equal(v1.order, 3);
    assert.equal(v1.startedAt, started.startedAt);
    const listed = (await store.listTasks())[0];
    assert.equal(listed.time, '14:00');
    assert.equal(listed.durationMin, 60);
    assert.equal(listed.nextStep, 'Bring the conflict');
    assert.equal(listed.order, 3);
  } finally {
    cleanup();
  }
});

test('a task file written before the new fields reads them as empty', async () => {
  const { dir, store, cleanup } = makeStore();
  try {
    const old = { id: 'old-1', title: 'Old', notes: '', status: 'doing', plannedFor: '', createdAt: '', updatedAt: '', completedAt: null, origin: 'manual' };
    fs.writeFileSync(path.join(dir, 'tasks.json'), JSON.stringify({ tasks: [old, { ...old, id: 'old-2', time: '9am', durationMin: 'long', order: 'first' }] }));
    const listed = await store.listTasks();
    for (const task of listed) {
      assert.equal(task.time, '');
      assert.equal(task.durationMin, null);
      assert.equal(task.nextStep, '');
      assert.equal(task.order, null);
      assert.equal(task.startedAt, null);
    }
  } finally {
    cleanup();
  }
});

test('routes pass the new editable fields and never startedAt', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const src = fs.readFileSync(path.join(here, 'routes.mjs'), 'utf8');
  const match = /const EDITABLE_FIELDS = \[([^\]]*)\]/.exec(src);
  assert.ok(match, 'routes.mjs lists EDITABLE_FIELDS');
  const fields = match[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
  for (const field of ['title', 'notes', 'status', 'plannedFor', 'time', 'durationMin', 'nextStep', 'order']) {
    assert.ok(fields.includes(field), field);
  }
  for (const field of ['startedAt', 'completedAt', 'origin', 'id', 'createdAt', 'updatedAt']) {
    assert.equal(fields.includes(field), false, field);
  }
});

test('store and routes do not mention ticket manifests, Jira, or ticket folders', () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const forbidden = [/jira/i, /ticket\s+manifests?/i, /\.scratch\/work/, /\.scratch\\work/];
  for (const name of ['store.mjs', 'routes.mjs']) {
    const src = fs.readFileSync(path.join(here, name), 'utf8');
    for (const pattern of forbidden) {
      assert.equal(pattern.test(src), false, `${name} matches ${pattern}`);
    }
  }
});
