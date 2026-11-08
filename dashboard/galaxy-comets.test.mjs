import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMET_GRID,
  aheadOf,
  artifactWriters,
  cometEvidence,
  cometLayout,
  cometRelated,
  cometStage,
  groupComets,
  isFinished,
  searchComets,
} from './public/galaxy-comets.js';
import { buildIndex } from './public/galaxy-model.js';
import { cometView } from './public/galaxy-workflow-panel.js';

const ORDER = ['orient', 'refine', 'design', 'build', 'review', 'compound'];
const writes = (from, skill, step, artifact) => ({ kind: 'writes', from, to: 'artifacts', fromDomain: skill, fromFile: `${skill}#${step}`, artifact, label: `${step} writes ${artifact}` });
const GALAXY = {
  mode: 'workflow',
  systems: ORDER.map((id, i) => ({ id, name: id[0].toUpperCase() + id.slice(1), kind: 'stage', order: i + 1, color: '#fff', layout: [i * 400 - 1000, 0, 0] }))
    .concat([{ id: 'artifacts', name: 'Ticket artifacts', kind: 'station', layout: [0, 500, 0] }]),
  domains: [
    { id: 'skill.refine-story', system: 'refine', kind: 'skill', name: '/refine-story', files: ['skill.refine-story#step-4'] },
    { id: 'skill.technical-analysis', system: 'design', kind: 'skill', name: '/technical-analysis', files: ['skill.technical-analysis#step-7'] },
    { id: 'skill.implement-ticket', system: 'build', kind: 'skill', name: '/implement-ticket', files: ['skill.implement-ticket#step-6'] },
  ],
  files: {
    'skill.refine-story#step-4': { name: 'Step 4', domain: 'skill.refine-story', system: 'refine' },
    'skill.technical-analysis#step-7': { name: 'Step 7', domain: 'skill.technical-analysis', system: 'design' },
    'skill.implement-ticket#step-6': { name: 'Step 6', domain: 'skill.implement-ticket', system: 'build' },
  },
  edges: [
    writes('refine', 'skill.refine-story', 'step-4', 'brief.md'),
    writes('refine', 'skill.triage-bug', 'step-5', 'brief.md'),
    writes('design', 'skill.technical-analysis', 'step-7', 'agent-tech-spec.md'),
    writes('build', 'skill.implement-ticket', 'step-6', 'pr-and-qa-handover.md'),
    { kind: 'writes', from: 'refine', to: 'wiki', fromDomain: 'skill.refine-story', label: 'writes to .wiki' },
  ],
};
const W = artifactWriters(GALAXY);
const ticket = (o) => ({ id: 'BS-1', title: 'A ticket', ticketType: 'STORY', workflowStage: 'REFINING', files: [], wikiStowed: false, shipped: false, reviewVerdict: null, ...o });

test('each workflowStage maps to the plan stage, and unknown stages map to nothing', () => {
  assert.deepEqual(
    ['REFINING', 'BLOCKED_ON_PO', 'READY_FOR_TECH_SPEC', 'READY_TO_IMPLEMENT', 'IN_REVIEW', 'DONE', 'PARKED'].map((s) => cometStage({ workflowStage: s })),
    ['refine', 'refine', 'design', 'build', 'review', 'compound', null]
  );
  assert.equal(cometStage({ workflowStage: 'CLOSED' }), 'compound');
});

test('only DONE tickets that are stowed or shipped count as finished', () => {
  assert.equal(isFinished(ticket({ workflowStage: 'DONE', wikiStowed: true })), true);
  assert.equal(isFinished(ticket({ workflowStage: 'DONE', shipped: true })), true);
  assert.equal(isFinished(ticket({ workflowStage: 'DONE' })), false);
  assert.equal(isFinished(ticket({ workflowStage: 'READY_TO_IMPLEMENT', wikiStowed: true })), false);
  // Closed in Jira with no change: off the live map, whatever the folder holds.
  assert.equal(isFinished(ticket({ workflowStage: 'CLOSED', files: ['agent-tech-spec.md'] })), true);
  assert.equal(aheadOf(ticket({ workflowStage: 'CLOSED', files: ['agent-tech-spec.md'] }), ORDER, W), null);
});

test('artifact writers come from the cited writes lines, one entry per skill, wiki writes ignored', () => {
  assert.deepEqual(W.get('brief.md').map((w) => w.skill), ['skill.refine-story', 'skill.triage-bug']);
  assert.equal(W.get('agent-tech-spec.md')[0].step, 'skill.technical-analysis#step-7');
  assert.equal(W.has('implementation-plan.json'), false);
  assert.equal([...W.keys()].length, 3);
});

