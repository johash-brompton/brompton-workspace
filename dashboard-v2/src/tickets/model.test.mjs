import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FILTERS, buildGroups, listTitle, rowSignal, stagePips, ticketKind, waveParts } from './model.ts';

const ticket = (id, over = {}) => ({
  manifest: { ticketId: id, title: `${id} title`, ticketType: 'STORY', workflowStage: 'REFINING', ...over },
});

test('tickets with no epic group by kind: security, workspace, then website and platform', () => {
  assert.equal(ticketKind({ id: 'BS-4037', type: 'SECURITY' }), 'security');
  assert.equal(ticketKind({ id: 'SEC-2', type: 'TASK' }), 'security');
  assert.equal(ticketKind({ id: 'DASH-6', type: 'TASK' }), 'workspace');
  assert.equal(ticketKind({ id: 'QA-1', type: 'TASK' }), 'workspace');
  assert.equal(ticketKind({ id: 'CLEANUP-1', type: 'SPIKE' }), 'website');
  assert.equal(ticketKind({ id: 'BS-3795', type: 'BUG' }), 'website');
});

test('list titles drop the security prefix and keep everything else', () => {
  assert.equal(listTitle('[Security] - [brompton-vsf] Upgrade picomatch 2.3.1 to 2.3.2 (P1)'), 'Upgrade picomatch 2.3.1 to 2.3.2 (P1)');
  assert.equal(listTitle('Request form: choose model(s) of interest'), 'Request form: choose model(s) of interest');
});

test('wave names give their number and lose the prefix; other names keep their position', () => {
  assert.deepEqual(waveParts('Wave 2: Core Request Route & Form Sections', 1), { n: 2, label: 'Core Request Route & Form Sections' });
  assert.deepEqual(waveParts('Store page address layout', 3), { n: 3, label: 'Store page address layout' });
  assert.deepEqual(waveParts('Unphased', 4), { n: null, label: 'Unphased' });
});

test('a row shows one warning: Jira, then contract, then PO questions', () => {
  assert.equal(rowSignal({ jiraStale: true, siblingStale: true, po: 2 }).text, 'Jira changed');
  assert.equal(rowSignal({ jiraStale: false, siblingStale: true, po: 2 }).text, 'Contract');
  assert.equal(rowSignal({ jiraStale: false, siblingStale: false, po: 2 }).text, '2 PO');
  assert.equal(rowSignal({ jiraStale: false, siblingStale: false, po: 0 }), null);
});

test('stage pips mark the current stage and the ones before it', () => {
  assert.deepEqual(stagePips('READY_TO_IMPLEMENT'), ['past', 'past', 'past', 'now', 'next', 'next']);
  assert.deepEqual(stagePips('DONE'), Array(6).fill('past'));
  assert.deepEqual(stagePips('CLOSED'), Array(6).fill('next'));
  assert.deepEqual(stagePips(null), Array(6).fill('next'));
});

test('buildGroups numbers waves in wave order, keeps roadmap order inside a wave, and splits standalone tickets by kind', () => {
  const overview = {
    tickets: [
      ticket('BS-1', { ticketType: 'EPIC' }),
      ticket('BS-12', { parentEpicId: 'BS-1', implementationPhase: 'Wave 2: Form', implementationOrder: 5, workflowStage: 'BLOCKED_ON_PO' }),
      ticket('BS-11', { parentEpicId: 'BS-1', implementationPhase: 'Wave 2: Form', implementationOrder: 4 }),
      ticket('BS-10', { parentEpicId: 'BS-1', implementationPhase: 'Wave 1: Foundation', implementationOrder: 1 }),
      ticket('BS-20', { ticketType: 'SECURITY' }),
      ticket('DASH-1', { ticketType: 'TASK' }),
      ticket('BS-30', { ticketType: 'BUG' }),
    ],
    epicHierarchies: {},
  };
  const { groups, visible } = buildGroups(overview, DEFAULT_FILTERS);
  assert.equal(visible, 7);
  assert.deepEqual(groups.map((g) => [g.key, g.kind]), [
    ['BS-1', 'epic'],
    ['__kind:security', 'security'],
    ['__kind:workspace', 'workspace'],
    ['__kind:website', 'website'],
  ]);
  const epic = groups[0];
  assert.deepEqual(epic.waves.map((w) => [w.n, w.label]), [[1, 'Foundation'], [2, 'Form']]);
  assert.deepEqual(epic.waves[1].rows.map((r) => r.id), ['BS-11', 'BS-12']);
});
