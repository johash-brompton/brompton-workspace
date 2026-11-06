import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  actionTableRecords,
  domainForPath,
  footprintToken,
  galaxyIndex,
  leaveUnchangedTokens,
  listOverlayTickets,
  loadTicketOverlay,
  matchFootprint,
  parseTicketFootprint,
  resolveRepo,
} from './galaxy-ticket.mjs';
import { checkRequest } from './request-guard.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(here, 'fixtures', 'galaxy-ticket');
const WORK = path.join(FIXTURES, 'work');
const GALAXY_PATH = path.join(FIXTURES, 'galaxy.json');
const galaxy = JSON.parse(fs.readFileSync(GALAXY_PATH, 'utf8'));

function fixture(id) {
  const dir = path.join(WORK, id);
  return {
    ticketId: id,
    manifest: JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')),
    spec: fs.readFileSync(path.join(dir, 'agent-tech-spec.md'), 'utf8'),
  };
}
const paths = (list) => list.map((e) => `${e.repo ?? '?'}/${e.path}`);
const byPath = (list, p) => list.find((e) => e.path === p);

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

test('footprintToken keeps files, folders and globs and drops symbols, line refs and prose', () => {
  assert.equal(footprintToken('composables/useRandem/index.ts:46-68'), 'composables/useRandem/index.ts');
  assert.equal(footprintToken('./nuxt.config.js'), 'nuxt.config.js');
  assert.equal(footprintToken('StoreFinderMap.vue'), 'StoreFinderMap.vue');
  assert.equal(footprintToken('composables/useGTM/'), 'composables/useGTM/');
  assert.equal(footprintToken('composables/useStoreFinder/**'), 'composables/useStoreFinder/**');
  assert.equal(footprintToken('lang/*.js'), 'lang/*.js');
  for (const junk of ['getFilteredStores', ':59-114', 'export const x', '{ name: "x" }', '*', '<repo>/x.ts']) {
    assert.equal(footprintToken(junk), null, junk);
  }
});

test('parseTicketFootprint reads the Modify and Create tables of section 4 only, with the manifest repo', () => {
  const fp = parseTicketFootprint(fixture('BS-9001'));
  assert.equal(fp.ticketId, 'BS-9001');
  assert.equal(fp.title, 'Test ride stores: participating stores helper');
  assert.equal(fp.workflowStage, 'READY_TO_IMPLEMENT');
  assert.deepEqual(paths(fp.modify), [
    'brompton-vsf/composables/useStoreFinder/helpers/index.ts',
    'brompton-vsf/lang/de.js',
    'brompton-vsf/lang/fr.js',
    'brompton-vsf/tests/unit/composables/useStoreFinder/helpers.spec.ts',
  ]);
  // The Follows column, the "None after review" row and paths in other sections are not files to create.
  assert.deepEqual(paths(fp.create), [
    'brompton-vsf/composables/useStoreFinder/helpers/nearestStoreOrder.ts',
    'brompton-vsf/composables/useTestRideLocation/index.ts',
    'brompton-vsf/tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts',
  ]);
  assert.deepEqual(fp.warnings, []);
});

test('leave-unchanged takes the first paragraph under its heading, keeping folders, globs and short names', () => {
  const { spec } = fixture('BS-9001');
  assert.deepEqual(leaveUnchangedTokens(spec), [
    'composables/useStoreFinder/index.ts',
    'nuxt.config.js',
    'StoreFinderMap.vue',
    'index.ts',
    'composables/useGTM/',
    'composables/useRandem/**',
    'pages/Missing/Missing.vue',
  ]);
  // "Do not create pages/TestRide/TestRide.vue" is a later paragraph, so it is not a file to keep.
  assert.ok(!leaveUnchangedTokens(spec).includes('pages/TestRide/TestRide.vue'));
  // The inline form used by most specs.
  const inline = '## 4. Exact Files\n\n| File | Change |\n| :--- | :--- |\n| `a/b.ts` | x |\n\nLeave these files unchanged: `pages/StoreFinder/StoreFinder.vue`, `lang/*.js`, and `getFilteredStores`.\n\n## 5. Next';
  assert.deepEqual(leaveUnchangedTokens(inline), ['pages/StoreFinder/StoreFinder.vue', 'lang/*.js']);
});

test('an Action-column table with repo-prefixed paths is read when there are no Modify/Create headings', () => {
  const { spec } = fixture('BS-9002');
  assert.deepEqual(actionTableRecords(spec), [
    { path: 'brompton-cornerstone/assets/js/theme/checkout.js', change: 'modify' },
    { path: 'brompton-cornerstone/assets/js/test-unit/theme/checkout.spec.js', change: 'create' },
    { path: 'brompton-cornerstone/lang/de.json', change: 'modify' },
  ]);
  const fp = parseTicketFootprint(fixture('BS-9002'));
  assert.deepEqual(paths(fp.modify), ['brompton-cornerstone/assets/js/theme/checkout.js', 'brompton-cornerstone/lang/de.json']);
  assert.deepEqual(paths(fp.create), ['brompton-cornerstone/assets/js/test-unit/theme/checkout.spec.js']);
});

