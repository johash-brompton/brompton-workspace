import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  loadSecurityOverview,
  readFindingTickets,
  readLatestRun,
  slimFinding,
  versionSummary,
} from './security-baseline.mjs';
import { securityAlerts } from './public/security-view.js';

function write(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data, null, 2));
}

const dep = {
  id: 'SB-0302f3c5613f', tier: 'P0', severity: 'CRITICAL', category: 'dependency', title: 'form-data: Unsafe random',
  package: 'form-data', version: '4.0.0', fixed: ['4.0.4'], ids: ['CVE-2025-7783'], path: 'package-lock.json', line: null,
  exploited: false, verification: { level: 'corroborated' }, notes: ['n'], instances: [{ x: 1 }], status: null,
};
const secret = {
  id: 'SB-aaaaaaaaaaaa', tier: 'P1', severity: 'HIGH', category: 'secret', title: 'AWS access key',
  path: 'config/keys.js', line: 4, notes: ['AKIAEXAMPLESECRETVALUE'], instances: [{ match: 'AKIAEXAMPLESECRETVALUE' }],
  package: 'leak', ids: ['x'], verification: { level: 'confirmed' },
};
const p2 = { ...dep, id: 'SB-bbbbbbbbbbbb', tier: 'P2' };
const fixedP1 = { ...dep, id: 'SB-cccccccccccc', tier: 'P1', status: 'fixed' };

function makeRepo(root, name, { report, latest } = {}) {
  const repo = path.join(root, name);
  fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
  if (report) {
    write(path.join(repo, '.sec-baseline', 'latest.json'), latest || {
      run: '20261108T100000Z', path: 'runs/20261108T100000Z', report: 'runs/20261108T100000Z/report.md',
      remediation: 'runs/20261108T100000Z/remediation.md', generated_at: '2026-11-08T10:00:00Z',
    });
    write(path.join(repo, '.sec-baseline', 'runs', '20261108T100000Z', 'report.json'), report);
  }
  return repo;
}

const REPORT = {
  meta: { scanners: ['trivy', 'live'], core: 'py' },
  summary: { tiers: { P0: 1, P1: 1, P2: 1, P3: 0 } },
  coverage: [
    { scanner: 'trivy', state: 'ran', backend: 'native', detail: 'exit 0' },
    { scanner: 'dependency-check', state: 'unavailable', detail: 'needs Docker or Java 11+' },
  ],
  findings: [dep, secret, p2, fixedP1],
};

test('a secret finding never carries its value: only title, file, and line', () => {
  const s = slimFinding(secret);
  assert.equal(JSON.stringify(s).includes('AKIA'), false);
  assert.deepEqual(Object.keys(s).sort(), ['category', 'id', 'level', 'line', 'path', 'severity', 'status', 'tier', 'title']);
  assert.equal('notes' in slimFinding(dep) || 'instances' in slimFinding(dep), false);
});

test('the latest run lists open P0/P1 only, and keeps coverage gaps with their reason', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-view-'));
  const repo = makeRepo(root, 'brompton-vsf', { report: REPORT });
  const run = readLatestRun(repo);
  assert.equal(run.scanned, true);
  assert.deepEqual(run.findings.map((f) => f.id), ['SB-0302f3c5613f', 'SB-aaaaaaaaaaaa']);
  assert.equal(run.coverage.find((c) => c.scanner === 'trivy').detail, null);
  assert.equal(run.coverage.find((c) => c.scanner === 'dependency-check').detail, 'needs Docker or Java 11+');
  assert.equal(run.reportPath, '.sec-baseline/runs/20261108T100000Z/report.md');
});

test('latest.json cannot point the reader outside .sec-baseline/', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-view-'));
  const repo = makeRepo(root, 'brompton-vsf', { report: REPORT, latest: { run: 'x', path: '../../outside' } });
  write(path.join(root, 'outside', 'report.json'), REPORT);
  const run = readLatestRun(repo);
  assert.equal(run.error, 'report.json could not be read');
  assert.equal(run.findings, undefined);
});

test('a repo with no scan reports scanned: false', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-view-'));
  assert.deepEqual(readLatestRun(makeRepo(root, 'brompton-vsf')), { scanned: false });
});

