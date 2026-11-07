import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FADE,
  FILE_LABEL_LIMIT,
  buildIndex,
  citeLine,
  citedFileId,
  edgeStaleReason,
  editorUrl,
  fileName,
  graphStaleReason,
  staleIds,
  staleReasons,
  crumbs,
  declutter,
  domainRadius,
  fileKind,
  groupFilesByKind,
  fileScale,
  layoutLabels,
  tint,
  domainReveal,
  edgeEndpoint,
  edgeTouches,
  fileOffsets,
  flowLanes,
  flowText,
  sparkT,
  flyDistance,
  focusedDomain,
  formatCite,
  labelCandidates,
  parentOf,
  relatedSet,
  searchNodes,
  systemReveal,
  fileOrbitRadius,
  ghostOffsets,
  overlayRelated,
  overlayState,
  overlaySummary,
} from './public/galaxy-model.js';

const RANDEM = 'vsf:composables/useRandem/index.ts';
const FINDER = 'vsf:composables/useStoreFinder/index.ts';
const PAGE = 'vsf:pages/StoreFinder/index.vue';
const GTM = 'vsf:composables/useGTM/index.ts';

function sample() {
  return {
    systems: [
      { id: 'vsf', name: 'brompton-vsf', kind: 'repo', repo: 'brompton-vsf', layout: [0, 0] },
      { id: 'randem', name: 'Randem Retail', kind: 'external', layout: [-520, -320] },
      { id: 'cornerstone', name: 'brompton-cornerstone', kind: 'repo', layout: [460, 240] },
    ],
    domains: [
      { id: 'vsf.storefinder', system: 'vsf', name: 'Store Finder', files: [RANDEM, FINDER, PAGE] },
      { id: 'vsf.shared', system: 'vsf', name: 'Shared', files: [GTM] },
      { id: 'cs.checkout', system: 'cornerstone', name: 'Checkout', files: [] },
    ],
    files: {
      [RANDEM]: { path: 'composables/useRandem/index.ts', system: 'vsf', domain: 'vsf.storefinder', functions: [{ name: 'useRandem()', line: 19 }] },
      [FINDER]: { path: 'composables/useStoreFinder/index.ts', system: 'vsf', domain: 'vsf.storefinder', functions: [] },
      [PAGE]: { path: 'pages/StoreFinder/index.vue', system: 'vsf', domain: 'vsf.storefinder', functions: [] },
      [GTM]: { path: 'composables/useGTM/index.ts', system: 'vsf', domain: 'vsf.shared', functions: [] },
    },
    edges: [
      { from: 'vsf', to: 'randem', verified: true, fromDomain: 'vsf.storefinder', fromFile: RANDEM, label: 'GET /distance/nearby' },
      { from: 'cornerstone', to: 'vsf', verified: false, fromDomain: 'cs.checkout', toDomain: 'vsf.shared', label: 'x' },
    ],
    fileLinks: [
      { from: FINDER, to: RANDEM, weight: 2 },
      { from: PAGE, to: FINDER, weight: 1 },
      { from: PAGE, to: GTM, weight: 1 },
    ],
  };
}

test('index names files by basename and records imports and callers from fileLinks', () => {
  const m = buildIndex(sample());
  assert.equal(m.idx.get(RANDEM).name, 'useRandem/index.ts');
  assert.equal(m.idx.get(PAGE).name, 'StoreFinder/index.vue');
  assert.equal(fileName('scripts/build.mjs'), 'build.mjs');
  assert.equal(fileName('index.js'), 'index.js');
  assert.equal(m.idx.get(RANDEM).level, 'file');
  assert.deepEqual(m.imports.get(PAGE), [FINDER, GTM]);
  assert.deepEqual(m.callers.get(RANDEM), [FINDER]);
});

test('focus: only a selected domain or file focuses a domain, and Esc climbs one level', () => {
  const m = buildIndex(sample());
  assert.equal(focusedDomain(m, null), null);
  assert.equal(focusedDomain(m, 'vsf'), null);
  assert.equal(focusedDomain(m, 'vsf.storefinder'), 'vsf.storefinder');
  assert.equal(focusedDomain(m, RANDEM), 'vsf.storefinder');
  assert.equal(parentOf(m, RANDEM), 'vsf.storefinder');
  assert.equal(parentOf(m, 'vsf.storefinder'), 'vsf');
  assert.equal(parentOf(m, 'vsf'), null);
  assert.deepEqual(crumbs(m, RANDEM), ['vsf', 'vsf.storefinder', RANDEM]);
  assert.deepEqual(crumbs(m, 'missing'), []);
});

