import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ARTIFACT_TEMPLATES,
  TICKET_ARTIFACT_FILES,
  extractCopyBlocks,
  fillTemplate,
  hasOpenReviewBlockers,
  stripBom,
} from './ticket-artifacts.mjs';
import { hasImplementationPlan, resolveTechSpecMode, techSpecArtifactKey } from './public/tech-spec-mode.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES_DIR = path.join(ROOT, '.scratch', 'work', '_templates');

test('the adaptive plan is the only Implementation Blueprint artifact', () => {
  assert.equal(TICKET_ARTIFACT_FILES.implementationPlan, 'implementation-plan.json');
  assert.equal('implementationBlueprint' in TICKET_ARTIFACT_FILES, false);
  assert.equal('implementationBlueprint' in ARTIFACT_TEMPLATES, false);
  for (const file of Object.values(ARTIFACT_TEMPLATES)) {
    assert.equal(fs.existsSync(path.join(TEMPLATES_DIR, file)), true, `${file} is missing`);
  }
});

test('the manifest schema declares only the adaptive blueprint path', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(TEMPLATES_DIR, 'manifest.schema.json'), 'utf8'));
  assert.equal('implementationBlueprint' in schema.properties.artifacts.properties, false);
  assert.deepEqual(schema.properties.artifacts.properties.implementationPlan.type, ['string', 'null']);
});

test('the Jira copy block stops at the fence and leaves the story-point table behind', () => {
  const blocks = extractCopyBlocks({
    jiraTechAnalysis: [
      '# Wrapper',
      '',
      '````markdown',
      'Add the link under the nearest-store link.',
      '',
      '---',
      '',
      '### `pages/Product/Product.vue`',
      '- Add `BrLink` on line 357.',
      '````',
      '',
      '## Dev Total SPs Calculation',
      '',
      '| Base | 1.0 |',
    ].join('\n'),
  });
  assert.equal(blocks.jiraTechAnalysisBlock.includes('pages/Product/Product.vue'), true);
  assert.equal(blocks.jiraTechAnalysisBlock.includes('Dev Total SPs'), false);
});

test('copy-block extraction keeps Jira and agent documents independent of the blueprint', () => {
  const blocks = extractCopyBlocks({
    jiraTechAnalysis: '````markdown\nJira copy\n````',
    agentTechSpec: '# Agent spec',
  });
  assert.equal(blocks.jiraTechAnalysisBlock, 'Jira copy');
  assert.equal(blocks.agentTechSpecBlock, '# Agent spec');
  assert.equal('implementationBlueprintBlock' in blocks, false);
});

test('remaining editor templates still fill ticket metadata', () => {
  const tpl = fs.readFileSync(path.join(TEMPLATES_DIR, ARTIFACT_TEMPLATES.jiraTechAnalysis), 'utf8');
  const filled = fillTemplate(tpl, { ticketId: 'BS-42', title: 'Show nearby shops' });
  assert.equal(filled.includes('BS-42'), true);
});

test('review findings load from the ticket folder and the editor offers their template', () => {
  assert.equal(TICKET_ARTIFACT_FILES.reviewFindings, 'review-findings.md');
  const tpl = fs.readFileSync(path.join(TEMPLATES_DIR, ARTIFACT_TEMPLATES.reviewFindings), 'utf8');
  assert.equal(fillTemplate(tpl, { ticketId: 'BS-42', title: 'Show nearby shops' }).includes('/implement-ticket BS-42'), true);
  const schema = JSON.parse(fs.readFileSync(path.join(TEMPLATES_DIR, 'manifest.schema.json'), 'utf8'));
  assert.equal('reviewFindings' in schema.properties.artifacts.properties, true);
  assert.deepEqual(schema.properties.seniorReview.properties.verdict.enum, ['BLOCKED', 'FIXES_APPLIED', 'PASSED']);
});

test('open review blockers need an IN_REVIEW ticket with a BLOCKED verdict', () => {
  assert.equal(hasOpenReviewBlockers({ workflowStage: 'IN_REVIEW', seniorReview: { verdict: 'BLOCKED' } }), true);
});

test('fixes applied after a review route back to the reviewer', () => {
  assert.equal(hasOpenReviewBlockers({ workflowStage: 'IN_REVIEW', seniorReview: { verdict: 'FIXES_APPLIED' } }), false);
});

test('an IN_REVIEW ticket with no review flag keeps the current review route', () => {
  assert.equal(hasOpenReviewBlockers({ workflowStage: 'IN_REVIEW' }), false);
});

test('a stale BLOCKED flag on another stage does not route to the fix pass', () => {
  assert.equal(hasOpenReviewBlockers({ workflowStage: 'DONE', seniorReview: { verdict: 'BLOCKED' } }), false);
});

test('the Tech Spec tab opens the version 2 blueprint first', () => {
  const ticket = { implementationPlan: { version: 2 } };
  assert.equal(hasImplementationPlan(ticket), true);
  assert.equal(resolveTechSpecMode(null), 'blueprint');
  assert.equal(techSpecArtifactKey('blueprint'), 'implementationPlan');
});

test('a manifest saved by Windows PowerShell with a UTF-8 BOM still parses', () => {
  const raw = '﻿{\r\n    "ticketId":  "BS-1"\r\n}';
  assert.deepEqual(JSON.parse(stripBom(raw)), { ticketId: 'BS-1' });
  assert.equal(stripBom('{"a":"﻿"}'), '{"a":"﻿"}');
  assert.equal(stripBom(''), '');
});

test('invalid and removed modes fall back safely', () => {
  assert.equal(hasImplementationPlan({ implementationPlan: { version: 1 } }), false);
  assert.equal(resolveTechSpecMode('document'), 'blueprint');
  assert.equal(resolveTechSpecMode('agent'), 'agent');
  assert.equal(resolveTechSpecMode('jira'), 'jira');
  assert.equal(techSpecArtifactKey('agent'), 'agentTechSpec');
  assert.equal(techSpecArtifactKey('unknown'), 'jiraTechAnalysis');
});
