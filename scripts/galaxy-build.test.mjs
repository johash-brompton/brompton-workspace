import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildGalaxy, globToRegExp, isNoise, loadTours, resolveTours, splitFileId, validateSystems, validateTours } from './galaxy-build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const cite = { repo: 'r', path: 'a.ts', lines: '1', sha: 'abc' };
const MAP = () => ({
  systems: [
    { id: 'web', name: 'web', kind: 'repo', repo: 'r', graph: 'g', layout: [0, 0] },
    { id: 'api', name: 'API', kind: 'external', layout: [1, 1] },
  ],
  edges: [
    { from: 'web', to: 'api', label: 'calls', verified: true, flow: 'pull', fromDomain: 'web.shop', fromFile: 'src/shop/client.ts', cite },
  ],
  domains: [
    { id: 'web.shop', system: 'web', name: 'Shop', globs: ['src/shop/**'] },
    { id: 'web.page', system: 'web', name: 'Page', globs: ['pages/*.vue', 'src/shop/page.ts'] },
  ],
});

const node = (id, file, extra = {}) => ({ id, label: id, file_type: 'code', source_file: file, ...extra });
const GRAPH = () => ({
  built_at_commit: 'deadbeef',
  nodes: [
    node('client', 'src/shop/client.ts'),
    node('fetchItems', 'src/shop/client.ts', { label: 'fetchItems()', _callable: true, source_location: 'L20' }),
    node('init', 'src/shop/client.ts', { label: 'init()', _callable: true, source_location: 'L4' }),
    node('page', 'src/shop/page.ts'),
    node('home', 'pages/Home.vue'),
    node('loose', 'lib/loose.ts'),
    node('spec', 'src/shop/client.spec.ts'),
    node('cfg', 'package.json'),
    { id: 'idea', label: 'idea', file_type: 'concept', source_file: 'src/shop/client.ts' },
  ],
  links: [
    { source: 'page', target: 'fetchItems', relation: 'calls' },
    { source: 'page', target: 'client', relation: 'imports_from' },
    { source: 'home', target: 'page', relation: 'imports' },
    { source: 'client', target: 'fetchItems', relation: 'contains' },
    { source: 'spec', target: 'client', relation: 'imports' },
    { source: 'init', target: 'fetchItems', relation: 'calls' },
  ],
});

test('globToRegExp handles **, * and exact paths', () => {
  assert.ok(globToRegExp('src/shop/**').test('src/shop/a/b.ts'));
  assert.ok(globToRegExp('src/**/x.ts').test('src/x.ts'));
  assert.ok(globToRegExp('src/**/x.ts').test('src/a/b/x.ts'));
  assert.ok(globToRegExp('pages/*.vue').test('pages/Home.vue'));
  assert.ok(!globToRegExp('pages/*.vue').test('pages/a/Home.vue'));
  assert.ok(globToRegExp('pages/_.vue').test('pages/_.vue'));
  assert.ok(!globToRegExp('pages/_.vue').test('pages/_xvue'));
  assert.ok(globToRegExp('organisms/Subscription*/**').test('organisms/SubscriptionCard/index.ts'));
});

test('isNoise drops tests, mocks and tool config but keeps code', () => {
  for (const f of ['src/a.spec.ts', 'e2e/x.ts', 'tests/unit/a.ts', 'fn/test-integration/a.ts', 'x/mocks/n.ts', 'package.json', 'fn/tsconfig.build.json', 'jest.config.js', '.prettierrc.js', 'jest.setup.js', 'playwright.config.ts', 'lighthouserc.js', 'Gruntfile.js', 'grunt/run.js']) {
    assert.ok(isNoise(f), f);
  }
  for (const f of ['src/a.ts', 'storefronts.config.ts', 'middleware.config.js', 'pages/Testimonials.vue', 'modules/algolia/main.tf']) {
    assert.ok(!isNoise(f), f);
  }
});

test('validateSystems accepts a well-formed map', () => {
  assert.deepEqual(validateSystems(MAP()), []);
});

