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
        'id',
        'notes',
        'origin',
        'plannedFor',
        'status',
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
