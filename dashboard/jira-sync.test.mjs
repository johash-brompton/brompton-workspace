import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  FIELDS_HASH_VERSION,
  LOCK_STALE_AFTER_MS,
  normalizeFieldText,
  sameInstant,
  acknowledgeTicket,
  acquireLock,
  buildFingerprintFromMcpPayload,
  checkTicketWithLive,
  CollectorReplyError,
  diffFingerprint,
  isUsableFingerprint,
  listCheckableTicketIds,
  parseAgentMcpPayload,
  readWithRetry,
  payloadToFingerprintMap,
  targetsFor,
} from './jira-sync.mjs';

function deadPid() {
  for (let pid = 1_000_000; pid < 1_002_000; pid += 1) {
    try {
      process.kill(pid, 0);
    } catch (err) {
      if (err.code !== 'EPERM') return pid;
    }
  }
  throw new Error('could not find an unused pid');
}

test('drift notifications name the blueprint only when it exists', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jira-targets-'));
  const prior = process.env.BROMPTON_TEST_SCRATCH_DIR;
  process.env.BROMPTON_TEST_SCRATCH_DIR = dir;
  try {
    const manifest = { ticketId: 'BS-1', openPoQuestionsCount: 0 };
    fs.mkdirSync(path.join(dir, 'BS-1'));
    fs.writeFileSync(path.join(dir, 'BS-1', 'agent-tech-spec.md'), '# Spec');
    assert.equal(targetsFor(manifest, 'AC_UPDATED').includes('implementation-plan.json'), false);
    fs.writeFileSync(path.join(dir, 'BS-1', 'implementation-plan.json'), '{}');
    assert.deepEqual(targetsFor(manifest, 'AC_UPDATED'), [
      'brief.md',
      'po-questions.md',
      'agent-tech-spec.md',
      'implementation-plan.json',
    ]);
  } finally {
    if (prior === undefined) delete process.env.BROMPTON_TEST_SCRATCH_DIR;
    else process.env.BROMPTON_TEST_SCRATCH_DIR = prior;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a DONE ticket stays in the Jira check list until shippedTo is set', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jira-shipped-'));
  const prior = process.env.BROMPTON_TEST_SCRATCH_DIR;
  process.env.BROMPTON_TEST_SCRATCH_DIR = dir;
  try {
    fs.mkdirSync(path.join(dir, 'BS-1'));
    fs.writeFileSync(path.join(dir, 'BS-1', 'manifest.json'), '{"workflowStage":"DONE"}');
    fs.mkdirSync(path.join(dir, 'BS-2'));
    fs.writeFileSync(path.join(dir, 'BS-2', 'manifest.json'), '{"workflowStage":"DONE","shippedTo":"dev @ 1234abcd"}');
    assert.deepEqual(await listCheckableTicketIds(), ['BS-1']);
  } finally {
    if (prior === undefined) delete process.env.BROMPTON_TEST_SCRATCH_DIR;
    else process.env.BROMPTON_TEST_SCRATCH_DIR = prior;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a manifest with a UTF-8 BOM stays in the Jira check list', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jira-bom-'));
  const prior = process.env.BROMPTON_TEST_SCRATCH_DIR;
  process.env.BROMPTON_TEST_SCRATCH_DIR = dir;
  try {
    fs.mkdirSync(path.join(dir, 'BS-1'));
    fs.writeFileSync(path.join(dir, 'BS-1', 'manifest.json'), '﻿{"workflowStage":"IN_REVIEW"}');
    assert.deepEqual(await listCheckableTicketIds(), ['BS-1']);
  } finally {
    if (prior === undefined) delete process.env.BROMPTON_TEST_SCRATCH_DIR;
    else process.env.BROMPTON_TEST_SCRATCH_DIR = prior;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a lock from a dead process is replaced', async () => {
  const lockFile = path.join(os.tmpdir(), `jira-lock-dead-${process.pid}.json`);
  const pid = deadPid();
  fs.writeFileSync(lockFile, `${JSON.stringify({ pid, at: new Date().toISOString() })}\n`);
  try {
    assert.equal(await acquireLock(lockFile), true);
    const replaced = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
    assert.equal(replaced.pid, process.pid);
  } finally {
    fs.rmSync(lockFile, { force: true });
  }
});