test('evidence marks the files present and reads the review and stow flags from the manifest', () => {
  const ev = cometEvidence(ticket({ files: ['brief.md'], reviewVerdict: 'PASSED' }), W);
  const byKey = Object.fromEntries(ev.map((e) => [e.key, e]));
  assert.equal(byKey['brief.md'].present, true);
  assert.equal(byKey['brief.md'].writers.length, 2);
  assert.equal(byKey['po-questions.md'].present, false);
  assert.equal(byKey.review.present, true);
  assert.equal(byKey.review.note, 'PASSED');
  assert.equal(byKey.stowed.present, false);
});

test('a folder ahead of its stage is flagged with the furthest stage it proves', () => {
  // BS-3813 today: still READY_TO_IMPLEMENT, but it has a handover and a PASSED review.
  const built = ticket({ workflowStage: 'READY_TO_IMPLEMENT', files: ['agent-tech-spec.md', 'pr-and-qa-handover.md'], reviewVerdict: 'PASSED' });
  assert.deepEqual(aheadOf(built, ORDER, W), { stage: 'review', keys: ['pr-and-qa-handover.md', 'Senior review verdict'] });
  // BS-3892 today: still READY_FOR_TECH_SPEC with the spec written.
  assert.equal(aheadOf(ticket({ workflowStage: 'READY_FOR_TECH_SPEC', files: ['agent-tech-spec.md'] }), ORDER, W).stage, 'design');
});

test('allowed cases are not flagged as ahead', () => {
  // A brief while refining, and the spec it needs before the build.
  assert.equal(aheadOf(ticket({ files: ['brief.md', 'po-questions.md'] }), ORDER, W), null);
  assert.equal(aheadOf(ticket({ workflowStage: 'READY_TO_IMPLEMENT', files: ['agent-tech-spec.md'] }), ORDER, W), null);
  // A Working Fallback spec while blocked on the Product Owner.
  assert.equal(aheadOf(ticket({ workflowStage: 'BLOCKED_ON_PO', workingFallback: true, files: ['agent-tech-spec.md'] }), ORDER, W), null);
  // ...but without a fallback, a spec while blocked is ahead.
  assert.equal(aheadOf(ticket({ workflowStage: 'BLOCKED_ON_PO', files: ['agent-tech-spec.md'] }), ORDER, W).stage, 'design');
  // Left IN_REVIEW with a BLOCKED verdict is waiting for its fix pass.
  assert.equal(aheadOf(ticket({ workflowStage: 'IN_REVIEW', reviewVerdict: 'BLOCKED', files: ['pr-and-qa-handover.md'] }), ORDER, W), null);
  // A phased ticket (BS-3813 today): phase 1 built and reviewed, phase 2 still blocked, so the stage stays at Build.
  const phased = { workflowStage: 'READY_TO_IMPLEMENT', files: ['pr-and-qa-handover.md'], reviewVerdict: 'PASSED' };
  assert.equal(aheadOf(ticket({ ...phased, phases: [{ key: 'phase1', status: 'BUILT_IN_REVIEW' }, { key: 'phase2', status: 'BLOCKED_ON_SIBLINGS' }] }), ORDER, W), null);
  // Once every phase is built, the same evidence is ahead again.
  assert.equal(aheadOf(ticket({ ...phased, phases: [{ key: 'phase1', status: 'BUILT_IN_REVIEW' }, { key: 'phase2', status: 'BUILT' }] }), ORDER, W).stage, 'review');
  // Stowing early is allowed, and finished tickets are never flagged.
  assert.equal(aheadOf(ticket({ workflowStage: 'READY_TO_IMPLEMENT', wikiStowed: true }), ORDER, W), null);
  assert.equal(aheadOf(ticket({ workflowStage: 'DONE', wikiStowed: true, reviewVerdict: 'PASSED' }), ORDER, W), null);
});

test('comets group by stage, finished ones become dust, and unknown stages are kept apart', () => {
  const g = groupComets([ticket({ id: 'A' }), ticket({ id: 'B', workflowStage: 'DONE', wikiStowed: true }), ticket({ id: 'C', workflowStage: 'PARKED' })]);
  assert.deepEqual([...g.byStage.keys()], ['refine']);
  assert.deepEqual(g.finished.map((t) => t.id), ['B']);
  assert.deepEqual(g.unplaced.map((t) => t.id), ['C']);
});