test('validateSystems names each broken reference', () => {
  const map = MAP();
  map.edges.push({ from: 'web', to: 'nowhere', label: 'x', verified: true, cite });
  map.edges.push({ from: 'api', to: 'web', label: 'x', verified: 'yes', toDomain: 'web.missing', cite: { repo: 'r' } });
  map.domains.push({ id: 'api.bad', system: 'api', name: 'Bad', globs: ['x'] });
  const errors = validateSystems(map).join('\n');
  assert.match(errors, /Edge 2 \(web → nowhere\): unknown "to" system/);
  assert.match(errors, /Edge 3 .*toDomain "web.missing" is not a domain of "web"/);
  assert.match(errors, /Edge 3 .*"verified" must be true or false/);
  assert.match(errors, /Edge 3 .*cite needs repo, path, lines and sha/);
  assert.match(errors, /Domain "api.bad" belongs to "api", which is not a repo/);
});

test('validateSystems requires a flow, keeps unknown for unverified edges and navigate for clients', () => {
  const map = MAP();
  map.systems.push({ id: 'visitor', name: 'Visitor', kind: 'client', layout: [2, 2] });
  map.edges.push({ from: 'web', to: 'api', label: 'a', verified: true, cite });
  map.edges.push({ from: 'web', to: 'api', label: 'b', verified: true, flow: 'unknown', cite });
  map.edges.push({ from: 'web', to: 'api', label: 'c', verified: true, flow: 'navigate', cite });
  map.edges.push({ from: 'web', to: 'api', label: 'd', verified: false, flow: 'unknown', cite });
  map.edges.push({ from: 'visitor', to: 'web', label: 'e', verified: true, flow: 'navigate', cite });
  const errors = validateSystems(map);
  const all = errors.join('\n');
  assert.match(all, /Edge 2 .*"flow" must be one of pull, push, both, navigate, unknown/);
  assert.match(all, /Edge 3 .*a verified edge needs a known flow/);
  assert.match(all, /Edge 4 .*only a client system can navigate; "web" is not one/);
  assert.equal(errors.length, 3);
});

test('buildGalaxy assigns files to the first matching domain and the rest to Other', () => {
  const g = buildGalaxy(MAP(), { g: GRAPH() });
  const files = (id) => g.domains.find((d) => d.id === id)?.files;
  // src/shop/page.ts matches web.shop first, even though web.page names it too.
  assert.deepEqual(files('web.shop'), ['web:src/shop/client.ts', 'web:src/shop/page.ts']);
  assert.deepEqual(files('web.page'), ['web:pages/Home.vue']);
  assert.deepEqual(files('web.other'), ['web:lib/loose.ts']);
  assert.equal(g.domains.find((d) => d.id === 'web.other').generated, true);
  assert.equal(g.files['web:src/shop/client.spec.ts'], undefined);
  assert.equal(g.files['web:package.json'], undefined);
  assert.equal(g.graphs.web.builtAtCommit, 'deadbeef');
});

test('buildGalaxy lists functions by line and weights cross-file links', () => {
  const g = buildGalaxy(MAP(), { g: GRAPH() });
  assert.deepEqual(g.files['web:src/shop/client.ts'].functions, [
    { name: 'init()', line: 4 },
    { name: 'fetchItems()', line: 20 },
  ]);
  const links = Object.fromEntries(g.fileLinks.map((l) => [`${l.from} > ${l.to}`, l.weight]));
  assert.deepEqual(links, {
    'web:src/shop/page.ts > web:src/shop/client.ts': 2,
    'web:pages/Home.vue > web:src/shop/page.ts': 1,
  });
});

test('buildGalaxy resolves fromFile and warns about dead globs and missing files', () => {
  const map = MAP();
  map.domains[1].globs.push('nothing/**');
  map.edges.push({ from: 'web', to: 'api', label: 'y', verified: false, fromFile: 'gone.ts', cite });
  const g = buildGalaxy(map, { g: GRAPH() });
  assert.equal(g.edges[0].fromFile, 'web:src/shop/client.ts');
  assert.equal(g.edges[1].fromFile, undefined);
  assert.ok(g.warnings.some((w) => w.includes('Glob "nothing/**" in domain "web.page" matches no files')));
  assert.ok(g.warnings.some((w) => w.includes('fromFile "gone.ts" is not in the graph')));
  // src/shop/page.ts is claimed by web.shop first, so that web.page glob matched nothing either.
  assert.ok(g.warnings.some((w) => w.includes('Glob "src/shop/page.ts"')));
});

test('buildGalaxy survives a missing graph', () => {
  const g = buildGalaxy(MAP(), { g: null });
  assert.equal(g.graphs.web.builtAtCommit, null);
  assert.deepEqual(g.domains.find((d) => d.id === 'web.shop').files, []);
  assert.ok(g.warnings.some((w) => w.includes('No Graphify graph for "g"')));
});