test('a lock from a live process is kept', async () => {
  const lockFile = path.join(os.tmpdir(), `jira-lock-live-${process.pid}.json`);
  fs.writeFileSync(lockFile, `${JSON.stringify({ pid: process.pid, at: new Date().toISOString() })}\n`);
  try {
    assert.equal(await acquireLock(lockFile), false);
    const kept = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
    assert.equal(kept.pid, process.pid);
  } finally {
    fs.rmSync(lockFile, { force: true });
  }
});

test('a lock older than the check timeout is replaced even if the pid is alive', async () => {
  const lockFile = path.join(os.tmpdir(), `jira-lock-old-${process.pid}.json`);
  const at = new Date(Date.now() - LOCK_STALE_AFTER_MS - 1000).toISOString();
  fs.writeFileSync(lockFile, `${JSON.stringify({ pid: process.pid, at })}\n`);
  try {
    assert.equal(await acquireLock(lockFile), true);
    const replaced = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
    assert.notEqual(replaced.at, at);
  } finally {
    fs.rmSync(lockFile, { force: true });
  }
});

test('an unreadable lock is replaced', async () => {
  const lockFile = path.join(os.tmpdir(), `jira-lock-bad-${process.pid}.json`);
  fs.writeFileSync(lockFile, '{not-json');
  try {
    assert.equal(await acquireLock(lockFile), true);
  } finally {
    fs.rmSync(lockFile, { force: true });
  }
});

test('a missing ticket is reported on its own and the rest are fingerprinted', () => {
  const { fingerprints, errors } = payloadToFingerprintMap(
    [
      { ticketId: 'BS-99998', parentEpicId: null },
      { ticketId: 'BS-1461', parentEpicId: null },
    ],
    {
      tickets: {
        'BS-99998': {
          issueUpdated: '2026-10-01T10:00:00.000+0000',
          summary: 'Verify ticket',
          description: 'Desc v1',
          acceptanceCriteria: 'AC v1',
          storyNotes: 'Notes v1',
          comments: [],
        },
      },
      epics: {},
    }
  );
  assert.equal(fingerprints.has('BS-99998'), true);
  assert.equal(fingerprints.has('BS-1461'), false);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].ticketId, 'BS-1461');
  assert.match(errors[0].error, /Missing ticket BS-1461/);
});

function sampleTicket(overrides = {}) {
  return {
    issueUpdated: '2026-10-21T10:00:00.000+0000',
    summary: 'Title',
    description: 'Description',
    acceptanceCriteria: 'AC',
    storyNotes: 'Notes',
    comments: [],
    ...overrides,
  };
}

const epicRaw = { epicUpdated: '2026-10-21T09:00:00.000+0000', featureDescriptions: 'Epic text' };

function fingerprint(ticketId, raw, epic = epicRaw) {
  return buildFingerprintFromMcpPayload(ticketId, raw, epic);
}

const liveFixture = fingerprint('BS-3804', sampleTicket({ issueUpdated: '2026-10-13T06:42:38.014+0100' }));

test('a null skeleton is rejected and is not a fingerprint', () => {
  const { fingerprints, errors } = payloadToFingerprintMap(
    [{ ticketId: 'BS-3804', parentEpicId: 'BS-3798' }],
    {
      cloudId: '',
      tickets: {
        'BS-3804': {
          issueUpdated: null,
          summary: null,
          description: null,
          acceptanceCriteria: null,
          storyNotes: null,
          comments: [],
        },
      },
      epics: { 'BS-3798': { epicUpdated: null, featureDescriptions: null } },
    }
  );
  assert.equal(fingerprints.size, 0);
  assert.equal(errors[0].ticketId, 'BS-3804');
  assert.equal(isUsableFingerprint({ issueUpdated: null, fieldsHash: { summary: null } }), false);
});

test('empty strings are rejected and are not a fingerprint', () => {
  const { fingerprints, errors } = payloadToFingerprintMap(
    [{ ticketId: 'BS-3801', parentEpicId: null }],
    {
      tickets: {
        'BS-3801': {
          issueUpdated: '',
          summary: '',
          description: '',
          acceptanceCriteria: '',
          storyNotes: '',
          comments: [],
        },
      },
      epics: {},
    }
  );
  assert.equal(fingerprints.size, 0);
  assert.equal(errors[0].ticketId, 'BS-3801');
});