test('SEC tickets link findings by repo and ID, because one ID can appear in two repos', () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-work-'));
  write(path.join(work, 'SEC-1', 'sec-baseline-findings.json'), { repo: 'brompton-cornerstone', findingIds: ['SB-0302f3c5613f'] });
  write(path.join(work, 'SEC-1', 'manifest.json'), { ticketId: 'SEC-1', workflowStage: 'REFINING', title: 'Upgrade form-data' });
  write(path.join(work, 'BS-1', 'sec-baseline-findings.json'), { repo: 'brompton-vsf', findingIds: ['SB-x'] });
  const map = readFindingTickets(work);
  assert.deepEqual(Object.keys(map), ['brompton-cornerstone:SB-0302f3c5613f']);
  assert.equal(map['brompton-cornerstone:SB-0302f3c5613f'].stage, 'REFINING');
});

test('the overview joins tickets, the scan index, and whether dev moved on', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sec-ws-'));
  const workspaceRoot = path.join(root, 'ws');
  const work = path.join(workspaceRoot, '.scratch', 'work');
  makeRepo(workspaceRoot, 'brompton-vsf', { report: REPORT });
  makeRepo(workspaceRoot, 'brompton-cornerstone', { report: REPORT });
  makeRepo(workspaceRoot, 'brompton-integrations');
  write(path.join(work, '_security', 'brompton-vsf.json'), {
    run: '20261108T100000Z', secBaselineTag: 'v0.1.0', scanned: { branch: 'dev', head: 'aaaa1111bbbb' }, units: [{ key: 'dep:form-data', findingIds: ['SB-0302f3c5613f'] }],
    batches: [{ key: 'batch:yarn.lock:nuxt', unitKeys: ['dep:form-data'] }],
  });
  write(path.join(work, 'SEC-2', 'sec-baseline-findings.json'), { repo: 'brompton-vsf', findingIds: ['SB-0302f3c5613f'] });
  write(path.join(work, 'SEC-2', 'manifest.json'), { workflowStage: 'IN_REVIEW' });
  const out = await loadSecurityOverview({
    workspaceRoot,
    workDir: work,
    versionStatus: { verdict: 'current', latestTag: 'v0.1.0', changed: [], missingFiles: [], extraFiles: [] },
    originDev: async () => 'cccc2222dddd',
  });
  const [vsf, cs, integ] = out.repos;
  assert.equal(out.version.verdict, 'current');
  assert.equal(vsf.findings[0].ticket.ticketId, 'SEC-2');
  assert.equal(vsf.findings[0].unitKey, 'dep:form-data');
  assert.equal(vsf.units[0].ticket.ticketId, 'SEC-2');
  assert.equal(vsf.batches[0].key, 'batch:yarn.lock:nuxt');
  assert.equal(cs.findings[0].unitKey, null);
  assert.deepEqual(cs.batches, []);
  assert.equal(cs.findings[0].ticket, null);
  assert.equal(vsf.behindDev, true);
  assert.equal(vsf.secBaselineTag, 'v0.1.0');
  assert.equal(cs.scannedCommit, null);
  assert.equal(cs.behindDev, false);
  assert.equal(integ.present, true);
  assert.equal(integ.scanned, false);
  assert.deepEqual(integ.findings, []);

  const alerts = securityAlerts(out);
  assert.equal(alerts.version, null);
  assert.deepEqual(alerts.newP0, [{ repo: 'brompton-cornerstone', count: 1 }]);
});

test('the bell gets the scanner alert whenever it is not current, including unknown', () => {
  assert.equal(securityAlerts({ version: versionSummary(null), repos: [] }).version.verdict, 'unknown');
  const v = securityAlerts({ version: { verdict: 'outdated', updateCommand: 'npx x' }, repos: [] }).version;
  assert.equal(v.updateCommand, 'npx x');
  assert.deepEqual(securityAlerts({ error: 'boom' }), { version: null, newP0: [] });
});

test('the Security view DevOps chip: owned asks first, shared tells, an approved ticket turns it green', async () => {
  const { devopsUnitChip } = await import('./public/security-view.js');
  assert.equal(devopsUnitChip({ devops: null }), '');
  const owned = { devops: { level: 'owned', paths: ['terraform/dev/cloudfront/cloudfront.tf'], areas: ['Terraform'], provisional: true } };
  assert.match(devopsUnitChip(owned), /DevOps: ask first/);
  assert.match(devopsUnitChip(owned), /provisional map/);
  // Mutant: ignoring the ticket's approval would keep the chip red.
  assert.match(devopsUnitChip({ ...owned, ticket: { ticketId: 'SEC-4', devopsApprovedBy: 'DevOps lead' } }), /DevOps: approved/);
  assert.match(devopsUnitChip({ devops: { level: 'shared', paths: ['backinstock/functions/back-in-stock/package-lock.json'], areas: [] } }), /DevOps: shared/);
});
