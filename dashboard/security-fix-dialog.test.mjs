import test from 'node:test';
import assert from 'node:assert/strict';
import { areasOf, dialogHtml, fixDetailModel, jiraMarkdown } from './public/security-fix-dialog.js';

const unit = (key, extra = {}) => ({
  key,
  title: `Upgrade ${key.split(':')[1]}`,
  tier: 'P0',
  findingIds: ['SB-1', 'SB-2'],
  assessment: {
    kind: 'dependency',
    facts: {
      package: key.split(':')[1],
      current: '1.0.0',
      target: '1.0.1',
      lockfile: 'yarn.lock',
      owners: [{ owner: 'nuxt', section: 'dependencies', chain: ['nuxt', 'webpack', key.split(':')[1]], runsIn: 'build' }],
      runsIn: 'build',
      note: 'bundled only where app code imports crypto',
      mechanism: 'refresh',
      scope: 'whole-build',
      affectedFiles: [],
      advisories: ['CVE-1'],
      exploited: false,
    },
    baseline: {
      fix: 'Move it.',
      effort: { sp: 0.5, reason: '0.5 SP: refresh on build code' },
      jira: { summary: '[Security][brompton-vsf] Upgrade', description: '## Problem\nP\n\n## Proposed fix\nMove it.\n\n## Acceptance criteria\n- ok', labels: ['security'] },
    },
  },
  ...extra,
});

const REPO = {
  name: 'brompton-vsf',
  run: 'R1',
  repoPath: 'C:/ws/brompton-vsf',
  units: [unit('dep:pbkdf2', { batch: 'batch:x' }), unit('dep:sha.js', { batch: 'batch:x', ticket: { ticketId: 'SEC-4' } })],
  batches: [
    {
      key: 'batch:x',
      title: 'Upgrade pbkdf2, sha.js under crypto-browserify',
      tier: 'P0',
      unitKeys: ['dep:pbkdf2', 'dep:sha.js'],
      via: 'crypto-browserify',
      lockfile: 'yarn.lock',
      runsIn: 'build',
      effort: { sp: 1, reason: '1 SP together' },
      jira: { summary: 'S', description: '## Problem\nP\n\n## Proposed fix\nChange yarn.lock once.\n\n## Acceptance criteria\n- ok' },
    },
  ],
};

test('a unit shows the scan-facts baseline until the agent writes its own wording for the same scan', () => {
  const m = fixDetailModel(REPO, 'unit', 'dep:pbkdf2');
  assert.equal(m.fix, 'Move it.');
  assert.equal(m.fixBy, 'baseline');
  assert.equal(m.effort.sp, 0.5);
  assert.equal(m.batch.key, 'batch:x');
  assert.deepEqual(m.siblings.map((u) => u.key), ['dep:sha.js']);

  const agent = { run: 'R1', fix: 'Pin pbkdf2 with resolutions.', effort: { sp: 1, reason: 'needs a smoke test' }, jira: { summary: 'A', description: 'B' } };
  const withAgent = { ...REPO, units: [{ ...REPO.units[0], assessment: { ...REPO.units[0].assessment, agent } }, REPO.units[1]] };
  const a = fixDetailModel(withAgent, 'unit', 'dep:pbkdf2');
  assert.equal(a.fix, 'Pin pbkdf2 with resolutions.');
  assert.equal(a.fixBy, 'agent');
  assert.equal(a.effort.sp, 1);
  assert.equal(a.baselineEffort.sp, 0.5);
  assert.equal(a.jira.summary, 'A');
});

test('a batch gathers its members, their advisories and any SEC ticket, and reads its fix from the draft', () => {
  const m = fixDetailModel(REPO, 'batch', 'batch:x');
  assert.equal(m.members.length, 2);
  assert.equal(m.findings, 4);
  assert.deepEqual(m.advisories, ['CVE-1']);
  assert.equal(m.ticket.ticketId, 'SEC-4');
  assert.equal(m.fix, 'Change yarn.lock once.');
  assert.equal(m.scope, 'whole-build');
  assert.equal(fixDetailModel(REPO, 'batch', 'missing'), null);
});

test('areas group files by their first two folders, largest first', () => {
  assert.deepEqual(
    areasOf(['composables/useCart/index.ts', 'composables/useCart/helpers.ts', 'middleware.js', 'pages/_.vue']).map((a) => [a.area, a.files.length]),
    [['composables/useCart', 2], ['(repo root)', 1], ['pages', 1]]
  );
});

test('the copied Jira text leads with the summary and ends with labels; the dialog escapes what it shows', () => {
  assert.match(jiraMarkdown({ summary: 'S', description: 'D', labels: ['security', 'P0'] }), /^# S\n\nD\n\n\*\*Labels:\*\* security, P0$/);
  const evil = { ...REPO, units: [unit('dep:<img src=x onerror=alert(1)>')] };
  const html = dialogHtml(fixDetailModel(evil, 'unit', 'dep:<img src=x onerror=alert(1)>'));
  assert.equal(html.includes('<img'), false);
  assert.match(html, /Copy Jira ticket/);
});