test('a collector failure is rejected', () => {
  assert.throws(
    () =>
      parseAgentMcpPayload(
        JSON.stringify({
          collectionStatus: 'failed',
          collectionReason: 'Atlassian MCP unavailable',
          tickets: { 'BS-3804': { issueUpdated: '2026-10-13T06:42:38.014+0100' } },
        })
      ),
    /Atlassian MCP unavailable/
  );
  assert.throws(
    () => parseAgentMcpPayload(JSON.stringify({ error: 'Atlassian MCP unavailable' })),
    /Atlassian MCP unavailable/
  );
});

test('trailing prose after a result JSON is rejected', () => {
  const skeleton = JSON.stringify({
    cloudId: 'abc',
    tickets: {
      'BS-3804': {
        issueUpdated: '2026-10-13T06:42:38.014+0100',
        summary: 'Title',
        description: 'Description',
        acceptanceCriteria: 'AC',
        storyNotes: 'Notes',
        comments: [],
      },
    },
    epics: {},
  });
  const envelope = JSON.stringify({ result: `${skeleton}\n\nI could not read Jira.` });
  assert.throws(() => parseAgentMcpPayload(envelope), /trailing text.*I could not read Jira/);
});

test('a reply that is not JSON names the parse error and the end of the reply', () => {
  const envelope = JSON.stringify({ result: '{"tickets": {"BS-3804": {"summary": "bad \\[ escape"}}}' });
  assert.throws(() => parseAgentMcpPayload(envelope), /not the collector JSON: .*escaped character.*reply ends/);
});

test('a collector reply wrapped in one ```json fence is read (2026-11-18 failure shape)', () => {
  const inner = JSON.stringify({
    cloudId: '4dac0c69-521a-4d56-9afc-653c1cc2f59f',
    tickets: {
      'BS-3801': {
        issueUpdated: '2026-11-11T07:41:40.656+0000',
        summary: 'Request page',
        description: 'Uses ``` inside markdown',
        acceptanceCriteria: 'h3. Reference\nPrototype: Test ride visibility v1.4 (mobile)',
        storyNotes: null,
        comments: [],
      },
    },
    epics: {},
  });
  const tagged = JSON.stringify({ result: '```json\n' + inner + '\n```', total_cost_usd: 0.004 });
  assert.equal(parseAgentMcpPayload(tagged).tickets['BS-3801'].issueUpdated, '2026-11-11T07:41:40.656+0000');
  const bare = JSON.stringify({ result: '```\r\n' + inner + '\r\n```\n' });
  assert.equal(parseAgentMcpPayload(bare).tickets['BS-3801'].summary, 'Request page');
});

test('a fence that does not wrap the whole collector reply still fails loudly', () => {
  const inner = '{"tickets":{"BS-1":{"summary":"x"}}}';
  for (const result of [
    '```json\n' + inner + '\n```\n\nI could not read Jira.',
    '```yaml\n' + inner + '\n```',
    '```json\nnot json at all\n```',
  ]) {
    assert.throws(() => parseAgentMcpPayload(JSON.stringify({ result })), CollectorReplyError, result);
  }
});

function goodStdout() {
  return JSON.stringify({
    result: JSON.stringify({
      cloudId: 'abc',
      tickets: {
        'BS-3804': {
          issueUpdated: '2026-10-13T06:42:38.014+0100',
          summary: 'Title',
          description: 'Description',
          acceptanceCriteria: 'AC',
          storyNotes: 'Notes',
          comments: [],
        },
      },
      epics: {},
    }),
  });
}

test('an unreadable reply is saved and read once more', async () => {
  const failureFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jira-retry-')), 'last-failure.txt');
  const replies = [JSON.stringify({ result: '{"tickets":{}}\n\nI could not read Jira.' }), goodStdout()];
  let reads = 0;
  const payload = await readWithRetry(async () => replies[reads++], { failureFile });
  assert.equal(reads, 2);
  assert.equal(payload.tickets['BS-3804'].summary, 'Title');
  assert.match(fs.readFileSync(failureFile, 'utf8'), /attempt 1 of 2[\s\S]*I could not read Jira/);
});

test('two unreadable replies fail with the reason and the saved file', async () => {
  const failureFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jira-retry-')), 'last-failure.txt');
  let reads = 0;
  await assert.rejects(
    readWithRetry(async () => { reads += 1; return JSON.stringify({ result: 'No tools were available.' }); }, { failureFile }),
    /not the collector JSON.*2 reads failed, last reply saved to/
  );
  assert.equal(reads, 2);
});

