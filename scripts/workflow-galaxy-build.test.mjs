import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  artifactName,
  bannerOf,
  buildWorkflowGalaxy,
  deriveBlockEdges,
  findLine,
  parseChecks,
  parseSteps,
  stepKind,
} from './workflow-galaxy-build.mjs';
import { editorUrl, flowLanes, initialMode, initialWorkflowLayer, tourStopEdge, workflowBend, workflowEdgeLayer } from '../dashboard/public/galaxy-model.js';

test('parseSteps keeps sub-bullets with their step and keys repeated numbers apart', () => {
  const text = [
    '- [ ] Step 1: Read the ticket',
    '- [ ] Step 2 (Two reviewers): Launch two subagents',
    '  - `spec-reviewer` checks the spec',
    '  - `blast-radius-auditor` checks the standards',
    'Prose that ends the block.',
    '- [ ] Step 6b: Contracts',
    '- [ ] Step 1: A second checklist',
  ].join('\n');
  const steps = parseSteps(text);
  assert.deepEqual(steps.map((s) => s.key), ['step-1', 'step-2', 'step-6b', 'step-1-2']);
  assert.equal(steps[1].title, 'Step 2 (Two reviewers)');
  assert.equal(steps[1].lines.length, 3);
  assert.equal(steps[1].lines[2].no, 4);
});

test('parseChecks reads a subagent numbered list with bold names', () => {
  const checks = parseChecks('1. **Shared Callers**: trace them\n   - detail\n2. Plain item. More.');
  assert.deepEqual(checks.map((c) => [c.key, c.title, c.lines.length]), [['check-1', '1. Shared Callers', 2], ['check-2', '2. Plain item', 1]]);
});

test('bannerOf reads the tier and operating mode', () => {
  assert.deepEqual(bannerOf('`🎯 Model Fit: Tier Fast | Operating Mode: Scout (Read-Only)`'), { tier: 'Fast', mode: 'Scout (Read-Only)' });
});

test('artifactName maps templates to the files skills write', () => {
  assert.equal(artifactName('brief.template.md'), 'brief.md');
  assert.equal(artifactName('manifest.schema.json'), 'manifest.json');
});

const ctx = {
  agents: ['codebase-navigator', 'spec-reviewer'],
  artifacts: new Map([['brief.md', 'tpl.brief'], ['manifest.json', 'tpl.manifest'], ['jira-tech-analysis.md', 'tpl.jira-tech-analysis']]),
  self: 'refine-story',
};
const block = (title, ...lines) => ({ title, text: lines[0], lines: lines.map((t, i) => ({ no: 10 + i, text: t })) });

test('a backticked subagent in a step is a delegation cited to its line', () => {
  const edges = deriveBlockEdges(block('Step 2', 'Step 2: Consult the wiki, then', '  delegate recon to the `codebase-navigator` subagent'), ctx);
  assert.deepEqual(edges.map((e) => [e.kind, e.toDomain, e.line]), [['delegates', 'agent.codebase-navigator', 11]]);
});

test('a write verb only counts in the same clause as the artifact', () => {
  const writes = deriveBlockEdges(block('Step 4', 'Step 4: Write `.scratch/work/<ID>/brief.md` (using the template), then run the Humanizer pass'), ctx);
  assert.deepEqual(writes.map((e) => [e.kind, e.toDomain]), [['writes', 'tpl.brief'], ['uses', 'skill.humanizer']]);
  // The file name rides on the line, so the ticket comets (W3) can say which step writes which file.
  assert.equal(writes[0].artifact, 'brief.md');
  const readOnly = deriveBlockEdges(block('Step 1', 'Step 1: Read `manifest.json` `jiraSync.stale`, and record both SHAs, and re-read any `.wiki/` citation'), ctx);
  assert.equal(readOnly.filter((e) => e.kind === 'writes').length, 0);
});

