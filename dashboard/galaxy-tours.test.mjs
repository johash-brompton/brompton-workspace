import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildIndex,
  tourCounter,
  tourKeyAction,
  tourRelated,
  tourStep,
  tourStopEdge,
  tourStopFocus,
  tourStopStaleReason,
} from './public/galaxy-model.js';

const RANDEM = 'vsf:composables/useRandem/index.ts';
const FINDER = 'vsf:composables/useStoreFinder/index.ts';
const cite = { repo: 'brompton-vsf', path: 'composables/useRandem/index.ts', lines: '81-94', sha: '81ca1423' };

function sample() {
  return {
    systems: [
      { id: 'visitor', name: 'Visitor', kind: 'client', layout: [0, 0] },
      { id: 'vsf', name: 'brompton-vsf', kind: 'repo', repo: 'brompton-vsf', layout: [0, 0] },
      { id: 'randem', name: 'Randem Retail', kind: 'external', layout: [1, 1] },
    ],
    domains: [{ id: 'vsf.storefinder', system: 'vsf', name: 'Store Finder', files: [RANDEM, FINDER] }],
    files: {
      [RANDEM]: { path: 'composables/useRandem/index.ts', system: 'vsf', domain: 'vsf.storefinder', functions: [] },
      [FINDER]: { path: 'composables/useStoreFinder/index.ts', system: 'vsf', domain: 'vsf.storefinder', functions: [] },
    },
    fileLinks: [{ from: FINDER, to: RANDEM, weight: 1 }],
    edges: [
      { from: 'visitor', to: 'vsf', label: 'browses', verified: true, cite },
      { from: 'vsf', to: 'randem', label: 'nearby', verified: true, fromDomain: 'vsf.storefinder', fromFile: RANDEM, cite },
    ],
  };
}

const TOUR = {
  id: 'find',
  title: 'Find a store',
  stops: [
    { node: 'visitor', edge: { from: 'visitor', to: 'vsf' }, title: 'a', caption: 'a', cite },
    { node: FINDER, title: 'b', caption: 'b', cite },
    { node: RANDEM, edge: { from: 'vsf', to: 'randem' }, title: 'c', caption: 'c', cite },
  ],
};

test('tourStep moves one stop at a time and stays inside the tour', () => {
  assert.equal(tourStep(TOUR, 0, 1), 1);
  assert.equal(tourStep(TOUR, 2, 1), 2);
  assert.equal(tourStep(TOUR, 0, -1), 0);
  assert.equal(tourStep(TOUR, 2, -1), 1);
  assert.equal(tourStep({ stops: [] }, 0, 1), 0);
});

test('tourStopFocus uses the node, then the fallback, then nothing', () => {
  const model = buildIndex(sample());
  assert.equal(tourStopFocus(model, TOUR.stops[1]), FINDER);
  assert.equal(tourStopFocus(model, { node: 'vsf:gone.ts', fallback: 'vsf.storefinder' }), 'vsf.storefinder');
  assert.equal(tourStopFocus(model, { node: 'vsf:gone.ts', fallback: 'nope' }), null);
  assert.equal(tourStopFocus(model, null), null);
});

test('tourStopEdge finds the recorded edge by from and to', () => {
  const g = sample();
  assert.equal(tourStopEdge(g, TOUR.stops[2]), g.edges[1]);
  assert.equal(tourStopEdge(g, TOUR.stops[1]), null);
  assert.equal(tourStopEdge(g, { edge: { from: 'randem', to: 'vsf' } }), null);
});

test('tourRelated keeps both ends of the stop edge bright, even far from the focused file', () => {
  const model = buildIndex(sample());
  const rel = tourRelated(model, TOUR.stops[0]);
  assert.ok(rel.has('visitor') && rel.has('vsf'));
  const fileStop = tourRelated(model, { node: FINDER, edge: { from: 'visitor', to: 'vsf' } });
  assert.ok(fileStop.has(FINDER) && fileStop.has(RANDEM) && fileStop.has('visitor'));
});

test('tourKeyAction maps arrows and Esc, and lets other keys through', () => {
  assert.equal(tourKeyAction('ArrowRight'), 'next');
  assert.equal(tourKeyAction('ArrowLeft'), 'back');
  assert.equal(tourKeyAction('Escape'), 'exit');
  assert.equal(tourKeyAction('a'), null);
});

test('tourCounter and tourStopStaleReason read plainly', () => {
  assert.equal(tourCounter(TOUR, 0), 'Stop 1 of 3');
  assert.equal(tourStopStaleReason(TOUR.stops[0]), null);
  const r = tourStopStaleReason({
    cite,
    stale: true,
    staleness: { originDev: 'abcdef0123', commits: [{ sha: '1111aaaa', subject: 'x' }] },
  });
  assert.equal(r.text, 'useRandem/index.ts changed in 1 commit since 81ca1423 (origin/dev is abcdef01), so this caption may be out of date.');
  assert.match(r.next, /\.wiki\/tours/);
});