test('a collector-reported failure is not read again', async () => {
  let reads = 0;
  await assert.rejects(
    readWithRetry(async () => { reads += 1; return JSON.stringify({ error: 'Atlassian MCP unavailable' }); }, {
      failureFile: path.join(os.tmpdir(), 'unused-jira-failure.txt'),
    }),
    /Atlassian MCP unavailable/
  );
  assert.equal(reads, 1);
});

test('progress narration before the result JSON is skipped', () => {
  const skeleton = JSON.stringify({
    cloudId: 'abc',
    tickets: {
      'BS-3804': {
        issueUpdated: '2026-10-13T06:42:38.014+0100',
        summary: 'Title',
        description: 'Description',
        acceptanceCriteria: 'AC',
        storyNotes: 'Notes',
        comments: [],
      },
    },
    epics: {},
  });
  const narration = 'Fetching Jira data via read-only Atlassian MCP calls.\n\n\nLoading comments via executeRead.\n\n\n';
  const payload = parseAgentMcpPayload(JSON.stringify({ result: `${narration}${skeleton}` }));
  assert.equal(payload.tickets['BS-3804'].summary, 'Title');

  const failure = JSON.stringify({ result: `${narration}{"error":"getJiraIssue was rejected"}` });
  assert.throws(() => parseAgentMcpPayload(failure), /getJiraIssue was rejected/);
});

test('a prompt template echo is rejected', () => {
  assert.throws(
    () =>
      parseAgentMcpPayload(
        JSON.stringify({
          cloudId: 'abc',
          tickets: {
            'BS-XXXX': {
              issueUpdated: '2026-10-13T06:42:38.014+0100',
              summary: 's',
              description: 'd',
              acceptanceCriteria: 'a',
              storyNotes: 'n',
              comments: [],
            },
          },
        })
      ),
    /template/
  );
  assert.throws(
    () =>
      parseAgentMcpPayload(
        JSON.stringify({
          cloudId: 'abc',
          tickets: {
            'BS-3804': {
              issueUpdated: 'ISO-8601 from Jira',
              summary: 's',
              description: 'd',
              acceptanceCriteria: 'a',
              storyNotes: 'n',
              comments: [],
            },
          },
        })
      ),
    /updated time/
  );
});

test('a stored null baseline is not a clean diff', () => {
  const diff = diffFingerprint(
    { ticketId: 'BS-3804', lastUpdated: '2026-10-21' },
    { issueUpdated: null, commentCount: 0, fieldsHash: { summary: null } },
    liveFixture
  );
  assert.equal(diff.baselineMissing, true);
  assert.equal(diff.changes.length, 0);
});

test('a baseline with timestamps and no fieldsHash is not a clean diff', () => {
  const diff = diffFingerprint(
    { ticketId: 'BS-3799', lastUpdated: '2026-10-22' },
    { issueUpdated: '2026-10-22T16:22:17.352+0100', commentCount: 0 },
    liveFixture
  );
  assert.equal(diff.baselineMissing, true);
});

test('a new comment and an AC edit are both reported after a valid baseline', () => {
  const manifest = { ticketId: 'BS-3804', lastUpdated: '2026-10-21' };
  const baseRaw = sampleTicket({
    comments: [
      {
        id: '1',
        author: 'A',
        created: '2026-10-20T10:00:00.000Z',
        updated: '2026-10-20T10:00:00.000Z',
        text: 'First',
      },
    ],
  });
  const validBaseline = fingerprint('BS-3804', baseRaw);
  const liveWithNewComment = fingerprint(
    'BS-3804',
    sampleTicket({
      comments: [
        ...baseRaw.comments,
        {
          id: '2',
          author: 'B',
          created: '2026-10-22T10:00:00.000Z',
          updated: '2026-10-22T10:00:00.000Z',
          text: 'Second',
        },
      ],
    })
  );
  const commentDiff = diffFingerprint(manifest, validBaseline, liveWithNewComment);
  assert.equal(commentDiff.baselineMissing, false);
  assert.ok(commentDiff.changes.some((change) => change.type === 'NEW_COMMENT'));

  const acDiff = diffFingerprint(
    manifest,
    validBaseline,
    fingerprint(
      'BS-3804',
      sampleTicket({
        issueUpdated: '2026-10-22T11:00:00.000+0000',
        acceptanceCriteria: 'AC edited',
        comments: baseRaw.comments,
      })
    )
  );
  assert.ok(acDiff.changes.some((change) => change.type === 'AC_UPDATED'));
});