test('the checked-in .wiki/systems.json is valid', () => {
  const map = JSON.parse(fs.readFileSync(path.join(ROOT, '.wiki', 'systems.json'), 'utf8'));
  assert.deepEqual(validateSystems(map), []);
});

// ---- tours ----

const TOUR = () => ({
  id: 'shop',
  title: 'Shop',
  summary: 'A visitor shops.',
  stops: [
    { node: 'web', title: 'Start', caption: 'The site loads.', cite },
    { node: 'web.shop', title: 'Domain', caption: 'The shop domain.', cite },
    { node: 'web:src/shop/client.ts', edge: { from: 'web', to: 'api' }, title: 'Call', caption: 'The client calls the API.', cite },
  ],
});

test('splitFileId splits on the first colon only', () => {
  assert.deepEqual(splitFileId('vsf:a/b:c.ts'), { system: 'vsf', path: 'a/b:c.ts' });
  assert.equal(splitFileId('vsf.storefinder'), null);
});

test('validateTours accepts systems, domains, file ids and recorded edges', () => {
  assert.deepEqual(validateTours([TOUR()], MAP()), []);
});

test('validateTours names unknown nodes, unknown edges, missing cites and text', () => {
  const t = TOUR();
  t.stops.push({ node: 'nowhere', title: 'x', caption: 'x', cite });
  t.stops.push({ node: 'api:some/file.ts', title: 'x', caption: 'x', cite });
  t.stops.push({ node: 'web', edge: { from: 'api', to: 'web' }, title: 'x', caption: 'x', cite });
  t.stops.push({ node: 'web', edge: { from: 'web' }, title: 'x', caption: 'x', cite });
  t.stops.push({ node: 'web', title: 'x', caption: '', cite: { repo: 'r', path: 'a.ts' } });
  const dupe = { ...TOUR(), summary: '' };
  const errors = validateTours([t, dupe, { id: 'empty', title: 'E', summary: 'E', stops: [] }], MAP()).join('\n');
  assert.match(errors, /stop 4: unknown node "nowhere"/);
  assert.match(errors, /stop 5: file node "api:some\/file.ts" does not start with a repo system id/);
  assert.match(errors, /stop 6: unknown edge api → web/);
  assert.match(errors, /stop 7: edge needs from and to/);
  assert.match(errors, /stop 8: missing caption/);
  assert.match(errors, /stop 8: cite needs repo, path, lines and sha/);
  assert.match(errors, /Tour "shop": the id is used by another tour/);
  assert.match(errors, /Tour "shop": missing summary/);
  assert.match(errors, /Tour "empty": has no stops/);
});

test('resolveTours keeps stops and warns with a fallback when a file is not in the graph', () => {
  const g = buildGalaxy(MAP(), { g: GRAPH() });
  const t = TOUR();
  t.stops.push({ node: 'web:src/shop/gone.ts', title: 'Gone', caption: 'x', cite });
  t.stops.push({ node: 'web:nowhere/gone.ts', title: 'Lost', caption: 'x', cite });
  const [out] = resolveTours([t], g, MAP());
  assert.equal(out.stops.length, 5);
  assert.deepEqual(out.stops[2].edge, { from: 'web', to: 'api' });
  assert.equal(out.stops[2].fallback, undefined);
  assert.equal(out.stops[3].fallback, 'web.shop');
  assert.equal(out.stops[4].fallback, 'web');
  assert.ok(g.warnings.some((w) => w.includes('web:src/shop/gone.ts, which is not in the graph; it will show web.shop')));
});

test('the checked-in .wiki/tours are valid against systems.json', () => {
  const map = JSON.parse(fs.readFileSync(path.join(ROOT, '.wiki', 'systems.json'), 'utf8'));
  const { tours, errors } = loadTours(path.join(ROOT, '.wiki', 'tours'));
  assert.deepEqual(errors, []);
  assert.deepEqual(validateTours(tours, map), []);
  assert.deepEqual(tours.map((t) => t.id).sort(), ['book-a-test-ride', 'checkout-hand-off', 'find-a-store']);
  for (const t of tours) {
    for (const s of t.stops) {
      // Captions are 2–4 sentences of plain English.
      const sentences = s.caption.split(/(?<=[.!?])\s+(?=[A-Z'])/).length;
      assert.ok(sentences >= 2 && sentences <= 4, `${t.id} / ${s.title}: ${sentences} sentences`);
    }
  }
});