test('fade: domains appear as the camera nears a system, files as it nears a domain', () => {
  assert.equal(systemReveal(FADE.systemNear - 1), 1);
  assert.equal(systemReveal(FADE.systemFar + 1), 0);
  const mid = systemReveal((FADE.systemNear + FADE.systemFar) / 2);
  assert.ok(mid > 0.45 && mid < 0.55);
  assert.equal(domainReveal(FADE.domainNear), 1);
  assert.equal(domainReveal(FADE.domainFar), 0);
  assert.ok(systemReveal(600) > systemReveal(800));
});

test('edge endpoint sits on the star, then slides to the domain, then to the file', () => {
  const star = [0, 0, 0];
  const domain = { pos: [100, 0, 0], alpha: 0 };
  const file = { pos: [100, 0, 40], alpha: 0 };
  assert.deepEqual(edgeEndpoint(star, domain, file), [0, 0, 0]);
  assert.deepEqual(edgeEndpoint(star, { ...domain, alpha: 0.5 }, null), [50, 0, 0]);
  assert.deepEqual(edgeEndpoint(star, { ...domain, alpha: 1 }, file), [100, 0, 0]);
  assert.deepEqual(edgeEndpoint(star, { ...domain, alpha: 1 }, { ...file, alpha: 1 }), [100, 0, 40]);
  // A file that is not drawn (not in the focused domain) leaves the end on the domain.
  assert.deepEqual(edgeEndpoint(star, { ...domain, alpha: 1 }, null), [100, 0, 0]);
  assert.deepEqual(edgeEndpoint(star, { ...domain, alpha: 7 }, null), [100, 0, 0]);
});

test('sparks follow the data: a pull runs to → from, a push from → to, both runs two lanes', () => {
  assert.deepEqual(flowLanes('pull'), [-1]);
  assert.deepEqual(flowLanes('push'), [1]);
  assert.deepEqual(flowLanes('navigate'), [1]);
  assert.deepEqual(flowLanes('both'), [1, -1]);
  assert.deepEqual(flowLanes('unknown'), []);
  assert.deepEqual(flowLanes(undefined), []);
  // Lane +1 starts at from (0); lane -1 starts at to (1), and phases wrap.
  assert.equal(sparkT(0.25, 1), 0.25);
  assert.equal(sparkT(0.25, -1), 0.75);
  assert.equal(sparkT(1.25, 1), 0.25);
  assert.equal(sparkT(-0.25, 1), 0.75);
});

test('the panel arrow points the way the data moves, seen from each end', () => {
  assert.equal(flowText('pull', 'out').arrow, '←');
  assert.equal(flowText('pull', 'in').arrow, '→');
  assert.equal(flowText('push', 'out').arrow, '→');
  assert.equal(flowText('push', 'in').arrow, '←');
  assert.equal(flowText('both', 'out').arrow, '⇄');
  assert.equal(flowText('navigate', 'in').arrow, '←');
  assert.equal(flowText('unknown', 'out').arrow, '?');
  assert.match(flowText('pull', 'out').text, /data comes back here/);
});

test('edges and related nodes light up for the focused node at every level', () => {
  const m = buildIndex(sample());
  const [toRandem, fromCs] = m.galaxy.edges;
  assert.equal(edgeTouches(toRandem, null), true);
  assert.equal(edgeTouches(toRandem, RANDEM), true);
  assert.equal(edgeTouches(toRandem, 'vsf.storefinder'), true);
  assert.equal(edgeTouches(fromCs, 'vsf.storefinder'), false);
  const rel = relatedSet(m, RANDEM);
  for (const id of [RANDEM, 'vsf', 'randem', 'vsf.storefinder', FINDER]) assert.ok(rel.has(id), id);
  assert.equal(rel.has(GTM), false);
  assert.ok(relatedSet(m, 'vsf').has('vsf.shared'));
  assert.equal(relatedSet(m, null), null);
});

test('labels: only the focused level plus the hovered node', () => {
  const m = buildIndex(sample());
  assert.deepEqual([...labelCandidates(m, null, null)].sort(), ['cornerstone', 'randem', 'vsf']);
  assert.deepEqual([...labelCandidates(m, 'vsf', null)].sort(), ['vsf', 'vsf.shared', 'vsf.storefinder']);
  const domain = labelCandidates(m, 'vsf.storefinder', 'randem');
  assert.ok(domain.has(RANDEM) && domain.has(PAGE) && domain.has('randem'));
  assert.equal(domain.has('vsf'), false);
});

