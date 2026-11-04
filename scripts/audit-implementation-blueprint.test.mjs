import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { analyzePlan, auditTicket, planTicketIds } from './audit-implementation-blueprint.mjs';
import { agentSpecCodeFences, emptyEvidence } from './spec-projection.mjs';

const manifest = {
  ticketId: 'BS-1',
  verifiedCommit: 'brompton-vsf dev @ abcdef01',
  openPoQuestionsCount: 0,
  requirementsSummary: { red: 0 },
  devStoryPoints: { total: 1, tier: 'S' },
};

const agentSpec = [
  '## 2. System Invariants & Cross-System Contracts',
  'Bloomreach supplies the market copy.',
  '## 4. Exact Files to Modify & Create',
  '### Modify',
  '| File | Change |',
  '| :--- | :--- |',
  '| `pages/Example.vue` | Render the copy. |',
  '## 9. Verifier Loop, Locking Tests & QA Smoke Plan',
  '| Spec file | Scenario | Oracle |',
  '| :--- | :--- | :--- |',
  '| `tests/Example.spec.ts` | Render | The copy appears. |',
].join('\n');

function validPlan() {
  const common = emptyEvidence('1', 'Outcome');
  const change = emptyEvidence('4', 'File and test coverage');
  change.files = [{ path: 'pages/Example.vue', change: 'modify', detail: 'Render the market copy.' }];
  change.tests = [{ specFile: 'tests/Example.spec.ts', scenario: 'Render', oracle: 'The copy appears.' }];
  change.dependencies = ['Bloomreach supplies the market copy.'];
  return {
    version: 2,
    ticketId: 'BS-1',
    title: 'Render market copy',
    summary: 'Customers see the configured market copy on the example page.',
    specificationBasis: 'FINAL',
    verifiedCommit: manifest.verifiedCommit,
    estimate: { total: 1, tier: 'S' },
    runtimeNodes: [
      {
        id: 'page-loads-market-copy',
        title: 'Example page loads market copy',
        outcome: 'The page requests the phrase configured for the current market.',
        order: 1,
        category: 'interface',
        status: 'ready',
        roles: ['overview', 'product', 'developer'],
        evidence: common,
      },
      {
        id: 'configured-copy-appears',
        title: 'Configured copy appears on the page',
        outcome: 'The customer sees the approved phrase without another page changing.',
        order: 2,
        category: 'result',
        status: 'ready',
        roles: ['overview', 'product', 'qa'],
        evidence: common,
      },
    ],
    runtimeEdges: [
      {
        id: 'copy-loads-into-page',
        from: 'page-loads-market-copy',
        to: 'configured-copy-appears',
        label: 'renders the Bloomreach phrase',
        roles: ['overview', 'product', 'developer', 'qa'],
      },
    ],
    buildSteps: [
      {
        id: 'step-1-render-market-copy',
        number: 1,
        title: 'Render the configured phrase',
        outcome: 'The page reads the existing config and the test locks the visible result.',
        status: 'ready',
        runtimeNodeIds: ['page-loads-market-copy', 'configured-copy-appears'],
        roles: ['overview', 'developer', 'qa'],
        evidence: change,
      },
    ],
  };
}

const headingCode = "export const heading = 'Nearby shops';";

function specWithFence(code = headingCode, language = 'ts') {
  return [
    '## 2. System Invariants & Cross-System Contracts',
    'Bloomreach supplies the market copy.',
    '## 4. Exact Files to Modify & Create',
    '### Modify',
    '| File | Change |',
    '| :--- | :--- |',
    '| `pages/Example.vue` | Render the copy. |',
    '```' + language,
    code,
    '```',
    '## 9. Verifier Loop, Locking Tests & QA Smoke Plan',
    '| Spec file | Scenario | Oracle |',
    '| :--- | :--- | :--- |',
    '| `tests/Example.spec.ts` | Render | The copy appears. |',
  ].join('\n');
}

function planWithSnippet(snippet) {
  const plan = validPlan();
  plan.buildSteps[0].evidence.snippets = [snippet];
  return plan;
}

function fenceSnippet(code = headingCode, overrides = {}) {
  return {
    id: 'configured-copy',
    kind: 'proposed',
    language: 'ts',
    title: 'Configured copy binding',
    code,
    sourceSection: '4',
    ...overrides,
  };
}

const codes = (result) => result.errors.map(({ code }) => code);

test('accepts an adaptive plan that covers the canonical spec', () => {
  assert.deepEqual(analyzePlan({ plan: validPlan(), agentSpec, manifest }).errors, []);
});

test('a specification without a code fence still passes with empty snippets', () => {
  assert.deepEqual(agentSpecCodeFences(agentSpec), []);
  assert.equal(validPlan().buildSteps[0].evidence.snippets.length, 0);
  assert.deepEqual(analyzePlan({ plan: validPlan(), agentSpec, manifest }).errors, []);
});

