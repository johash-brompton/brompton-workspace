import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  MAP_FILE,
  WORKSPACE,
  approvalCovers,
  checkPaths,
  devopsStatus,
  globToRegExp,
  isProvisional,
  loadOwnershipMap,
  locateProductPath,
  matchPath,
  repoAreas,
  validateDevopsBlock,
  devopsAction,
  secUnitPaths,
  secUnitDevops,
} from './devops-ownership.mjs';

const map = loadOwnershipMap();

test('globs: **/ is zero or more folders, * stays inside one segment', () => {
  assert.ok(globToRegExp('terraform/**').test('terraform/dev/cloudfront/cloudfront.tf'));
  assert.ok(globToRegExp('**/package-lock.json').test('package-lock.json'));
  assert.ok(globToRegExp('**/package-lock.json').test('backinstock/functions/back-in-stock/package-lock.json'));
  assert.ok(globToRegExp('*/template.yaml').test('backinstock/template.yaml'));
  // Mutant: * crossing folders would make a nested template.yaml shared.
  assert.equal(globToRegExp('*/template.yaml').test('backinstock/functions/x/template.yaml'), false);
  // Mutant: an unescaped dot would match "packageXlock.json".
  assert.equal(globToRegExp('**/package-lock.json').test('package-lockXjson'), false);
});

test('SEC-4 terraform is owned and SEC-1 lockfile is shared with the registry rule', () => {
  assert.equal(matchPath(map, 'brompton-integrations', 'terraform/dev/cloudfront/cloudfront.tf').level, 'owned');
  const lock = matchPath(map, 'brompton-integrations', 'backinstock/functions/back-in-stock/package-lock.json');
  assert.equal(lock.level, 'shared');
  assert.equal(lock.contentRule, 'registry-host');
  assert.equal(matchPath(map, 'brompton-integrations', 'backinstock/functions/back-in-stock/src/index.ts'), null);
});

test('first match wins: vsf test workflows are shared, the deploy workflow is owned', () => {
  assert.equal(matchPath(map, 'brompton-vsf', '.github/workflows/jest.yml').level, 'shared');
  assert.equal(matchPath(map, 'brompton-vsf', '.github/workflows/e2e-pr.yml').level, 'shared');
  // Mutant: "strongest level wins" would make jest.yml owned through .github/workflows/**.
  assert.equal(matchPath(map, 'brompton-vsf', '.github/workflows/deploy-vue-storefront-cloud.yml').level, 'owned');
  assert.equal(matchPath(map, 'brompton-cornerstone', '.github/workflows/pull_request_push_bigcommerce.yml').level, 'owned');
  assert.equal(matchPath(map, 'brompton-cornerstone', 'config.json'), null);
  assert.equal(matchPath(map, 'brompton-vsf', 'nuxt.config.js'), null);
});

test('checkPaths: handoff only when every planned path is owned', () => {
  const sec4 = checkPaths(map, 'brompton-integrations', ['terraform/dev/cloudfront/cloudfront.tf']);
  assert.equal(sec4.devops.owned, true);
  assert.equal(sec4.devops.handoff, true);
  const mixed = checkPaths(map, 'brompton-integrations', ['terraform/dev/core/main.tf', 'backinstock/functions/back-in-stock/src/a.ts']);
  // Mutant: handoff = anyOwned would hand a mixed change to DevOps.
  assert.equal(mixed.devops.handoff, false);
  const sec1 = checkPaths(map, 'brompton-integrations', ['backinstock/functions/back-in-stock/package-lock.json']);
  assert.equal(sec1.devops.owned, 'shared');
  assert.equal(sec1.devops.handoff, false);
  assert.equal(checkPaths(map, 'brompton-vsf', ['pages/index.vue']).devops, null);
  assert.deepEqual(checkPaths(map, 'brompton-vsf', ['nuxt.config.js']).contentRules.map((r) => r.contentRule), ['new-env-var']);
});

