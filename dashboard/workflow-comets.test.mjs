import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { cometFromManifest, listWorkflowComets } from './workflow-comets.mjs';

function workDir(tickets) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comets-'));
  for (const [id, files] of Object.entries(tickets)) {
    fs.mkdirSync(path.join(dir, id), { recursive: true });
    for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, id, name), text);
  }
  return dir;
}

test('lists one comet per ticket folder with a manifest, with its evidence files and next command', async () => {
  const dir = workDir({
    'BS-2': { 'manifest.json': `﻿${JSON.stringify({ ticketId: 'BS-2', title: 'Two', workflowStage: 'READY_TO_IMPLEMENT', seniorReview: { verdict: 'PASSED' }, wikiStowed: true })}`, 'brief.md': 'Brief', 'agent-tech-spec.md': 'Spec', 'notes.md': 'x' },
    'BS-10': { 'manifest.json': JSON.stringify({ ticketId: 'BS-10', title: 'Ten', workflowStage: 'BLOCKED_ON_PO', openPoQuestionsCount: 2, workingFallbackAvailable: true, jiraSync: { stale: true }, implementationPhases: { phase1: { status: 'BLOCKED_ON_SIBLINGS', waitingOn: ['BS-2'] } } }) },
    'BS-3': { 'brief.md': 'no manifest yet' },
    'BS-4': { 'manifest.json': '{ not json' },
    _templates: { 'manifest.json': '{}' },
  });
  const seen = [];
  const { tickets, problems } = await listWorkflowComets({
    workDir: dir,
    recommend: (m, { brief }) => {
      seen.push([m.ticketId, brief]);
      return { slashCommand: `/next ${m.ticketId}`, secondaryCommand: '/teach-me', label: 'Do it', guidance: 'Because.' };
    },
  });
  assert.deepEqual(tickets.map((t) => t.id), ['BS-2', 'BS-10']);
  assert.deepEqual(tickets[0].files, ['brief.md', 'agent-tech-spec.md']);
  assert.equal(tickets[0].reviewVerdict, 'PASSED');
  assert.equal(tickets[0].wikiStowed, true);
  assert.deepEqual(tickets[0].phases, []);
  assert.deepEqual(tickets[0].next, { command: '/next BS-2', secondary: '/teach-me', label: 'Do it', guidance: 'Because.' });
  assert.equal(tickets[1].openPoQuestions, 2);
  assert.equal(tickets[1].workingFallback, true);
  assert.equal(tickets[1].jiraStale, true);
  assert.deepEqual(tickets[1].phases, [{ key: 'phase1', status: 'BLOCKED_ON_SIBLINGS', waitingOn: ['BS-2'] }]);
  assert.deepEqual(seen.sort(), [['BS-10', ''], ['BS-2', 'Brief']]);
  assert.deepEqual(problems.map((p) => p.id), ['BS-4']);
});

test('a missing work folder is an empty list, not an error', async () => {
  assert.deepEqual(await listWorkflowComets({ workDir: path.join(os.tmpdir(), 'no-such-comets-dir-9f3') }), { tickets: [], problems: [] });
});

test('only the fields the map needs leave the manifest', () => {
  const c = cometFromManifest({ ticketId: 'BS-1', title: 'T', workflowStage: 'DONE', requirementsSummary: 'secret-ish detail', shippedTo: ['dev'] }, { id: 'BS-1' });
  assert.equal(c.shipped, true);
  assert.equal(c.ticketType, 'STORY');
  assert.equal(c.next, null);
  assert.equal('requirementsSummary' in c, false);
  assert.equal(c.closed, null);
  assert.deepEqual(cometFromManifest({ workflowStage: 'CLOSED', closed: { on: '2026-11-02', by: 'K', reason: 'Archived' } }, { id: 'BS-9' }).closed, { on: '2026-11-02', by: 'K', reason: 'Archived' });
});
