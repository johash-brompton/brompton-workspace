import assert from 'node:assert/strict';
import test from 'node:test';
import { buildClaudeReadArgs } from './claude-cli.mjs';
import {
  buildAgentsJson,
  buildLeadArgs,
  buildLeadPrompt,
  buildProbePrompt,
  buildSyncPlan,
  changedFromProbe,
  leadEnv,
  parseAgentJson,
  probeKeys,
} from './auto-sync.mjs';

const RUN = { model: 'claude-sonnet-5-5', effort: 'medium', maxParallel: 3, timeoutMinutes: 90 };

function manifests(entries) {
  return new Map(entries.map(([id, m]) => [id, m]));
}

test('probe asks for every ticket and its epic once, and only the updated field', () => {
  const m = manifests([
    ['BS-2', { parentEpicId: 'BS-1' }],
    ['BS-3', { parentEpicId: 'BS-1' }],
    ['BS-10', {}],
  ]);
  assert.deepEqual(probeKeys(m), ['BS-1', 'BS-2', 'BS-3', 'BS-10']);
  const prompt = buildProbePrompt(probeKeys(m));
  assert.match(prompt, /key in \(BS-1, BS-2, BS-3, BS-10\)/);
  assert.match(prompt, /fields: \["updated"\]/);
});

test('a ticket is changed when its own or its epic updated time moved', () => {
  const base = { issueUpdated: '2026-11-01T10:00:00.000+0000', parentEpicUpdated: '2026-10-01T10:00:00.000+0000' };
  const m = manifests([
    ['BS-2', { parentEpicId: 'BS-1', jiraSync: base }],
    ['BS-3', { parentEpicId: 'BS-1', jiraSync: { ...base, parentEpicUpdated: '2026-11-05T09:00:00.000+0000' } }],
    ['BS-4', { jiraSync: base }],
    ['BS-5', {}],
    ['BS-6', { jiraSync: base }],
  ]);
  const updated = {
    'BS-1': '2026-11-05T09:00:00.000+0000',
    'BS-2': '2026-11-01T10:00:00.000+0000',
    'BS-3': '2026-11-01T10:00:00.000+0000',
    'BS-4': '2026-11-06T08:00:00.000+0000',
  };
  const out = changedFromProbe(m, updated);
  assert.deepEqual(out.changed, ['BS-2', 'BS-4']);
  assert.deepEqual(out.noBaseline, ['BS-5']);
  assert.deepEqual(out.unread, ['BS-6']);
});

function contractState(provides, consumes = {}) {
  const ids = new Set([...Object.keys(provides), ...Object.values(provides).flat(), ...Object.keys(consumes)]);
  const state = new Map();
  const tickets = new Map();
  for (const id of ids) {
    state.set(id, { consumedBy: (provides[id] || []).map((consumer) => ({ consumer })) });
    tickets.set(id, { manifest: { consumes: (consumes[id] || []).map((p) => ({ contract: `${p}#C1` })) } });
  }
  return { state, tickets };
}

test('linked tickets share a group with the provider first; unrelated tickets run in parallel', () => {
  const cs = contractState({ 'BS-20': ['BS-30'], 'BS-30': ['BS-40'] });
  const plan = buildSyncPlan(['BS-40', 'BS-30', 'BS-20', 'BS-50'], cs);
  assert.deepEqual(plan.groups, [['BS-20', 'BS-30', 'BS-40'], ['BS-50']]);
});

test('two tickets that both touch a third, unsynced ticket are not run in parallel', () => {
  const cs = contractState({ 'BS-20': ['BS-30', 'BS-40'] });
  const plan = buildSyncPlan(['BS-30', 'BS-40'], cs);
  assert.deepEqual(plan.groups, [['BS-30', 'BS-40']]);
});

test('a consumes entry links tickets even when the provider row no longer names the consumer', () => {
  const cs = contractState({ 'BS-20': [] }, { 'BS-30': ['BS-20'] });
  assert.deepEqual(buildSyncPlan(['BS-30', 'BS-20'], cs).groups, [['BS-20', 'BS-30']]);
});

test('a contract cycle still yields every ticket once', () => {
  const cs = contractState({ 'BS-20': ['BS-30'], 'BS-30': ['BS-20'] });
  assert.deepEqual(buildSyncPlan(['BS-30', 'BS-20'], cs).groups, [['BS-20', 'BS-30']]);
});