test('approval covers only a listed path on the same repo, with a named approver', () => {
  const manifest = {
    devops: { owned: true, paths: [{ repo: 'brompton-integrations', path: 'terraform/dev/cloudfront/cloudfront.tf' }], approvedBy: 'DevOps lead' },
  };
  assert.equal(approvalCovers(manifest, 'brompton-integrations', 'terraform/dev/cloudfront/cloudfront.tf'), true);
  // Mutant: approval by ticket alone would unlock any owned path.
  assert.equal(approvalCovers(manifest, 'brompton-integrations', 'terraform/prod/core/main.tf'), false);
  assert.equal(approvalCovers(manifest, 'brompton-vsf', 'terraform/dev/cloudfront/cloudfront.tf'), false);
  // Mutant: a blank approver counts as approval.
  assert.equal(approvalCovers({ devops: { ...manifest.devops, approvedBy: '  ' } }, 'brompton-integrations', 'terraform/dev/cloudfront/cloudfront.tf'), false);
});

test('devopsStatus drives the chip and the bell', () => {
  const base = { workflowStage: 'REFINING', devops: { owned: true, paths: [{ repo: 'r', path: 'p' }], askedOn: null, approvedBy: null } };
  assert.equal(devopsStatus(base), 'ask');
  assert.equal(devopsStatus({ ...base, devops: { ...base.devops, askedOn: '2026-11-09' } }), 'ask');
  assert.equal(devopsStatus({ ...base, devops: { ...base.devops, approvedBy: 'X' } }), 'approved');
  assert.equal(devopsStatus({ ...base, devops: { ...base.devops, owned: 'shared' } }), 'tell');
  assert.equal(devopsStatus({ ...base, devops: { ...base.devops, owned: 'shared', askedOn: '2026-11-09' } }), 'told');
  assert.equal(devopsStatus({ ...base, workflowStage: 'CLOSED' }), null);
  assert.equal(devopsStatus({ workflowStage: 'REFINING' }), null);
});

test('locateProductPath finds the repo segment and the installed scanner', () => {
  const where = locateProductPath('C:/Users/x/Brompton Engineering/brompton-integrations/terraform/dev/cloudfront/cloudfront.tf', { home: '' });
  assert.equal(where.repo, 'brompton-integrations');
  assert.equal(where.relPath, 'terraform/dev/cloudfront/cloudfront.tf');
  assert.equal(locateProductPath(path.join(WORKSPACE, 'scripts', 'x.mjs'), { home: '' }), null);
  const home = path.resolve('/tmp/fake-home');
  assert.equal(locateProductPath(path.join(home, '.claude', 'skills', 'sec-baseline', 'SKILL.md'), { home }).repo, 'sec-baseline');
});

test('the map is provisional until DevOps confirms it, and areas group its rules', () => {
  assert.equal(isProvisional({ confirmedBy: null, confirmedOn: null }), true);
  assert.equal(isProvisional({ confirmedBy: 'Name', confirmedOn: null }), true);
  assert.equal(isProvisional({ confirmedBy: 'Name', confirmedOn: '2026-11-10' }), false);
  const areas = repoAreas(map, 'brompton-integrations');
  assert.ok(areas.some((a) => a.level === 'owned' && a.globs.includes('terraform/**')));
});

test('devopsAction asks for sign-off once the handoff or spec exists, and steps aside otherwise', () => {
  const devops = { owned: true, handoff: true, paths: [{ repo: 'brompton-integrations', path: 'terraform/dev/cloudfront/cloudfront.tf', level: 'owned' }], askedOn: null, approvedBy: null };
  const sec4 = { ticketId: 'SEC-4', workflowStage: 'READY_FOR_TECH_SPEC', artifacts: { devopsHandoff: '.scratch/work/SEC-4/devops-handoff.md' }, devops };
  const action = devopsAction(sec4);
  assert.equal(action.label, 'Needs DevOps sign-off');
  assert.match(action.guidance, /terraform\/dev\/cloudfront\/cloudfront\.tf/);
  // Before triage wrote anything, the stage action (which writes devops-handoff.md) wins.
  assert.equal(devopsAction({ ...sec4, workflowStage: 'REFINING', artifacts: {} }), null);
  // Mutant: an approved ticket still blocked.
  assert.equal(devopsAction({ ...sec4, devops: { ...devops, approvedBy: 'DevOps lead' } }), null);
  assert.equal(devopsAction({ ...sec4, devops: { ...devops, owned: 'shared', paths: [{ ...devops.paths[0], level: 'shared' }] } }), null);
});

