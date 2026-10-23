import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  LOCK_STALE_AFTER_MS,
  MCP_MAX_RETRIES_PER_SLOT,
  acquireLock,
  payloadToFingerprintMap,
  shouldSkipSlot,
} from './jira-sync.mjs';

function deadPid() {
  for (let pid = 1_000_000; pid < 1_002_000; pid += 1) {
    try {
      process.kill(pid, 0);
    } catch (err) {
      if (err.code !== 'EPERM') return pid;
    }
  }
  throw new Error('could not find an unused pid');
}

const active = { key: '2026-10-23:afternoon', name: 'afternoon', minutes: 14 * 60, time: '14:00' };
const now = Date.parse('2026-10-23T12:00:00.000Z');

test('a lock from a dead process is replaced', async () => {
  const lockFile = path.join(os.tmpdir(), `jira-lock-dead-${process.pid}.json`);
  const pid = deadPid();
  fs.writeFileSync(lockFile, `${JSON.stringify({ pid, at: new Date().toISOString() })}\n`);
  try {
    assert.equal(await acquireLock(lockFile), true);
    const replaced = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
    assert.equal(replaced.pid, process.pid);
  } finally {
    fs.rmSync(lockFile, { force: true });
  }
});

test('a lock from a live process is kept', async () => {
  const lockFile = path.join(os.tmpdir(), `jira-lock-live-${process.pid}.json`);
  fs.writeFileSync(lockFile, `${JSON.stringify({ pid: process.pid, at: new Date().toISOString() })}\n`);
  try {
    assert.equal(await acquireLock(lockFile), false);
    const kept = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
    assert.equal(kept.pid, process.pid);
  } finally {
    fs.rmSync(lockFile, { force: true });
  }
});

test('a lock older than the check timeout is replaced even if the pid is alive', async () => {
  const lockFile = path.join(os.tmpdir(), `jira-lock-old-${process.pid}.json`);
  const at = new Date(Date.now() - LOCK_STALE_AFTER_MS - 1000).toISOString();
  fs.writeFileSync(lockFile, `${JSON.stringify({ pid: process.pid, at })}\n`);
  try {
    assert.equal(await acquireLock(lockFile), true);
    const replaced = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
    assert.notEqual(replaced.at, at);
  } finally {
    fs.rmSync(lockFile, { force: true });
  }
});

test('an unreadable lock is replaced', async () => {
  const lockFile = path.join(os.tmpdir(), `jira-lock-bad-${process.pid}.json`);
  fs.writeFileSync(lockFile, '{not-json');
  try {
    assert.equal(await acquireLock(lockFile), true);
  } finally {
    fs.rmSync(lockFile, { force: true });
  }
});

test('an unfinished slot waits out the retry delay and stops at the cap', () => {
  const waiting = shouldSkipSlot(
    {
      lastCompletedSlot: null,
      slotRetry: {
        slotKey: active.key,
        count: 1,
        nextRetryAt: new Date(now + 60_000).toISOString(),
      },
    },
    active,
    true,
    false,
    now
  );
  assert.deepEqual(waiting, { skip: true, reason: 'retry-wait' });

  const capped = shouldSkipSlot(
    {
      lastCompletedSlot: null,
      slotRetry: { slotKey: active.key, count: MCP_MAX_RETRIES_PER_SLOT, nextRetryAt: null },
    },
    active,
    true,
    false,
    now
  );
  assert.deepEqual(capped, { skip: true, reason: 'retry-cap' });

  const due = shouldSkipSlot(
    {
      lastCompletedSlot: null,
      slotRetry: {
        slotKey: active.key,
        count: 1,
        nextRetryAt: new Date(now - 1000).toISOString(),
      },
    },
    active,
    true,
    false,
    now
  );
  assert.deepEqual(due, { skip: false });

  const forced = shouldSkipSlot(
    {
      lastCompletedSlot: null,
      slotRetry: { slotKey: active.key, count: MCP_MAX_RETRIES_PER_SLOT, nextRetryAt: null },
    },
    active,
    true,
    true,
    now
  );
  assert.deepEqual(forced, { skip: false });
});

test('a missing ticket is reported on its own and the rest are fingerprinted', () => {
  const { fingerprints, errors } = payloadToFingerprintMap(
    [
      { ticketId: 'BS-99998', parentEpicId: null },
      { ticketId: 'BS-1461', parentEpicId: null },
    ],
    {
      tickets: {
        'BS-99998': {
          issueUpdated: '2026-10-01T10:00:00.000+0000',
          summary: 'Verify ticket',
          description: 'Desc v1',
          acceptanceCriteria: 'AC v1',
          storyNotes: 'Notes v1',
          comments: [],
        },
      },
      epics: {},
    }
  );
  assert.equal(fingerprints.has('BS-99998'), true);
  assert.equal(fingerprints.has('BS-1461'), false);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].ticketId, 'BS-1461');
  assert.match(errors[0].error, /Missing ticket BS-1461/);
});