test('agent replies parse from the CLI envelope and fail loud on errors', () => {
  const envelope = JSON.stringify({ result: 'Done.\n{"synced":["BS-2"],"failed":[]}', total_cost_usd: 0.42 });
  assert.deepEqual(parseAgentJson(envelope), { data: { synced: ['BS-2'], failed: [] }, cost: 0.42 });
  const twice = '{"updated":{"BS-2":null}}\nCorrection: {braces} in prose.\n{"updated":{},"missing":["BS-2"]}';
  assert.deepEqual(parseAgentJson(JSON.stringify({ result: twice })).data, { updated: {}, missing: ['BS-2'] });
  assert.throws(() => parseAgentJson(JSON.stringify({ result: 'boom', is_error: true })), /agent reported an error/);
  assert.throws(() => parseAgentJson(JSON.stringify({ result: '{"error":"search failed"}' })), /search failed/);
  assert.throws(() => parseAgentJson(JSON.stringify({ result: 'no json here' })), /no JSON/);
});

test('every agent in the run uses the configured model and effort', () => {
  const lead = buildLeadArgs(RUN, { mcpConfigPath: 'm.json', agentsPath: 'a.json' });
  assert.equal(lead[lead.indexOf('--model') + 1], RUN.model);
  assert.equal(lead[lead.indexOf('--effort') + 1], RUN.effort);
  assert.equal(lead[lead.indexOf('--permission-mode') + 1], 'dontAsk');

  const syncer = buildAgentsJson(RUN)['ticket-syncer'];
  assert.equal(syncer.model, RUN.model);
  assert.equal(syncer.effort, RUN.effort);
  assert.equal(leadEnv(RUN).CLAUDE_CODE_SUBAGENT_MODEL, RUN.model);
  assert.equal(leadEnv(RUN).BROMPTON_RUN_MODE, 'scout');

  const probe = buildClaudeReadArgs({ model: RUN.model, effort: RUN.effort, mcpConfigPath: 'm.json' });
  assert.equal(probe[probe.indexOf('--effort') + 1], RUN.effort);
});

test('no agent in the run can write to Jira', () => {
  const lead = buildLeadArgs(RUN, { mcpConfigPath: 'm.json', agentsPath: 'a.json' });
  const allowed = lead.slice(lead.indexOf('--allowedTools') + 1, lead.indexOf('--disallowedTools'));
  const syncerTools = buildAgentsJson(RUN)['ticket-syncer'].tools;
  for (const tool of [...allowed, ...syncerTools].filter((t) => t.startsWith('mcp__'))) {
    assert.doesNotMatch(tool, /write|destructive|edit|create|add|transition/i);
  }
  assert.ok(lead.includes('mcp__atlassian__executeWrite'));
});

test('the lead prompt carries the plan and the parallel cap', () => {
  const prompt = buildLeadPrompt({ groups: [['BS-20', 'BS-30'], ['BS-50']] }, RUN);
  assert.match(prompt, /Group 1: BS-20 → BS-30/);
  assert.match(prompt, /Group 2: BS-50/);
  assert.match(prompt, /at most 3 subagents at once/);
});

// ---------------------------------------------------------------------------
// Loop and cost guards
// ---------------------------------------------------------------------------

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { acknowledgeLocal, canAcknowledgeLocally } from './jira-sync.mjs';
import { buildTriageArgs, buildTriagePrompt, capPlan, carriedOverTickets, jiraStateSeenBy, triageKind } from './auto-sync.mjs';

const stale = (types, extra = {}) => ({
  jiraSync: { stale: true, pendingChanges: types.map((type) => ({ type, summary: `${type} by Ana: text` })), ...extra },
});

test('triage: status-only changes are cleared free, comments go to one cheap call, real edits sync', () => {
  assert.equal(triageKind(stale(['ISSUE_UPDATED'])), 'ack');
  assert.equal(triageKind(stale(['NEW_COMMENT', 'ISSUE_UPDATED'])), 'comments');
  assert.equal(triageKind(stale(['NEW_COMMENT', 'AC_UPDATED'])), 'sync');
  assert.equal(triageKind(stale(['EPIC_UPDATED'])), 'sync');
  assert.equal(triageKind(stale(['NO_BASELINE', 'ISSUE_UPDATED'])), 'sync');
  assert.equal(triageKind({ ...stale(['ISSUE_UPDATED']), siblingSync: { stale: true } }), 'sync');
  assert.equal(triageKind({ jiraSync: { stale: false } }), 'none');
});