test('a field hash difference with an unchanged Jira updated time is retyping noise, not an edit', () => {
  const manifest = { ticketId: 'BS-3813', lastUpdated: '2026-11-05' };
  const baseline = fingerprint('BS-3813', sampleTicket());
  const retyped = fingerprint(
    'BS-3813',
    sampleTicket({ issueUpdated: '2026-10-21T10:00:00.000+00:00', storyNotes: 'Notes, retyped' }),
    { ...epicRaw, featureDescriptions: 'Epic text, retyped' }
  );
  assert.deepEqual(diffFingerprint(manifest, baseline, retyped).changes, []);
});

test('the parent Epic edit is reported only when the Epic updated time moved', () => {
  const manifest = { ticketId: 'BS-3813', lastUpdated: '2026-11-05' };
  const baseline = fingerprint('BS-3813', sampleTicket());
  const live = fingerprint('BS-3813', sampleTicket(), {
    epicUpdated: '2026-10-22T09:00:00.000+0000',
    featureDescriptions: 'Epic text edited',
  });
  assert.deepEqual(
    diffFingerprint(manifest, baseline, live).changes.map((c) => c.type),
    ['EPIC_UPDATED']
  );
});

test('field text is hashed after removing zero-width characters and collapsing whitespace', () => {
  assert.equal(normalizeFieldText('### User story\n\n**As a**  PM \n‌'), '### User story **As a** PM');
  const a = fingerprint('BS-1', sampleTicket({ storyNotes: 'Line one\n\nLine two‌' }));
  const b = fingerprint('BS-1', sampleTicket({ storyNotes: 'Line one\nLine two' }));
  assert.equal(a.fieldsHash.storyNotes, b.fieldsHash.storyNotes);
  assert.equal(a.fieldsHashVersion, FIELDS_HASH_VERSION);
});

test('Jira timestamps with +0000 and +00:00 are the same instant', () => {
  assert.equal(sameInstant('2026-11-05T08:29:59.482+0000', '2026-11-05T08:29:59.482+00:00'), true);
  assert.equal(sameInstant('2026-11-05T08:29:59.482+0000', '2026-11-05T08:30:00.000+0000'), false);
});

test('a version 1 baseline reports a moved issue once, without naming fields', () => {
  const manifest = { ticketId: 'BS-3813', lastUpdated: '2026-11-05' };
  const { fieldsHashVersion, ...v1 } = fingerprint('BS-3813', sampleTicket());
  v1.fieldsHash = { ...v1.fieldsHash, storyNotes: 'old-raw-hash' };
  const unchanged = fingerprint('BS-3813', sampleTicket());
  assert.deepEqual(diffFingerprint(manifest, v1, unchanged).changes, []);
  const moved = fingerprint('BS-3813', sampleTicket({ issueUpdated: '2026-11-06T08:00:00.000+0000' }));
  assert.deepEqual(diffFingerprint(manifest, v1, moved).changes.map((c) => c.type), ['ISSUE_UPDATED']);
});

test('an issueUpdated change with the same hashes is reported', () => {
  const manifest = { ticketId: 'BS-3811', lastUpdated: '2026-10-21' };
  const baseline = fingerprint('BS-3811', sampleTicket());
  const live = fingerprint('BS-3811', sampleTicket({ issueUpdated: '2026-10-22T10:37:00.000+0000' }));
  const diff = diffFingerprint(manifest, baseline, live);
  assert.equal(diff.baselineMissing, false);
  assert.ok(diff.changes.some((change) => change.type === 'ISSUE_UPDATED'));
});