test('the repo comes from the path prefix or a single target repo, and is left unresolved otherwise', () => {
  assert.deepEqual(resolveRepo('brompton-integrations/indexing/template.yaml', ['brompton-vsf']), { repo: 'brompton-integrations', path: 'indexing/template.yaml' });
  assert.deepEqual(resolveRepo('nuxt.config.js', ['brompton-vsf']), { repo: 'brompton-vsf', path: 'nuxt.config.js' });
  const two = resolveRepo('nuxt.config.js', ['brompton-vsf', 'brompton-integrations']);
  assert.equal(two.repo, null);
  assert.deepEqual(two.candidates, ['brompton-vsf', 'brompton-integrations']);
  assert.match(two.reason, /more than one repository/);
  assert.match(resolveRepo('x/y.ts', []).reason, /no target repository/);

  const fp = parseTicketFootprint(fixture('BS-9003'));
  assert.deepEqual(paths(fp.modify), ['brompton-integrations/indexing/template.yaml', '?/nuxt.config.js', '?/docs/unknown.md']);
  assert.deepEqual(fp.create, []);
  assert.deepEqual(paths(fp.leaveUnchanged), ['brompton-integrations/indexing/functions/product-update/src/handler.ts']);
});

test('a spec with a BOM still parses, and a spec without section 4 says so', () => {
  const { manifest, spec } = fixture('BS-9001');
  assert.equal(parseTicketFootprint({ ticketId: 'BS-9001', manifest, spec: `﻿${spec}` }).modify.length, 4);
  const empty = parseTicketFootprint({ ticketId: 'BS-1', manifest, spec: '## 1. Summary\n\nNothing.' });
  assert.deepEqual([empty.modify, empty.create, empty.leaveUnchanged], [[], [], []]);
  assert.match(empty.warnings[0], /no section 4/);
});

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

test('domainForPath picks the first curated domain whose glob claims the path, else Other', () => {
  const gi = galaxyIndex(galaxy);
  assert.deepEqual(domainForPath(gi, 'vsf', 'composables/useStoreFinder/helpers/new.ts'), { domain: 'vsf.storefinder', via: 'glob' });
  assert.deepEqual(domainForPath(gi, 'vsf', 'pages/New/New.vue'), { domain: 'vsf.other', via: 'other' });
  assert.equal(domainForPath(gi, 'cornerstone', 'lang/de.json'), null);
});

test('matchFootprint maps existing files to ids, new files to their domain, and lists the rest as unmatched', () => {
  const m = matchFootprint(parseTicketFootprint(fixture('BS-9001')), galaxy);

  const helpers = byPath(m.modify, 'composables/useStoreFinder/helpers/index.ts');
  assert.equal(helpers.match, 'file');
  assert.deepEqual(helpers.fileIds, ['vsf:composables/useStoreFinder/helpers/index.ts']);
  assert.deepEqual(helpers.domains, ['vsf.storefinder']);
  assert.equal(helpers.system, 'vsf');

  const spec = byPath(m.modify, 'tests/unit/composables/useStoreFinder/helpers.spec.ts');
  assert.equal(spec.match, 'unmatched');
  assert.match(spec.reason, /Tests, mocks and config/);

  const ghost = byPath(m.create, 'composables/useStoreFinder/helpers/nearestStoreOrder.ts');
  assert.equal(ghost.match, 'domain');
  assert.equal(ghost.ghost, true);
  assert.deepEqual(ghost.fileIds, []);
  assert.deepEqual(ghost.domains, ['vsf.storefinder']);

  const other = byPath(m.create, 'composables/useTestRideLocation/index.ts');
  assert.equal(other.match, 'other');
  assert.deepEqual(other.domains, ['vsf.other']);
  assert.match(other.note, /Other/);

  // Short names, folders and globs in the leave-unchanged list.
  assert.deepEqual(byPath(m.leaveUnchanged, 'StoreFinderMap.vue').fileIds, ['vsf:components/brompton/molecules/StoreFinderMap/StoreFinderMap.vue']);
  assert.deepEqual(byPath(m.leaveUnchanged, 'composables/useGTM/').fileIds, ['vsf:composables/useGTM/index.ts']);
  assert.deepEqual(byPath(m.leaveUnchanged, 'composables/useRandem/**').fileIds.sort(), ['vsf:composables/useRandem/index.ts', 'vsf:composables/useRandem/types/index.ts']);
  const ambiguous = byPath(m.leaveUnchanged, 'index.ts');
  assert.equal(ambiguous.match, 'unmatched');
  assert.match(ambiguous.reason, /matches 5 files/);
  assert.equal(ambiguous.candidates.length, 5);

  // Nothing is dropped: every parsed entry is placed or listed as unmatched.
  const fp = parseTicketFootprint(fixture('BS-9001'));
  for (const kind of ['modify', 'create', 'leaveUnchanged']) assert.equal(m[kind].length, fp[kind].length, kind);
  assert.deepEqual(m.unmatched.map((e) => `${e.kind}:${e.path}`), [
    'modify:tests/unit/composables/useStoreFinder/helpers.spec.ts',
    'create:tests/unit/composables/useStoreFinder/nearestStoreOrder.spec.ts',
    'leaveUnchanged:index.ts',
  ]);
  assert.deepEqual(m.lit.systems, ['vsf']);
  assert.deepEqual(m.lit.domains.sort(), ['vsf.other', 'vsf.shell', 'vsf.storefinder']);
  assert.ok(m.lit.files.includes('vsf:lang/de.js'));
});

