import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  adjacentSequenceId,
  allItems,
  codeProjectionEmptyMessage,
  diagramEdges,
  layoutBlueprint,
  matchingItemIds,
  moveSelection,
  sequenceBoundary,
  structuralProblems,
  visiblePlan,
  wheelZoomsCanvas,
} from '../dashboard/public/blueprint-model.js';
import { emptyEvidence, validateImplementationPlan } from './spec-projection.mjs';

const manifest = {
  ticketId: 'BS-1',
  verifiedCommit: 'brompton-vsf dev @ abcdef01',
  openPoQuestionsCount: 0,
  requirementsSummary: { red: 0 },
  devStoryPoints: { total: 2, tier: 'M' },
};

const agentSpec = [
  '## 1. Executive Summary',
  '- **Specification Basis**: Final Agreed Requirements',
  '## 2. System Invariants & Cross-System Contracts',
  'Randem Retail supplies the nearby shop list.',
  '```mermaid',
  'flowchart TD',
  '  Search --> Heading',
  '```',
  '## 4. Exact Files to Modify & Create',
  '### Modify',
  '| File | Change |',
  '| :--- | :--- |',
  '| `pages/StoreFinder/StoreFinder.vue` | Show the translated heading. |',
  '### Create',
  '| File | Purpose |',
  '| :--- | :--- |',
  '| `tests/unit/StoreFinder.spec.ts` | Lock the heading. |',
  '```ts',
  "export const heading = 'Nearby shops';",
  '```',
  '## 9. Verifier Loop, Locking Tests & QA Smoke Plan',
  '| Spec file | Scenario | Oracle |',
  '| :--- | :--- | :--- |',
  '| `tests/unit/StoreFinder.spec.ts` | Render | The translated heading appears. |',
].join('\n');

function samplePlan() {
  const pageEvidence = emptyEvidence('1', 'Customer outcome');
  const searchEvidence = emptyEvidence('2', 'Randem boundary');
  searchEvidence.narrative = 'The existing nearby-store request remains the data source.';
  const buildEvidence = emptyEvidence('4', 'Modify and create tables');
  buildEvidence.files = [
    { path: 'pages/StoreFinder/StoreFinder.vue', change: 'modify', detail: 'Read the translated heading.' },
    { path: 'tests/unit/StoreFinder.spec.ts', change: 'create', detail: 'Lock the rendered heading.' },
  ];
  buildEvidence.tests = [
    { specFile: 'tests/unit/StoreFinder.spec.ts', scenario: 'Render', oracle: 'The translated heading appears.' },
  ];
  buildEvidence.snippets = [
    {
      id: 'translated-heading',
      kind: 'proposed',
      language: 'ts',
      title: 'Translated heading binding',
      code: "export const heading = 'Nearby shops';",
      sourceSection: '4',
    },
  ];
  return {
    version: 2,
    ticketId: 'BS-1',
    title: 'Translate the nearby-store heading',
    summary: 'Customers see the correct translated heading above nearby shops.',
    specificationBasis: 'FINAL',
    verifiedCommit: manifest.verifiedCommit,
    estimate: { total: 2, tier: 'M' },
    runtimeNodes: [
      {
        id: 'customer-opens-store-finder',
        title: 'Customer opens Find a Store',
        outcome: 'The existing finder loads with the customer’s current market.',
        order: 1,
        category: 'customer',
        status: 'ready',
        roles: ['overview', 'product', 'developer', 'qa'],
        evidence: pageEvidence,
      },
      {
        id: 'nearby-search-returns-shops',
        title: 'Nearby search returns shops',
        outcome: 'Randem Retail returns the shops that the page already displays.',
        order: 2,
        category: 'external',
        status: 'ready',
        roles: ['overview', 'developer', 'qa'],
        evidence: searchEvidence,
      },
      {
        id: 'translated-heading-appears',
        title: 'Translated heading appears above results',
        outcome: 'The customer sees the market translation without a search behaviour change.',
        order: 3,
        category: 'result',
        status: 'ready',
        roles: ['overview', 'product', 'developer', 'qa'],
        evidence: pageEvidence,
      },
    ],
    runtimeEdges: [
      {
        id: 'open-runs-search',
        from: 'customer-opens-store-finder',
        to: 'nearby-search-returns-shops',
        label: 'requests nearby shops',
        roles: ['overview', 'developer', 'qa'],
      },
      {
        id: 'shops-render-heading',
        from: 'nearby-search-returns-shops',
        to: 'translated-heading-appears',
        label: 'renders shops under translated copy',
        roles: ['overview', 'product', 'qa'],
      },
    ],
    buildSteps: [
      {
        id: 'step-1-wire-translated-heading',
        number: 1,
        title: 'Wire the translated heading into the finder',
        outcome: 'The page reads the existing market phrase before it renders results.',
        status: 'ready',
        runtimeNodeIds: ['translated-heading-appears'],
        roles: ['overview', 'developer'],
        evidence: buildEvidence,
      },
    ],
  };
}