test('a null baseline is rebuilt and surfaces an issue update with no new comment', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jira-rebuild-'));
  const manifestPath = path.join(dir, 'manifest.json');
  const manifest = {
    ticketId: 'BS-3811',
    lastUpdated: '2026-10-21',
    jiraSync: {
      lastSyncedAt: '2026-10-23T11:23:02.000Z',
      issueUpdated: null,
      commentCount: 0,
      fieldsHash: {
        summary: null,
        description: null,
        acceptanceCriteria: null,
        storyNotes: null,
        epicFeatureDescriptions: null,
      },
      stale: false,
      pendingChanges: [],
    },
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  const live = fingerprint(
    'BS-3811',
    sampleTicket({ issueUpdated: '2026-10-22T10:37:00.000+0000', summary: 'Technical analysis edited' })
  );
  try {
    const result = await checkTicketWithLive(manifest, manifestPath, live);
    assert.equal(result.stale, true);
    assert.ok(result.changes.some((change) => change.type === 'NO_BASELINE'));
    assert.ok(result.changes.some((change) => change.type === 'ISSUE_UPDATED'));
    const saved = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.equal(saved.jiraSync.issueUpdated, '2026-10-22T10:37:00.000+0000');
    assert.equal(typeof saved.jiraSync.fieldsHash.summary, 'string');
    assert.equal(saved.jiraSync.stale, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('ack refuses an empty payload and leaves a good baseline', async () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'jira-ack-'));
  const ticketDir = path.join(scratch, 'BS-3804');
  fs.mkdirSync(ticketDir);
  const manifestPath = path.join(ticketDir, 'manifest.json');
  const manifest = {
    ticketId: 'BS-3804',
    parentEpicId: 'BS-3798',
    lastUpdated: '2026-10-21',
    workflowStage: 'REFINING',
    jiraSync: {
      lastSyncedAt: '2026-10-22T11:30:00.000Z',
      issueUpdated: '2026-10-13T06:42:38.014+0100',
      commentCount: 1,
      fieldsHash: {
        summary: 'abc123abc123',
        description: 'def456def456',
        acceptanceCriteria: 'ghi789ghi789',
        storyNotes: 'jkl012jkl012',
        epicFeatureDescriptions: 'mno345mno345',
      },
      stale: true,
      pendingChanges: [{ type: 'NEW_COMMENT', summary: 'keep me' }],
    },
  };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  const before = fs.readFileSync(manifestPath);
  const fixture = path.join(scratch, 'empty.json');
  fs.writeFileSync(
    fixture,
    JSON.stringify({
      cloudId: '',
      tickets: {
        'BS-3804': {
          issueUpdated: null,
          summary: null,
          description: null,
          acceptanceCriteria: null,
          storyNotes: null,
          comments: [],
        },
      },
      epics: { 'BS-3798': { epicUpdated: null, featureDescriptions: null } },
    })
  );
  const prevScratch = process.env.BROMPTON_TEST_SCRATCH_DIR;
  const prevFixture = process.env.BROMPTON_TEST_MCP_JSON;
  process.env.BROMPTON_TEST_SCRATCH_DIR = scratch;
  process.env.BROMPTON_TEST_MCP_JSON = fixture;
  try {
    await assert.rejects(() => acknowledgeTicket('BS-3804'));
    assert.deepEqual(fs.readFileSync(manifestPath), before);
  } finally {
    if (prevScratch === undefined) delete process.env.BROMPTON_TEST_SCRATCH_DIR;
    else process.env.BROMPTON_TEST_SCRATCH_DIR = prevScratch;
    if (prevFixture === undefined) delete process.env.BROMPTON_TEST_MCP_JSON;
    else process.env.BROMPTON_TEST_MCP_JSON = prevFixture;
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('the fingerprint keeps the epic prototype links so check-prototype can compare them, outside the Jira diff', () => {
  const fp = buildFingerprintFromMcpPayload(
    'BS-3812',
    { issueUpdated: '2026-11-05T10:00:00.000+0000', summary: 'Copy keys', comments: [] },
    {
      epicUpdated: '2026-10-27T09:19:00.000+0000',
      featureDescriptions:
        'Prototype (DO NOT USE) https://bitmassive.github.io/mockups/online-booking-1.4.html#future/testride\nNew prototype - https://bitmassive.github.io/mockups/online-booking-1.8.html#future/testride',
    }
  );
  assert.deepEqual(fp.epicPrototypeUrls, [
    'https://bitmassive.github.io/mockups/online-booking-1.4.html',
    'https://bitmassive.github.io/mockups/online-booking-1.8.html',
  ]);
  const noEpic = buildFingerprintFromMcpPayload('BS-1', { issueUpdated: 'x', summary: 's', comments: [] }, null);
  assert.equal('epicPrototypeUrls' in noEpic, false);
});