test('an unresolved repo is settled only when exactly one candidate repo holds the exact file', () => {
  const m = matchFootprint(parseTicketFootprint(fixture('BS-9003')), galaxy);
  const nuxt = byPath(m.modify, 'nuxt.config.js');
  assert.equal(nuxt.repo, 'brompton-vsf');
  assert.deepEqual(nuxt.fileIds, ['vsf:nuxt.config.js']);
  assert.match(nuxt.note, /only brompton-vsf has this file/);
  const docs = byPath(m.modify, 'docs/unknown.md');
  assert.equal(docs.repo, null);
  assert.equal(docs.match, 'unmatched');
  assert.match(docs.reason, /more than one repository/);
  assert.equal(byPath(m.modify, 'indexing/template.yaml').match, 'domain');
  assert.deepEqual(m.lit.systems.sort(), ['integrations', 'vsf']);
});

test('a repo with no curated domain for the path, or a repo outside the map, is unmatched', () => {
  const m = matchFootprint(parseTicketFootprint(fixture('BS-9002')), galaxy);
  assert.equal(byPath(m.modify, 'assets/js/theme/checkout.js').match, 'file');
  assert.match(byPath(m.modify, 'lang/de.json').reason, /Not in the cornerstone graph/);
  const outside = matchFootprint({ modify: [{ repo: 'brompton-mobile', path: 'a.ts' }], create: [], leaveUnchanged: [] }, galaxy);
  assert.match(outside.unmatched[0].reason, /not a repository in the galaxy map/);
});

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

test('listOverlayTickets lists only tickets with a tech spec, newest id first', async () => {
  const tickets = await listOverlayTickets(WORK);
  assert.deepEqual(tickets.map((t) => t.ticketId), ['BS-9003', 'BS-9002', 'BS-9001']);
  assert.deepEqual(tickets[1], { ticketId: 'BS-9002', title: 'Checkout country resolver', workflowStage: 'REFINING', targetRepositories: ['brompton-cornerstone'] });
  assert.deepEqual(await listOverlayTickets(path.join(FIXTURES, 'missing')), []);
});

test('GET /api/galaxy/ticket/:id returns the matched overlay, or a clear 400/404', async () => {
  const ok = await loadTicketOverlay({ workDir: WORK, galaxyPath: GALAXY_PATH, ticketId: 'bs-9001' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.ticketId, 'BS-9001');
  assert.equal(ok.body.modify[0].fileIds[0], 'vsf:composables/useStoreFinder/helpers/index.ts');
  assert.ok(Array.isArray(ok.body.unmatched));

  const bad = await loadTicketOverlay({ workDir: WORK, galaxyPath: GALAXY_PATH, ticketId: '../BS-9001' });
  assert.equal(bad.status, 400);
  const noSpec = await loadTicketOverlay({ workDir: WORK, galaxyPath: GALAXY_PATH, ticketId: 'BS-9004' });
  assert.equal(noSpec.status, 404);
  assert.match(noSpec.body.error, /no agent-tech-spec\.md/);
  const noMap = await loadTicketOverlay({ workDir: WORK, galaxyPath: path.join(FIXTURES, 'missing.json'), ticketId: 'BS-9001' });
  assert.equal(noMap.status, 404);
  assert.match(noMap.body.error, /npm run galaxy/);
});

test('the ticket routes are GETs behind the loopback guard and are wired in server.mjs', () => {
  const base = { method: 'GET', port: 4545, token: 'secret' };
  for (const pathname of ['/api/galaxy/tickets', '/api/galaxy/ticket/BS-3799']) {
    assert.equal(checkRequest({ ...base, pathname, headers: { host: '127.0.0.1:4545' } }).ok, true);
    assert.equal(checkRequest({ ...base, pathname, headers: { host: 'evil.example:4545' } }).ok, false);
  }
  const server = fs.readFileSync(path.join(here, 'server.mjs'), 'utf8');
  assert.match(server, /pathname === '\/api\/galaxy\/tickets'[\s\S]{0,120}listOverlayTickets\(SCRATCH_WORK_DIR\)/);
  assert.match(server, /\\\/api\\\/galaxy\\\/ticket\\\/[\s\S]{0,300}loadTicketOverlay\(\{ workDir: SCRATCH_WORK_DIR, galaxyPath: GALAXY_PATH/);
});
