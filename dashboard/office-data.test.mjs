import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOfficeData, ticketsInStage } from './public/office/office-data.js';

const overview = {
  serverTime: '2026-11-13T12:00:00.000Z',
  tickets: [
    { manifest: { ticketId: 'BS-1', title: 'Old', workflowStage: 'REFINING', openPoQuestionsCount: 2, lastUpdated: '2026-11-01' } },
    { manifest: { ticketId: 'BS-2', title: 'New', workflowStage: 'BLOCKED_ON_PO', openPoQuestionsCount: 3, lastUpdated: '2026-11-10', jiraSync: { stale: true }, devops: { owned: true }, devStoryPoints: { total: 5 } } },
    { manifest: { ticketId: 'BS-3', workflowStage: 'READY_TO_IMPLEMENT', devops: { owned: true, approvedBy: 'Ops' } } },
    { notAManifest: true },
  ],
  wiki: {
  files: [
    { category: 'index', wikiRelPath: 'INDEX.md', status: 'none', openClaims: 0 },
    { category: 'domain', wikiRelPath: 'domain/a.md', status: 'current', openClaims: 1 },
    { category: 'domain', wikiRelPath: 'domain/b.md', status: 'drifted', openClaims: 2 },
    { category: 'raw', wikiRelPath: 'raw/x.md', status: 'current', openClaims: 9 },
    { category: 'log', wikiRelPath: 'log/2026-09.md', status: 'none', openClaims: 9 },
  ],
  logEntries: [
    { date: '2026-11-01', operation: 'evolve', title: 'First upgrade' },
    { date: '2026-11-02', operation: 'stow', title: 'Stowed BS-1' },
    { date: '2026-11-03', operation: 'evolve', title: 'Second upgrade' },
  ],
  },
  layer3: { rules: [
    { name: '01-b.mdc', lineCount: 60 },
    { name: '00-a.mdc', lineCount: 40 },
    { name: 'README.md', lineCount: 5 },
  ] },
};
const security = { repos: [{ name: 'brompton-vsf', present: true, tiers: { P0: 1 }, units: [{}, {}], generatedAt: '2026-11-12' }, { name: 'brompton-cornerstone', present: false }] };

test('tickets come from manifests, newest first, with PO, drift and DevOps flags', () => {
  const d = buildOfficeData({ overview, security });
  assert.deepEqual(d.tickets.map((t) => t.id), ['BS-2', 'BS-1', 'BS-3']);
  const t2 = d.tickets[0];
  assert.equal(t2.po, 3);
  assert.equal(t2.stale, true);
  assert.equal(t2.devops, true);
  assert.equal(t2.sp, 5);
  assert.equal(d.tickets.find((t) => t.id === 'BS-3').devops, false, 'approved DevOps work is not flagged');
  assert.deepEqual(ticketsInStage(d, 'BLOCKED_ON_PO').map((t) => t.id), ['BS-2']);
});

test('wiki counts skip raw captures and the folded log, and sum open claims', () => {
  const { wiki } = buildOfficeData({ overview, security });
  assert.equal(wiki.pages, 3);
  assert.deepEqual(wiki.byStatus, { none: 1, current: 1, drifted: 1 });
  assert.equal(wiki.unverified, 3);
  assert.deepEqual(wiki.recent, ['[2026-11-03] evolve | Second upgrade', '[2026-11-02] stow | Stowed BS-1', '[2026-11-01] evolve | First upgrade']);
});

test('upgrades, rules and security are shaped for the boards', () => {
  const d = buildOfficeData({ overview, security });
  assert.deepEqual(d.evolve, ['Second upgrade', 'First upgrade']);
  assert.deepEqual(d.rules, [{ name: '00-a', lines: 40 }, { name: '01-b', lines: 60 }]);
  assert.deepEqual(d.security, [
    { repo: 'brompton-vsf', tiers: { P0: 1 }, units: 2, scannedAt: '2026-11-12' },
    { repo: 'brompton-cornerstone', tiers: {}, units: 0, scannedAt: '' },
  ]);
  assert.equal(d.generatedAt, overview.serverTime);
});

test('an empty workspace still yields a drawable shape', () => {
  const d = buildOfficeData();
  assert.deepEqual(d.tickets, []);
  assert.deepEqual(d.wiki, { pages: 0, byStatus: {}, unverified: 0, recent: [] });
  assert.deepEqual(d.rules, []);
  assert.deepEqual(d.security, []);
});

test('changedSlices names only the board slices that differ', async () => {
  const { changedSlices, SLICES } = await import('./public/office/office-data.js');
  const a = buildOfficeData({ overview, security });
  assert.deepEqual(changedSlices(null, a), SLICES, 'the first load paints everything');
  assert.deepEqual(changedSlices(a, buildOfficeData({ overview, security })), [], 'same data repaints nothing');
  const answered = structuredClone(overview);
  answered.tickets[1].manifest.openPoQuestionsCount = 1; // a PO question was answered
  answered.serverTime = '2026-11-13T12:05:00.000Z'; // the timestamp alone never counts as a change
  assert.deepEqual(changedSlices(a, buildOfficeData({ overview: answered, security })), ['tickets']);
  const drifted = structuredClone(overview);
  drifted.wiki.files[1].status = 'drifted';
  assert.deepEqual(changedSlices(a, buildOfficeData({ overview: drifted, security })), ['wiki']);
  const scanned = structuredClone(security);
  scanned.repos[0].tiers = { P0: 2 };
  assert.deepEqual(changedSlices(a, buildOfficeData({ overview, security: scanned })), ['security']);
});
