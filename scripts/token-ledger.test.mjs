// Tests for scripts/token-ledger.mjs: one behaviour per test, synthetic fixtures only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { importLedger, readReport } from './token-ledger.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectsDir = path.join(here, 'fixtures', 'token-ledger', 'projects');
const workspace = 'C:\\fixture\\ws';

function freshDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'token-ledger-'));
  return path.join(dir, 'ledger.sqlite');
}

function load() {
  const dbPath = freshDb();
  importLedger({ projectsDir, dbPath, workspace });
  const db = new DatabaseSync(dbPath);
  return { dbPath, db };
}

const sum = (row) => [row.input_tokens, row.cache_creation_input_tokens, row.cache_read_input_tokens, row.output_tokens];

test('repeated records with one message id count once', () => {
  const { db } = load();
  const rows = db.prepare("select * from messages where message_id = 'msg_a1'").all();
  assert.equal(rows.length, 1);
  assert.deepEqual(sum(rows[0]), [10, 100, 1000, 5]);
});

test('a message copied into a resumed session counts once, in the earlier file', () => {
  const { db } = load();
  const row = db.prepare("select session_id from messages where message_id = 'msg_a1'").get();
  assert.equal(row.session_id, 's1');
  const s2 = db.prepare("select count(*) n from messages where session_id = 's2'").get();
  assert.equal(s2.n, 1);
  assert.equal(db.prepare("select resumed from sessions where id = 's2'").get().resumed, 1);
});

test('a session whose first working folder is outside the workspace is skipped', () => {
  const { db } = load();
  assert.equal(db.prepare("select count(*) n from sessions where id = 's3'").get().n, 0);
  assert.equal(db.prepare("select count(*) n from messages where message_id = 'msg_s3'").get().n, 0);
});

test('helper tokens land on a helper row nested under the parent, with its job and launching skill', () => {
  const { db } = load();
  const helper = db.prepare("select * from sessions where kind = 'helper'").get();
  assert.equal(helper.id, 's1/agent-h1');
  assert.equal(helper.parent_id, 's1');
  assert.equal(helper.agent_type, 'codebase-navigator');
  assert.equal(helper.job, 'BS-1234');
  const msg = db.prepare("select * from messages where message_id = 'msg_h1'").get();
  assert.equal(msg.session_id, 's1/agent-h1');
  assert.equal(msg.skill, 'grill-ticket');
  assert.deepEqual(sum(msg), [1, 10, 100, 3]);
});

test('job rules apply in order: branch, command args, first message, discussion, working folder, unassigned', () => {
  const { db } = load();
  const jobs = Object.fromEntries(db.prepare("select id, job, job_source from sessions where kind = 'session'").all().map((r) => [r.id, `${r.job}|${r.job_source}`]));
  assert.deepEqual(jobs, {
    s1: 'BS-1234|command-args',
    s2: 'BS-1234|command-args',
    s4: 'discussion:2026-12-11-some-idea|discussion',
    s5: 'unassigned|none',
    s6: 'BS-5555|cwd',
    s7: 'BS-4321|branch',
  });
});

test('skill falls back from attributionSkill to the latest skill command to (none)', () => {
  const { db } = load();
  const skills = Object.fromEntries(db.prepare('select message_id, skill from messages').all().map((r) => [r.message_id, r.skill]));
  assert.equal(skills.msg_a1, 'refine-story');
  assert.equal(skills.msg_a2, 'grill-ticket');
  assert.equal(skills.msg_a4, 'refine-story');
  assert.equal(skills.msg_s4, 'sparring');
  assert.equal(skills.msg_s5, '(none)');
});

test('fresh-session cost is the first message prompt size of non-resumed top-level sessions', () => {
  const { dbPath } = load();
  const r = readReport(dbPath);
  assert.deepEqual(r.fresh, { n: 5, min: 3, median: 9, mean: 228, max: 1110 });
});

test('report totals per session, skill and job match the fixture sums', () => {
  const { dbPath } = load();
  const r = readReport(dbPath);
  const s1 = r.sessions.find((s) => s.id === 's1');
  assert.deepEqual(s1.own, [15, 120, 6000, 16]);
  assert.deepEqual(s1.helpers, [1, 10, 100, 3]);
  assert.deepEqual(r.bySkill.find((x) => x.skill === 'grill-ticket').tokens, [3, 30, 2100, 10]);
  assert.deepEqual(r.byJob.find((x) => x.job === 'BS-1234').tokens, [21, 130, 6600, 20]);
  assert.deepEqual(r.unassigned, { count: 1, total: 6, share: 1 / 6 });
  assert.equal(r.baseline.sessions, 6);
  assert.equal(r.baseline.helpers, 1);
  assert.equal(r.baseline.messages, 10);
});

test('re-running the import gives identical rows', () => {
  const { dbPath } = load();
  const first = JSON.stringify(readReport(dbPath));
  importLedger({ projectsDir, dbPath, workspace });
  assert.equal(JSON.stringify(readReport(dbPath)), first);
});

test('no stored value holds prompt, tool or thinking text', () => {
  const { db } = load();
  for (const { name } of db.prepare("select name from sqlite_master where type = 'table'").all()) {
    for (const row of db.prepare(`select * from ${name}`).all()) {
      assert.ok(!JSON.stringify(row).includes('SECRET-PROMPT-MARKER'), `${name} leaks fixture text`);
    }
  }
});