test('the layout centres each row under its stage and wraps after the column limit', () => {
  const stages = [{ id: 'refine', x: 0 }, { id: 'build', x: 400 }, { id: 'compound', x: 800 }];
  const many = Array.from({ length: COMET_GRID.cols + 2 }, (_, i) => ticket({ id: `B-${i}`, workflowStage: 'READY_TO_IMPLEMENT' }));
  const layout = cometLayout([ticket({ id: 'R' }), ...many, ticket({ id: 'D', workflowStage: 'DONE', wikiStowed: true })], stages);
  assert.deepEqual(layout.get('R'), { x: 0, z: COMET_GRID.top, stage: 'refine', cols: 1 });
  const first = [...Array(COMET_GRID.cols).keys()].map((i) => layout.get(`B-${i}`).x);
  assert.equal((first[0] + first[first.length - 1]) / 2, 400);
  const second = layout.get(`B-${COMET_GRID.cols}`);
  assert.equal(second.z, COMET_GRID.top + COMET_GRID.gap);
  assert.equal(second.x, 400 - COMET_GRID.gap / 2);
  assert.equal(layout.get('D').dust, true);
  assert.ok(layout.get('D').x > 800);
});

test('search matches ticket ids and titles, from two characters', () => {
  const list = [ticket({ id: 'BS-3892', title: 'Upgrade Lambdas' }), ticket({ id: 'BS-3813', title: 'Analytics' })];
  assert.deepEqual(searchComets(list, '3892').map((t) => t.id), ['BS-3892']);
  assert.deepEqual(searchComets(list, 'lamb').map((t) => t.id), ['BS-3892']);
  assert.deepEqual(searchComets(list, '3'), []);
});

test('a picked comet relates the stages up to it and the skills that wrote its files', () => {
  const rel = cometRelated(ticket({ workflowStage: 'READY_TO_IMPLEMENT', files: ['brief.md', 'agent-tech-spec.md'] }), ORDER, W);
  for (const id of ['orient', 'refine', 'design', 'build', 'artifacts', 'skill.refine-story', 'skill.technical-analysis']) assert.ok(rel.has(id), id);
  assert.equal(rel.has('review'), false);
  assert.equal(rel.has('skill.implement-ticket'), false);
});

test('the comet card shows the next command, the ahead warning and links to the writing steps', () => {
  const model = buildIndex(GALAXY);
  const t = ticket({
    id: 'BS-3813', workflowStage: 'READY_TO_IMPLEMENT', files: ['brief.md', 'pr-and-qa-handover.md'], reviewVerdict: 'PASSED',
    next: { command: '/implement-ticket BS-3813', label: 'Implement ticket changes', guidance: 'Run the tests.' },
  });
  const view = cometView(model, t, { writers: W, stageOrder: ORDER, colorOf: () => '#fff' });
  const html = view.tabs[0].html;
  assert.equal(view.head.title, 'BS-3813');
  assert.equal(view.head.warn, 'Ahead of its stage');
  assert.match(html, /data-copy="\/implement-ticket BS-3813"/);
  assert.match(html, /<b>Review<\/b> looks done/);
  assert.match(html, /data-go="skill\.implement-ticket#step-6"/);
  assert.match(html, /implementation-plan\.json[\s\S]*no cited step/);
  assert.match(html, /Run Ledger \(W4\)/);
});

test('a closed ticket card says who closed it, why, and what to run on a reopen', () => {
  const model = buildIndex(GALAXY);
  const t = ticket({ id: 'BS-3892', workflowStage: 'CLOSED', closed: { on: '2026-11-02', by: 'Kamil Stepien', reason: 'Archived: the jobs are disabled.' } });
  const view = cometView(model, t, { writers: W, stageOrder: ORDER, colorOf: () => '#fff' });
  assert.equal(view.head.eyebrow, 'Ticket · closed');
  assert.match(view.tabs[0].html, /Closed in Jira with no change \(Kamil Stepien, 2026-11-02\)\. Archived: the jobs are disabled\./);
  assert.match(view.tabs[0].html, /\/sync-ticket BS-3892/);
});

test('a phased ticket card lists its phases and what each waits on', () => {
  const model = buildIndex(GALAXY);
  const t = ticket({ id: 'BS-3813', workflowStage: 'READY_TO_IMPLEMENT', phases: [{ key: 'phase1', status: 'BUILT_IN_REVIEW', waitingOn: [] }, { key: 'phase2', status: 'BLOCKED_ON_SIBLINGS', waitingOn: ['BS-3805'] }] });
  const view = cometView(model, t, { writers: W, stageOrder: ORDER, colorOf: () => '#fff' });
  assert.equal(view.head.warn, '');
  assert.match(view.tabs[0].html, /1\/2 built/);
  assert.match(view.tabs[0].html, /BLOCKED_ON_SIBLINGS · waiting on BS-3805/);
});
