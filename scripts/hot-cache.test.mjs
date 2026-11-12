import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildHotCache, nextCommandFor, MAX_LINES } from './hot-cache.mjs';
import { hotCacheContext, hookOutput } from './hooks/session-hot-cache.mjs';

const now = new Date('2026-11-13T15:40:00');
const t = (id, stage, over = {}) => ({ id, title: `${id} title`, type: 'Story', stage, openPoQuestions: 0, red: 0, lastUpdated: '2026-11-12', ...over });

test('the page lists active tickets, blockers, today and the next command', () => {
  const text = buildHotCache({
    tickets: [
      t('BS-1461', 'BLOCKED_ON_PO', { openPoQuestions: 3, red: 1 }),
      t('BS-3901', 'READY_TO_IMPLEMENT', { lastUpdated: '2026-11-13' }),
      t('BS-3799', 'DONE'),
      t('BS-3892', 'CLOSED'),
      t('CLEANUP-1', 'BLOCKED_ON_PO', { openPoQuestions: 5, devopsAwaitingApproval: true }),
      t('BS-3808', 'BLOCKED_ON_PO', { openPoQuestions: 1, jiraStale: true }),
    ],
    todos: { planned: [{ title: 'Send TA to tech lead' }], open: [] },
    autoSync: { state: 'done', finishedAt: '2026-11-12T08:50:00Z' },
    daily: {
      sessions: [{ bucket: 'today', pendingAsk: 'Ship SEC-1 alone?' }, { bucket: 'yesterday', pendingAsk: 'old ask' }],
      git: [{ repo: 'brompton-vsf', branch: 'feature/BS-3901-layout', uncommittedFiles: 2 }],
    },
  }, now);
  assert.ok(text.indexOf('BS-3901') < text.indexOf('BS-1461'), 'most recently touched first');
  assert.ok(!text.includes('BS-3799') && !text.includes('BS-3892'), 'DONE and CLOSED are not in flight');
  assert.match(text, /Waiting on the PO: .*BS-1461 \(3\)/);
  assert.match(text, /Waiting on DevOps sign-off .*CLEANUP-1/);
  assert.match(text, /BS-3808: Jira changed/);
  assert.match(text, /Sync now/);
  assert.match(text, /A chat is waiting on you: Ship SEC-1 alone\?/);
  assert.ok(!text.includes('old ask'));
  assert.match(text, /To-do: Send TA to tech lead/);
  assert.match(text, /brompton-vsf on `feature\/BS-3901-layout` has 2 uncommitted files/);
  const next = text.slice(text.indexOf('## Next command'));
  assert.ok(next.indexOf('/sync-ticket BS-3808') < next.indexOf('/implement-ticket BS-3901'), 'a Jira change comes first');
});

test('the page never exceeds the line cap', () => {
  const many = Array.from({ length: 60 }, (_, i) => t(`BS-${1000 + i}`, 'BLOCKED_ON_PO', { openPoQuestions: 1, devopsAwaitingApproval: true, jiraStale: i % 2 === 0 }));
  const text = buildHotCache({ tickets: many, todos: { planned: many.map((x) => ({ title: x.id })), open: [] } }, now);
  assert.ok(text.trimEnd().split('\n').length <= MAX_LINES);
  assert.match(text, /…and \d+ more tickets/);
});

test('an empty workspace still renders every section', () => {
  const text = buildHotCache({}, now);
  for (const h of ['## Tickets in flight', '## Blockers and open asks', "## Today's next steps", '## Next command']) assert.ok(text.includes(h), h);
  assert.ok(text.includes('`/bearings`'));
});

test('next commands follow the stage', () => {
  assert.equal(nextCommandFor(t('BS-1', 'REFINING')), '/refine-story BS-1');
  assert.equal(nextCommandFor(t('BS-2', 'REFINING', { type: 'Bug' })), '/triage-bug BS-2');
  assert.equal(nextCommandFor(t('SEC-2', 'REFINING', { type: 'SECURITY' })), '/triage-bug SEC-2 --advisory');
  assert.equal(nextCommandFor(t('BS-3', 'READY_FOR_TECH_SPEC')), '/technical-analysis BS-3');
  assert.equal(nextCommandFor(t('BS-4', 'READY_TO_IMPLEMENT', { devopsAwaitingApproval: true })), null);
  assert.equal(nextCommandFor(t('BS-5', 'BLOCKED_ON_PO', { siblingStale: true })), '/sync-ticket BS-5');
  assert.equal(nextCommandFor(t('BS-6', 'BLOCKED_ON_PO')), null);
});

test('the session hook is silent unless the page exists, and speaks both host schemas', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hot-'));
  const file = path.join(dir, 'hot.md');
  assert.equal(hotCacheContext(file), '');
  assert.equal(hookOutput('SessionStart', ''), '');
  assert.equal(hookOutput('sessionStart', ''), '{}');
  assert.equal(hookOutput('Stop', 'x'), '');
  fs.writeFileSync(file, '# Where we left off\n- BS-1461\n');
  const ctx = hotCacheContext(file);
  assert.match(ctx, /BS-1461/);
  assert.doesNotMatch(ctx, /last rebuilt/);
  assert.match(hotCacheContext(file, Date.now() + 3 * 86_400_000), /run \/bearings before trusting it/);
  assert.equal(JSON.parse(hookOutput('SessionStart', ctx)).hookSpecificOutput.additionalContext, ctx);
  assert.equal(JSON.parse(hookOutput('sessionStart', ctx)).additional_context, ctx);
});
