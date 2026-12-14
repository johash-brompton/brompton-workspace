// Tests for scripts/token-ledger.mjs: one behaviour per test, synthetic fixtures only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { importLedger, readReport, formatReport, readMultiplier } from './token-ledger.mjs';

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

// ---- Slice 1b: workflow job, cost-weighted tokens, --since split (fixtures in projects-1b) ----
// Weighted by hand (base-input equivalents; read 0.05x on Opus/Sonnet 5.5, 0.1x on Haiku 5.5):
//   msg_s8  opus   10 + 40*1.25 + 60*2 + 1000*0.05 + 20*5 = 330
//   msg_h8  sonnet  5 +  0       + 10*2 +    0      +  1*5 =  30
//   msg_s9  haiku   1 +  8*1.25  +  0   +   10*0.1  +  2*5 =  22   (no split: all writes are 5-minute)
//   msg_s10 sonnet  2 + 100*0.05 + 4*5 = 27;  msg_s10b sonnet 1 + 200*0.05 + 1*5 = 16
//   s11 is resumed from s10 (msg_s10 copied, counted once in s10) plus msg_s11 sonnet 3 = 3
const projects1b = path.join(here, 'fixtures', 'token-ledger', 'projects-1b');
function load1b() {
  const dbPath = freshDb();
  importLedger({ projectsDir: projects1b, dbPath, workspace });
  return { dbPath, db: new DatabaseSync(dbPath) };
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('a workflow-skill session with no ticket gets job workflow, and its helpers follow', () => {
  const { db } = load1b();
  const s8 = db.prepare("select job, job_source from sessions where id = 's8'").get();
  assert.deepEqual({ ...s8 }, { job: 'workflow', job_source: 'workflow-skill' });
  assert.equal(db.prepare("select job from sessions where id = 's8/agent-h8'").get().job, 'workflow');
  assert.equal(db.prepare("select job from sessions where id = 's10'").get().job, 'unassigned');
});

test('a workflow-skill session that names a ticket keeps the ticket (the workflow rule is last)', () => {
  const { db } = load1b();
  const s9 = db.prepare("select job, job_source from sessions where id = 's9'").get();
  assert.deepEqual({ ...s9 }, { job: 'BS-7777', job_source: 'command-args' });
});

test('cache writes are stored split into five-minute and one-hour, with no split counting as five-minute', () => {
  const { db } = load1b();
  const row = (id) => ({ ...db.prepare('select cache_creation_input_tokens cw, cache_write_5m w5, cache_write_1h w1 from messages where message_id = ?').get(id) });
  assert.deepEqual(row('msg_s8'), { cw: 100, w5: 40, w1: 60 });
  assert.deepEqual(row('msg_s9'), { cw: 8, w5: 8, w1: 0 });
  for (const { name } of db.prepare("select name from sqlite_master where type = 'table'").all()) {
    for (const r of db.prepare(`select * from ${name}`).all()) assert.ok(!JSON.stringify(r).includes('SECRET-PROMPT-MARKER'));
  }
});

test('cache-read multiplier follows the model', () => {
  assert.equal(readMultiplier('claude-opus-5-5'), 0.05);
  assert.equal(readMultiplier('claude-sonnet-5-5'), 0.05);
  assert.equal(readMultiplier('claude-fable-5-2'), 0.025);
  assert.equal(readMultiplier('claude-haiku-5-5'), 0.1);
  assert.equal(readMultiplier(null), 0.1);
});

test('weighted tokens per message, per session (helpers included) and in total match the hand sums', () => {
  const { db, dbPath } = load1b();
  const w = Object.fromEntries(db.prepare('select message_id, weighted from messages').all().map((r) => [r.message_id, r.weighted]));
  near(w.msg_s8, 330); near(w.msg_h8, 30); near(w.msg_s9, 22); near(w.msg_s10, 27); near(w.msg_s10b, 16);
  const r = readReport(dbPath);
  near(r.sessions.find((s) => s.id === 's8').weighted, 360);
  near(r.sessions.find((s) => s.id === 's10').weighted, 43);
  near(r.baseline.weighted, 428);
  near(r.byJob.find((j) => j.job === 'workflow').weighted, 360);
  near(r.bySkill.find((s) => s.skill === 'evolve-workflow').weighted, 360);
});

test('--since splits top-level sessions on start date; resumed sessions count for weighted but not first-message load', () => {
  const { dbPath } = load1b();
  const { split } = readReport(dbPath, { since: '2026-12-14' });
  assert.deepEqual(split, {
    since: '2026-12-14',
    before: { fresh: { n: 1, median: 102, mean: 102 }, weighted: { n: 1, median: 43, mean: 43 } },
    after: { fresh: { n: 2, median: 565, mean: 565 }, weighted: { n: 3, median: 22, mean: 128 } },
  });
  const text = formatReport(readReport(dbPath, { since: '2026-12-14' }));
  assert.match(text, /from 2026-12-14/);
  assert.match(text, /too small/i);
});