test('the comment triage call has no tools and uses the run model and effort', () => {
  const args = buildTriageArgs(RUN);
  assert.deepEqual(args.slice(args.indexOf('--tools'), args.indexOf('--tools') + 2), ['--tools', '']);
  assert.equal(args[args.indexOf('--model') + 1], RUN.model);
  assert.equal(args[args.indexOf('--effort') + 1], RUN.effort);
  const prompt = buildTriagePrompt([['BS-7', { title: 'Store list', openPoQuestionsCount: 2, ...stale(['NEW_COMMENT']) }]]);
  assert.match(prompt, /## BS-7: Store list\nOpen PO questions: 2/);
  assert.match(prompt, /NEW_COMMENT by Ana/);
});

test('the per-run cap keeps whole contract groups and defers the rest', () => {
  const { plan, deferred } = capPlan({ groups: [['BS-1', 'BS-2', 'BS-3'], ['BS-4'], ['BS-5', 'BS-6'], ['BS-7']] }, 4);
  assert.deepEqual(plan.groups, [['BS-1', 'BS-2', 'BS-3'], ['BS-4']]);
  assert.deepEqual(deferred, ['BS-5', 'BS-6', 'BS-7']);
  assert.deepEqual(capPlan({ groups: [['BS-1', 'BS-2', 'BS-3']] }, 2).plan.groups, [['BS-1', 'BS-2', 'BS-3']]);
});

test('an interrupted run hands its synced tickets to the next run instead of re-syncing them', () => {
  assert.deepEqual(carriedOverTickets({ state: 'acknowledging', result: { synced: ['BS-1'] } }), ['BS-1']);
  assert.deepEqual(carriedOverTickets({ state: 'done', result: { synced: ['BS-1'] } }), []);
  assert.deepEqual(carriedOverTickets(null), []);
  const js = { pendingLive: { issueUpdated: '2026-11-07T09:00:00Z', lastCommentUpdated: '2026-11-06T09:00:00Z' } };
  assert.equal(jiraStateSeenBy(js, '2026-11-07T09:25:00Z'), true);
  assert.equal(jiraStateSeenBy(js, '2026-11-07T08:00:00Z'), false, 'a Jira change after the sync began is not swallowed');
});

test('the lead and its subagents cannot run the Jira check or full ack, only ack-local', () => {
  const lead = buildLeadArgs(RUN, { mcpConfigPath: 'm.json', agentsPath: 'a.json' });
  const denied = lead.slice(lead.indexOf('--disallowedTools') + 1);
  assert.ok(denied.includes('Bash(node dashboard/jira-sync.mjs ack *)'));
  assert.ok(denied.includes('Bash(node dashboard/jira-sync.mjs check*)'));
  assert.ok(lead.includes('Bash(node dashboard/jira-sync.mjs ack-local *)'));
  assert.doesNotMatch(buildLeadPrompt({ groups: [['BS-1']] }, RUN), /auto-sync\.mjs plan/);
});

test('ack-local takes the stored Jira read as the baseline without reading Jira', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-sync-ack-'));
  const prev = process.env.BROMPTON_TEST_SCRATCH_DIR;
  process.env.BROMPTON_TEST_SCRATCH_DIR = dir;
  try {
    const write = (id, jiraSync) => {
      fs.mkdirSync(path.join(dir, id), { recursive: true });
      fs.writeFileSync(path.join(dir, id, 'manifest.json'), JSON.stringify({ ticketId: id, jiraSync }));
    };
    const pendingLive = {
      issueUpdated: '2026-11-07T09:00:00Z',
      fieldsHashVersion: 2,
      fieldsHash: { summary: 'h1', description: 'h2', acceptanceCriteria: 'h3', storyNotes: null, epicFeatureDescriptions: null },
      commentCount: 4,
    };
    write('BS-1', { issueUpdated: '2026-11-01T00:00:00Z', fieldsHash: { summary: 'old' }, stale: true, pendingChanges: [{ type: 'NEW_COMMENT' }], pendingLive });
    await acknowledgeLocal('BS-1');
    const after = JSON.parse(fs.readFileSync(path.join(dir, 'BS-1', 'manifest.json'), 'utf8')).jiraSync;
    assert.equal(after.stale, false);
    assert.deepEqual(after.pendingChanges, []);
    assert.equal(after.issueUpdated, pendingLive.issueUpdated);
    assert.equal(after.commentCount, 4);
    assert.equal(after.pendingLive, undefined);

    write('BS-2', { issueUpdated: '2026-11-01T00:00:00Z', fieldsHash: { summary: 'old' }, stale: true, pendingChanges: [{ type: 'NEW_COMMENT' }] });
    assert.equal(canAcknowledgeLocally(JSON.parse(fs.readFileSync(path.join(dir, 'BS-2', 'manifest.json'), 'utf8')).jiraSync), false);
    await assert.rejects(() => acknowledgeLocal('BS-2'), /no stored Jira read/);
  } finally {
    if (prev === undefined) delete process.env.BROMPTON_TEST_SCRATCH_DIR;
    else process.env.BROMPTON_TEST_SCRATCH_DIR = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Startup run vs. the bell's Sync now button (no scheduled check exists)
// ---------------------------------------------------------------------------

import { runAutoSync } from './auto-sync.mjs';

async function withSyncSandbox(manifests, { probe, mcp }, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-sync-run-'));
  for (const m of manifests) {
    fs.mkdirSync(path.join(dir, m.ticketId));
    fs.writeFileSync(path.join(dir, m.ticketId, 'manifest.json'), JSON.stringify(m));
  }
  fs.writeFileSync(path.join(dir, '_probe.json'), JSON.stringify(probe));
  fs.writeFileSync(path.join(dir, '_mcp.json'), JSON.stringify(mcp));
  const keys = ['BROMPTON_TEST_SCRATCH_DIR', 'BROMPTON_TEST_PROBE_JSON', 'BROMPTON_TEST_MCP_JSON', 'JIRA_AUTO_SYNC'];
  const prev = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  process.env.BROMPTON_TEST_SCRATCH_DIR = dir;
  process.env.BROMPTON_TEST_PROBE_JSON = path.join(dir, '_probe.json');
  process.env.BROMPTON_TEST_MCP_JSON = path.join(dir, '_mcp.json');
  process.env.JIRA_AUTO_SYNC = 'off';
  try {
    return await fn(dir);
  } finally {
    for (const k of keys) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const emptyJira = { probe: { updated: {}, missing: [] }, mcp: { cloudId: '', tickets: {}, epics: {} } };

test('JIRA_AUTO_SYNC=off skips the startup run but Sync now still runs', async () => {
  await withSyncSandbox([], emptyJira, async () => {
    const startup = await runAutoSync();
    assert.equal(startup.skipped, 'JIRA_AUTO_SYNC is off');
    const manual = await runAutoSync({ manual: true });
    assert.equal(manual.state, 'done');
    assert.equal(manual.trigger, 'manual');
  });
});

test('a second Sync now click while a run is in flight is refused', async () => {
  await withSyncSandbox([], emptyJira, async () => {
    const first = runAutoSync({ manual: true });
    const second = await runAutoSync({ manual: true });
    assert.equal(second.skipped, 'a sync is already running');
    assert.equal((await first).state, 'done');
  });
});

test('a ticket with no Jira baseline gets one from the confirm read', async () => {
  const updated = '2026-11-01T10:00:00.000+0000';
  await withSyncSandbox(
    [{ ticketId: 'BS-9101', title: 'No baseline yet', status: 'REFINED' }],
    {
      probe: { updated: { 'BS-9101': updated }, missing: [] },
      mcp: {
        cloudId: '',
        tickets: {
          'BS-9101': { issueUpdated: updated, summary: 'S', description: 'D', acceptanceCriteria: null, storyNotes: null, comments: [] },
        },
        epics: {},
      },
    },
    async (dir) => {
      const status = await runAutoSync({ manual: true });
      assert.equal(status.state, 'done');
      const m = JSON.parse(fs.readFileSync(path.join(dir, 'BS-9101', 'manifest.json'), 'utf8'));
      assert.equal(m.jiraSync.issueUpdated, updated);
      assert.equal(m.jiraSync.stale, false);
      assert.equal('lastCheckedSlot' in m.jiraSync, false);
    }
  );
});