test('adaptive plan passes structural and source-parity checks', () => {
  const plan = samplePlan();
  assert.deepEqual(structuralProblems(plan), []);
  assert.deepEqual(validateImplementationPlan(plan, { agentSpec, manifest }).errors, []);
});

test('layout draws the runtime spine above attached numbered build steps', () => {
  const plan = samplePlan();
  const layout = layoutBlueprint(plan);
  assert.ok(layout.positions['nearby-search-returns-shops'].x > layout.positions['customer-opens-store-finder'].x);
  assert.ok(layout.positions['step-1-wire-translated-heading'].y > layout.positions['translated-heading-appears'].y);
  assert.equal(diagramEdges(plan).some((edge) => edge.edgeType === 'build'), true);
});

test('role presets show only explicitly relevant content', () => {
  const plan = samplePlan();
  const product = visiblePlan(plan, 'product');
  assert.equal(product.runtimeNodes.some((node) => node.id === 'nearby-search-returns-shops'), false);
  const developer = visiblePlan(plan, 'developer');
  assert.equal(developer.buildSteps.length, 1);
});

test('search, sequence navigation, and arrow navigation use concrete items', () => {
  const plan = samplePlan();
  assert.deepEqual(matchingItemIds(plan, 'Randem'), ['nearby-search-returns-shops']);
  assert.equal(adjacentSequenceId(plan, 'customer-opens-store-finder', 'next'), 'nearby-search-returns-shops');
  assert.deepEqual(sequenceBoundary(plan, 'customer-opens-store-finder'), { atStart: true, atEnd: false });
  assert.deepEqual(sequenceBoundary(plan, 'step-1-wire-translated-heading'), { atStart: false, atEnd: true });
  const layout = layoutBlueprint(plan);
  assert.equal(
    moveSelection(allItems(layout.view), layout.positions, 'customer-opens-store-finder', 'right'),
    'nearby-search-returns-shops'
  );
});

test('the detail panel describes a missing code projection', () => {
  assert.equal(codeProjectionEmptyMessage(), 'No code snippet is projected for this step.');
  const app = fs.readFileSync(new URL('../dashboard/public/app.js', import.meta.url), 'utf8');
  assert.equal(app.includes('The specification does not quote code for this step.'), false);
  assert.equal(app.includes('codeProjectionEmptyMessage()'), true);
});

test('diagram wheel zoom requires the control key', () => {
  assert.equal(wheelZoomsCanvas({ ctrlKey: false, metaKey: false, deltaY: 100 }), false);
  assert.equal(wheelZoomsCanvas({ ctrlKey: false, metaKey: true, deltaY: 100 }), false);
  assert.equal(wheelZoomsCanvas({ ctrlKey: true, metaKey: false, deltaY: -40 }), true);
  assert.equal(wheelZoomsCanvas(null), false);
});

test('generic labels and unlinked build steps fail loudly', () => {
  const plan = samplePlan();
  plan.runtimeNodes[0].title = 'Entry';
  plan.buildSteps[0].runtimeNodeIds = ['missing'];
  const problems = structuralProblems(plan);
  assert.equal(problems.some((item) => item.includes('generic')), true);
  assert.equal(problems.some((item) => item.includes('missing runtime step')), true);
});