test('Jira reads need a read verb before the word Jira, so jira-tech-analysis.md does not count', () => {
  assert.equal(deriveBlockEdges(block('Step 1', 'Step 1: Read the Jira ticket and comments'), ctx)[0].to, 'jira');
  assert.equal(deriveBlockEdges(block('Step 1', 'Step 1: Read brief.md and jira-tech-analysis.md'), ctx).filter((e) => e.to === 'jira').length, 0);
});

test('a step with a gate in its title is a gate unless it delegates', () => {
  assert.equal(stepKind({ title: 'Step 0 (Jira Drift Gate)', text: 'Check' }, []), 'gate');
  assert.equal(stepKind({ title: 'Step 0 (Gate)', text: '' }, [{ kind: 'delegates' }]), 'delegate');
  assert.equal(stepKind({ title: 'Step 4', text: 'Write it' }, [{ kind: 'writes' }]), 'write');
});

test('findLine returns the 1-based line holding the text', () => {
  assert.equal(findLine('a\nb needle c\nd', 'needle'), 2);
  assert.equal(findLine('a', 'missing'), null);
});

// ---- a tiny workspace on disk ----

function fixture({ stage = 'refine', match = 'hand off to `/next`' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wf-galaxy-'));
  const put = (p, text) => {
    fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
    fs.writeFileSync(path.join(root, p), text);
  };
  put('.cursor/skills/refine-story/SKILL.md', '---\nname: refine-story\ndescription: Refines.\n---\n`🎯 Model Fit: Tier Standard | Operating Mode: Scout`\n- [ ] Step 1: Read the Jira ticket\n- [ ] Step 2: Delegate to the `codebase-navigator` subagent\n- [ ] Step 3: Write `.scratch/work/<ID>/brief.md`, then hand off to `/next`\n');
  put('.cursor/agents/codebase-navigator.md', '---\nname: codebase-navigator\ndescription: Traces code.\n---\n1. **Freshness**: run git fetch\n');
  put('.scratch/work/_templates/brief.template.md', '# Brief\n## 1. Summary\n');
  put('.cursor/rules/00-core.mdc', '---\ndescription: Core.\n---\n## Rules\n');
  put('AGENTS.md', '# Contract\n## 1. Persona\n');
  put('.wiki/INDEX.md', '# Index\n');
  put('.wiki/workflow.json', JSON.stringify({
    stages: [{ id: 'refine', name: 'Refine', color: '#9dffb0', layout: [0, 0, 0], about: 'x' }],
    stations: ['developer', 'subagents', 'artifacts', 'rules', 'wiki', 'jira', 'repos', 'guardrails', 'dashboard'].map((id) => ({ id, name: id, color: '#888888', layout: [0, 1, 0], about: 'x' })),
    skillStages: stage ? { 'refine-story': stage } : {},
    edges: [{ from: 'skill.refine-story', to: 'artifacts', kind: 'handoff', label: 'hands off', cite: { path: '.cursor/skills/refine-story/SKILL.md', match } }],
  }));
  return root;
}

test('the build derives parts, steps and cited lines from the files', () => {
  const root = fixture();
  const g = buildWorkflowGalaxy({ root, sha: 'abc12345' });
  assert.deepEqual(g.errors, []);
  assert.equal(g.mode, 'workflow');
  const skill = g.domains.find((d) => d.id === 'skill.refine-story');
  assert.equal(skill.system, 'refine');
  assert.equal(skill.tier, 'Standard');
  assert.deepEqual(skill.files, ['skill.refine-story#step-1', 'skill.refine-story#step-2', 'skill.refine-story#step-3']);
  assert.equal(g.files['skill.refine-story#step-2'].stepKind, 'delegate');
  const kinds = g.edges.map((e) => `${e.kind}:${e.toDomain || e.to}:${e.cite.lines}`).sort();
  assert.deepEqual(kinds, ['delegates:agent.codebase-navigator:7', 'handoff:artifacts:8', 'reads:jira:6', 'reads:repos:5', 'writes:tpl.brief:8'].sort());
  assert.ok(g.edges.every((e) => e.cite.repo === 'brompton-workspace' && e.cite.sha === 'abc12345'));
  fs.rmSync(root, { recursive: true, force: true });
});

test('a skill with no stage is a problem, and the map still builds', () => {
  const root = fixture({ stage: null });
  const g = buildWorkflowGalaxy({ root, sha: 'x' });
  assert.match(g.errors.join('\n'), /Skill "refine-story" has no stage/);
  fs.rmSync(root, { recursive: true, force: true });
});

test('a hand-written cite whose text is gone turns its line stale and is a problem', () => {
  const root = fixture({ match: 'text that is not there' });
  const g = buildWorkflowGalaxy({ root, sha: 'x' });
  const e = g.edges.find((x) => x.kind === 'handoff');
  assert.equal(e.stale, true);
  assert.match(e.staleness.reason, /no longer in/);
  assert.match(g.errors.join('\n'), /is no longer in \.cursor\/skills\/refine-story\/SKILL\.md/);
  fs.rmSync(root, { recursive: true, force: true });
});

test('this workspace builds a workflow map with no problems', () => {
  const g = buildWorkflowGalaxy();
  assert.deepEqual(g.errors, [], `Fix these, or run node scripts/workflow-galaxy-build.mjs --check:\n${g.errors.join('\n')}`);
  assert.ok(g.tours.length >= 4);
});

// ---- model helpers the workflow map relies on ----

test('the Galaxy tab opens on System unless Workflow was remembered', () => {
  assert.equal(initialMode('workflow'), 'workflow');
  assert.equal(initialMode('nonsense'), 'system');
  assert.equal(initialMode(null), 'system');
});

test('hand-offs spark one way and blocked lines carry nothing', () => {
  assert.deepEqual(flowLanes('next'), [1]);
  assert.deepEqual(flowLanes('blocked'), []);
});

test('workspace cites open at the workspace root, not a brompton-workspace folder', () => {
  assert.equal(editorUrl('C:/Brompton Workspace', 'brompton-workspace', 'AGENTS.md', 12), 'vscode://file/C:/Brompton%20Workspace/AGENTS.md:12');
  assert.equal(editorUrl('C:/Brompton Workspace', 'brompton-vsf', 'a.ts', null), 'vscode://file/C:/Brompton%20Workspace/brompton-vsf/a.ts');
});

test('a tour stop can pick one of several edges between the same two stars', () => {
  const galaxy = { edges: [
    { from: 'refine', to: 'subagents', fromDomain: 'skill.a', toDomain: 'agent.x' },
    { from: 'refine', to: 'subagents', fromDomain: 'skill.b', toDomain: 'agent.y' },
  ] };
  assert.equal(tourStopEdge(galaxy, { edge: { from: 'refine', to: 'subagents', fromDomain: 'skill.b' } }).toDomain, 'agent.y');
  assert.equal(tourStopEdge(galaxy, { edge: { from: 'refine', to: 'subagents' } }).toDomain, 'agent.x');
});

test('a tour stop can name the kind when a reads line and a writes line join the same ends', () => {
  const galaxy = { edges: [
    { from: 'refine', to: 'repos', fromDomain: 'skill.s', kind: 'reads' },
    { from: 'refine', to: 'repos', fromDomain: 'skill.s', kind: 'writes' },
  ] };
  assert.equal(tourStopEdge(galaxy, { edge: { from: 'refine', to: 'repos', fromDomain: 'skill.s', kind: 'writes' } }).kind, 'writes');
});

// ---- the overview: road, captions, layers ----

/** The fixture with a second stage, a road between them, and the given changes to workflow.json. */
function roadFixture(change) {
  const root = fixture();
  const p = path.join(root, '.wiki/workflow.json');
  const map = JSON.parse(fs.readFileSync(p, 'utf8'));
  map.stages[0] = { ...map.stages[0], command: '/refine-story', produces: 'brief.md', mode: 'scout' };
  map.stages.push({ id: 'design', name: 'Design', color: '#c9a8ff', layout: [400, 0, 0], about: 'x' });
  map.road = [{ from: 'refine', to: 'design', label: 'every row GREEN', cite: { path: '.cursor/skills/refine-story/SKILL.md', match: 'hand off to `/next`' } }];
  map.edges.push({ from: 'skill.refine-story', to: 'design', kind: 'handoff', label: 'on to design', short: 'design next', cite: { path: '.cursor/skills/refine-story/SKILL.md', match: 'hand off to `/next`' } });
  fs.writeFileSync(p, JSON.stringify(change ? change(map) || map : map));
  return root;
}

test('the road is cited stage to stage, and a hand-off along it is marked as on the road', () => {
  const root = roadFixture();
  const g = buildWorkflowGalaxy({ root, sha: 'x' });
  assert.deepEqual(g.errors, []);
  assert.deepEqual(g.road.map((s) => [s.from, s.to, s.cite.lines, s.stale]), [['refine', 'design', '8', false]]);
  const along = g.edges.find((e) => e.to === 'design');
  assert.equal(along.onRoad, true);
  assert.equal(along.short, 'design next');
  const refine = g.systems.find((s) => s.id === 'refine');
  assert.deepEqual([refine.command, refine.produces, refine.mode], ['/refine-story', 'brief.md', 'scout']);
  fs.rmSync(root, { recursive: true, force: true });
});

test('a missing road stretch, a caption for a skill in another stage, and an unknown layer are problems', () => {
  const root = roadFixture((map) => {
    map.road = [];
    map.stages[1].command = '/refine-story';
    map.stages[0].mode = 'build';
    map.edges[0].layer = 'nowhere';
  });
  const errors = buildWorkflowGalaxy({ root, sha: 'x' }).errors.join('\n');
  assert.match(errors, /road has no stretch from "refine" to "design"/);
  assert.match(errors, /Stage "design" captions \/refine-story/);
  assert.match(errors, /Stage "refine" has mode "build"/);
  assert.match(errors, /unknown layer "nowhere"/);
  fs.rmSync(root, { recursive: true, force: true });
});

test('each line belongs to one overview layer, and a map can move a line to another', () => {
  assert.equal(workflowEdgeLayer({ kind: 'handoff' }), 'journey');
  assert.equal(workflowEdgeLayer({ kind: 'writes' }), 'data');
  assert.equal(workflowEdgeLayer({ kind: 'blocked' }), 'safety');
  assert.equal(workflowEdgeLayer({ kind: 'you' }), 'safety');
  assert.equal(workflowEdgeLayer({ kind: 'runs', layer: 'data' }), 'data');
  assert.equal(initialWorkflowLayer('safety'), 'safety');
  assert.equal(initialWorkflowLayer('nonsense'), 'journey');
});

test('lines back to an earlier stage bend below the road and forward shortcuts above it', () => {
  const galaxy = { systems: [{ id: 'a', kind: 'stage', order: 1 }, { id: 'b', kind: 'stage', order: 2 }, { id: 'c', kind: 'stage', order: 3 }, { id: 'wiki', kind: 'station' }] };
  assert.equal(workflowBend(galaxy, { from: 'c', to: 'a' }), 1);
  assert.equal(workflowBend(galaxy, { from: 'a', to: 'c' }), -1);
  assert.equal(workflowBend(galaxy, { from: 'a', to: 'wiki' }), 0);
  assert.equal(workflowBend(galaxy, { from: 'a', to: 'a' }), 0);
});

test('this workspace has a cited road through every stage in order', () => {
  const g = buildWorkflowGalaxy();
  const stages = g.systems.filter((s) => s.kind === 'stage').map((s) => s.id);
  assert.deepEqual(g.road.map((s) => s.from), stages.slice(0, -1));
  assert.deepEqual(g.road.map((s) => s.to), stages.slice(1));
  assert.ok(g.road.every((s) => !s.stale && s.cite.lines));
  assert.equal(g.systems.filter((s) => s.mode === 'ship').map((s) => s.id).join(), 'build');
});
