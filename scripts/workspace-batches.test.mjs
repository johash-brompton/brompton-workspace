import assert from 'node:assert/strict';
import test from 'node:test';

import { classify, parsePorcelain, planBatches } from './workspace-batches.mjs';

test('parsePorcelain reads modified, new, deleted and renamed entries', () => {
  const raw = [' M a.md', '?? b.md', ' D c.md', 'R  new.md', 'old.md', ''].join('\0');
  assert.deepEqual(parsePorcelain(raw), [
    { path: 'a.md', status: 'modified' },
    { path: 'b.md', status: 'new' },
    { path: 'c.md', status: 'deleted' },
    { path: 'new.md', status: 'renamed', from: 'old.md' },
  ]);
});

test('classify keeps product repositories and secrets out of every batch', () => {
  assert.equal(classify('brompton-vsf/pages/index.vue').kind, 'excluded');
  assert.equal(classify('.env').kind, 'blocked');
  assert.equal(classify('.mcp.json').kind, 'blocked');
  assert.equal(classify('.cursor/mcp.json').kind, 'blocked');
});

test('classify groups a skill with its mirror and templates with workflow files', () => {
  assert.equal(classify('.cursor/skills/bearings/SKILL.md').key, 'workflow:skill:bearings');
  assert.equal(classify('.claude/skills/bearings/SKILL.md').key, 'workflow:skill:bearings');
  assert.equal(classify('.scratch/work/_templates/brief.template.md').key, 'workflow:templates');
  assert.equal(classify('.scratch/work/_evolve/note.md').key, 'notes:_evolve');
  assert.equal(classify('.scratch/work/SEC-1/brief.md').key, 'ticket:SEC-1');
});

test('planBatches folds manifest-only tickets into one sync batch', () => {
  const plan = planBatches([
    { path: '.scratch/work/BS-1/manifest.json', status: 'modified' },
    { path: '.scratch/work/BS-2/manifest.json', status: 'modified' },
    { path: '.scratch/work/BS-3/manifest.json', status: 'modified' },
    { path: '.scratch/work/BS-3/brief.md', status: 'modified' },
    { path: '.scratch/work/BS-4/manifest.json', status: 'new' },
    { path: '.wiki/LOG.md', status: 'modified' },
    { path: 'brompton-vsf', status: 'new' },
  ]);
  const ids = plan.batches.map((b) => b.id);
  assert.deepEqual(ids, ['wiki', 'ticket:BS-3', 'ticket:BS-4', 'sync:manifests']);
  assert.deepEqual(plan.batches.at(-1).tickets, ['BS-1', 'BS-2']);
  assert.equal(plan.excluded.length, 1);
});