test('labels: a crowded domain labels only the selected file and its neighbours', () => {
  const g = sample();
  const many = Array.from({ length: FILE_LABEL_LIMIT + 5 }, (_, i) => `vsf:shared/f${i}.ts`);
  for (const id of many) g.files[id] = { path: id.slice(4), system: 'vsf', domain: 'vsf.shared', functions: [] };
  g.domains[1].files = [GTM, ...many];
  g.fileLinks.push({ from: many[0], to: GTM, weight: 1 });
  const m = buildIndex(g);
  assert.deepEqual([...labelCandidates(m, 'vsf.shared', null)], ['vsf.shared']);
  assert.deepEqual([...labelCandidates(m, GTM, null)].sort(), [GTM, many[0], 'vsf.shared'].sort());
});

test('declutter keeps the higher-priority label when two overlap', () => {
  const keep = declutter([
    { id: 'a', x: 100, y: 100, w: 60, h: 18, priority: 1 },
    { id: 'b', x: 110, y: 104, w: 60, h: 18, priority: 4 },
    { id: 'c', x: 400, y: 100, w: 60, h: 18, priority: 1 },
  ]);
  assert.deepEqual([...keep].sort(), ['b', 'c']);
});

test('file layout spreads every file on a shell and fly distance grows with the domain', () => {
  const pts = fileOffsets(212);
  assert.equal(pts.length, 212);
  const keys = new Set(pts.map((p) => p.map((v) => v.toFixed(2)).join()));
  assert.equal(keys.size, 212);
  assert.deepEqual(fileOffsets(0), []);
  const m = buildIndex(sample());
  assert.equal(flyDistance(m, null), 1350);
  assert.equal(flyDistance(m, 'vsf'), 380);
  assert.equal(flyDistance(m, 'randem'), 220);
  assert.equal(flyDistance(m, 'cs.checkout'), 170);
  assert.equal(flyDistance(m, RANDEM), 80);
});

test('search ranks an exact or stem match above path matches, and cites format as path:lines @ sha', () => {
  const m = buildIndex(sample());
  assert.equal(searchNodes(m, 'store finder')[0].id, 'vsf.storefinder');
  assert.equal(searchNodes(m, 'useRandem')[0].id, RANDEM);
  assert.deepEqual(searchNodes(m, '   '), []);
  assert.equal(
    formatCite({ repo: 'brompton-vsf', path: 'composables/useRandem/index.ts', lines: '9-17', sha: '81ca1423' }),
    'brompton-vsf composables/useRandem/index.ts:9-17 @ 81ca1423'
  );
  assert.equal(formatCite(null), '');
});

test('editorUrl builds vscode://file links into the workspace checkout, with an optional line', () => {
  assert.equal(
    editorUrl('C:\\Users\\dev\\Brompton Workspace', 'brompton-vsf', 'composables/useRandem/index.ts', 9),
    'vscode://file/C:/Users/dev/Brompton%20Workspace/brompton-vsf/composables/useRandem/index.ts:9'
  );
  assert.equal(editorUrl('/home/dev/ws/', 'brompton-cornerstone', 'assets/js/theme/checkout.js'), 'vscode://file/home/dev/ws/brompton-cornerstone/assets/js/theme/checkout.js');
  assert.equal(editorUrl('/ws', 'r', 'pages/[id]#x.vue'), 'vscode://file/ws/r/pages/%5Bid%5D%23x.vue');
  assert.equal(editorUrl(undefined, 'r', 'a.ts'), null);
  assert.equal(citeLine('9-17, 86, 101'), 9);
  assert.equal(citeLine('293'), 293);
  assert.equal(citeLine(''), null);
});

/** sample() with a stale cite on useRandem, a stale vsf graph and GTM changed since the graph. */
function staleSample() {
  const g = sample();
  g.systems[0].repo = 'brompton-vsf';
  g.edges[0].cite = { repo: 'brompton-vsf', path: 'composables/useRandem/index.ts', lines: '9-17', sha: '81ca1423' };
  g.edges[0].stale = true;
  g.edges[0].staleness = { status: 'stale', originDev: 'aaaabbbbcccc', commits: [{ sha: '11112222', subject: 'one' }, { sha: '33334444', subject: 'two' }] };
  g.graphs = { vsf: { graph: 'vsf', builtAtCommit: '0a068e281f00', stale: true, behind: 13, changedFiles: 1, originDev: { ref: 'origin/dev', sha: '81ca1423' } } };
  g.files[GTM].changedSinceGraph = true;
  return g;
}