test('code fence extraction keeps the section and skips diagrams', () => {
  const spec = [
    '## 3. Implementation Approach',
    '```mermaid',
    'flowchart TD',
    '  A --> B',
    '```',
    specWithFence(),
  ].join('\n');
  assert.deepEqual(agentSpecCodeFences(spec), [
    { language: 'ts', sourceSection: '4', code: headingCode },
  ]);
});

test('dropping a known code fence fails', () => {
  const result = analyzePlan({ plan: validPlan(), agentSpec: specWithFence(), manifest });
  assert.equal(codes(result).includes('SNIPPET_MISSING'), true);
  assert.equal(codes(result).includes('SNIPPET_PROVENANCE'), false);
});

test('keeping the exact code fence passes', () => {
  assert.deepEqual(
    analyzePlan({ plan: planWithSnippet(fenceSnippet()), agentSpec: specWithFence(), manifest }).errors,
    []
  );
});

test('a stale, partial, or edited fence fails provenance', () => {
  const samples = [
    "export const heading = 'Old shops';",
    'export const heading',
    `${headingCode}\nexport const extra = true;`,
  ];
  for (const code of samples) {
    const result = analyzePlan({
      plan: planWithSnippet(fenceSnippet(code)),
      agentSpec: specWithFence(),
      manifest,
    });
    assert.equal(codes(result).includes('SNIPPET_PROVENANCE'), true, code);
    assert.equal(codes(result).includes('SNIPPET_MISSING'), true, code);
  }
});

test('a snippet replaced from the rewritten fence passes', () => {
  const rewritten = "export const heading = 'Approved shops';";
  assert.deepEqual(
    analyzePlan({
      plan: planWithSnippet(fenceSnippet(rewritten)),
      agentSpec: specWithFence(rewritten),
      manifest,
    }).errors,
    []
  );
});

test('a language or source section mismatch fails provenance and coverage', () => {
  const language = analyzePlan({
    plan: planWithSnippet(fenceSnippet(headingCode, { language: 'js' })),
    agentSpec: specWithFence(),
    manifest,
  });
  assert.equal(codes(language).includes('SNIPPET_PROVENANCE'), true);
  assert.equal(codes(language).includes('SNIPPET_MISSING'), true);
  const section = analyzePlan({
    plan: planWithSnippet(fenceSnippet(headingCode, { sourceSection: '9' })),
    agentSpec: specWithFence(),
    manifest,
  });
  assert.equal(codes(section).includes('SNIPPET_PROVENANCE'), true);
  assert.equal(codes(section).includes('SNIPPET_MISSING'), true);
});

test('a snippet kind outside verified or proposed fails', () => {
  const result = analyzePlan({
    plan: planWithSnippet(fenceSnippet(headingCode, { kind: 'copied' })),
    agentSpec: specWithFence(),
    manifest,
  });
  assert.equal(codes(result).includes('SNIPPET_KIND'), true);
  assert.equal(codes(result).includes('SNIPPET_PROVENANCE'), false);
});

test('rejects a generic label, missing file, missing test, and metadata drift', () => {
  const plan = validPlan();
  plan.runtimeNodes[0].title = 'Where the customer starts';
  plan.buildSteps[0].evidence.files = [];
  plan.buildSteps[0].evidence.tests = [];
  plan.estimate.total = 2;
  const result = analyzePlan({ plan, agentSpec, manifest });
  assert.equal(codes(result).includes('GENERIC_LABEL'), true);
  assert.equal(codes(result).includes('PLAN_MISSING_FILE'), true);
  assert.equal(codes(result).includes('PLAN_MISSING_TEST'), true);
  assert.equal(codes(result).includes('PLAN_ESTIMATE'), true);
});

const warningCodes = (result) => result.warnings.map(({ code }) => code);
const createSpec = (rows) => agentSpec.replace(
  '## 9.',
  ['### Create', '| File | Purpose | Follows |', '| :--- | :--- | :--- |', ...rows, '## 9.'].join('\n')
);

test('warns when Section 4 creates a loose file at a composable root', () => {
  const spec = createSpec(['| `composables/useStoreFinder/getParticipatingTestRideStores.ts` | Filter shops. | |']);
  const result = analyzePlan({ plan: validPlan(), agentSpec: spec, manifest });
  assert.equal(warningCodes(result).includes('COMPOSABLE_LAYOUT'), true);
});

test('a composable root file passes when Follows names a root-level sibling', () => {
  const spec = createSpec([
    '| `composables/useFacetsState/extra-state.ts` | Seed state. | `composables/useFacetsState/initial-facets-state.ts` |',
  ]);
  const result = analyzePlan({ plan: validPlan(), agentSpec: spec, manifest });
  assert.equal(warningCodes(result).includes('COMPOSABLE_LAYOUT'), false);
});