test('Security view units: dependency units check the lockfile, config units their file', () => {
  const dep = { key: 'dep:form-data:backinstock', assessment: { kind: 'dependency', facts: { lockfile: 'backinstock/functions/back-in-stock/package-lock.json', files: ['backinstock/functions/back-in-stock/src/a.ts'] } } };
  // Mutant: using facts.files (the callers) for a dependency would find no DevOps path.
  assert.deepEqual(secUnitPaths(dep), ['backinstock/functions/back-in-stock/package-lock.json']);
  assert.equal(secUnitDevops(map, 'brompton-integrations', dep).level, 'shared');
  const tf = { key: 'config:terraform/dev/cloudfront/cloudfront.tf', assessment: { kind: 'config', facts: { files: ['terraform/dev/cloudfront/cloudfront.tf'] } } };
  assert.equal(secUnitDevops(map, 'brompton-integrations', tf).level, 'owned');
  assert.deepEqual(secUnitPaths({ key: 'config:terraform/dev/core/main.tf' }), ['terraform/dev/core/main.tf']);
  assert.equal(secUnitDevops(map, 'brompton-vsf', { key: 'sast:xss:pages/index.vue', assessment: { kind: 'code', facts: { files: ['pages/index.vue'] } } }), null);
});

test('validateDevopsBlock enforces the manifest rules the schema cannot', () => {
  const ok = {
    owned: true,
    handoff: true,
    paths: [{ repo: 'brompton-integrations', path: 'terraform/dev/cloudfront/cloudfront.tf', rule: 'terraform/**', level: 'owned' }],
    reason: 'Sets viewer protocol to redirect-to-https on the dev distribution.',
    askedOn: null,
    approvedBy: null,
    approvedOn: null,
  };
  assert.deepEqual(validateDevopsBlock(ok), []);
  assert.deepEqual(validateDevopsBlock(undefined), []);
  // Each mutant below must be reported.
  assert.ok(validateDevopsBlock({ ...ok, owned: 'shared' }).some((e) => /handoff needs/.test(e)));
  assert.ok(validateDevopsBlock({ ...ok, owned: false }).some((e) => /owned must be/.test(e)));
  assert.ok(validateDevopsBlock({ ...ok, paths: [] }).some((e) => /at least one/.test(e)));
  assert.ok(validateDevopsBlock({ ...ok, approvedOn: '2026-11-10' }).some((e) => /approvedOn needs/.test(e)));
  assert.ok(validateDevopsBlock({ ...ok, askedOn: '9 Nov' }).some((e) => /askedOn must be/.test(e)));
  assert.ok(validateDevopsBlock({ ...ok, reason: '' }).some((e) => /reason/.test(e)));
  const { approvedBy, ...noApprover } = ok;
  assert.ok(validateDevopsBlock(noApprover).some((e) => /approvedBy is required/.test(e)));
  const mixed = { ...ok, paths: [...ok.paths, { repo: 'brompton-integrations', path: 'backinstock/template.yaml', rule: '*/template.yaml', level: 'shared' }] };
  assert.ok(validateDevopsBlock(mixed).some((e) => /handoff is true but a path is only shared/.test(e)));
  assert.deepEqual(validateDevopsBlock({ ...mixed, handoff: false }), []);
});

test('the manifest schema declares the devops block and the handoff artifact', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(WORKSPACE, '.scratch', 'work', '_templates', 'manifest.schema.json'), 'utf8'));
  assert.deepEqual(schema.properties.devops.required, ['owned', 'handoff', 'paths', 'reason', 'askedOn', 'approvedBy']);
  assert.deepEqual(schema.properties.devops.properties.paths.items.properties.level.enum, ['owned', 'shared']);
  assert.ok(schema.properties.artifacts.properties.devopsHandoff);
});

test('every rule is well formed and the wiki page lists the same globs', () => {
  const raw = fs.readFileSync(MAP_FILE, 'utf8');
  assert.equal(raw.charCodeAt(0) === 0xfeff, false, 'map must be BOM-free');
  const page = fs.readFileSync(path.join(WORKSPACE, map.wikiPage), 'utf8');
  for (const [repo, rules] of Object.entries(map.repos)) {
    for (const r of rules) {
      assert.ok(['owned', 'shared'].includes(r.level), `${repo} ${r.glob} level`);
      assert.ok(r.area, `${repo} ${r.glob} area`);
      if (r.contentRule) assert.ok(map.contentRules[r.contentRule], `${repo} ${r.glob} contentRule`);
      // The human page and the JSON must not drift apart.
      assert.ok(page.includes(`| ${repo} | \`${r.glob}\` | ${r.level} |`), `wiki page is missing ${repo} ${r.glob} ${r.level}`);
    }
  }
});