test('stale reasons say what changed and name the next step', () => {
  const g = staleSample();
  const r = edgeStaleReason(g.edges[0]);
  assert.equal(r.text, 'useRandem/index.ts changed in 2 commits since 81ca1423 (origin/dev is aaaabbbb).');
  assert.match(r.next, /update its lines and sha in \.wiki\/systems\.json/);
  assert.equal(edgeStaleReason(g.edges[1]), null);
  const gr = graphStaleReason(g.graphs.vsf);
  assert.equal(gr.text, 'The vsf graph was built at 0a068e28, but origin/dev is 81ca1423 (13 commits apart, 1 file changed).');
  assert.equal(gr.next, 'Run npm run graph, then npm run galaxy.');
  assert.equal(graphStaleReason({ stale: false }), null);
});

test('stale nodes: the repo of a stale graph, domains and files hit by a stale cite or changed since the graph', () => {
  const m = buildIndex(staleSample());
  assert.equal(citedFileId(m, m.galaxy.edges[0]), RANDEM);
  assert.deepEqual(staleReasons(m, 'vsf').map((r) => r.kind), ['graph']);
  assert.deepEqual(staleReasons(m, RANDEM).map((r) => r.kind), ['edge']);
  assert.deepEqual(staleReasons(m, GTM).map((r) => r.kind), ['graph']);
  assert.match(staleReasons(m, 'vsf.shared')[0].text, /^1 file here changed between the graph's commit 0a068e28 and origin\/dev 81ca1423/);
  assert.deepEqual(staleReasons(m, 'vsf.storefinder').map((r) => r.kind), ['edge']);
  assert.deepEqual([...staleIds(m)].sort(), [GTM, RANDEM, 'vsf', 'vsf.shared', 'vsf.storefinder'].sort());
  // Nothing is stale when the data carries no staleness at all (an older galaxy.json).
  assert.equal(staleIds(buildIndex(sample())).size, 0);
});

// ---------------------------------------------------------------------------
// Ticket overlay (phase 5)
// ---------------------------------------------------------------------------


const overlayGalaxy = {
  systems: [{ id: 'vsf', name: 'brompton-vsf', kind: 'repo', repo: 'brompton-vsf' }, { id: 'cornerstone', name: 'cs', kind: 'repo' }],
  domains: [
    { id: 'vsf.storefinder', system: 'vsf', name: 'Store Finder', files: ['vsf:a.ts', 'vsf:b.ts'] },
    { id: 'vsf.shell', system: 'vsf', name: 'Shell', files: ['vsf:c.ts'] },
  ],
  files: {
    'vsf:a.ts': { path: 'a.ts', system: 'vsf', domain: 'vsf.storefinder' },
    'vsf:b.ts': { path: 'b.ts', system: 'vsf', domain: 'vsf.storefinder' },
    'vsf:c.ts': { path: 'c.ts', system: 'vsf', domain: 'vsf.shell' },
  },
  edges: [],
  fileLinks: [],
};
const overlay = {
  ticketId: 'BS-1',
  modify: [{ path: 'a.ts', system: 'vsf', fileIds: ['vsf:a.ts'], domains: ['vsf.storefinder'], match: 'file' }],
  create: [
    { path: 'new.ts', system: 'vsf', fileIds: [], domains: ['vsf.storefinder'], match: 'domain', ghost: true, note: 'New file' },
    { path: 'gone.ts', system: 'vsf', fileIds: [], domains: ['vsf.removed'], match: 'domain', ghost: true },
  ],
  leaveUnchanged: [
    { path: 'a.ts', system: 'vsf', fileIds: ['vsf:a.ts'], domains: ['vsf.storefinder'], match: 'file' },
    { path: 'c.ts', system: 'vsf', fileIds: ['vsf:c.ts', 'vsf:zzz.ts'], domains: ['vsf.shell'], match: 'glob' },
    { path: 'x.ts', system: null, fileIds: [], domains: [], match: 'unmatched', reason: 'no' },
  ],
  unmatched: [{ path: 'x.ts' }],
};

test('overlayState lights the footprint, ranks modify over keep, and groups ghosts by domain', () => {
  const model = buildIndex(overlayGalaxy);
  const s = overlayState(model, overlay);
  assert.equal(s.fileKind.get('vsf:a.ts'), 'modify');
  assert.equal(s.fileKind.get('vsf:c.ts'), 'leaveUnchanged');
  assert.equal(s.fileKind.has('vsf:zzz.ts'), false); // unknown ids are ignored
  assert.deepEqual([...s.ghostsByDomain.keys()], ['vsf.storefinder']);
  assert.deepEqual(s.ghostsByDomain.get('vsf.storefinder'), [{ path: 'new.ts', kind: 'create', note: 'New file' }]);
  assert.deepEqual([...s.lit].sort(), ['vsf', 'vsf.shell', 'vsf.storefinder', 'vsf:a.ts', 'vsf:c.ts']);
  assert.equal(s.lit.has('cornerstone'), false);
  assert.deepEqual(overlayState(model, null).lit.size, 0);
});

test('overlayRelated keeps the footprint bright plus the focused and hovered nodes', () => {
  const s = overlayState(buildIndex(overlayGalaxy), overlay);
  const rel = overlayRelated(s, 'cornerstone', 'vsf:b.ts');
  assert.ok(rel.has('vsf:a.ts') && rel.has('cornerstone') && rel.has('vsf:b.ts'));
  assert.equal(overlayRelated(s, null, null).has('vsf:b.ts'), false);
});

test('overlaySummary counts each kind and names unmatched paths only when there are some', () => {
  assert.equal(overlaySummary(overlay), '1 to modify · 2 new · 2 to keep · 1 unmatched');
  assert.equal(overlaySummary({ modify: [], create: [], leaveUnchanged: [], unmatched: [] }), '0 to modify · 0 new · 0 to keep');
  assert.equal(overlaySummary(null), '');
});

test('ghost planets sit on a shell outside the domain\'s real files', () => {
  const [p] = ghostOffsets(1, 16);
  assert.ok(Math.hypot(...p) > fileOrbitRadius(16));
  assert.deepEqual(ghostOffsets(0, 5), []);
});

test('layoutLabels moves a colliding label below its node before dropping it', () => {
  const spots = layoutLabels([
    { id: 'big', x: 100, y: 100, w: 80, h: 18, r: 10, priority: 3 },
    { id: 'near', x: 104, y: 102, w: 60, h: 18, r: 6, priority: 1 },
  ]);
  assert.deepEqual(spots.get('big'), { x: 100, y: 100 });
  assert.equal(spots.get('near').x, 104);
  assert.ok(spots.get('near').y > 102 + 6, 'the second label sits under its node');
});

test('fileKind sorts files by role across the three repositories', () => {
  assert.equal(fileKind('pages/StoreFinder/index.vue', 'vsf'), 'page');
  assert.equal(fileKind('components/brompton/molecules/StoreFinderBTRF/StoreFinderBTRF.vue', 'vsf'), 'component');
  assert.equal(fileKind('composables/useRandem/index.ts', 'vsf'), 'composable');
  assert.equal(fileKind('integrations/src/testRide/testRideService.ts', 'vsf'), 'service');
  assert.equal(fileKind('stores/cart.ts', 'vsf'), 'store');
  assert.equal(fileKind('assets/js/theme/checkout.js', 'cornerstone'), 'script');
  assert.equal(fileKind('testride/src/handler.ts', 'integrations'), 'service');
  assert.equal(fileKind('terraform/main.tf', 'integrations'), 'infra');
  assert.equal(fileKind('types/store.ts', 'vsf'), 'other');
});

test('size grows with the square root of files or functions and stays within bounds', () => {
  assert.ok(domainRadius(212) > domainRadius(13));
  assert.ok(domainRadius(212) / domainRadius(13) < 3);
  assert.equal(domainRadius(0), 4.5);
  assert.equal(domainRadius(100000), 16);
  assert.equal(fileScale(0), 0.55);
  assert.equal(fileScale(1000), 1.3);
  assert.equal(tint('#000000', 0.5), '#808080');
  assert.equal(tint('#ffcf6b', 0), '#ffcf6b');
});

test('groupFilesByKind groups domain files in legend order and sorts each group by name', () => {
  const m = buildIndex({ systems: [], domains: [], files: {
    'vsf:pages/b.vue': { path: 'pages/b.vue', system: 'vsf', functions: [{ name: 'x', line: 1 }] },
    'vsf:components/Z.vue': { path: 'components/Z.vue', system: 'vsf' },
    'vsf:components/A.vue': { path: 'components/A.vue', system: 'vsf', changedSinceGraph: true },
  } });
  const g = groupFilesByKind(m, ['vsf:components/Z.vue', 'vsf:pages/b.vue', 'vsf:components/A.vue', 'missing']);
  assert.deepEqual(g.map((x) => x.kind), ['page', 'component']);
  assert.deepEqual(g[1].files.map((f) => f.name), ['A.vue', 'Z.vue']);
  assert.equal(g[1].files[0].changed, true);
  assert.equal(g[0].files[0].functions, 1);
});