test('conventional composable files and modify rows do not warn', () => {
  const spec = createSpec([
    '| `composables/useTestRide/index.ts` | New composable. | |',
    '| `composables/useTestRide/helpers/index.ts` | Pure helpers. | `composables/useCart/helpers/index.ts` |',
    '| `composables/useTestRide/types/index.ts` | Types. | `composables/useCart/types/index.ts` |',
    '| `tests/unit/composables/useTestRide/helpers.spec.ts` | Helper spec. | `tests/unit/composables/useStoreFinder/helpers.spec.ts` |',
  ]).replace('`pages/Example.vue`', '`composables/useFacetsState/initial-facets-state.ts`');
  const result = analyzePlan({ plan: validPlan(), agentSpec: spec, manifest });
  assert.equal(warningCodes(result).includes('COMPOSABLE_LAYOUT'), false);
});

const withSection4 = (lines) => agentSpec.replace('## 9.', [...lines, '## 9.'].join('\n'));

test('rejects a Modify file that the preserve heading also lists', () => {
  const spec = withSection4(['### Leave these files unchanged', '', '`nuxt.config.js` and `pages/Example.vue`.']);
  const result = analyzePlan({ plan: validPlan(), agentSpec: spec, manifest });
  assert.equal(codes(result).includes('PRESERVE_CONFLICT'), true);
});

test('rejects a Modify file that an inline preserve line also lists', () => {
  const spec = withSection4(['Leave these files unchanged: `nuxt.config.js`, `pages/Example.vue`.']);
  const result = analyzePlan({ plan: validPlan(), agentSpec: spec, manifest });
  assert.equal(codes(result).includes('PRESERVE_CONFLICT'), true);
});

test('a preserve list of other files, and the Modify path under a later heading, pass', () => {
  const spec = withSection4([
    '### Leave these files unchanged',
    '',
    '`nuxt.config.js` and `pages/Other.vue`.',
    '### Behaviour',
    'Only the new export changes in `pages/Example.vue`.',
  ]);
  const result = analyzePlan({ plan: validPlan(), agentSpec: spec, manifest });
  assert.equal(codes(result).includes('PRESERVE_CONFLICT'), false);
});

test('warns when a Create row has no Follows sibling', () => {
  const emptyCell = createSpec(['| `pages/New.vue` | New page. | |']);
  const twoColumns = withSection4(['### Create', '| File | Purpose |', '| :--- | :--- |', '| `pages/New.vue` | New page. |']);
  for (const spec of [emptyCell, twoColumns]) {
    assert.equal(warningCodes(analyzePlan({ plan: validPlan(), agentSpec: spec, manifest })).includes('FOLLOWS_MISSING'), true);
  }
});

test('a filled Follows cell does not warn', () => {
  const spec = createSpec(['| `pages/New.vue` | New page. | `pages/Example.vue` |']);
  assert.equal(warningCodes(analyzePlan({ plan: validPlan(), agentSpec: spec, manifest })).includes('FOLLOWS_MISSING'), false);
});

test('a third column with another header is not read as Follows', () => {
  const spec = withSection4(['### Create', '| File | Purpose | Notes |', '| :--- | :--- | :--- |', '| `pages/New.vue` | New page. | `pages/Example.vue` |']);
  assert.equal(warningCodes(analyzePlan({ plan: validPlan(), agentSpec: spec, manifest })).includes('FOLLOWS_MISSING'), true);
});

test('rejects open Product work that is hidden from evidence', () => {
  const result = analyzePlan({
    plan: validPlan(),
    agentSpec,
    manifest: { ...manifest, openPoQuestionsCount: 1 },
  });
  assert.equal(codes(result).includes('PLAN_OPEN_DECISION'), true);
});

test('audits plan-only ticket folders and reports invalid JSON', () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'adaptive-blueprint-'));
  try {
    const dir = path.join(workDir, 'BS-1');
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
    fs.writeFileSync(path.join(dir, 'agent-tech-spec.md'), agentSpec);
    fs.writeFileSync(path.join(dir, 'implementation-plan.json'), JSON.stringify(validPlan()));
    assert.deepEqual(planTicketIds(workDir), ['BS-1']);
    assert.deepEqual(auditTicket('BS-1', workDir).errors, []);
    fs.writeFileSync(path.join(dir, 'implementation-plan.json'), '{');
    assert.equal(codes(auditTicket('BS-1', workDir)).includes('PLAN_JSON'), true);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
});

test('reports a missing plan without requiring a markdown blueprint', () => {
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'adaptive-blueprint-missing-'));
  try {
    const dir = path.join(workDir, 'BS-1');
    fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
    fs.writeFileSync(path.join(dir, 'agent-tech-spec.md'), agentSpec);
    assert.equal(codes(auditTicket('BS-1', workDir)).includes('MISSING_PLAN'), true);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
});
