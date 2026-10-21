#!/usr/bin/env node
// Automated verification for the Brompton Agentic Engineering Workspace.
// Runs locally via `npm test` and in GitHub Actions CI (.github/workflows/ci.yml).
//
// Checks:
//   1. 75-Line Rule Cap: Every .cursor/rules/*.mdc file is <= 75 lines (AGENTS.md §4.7).
//   2. Dual-Host Mirror Parity: .cursor/skills and .cursor/agents match .claude/skills and .claude/agents.
//   3. Runtime Shell Safety Guard Self-Test: Verifies guard-shell.mjs blocks git mutations,
//      gh PR creation, and Jira write calls while allowing read-only commands in both hook schemas.
//   4. Ticket Manifest Integrity: Verifies every .scratch/work/BS-*/manifest.json parses cleanly
//      and has required fields + existing artifact files.
//   5. Jira MCP sync: parseAgentMcpPayload, baseline + stale diff via BROMPTON_TEST_MCP_JSON fixture.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE = path.resolve(__dirname, '..');

let failures = 0;

function pass(msg) {
  console.log(`  [PASS] ${msg}`);
}

function fail(msg) {
  console.error(`  [FAIL] ${msg}`);
  failures++;
}

function listFilesRelative(rootDir, currentDir = rootDir) {
  if (!fs.existsSync(currentDir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRelative(rootDir, full));
    } else if (entry.isFile()) {
      results.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

// 1. 75-Line Rule Cap Check ---------------------------------------------------------------
console.log('== 1. Checking .cursor/rules/*.mdc 75-line cap (AGENTS.md §4.7)');
const rulesDir = path.join(WORKSPACE, '.cursor', 'rules');
if (!fs.existsSync(rulesDir)) {
  fail('Missing .cursor/rules directory');
} else {
  const ruleFiles = fs.readdirSync(rulesDir).filter((f) => f.endsWith('.mdc'));
  for (const file of ruleFiles) {
    const content = fs.readFileSync(path.join(rulesDir, file), 'utf8').replace(/\r\n/g, '\n');
    const lines = content.endsWith('\n')
      ? content.slice(0, -1).split('\n').length
      : content.split('\n').length;
    if (lines <= 75) {
      pass(`${file}: ${lines}/75 lines`);
    } else {
      fail(`${file}: ${lines}/75 lines (exceeds 75-line cap)`);
    }
  }
}

// 2. Dual-Host Mirror Parity Check --------------------------------------------------------
console.log('\n== 2. Checking .cursor/ <-> .claude/ mirror parity');
for (const folder of ['skills', 'agents']) {
  const srcRoot = path.join(WORKSPACE, '.cursor', folder);
  const dstRoot = path.join(WORKSPACE, '.claude', folder);
  const srcFiles = listFilesRelative(srcRoot);
  const dstFiles = listFilesRelative(dstRoot);

  if (JSON.stringify(srcFiles) !== JSON.stringify(dstFiles)) {
    fail(
      `.cursor/${folder} and .claude/${folder} file lists differ. Run \`npm run setup\` to re-mirror.`
    );
    continue;
  }

  let contentMismatch = false;
  for (const rel of srcFiles) {
    const a = fs.readFileSync(path.join(srcRoot, rel), 'utf8').replace(/\r\n/g, '\n');
    const b = fs.readFileSync(path.join(dstRoot, rel), 'utf8').replace(/\r\n/g, '\n');
    if (a !== b) {
      fail(`Mirror drift in ${folder}/${rel}. Run \`npm run setup\` to re-mirror.`);
      contentMismatch = true;
    }
  }
  if (!contentMismatch) {
    pass(`.cursor/${folder} <-> .claude/${folder} (${srcFiles.length} files identical)`);
  }
}

// 3. Safety Guard Self-Test ---------------------------------------------------------------
console.log('\n== 3. Running Shell Safety Guard self-tests (scripts/hooks/guard-shell.mjs)');
const guardScript = path.join(WORKSPACE, 'scripts', 'hooks', 'guard-shell.mjs');
const testCases = [
  {
    name: 'Blocks git commit (Cursor beforeShellExecution schema)',
    input: { command: 'git commit -m "ship it"' },
    expectedDecision: 'deny',
    schema: 'cursor',
  },
  {
    name: 'Blocks git -C <repo> push (Claude PreToolUse schema)',
    input: { tool_input: { command: 'git -C brompton-vsf push origin feat/test' } },
    expectedDecision: 'deny',
    schema: 'claude',
  },
  {
    name: 'Blocks gh pr create',
    input: { command: 'gh pr create --title "Test" --body "Test"' },
    expectedDecision: 'deny',
    schema: 'cursor',
  },
  {
    name: 'Blocks mutating Jira REST POST',
    input: {
      tool_input: {
        command: 'curl -X POST https://brompton.atlassian.net/rest/api/3/issue/BS-3799/comment -d "{}"',
      },
    },
    expectedDecision: 'deny',
    schema: 'claude',
  },
  {
    name: 'Allows read-only git status and diff',
    input: { command: 'git status && git diff HEAD' },
    expectedDecision: 'allow',
    schema: 'cursor',
  },
  {
    name: 'Allows read-only Jira GET check',
    input: { tool_input: { command: 'node dashboard/jira-sync.mjs check --slot-aware' } },
    expectedDecision: 'allow',
    schema: 'claude',
  },
];

for (const tc of testCases) {
  const res = spawnSync(process.execPath, [guardScript], {
    input: JSON.stringify(tc.input),
    encoding: 'utf8',
  });
  if (res.status !== 0) {
    fail(`${tc.name}: exited with status ${res.status}`);
    continue;
  }
  let parsed;
  try {
    parsed = JSON.parse((res.stdout || '').trim());
  } catch {
    fail(`${tc.name}: invalid JSON output: ${res.stdout}`);
    continue;
  }
  const actual =
    tc.schema === 'claude'
      ? parsed?.hookSpecificOutput?.permissionDecision
      : parsed?.permission;
  if (actual === tc.expectedDecision) {
    pass(`${tc.name} -> ${actual}`);
  } else {
    fail(`${tc.name}: expected ${tc.expectedDecision}, got ${actual}`);
  }
}

// 4. Ticket Manifest Validation -----------------------------------------------------------
console.log('\n== 4. Validating .scratch/work/BS-*/manifest.json contracts');
const workDir = path.join(WORKSPACE, '.scratch', 'work');
if (fs.existsSync(workDir)) {
  const ticketDirs = fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^BS-\d+$/i.test(d.name))
    .map((d) => d.name)
    .sort();

  for (const dirName of ticketDirs) {
    const manifestPath = path.join(workDir, dirName, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      fail(`${dirName}: missing manifest.json`);
      continue;
    }
    try {
      const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const missing = ['ticketId', 'title', 'workflowStage', 'targetRepositories', 'requirementsSummary'].filter(
        (k) => m[k] === undefined || m[k] === null
      );
      if (missing.length > 0) {
        fail(`${dirName}/manifest.json: missing required fields: ${missing.join(', ')}`);
        continue;
      }
      if (m.ticketId !== dirName) {
        fail(`${dirName}/manifest.json: ticketId (${m.ticketId}) does not match folder name`);
        continue;
      }
      // Verify declared non-null artifact paths exist
      let artifactsOk = true;
      for (const [key, relPath] of Object.entries(m.artifacts || {})) {
        if (!relPath) continue;
        if (!fs.existsSync(path.join(WORKSPACE, relPath))) {
          fail(`${dirName}/manifest.json: artifact '${key}' points to missing file ${relPath}`);
          artifactsOk = false;
        }
      }
      if (artifactsOk) {
        pass(`${dirName}: valid (${m.workflowStage})`);
      }
    } catch (err) {
      fail(`${dirName}/manifest.json: JSON parse error (${err.message})`);
    }
  }
}

// 5. Jira MCP drift detector (fixture-backed) ---------------------------------------------
console.log('\n== 5. Jira MCP sync (dashboard/jira-sync.mjs)');
const jiraSyncUrl = path.join(WORKSPACE, 'dashboard', 'jira-sync.mjs');
const verifyTicketId = 'BS-99998';
const verifyTicketDir = path.join(workDir, verifyTicketId);
const verifyManifestPath = path.join(verifyTicketDir, 'manifest.json');
const baselineFixture = path.join(WORKSPACE, 'scripts', 'fixtures', 'jira-mcp-baseline.json');
const changedFixture = path.join(WORKSPACE, 'scripts', 'fixtures', 'jira-mcp-changed.json');

async function runJiraSyncTests() {
  let jiraMod;
  try {
    jiraMod = await import(pathToFileURL(jiraSyncUrl).href);
  } catch (err) {
    fail(`Could not import jira-sync.mjs: ${err.message}`);
    return;
  }

  try {
    const wrapped = jiraMod.parseAgentMcpPayload(
      JSON.stringify({ result: JSON.stringify(JSON.parse(fs.readFileSync(baselineFixture, 'utf8'))) })
    );
    if (wrapped.tickets?.['BS-99998']) pass('parseAgentMcpPayload extracts tickets from CLI JSON wrapper');
    else fail('parseAgentMcpPayload: missing BS-99998 in wrapped result');
  } catch (err) {
    fail(`parseAgentMcpPayload: ${err.message}`);
  }

  const priorEnv = process.env.BROMPTON_TEST_MCP_JSON;
  const priorSchedule = fs.existsSync(path.join(workDir, '_jira-schedule.json'))
    ? fs.readFileSync(path.join(workDir, '_jira-schedule.json'), 'utf8')
    : null;

  try {
    fs.mkdirSync(verifyTicketDir, { recursive: true });
    fs.writeFileSync(
      verifyManifestPath,
      `${JSON.stringify(
        {
          ticketId: verifyTicketId,
          title: 'Verify MCP sync',
          workflowStage: 'REFINING',
          openPoQuestionsCount: 0,
          lastUpdated: '2026-09-01',
          requirementsSummary: { total: 0, green: 0, red: 0 },
        },
        null,
        2
      )}\n`
    );

    process.env.BROMPTON_TEST_MCP_JSON = baselineFixture;
    const first = await jiraMod.runCheck({ force: true, ticketId: verifyTicketId });
    const m1 = JSON.parse(fs.readFileSync(verifyManifestPath, 'utf8'));
    if (first.checkedCount === 1 && m1.jiraSync?.lastSyncedAt) {
      pass('Fixture baseline creates jiraSync on first check');
    } else {
      fail(`Fixture baseline: expected checkedCount 1, got ${first.checkedCount}`);
    }

    process.env.BROMPTON_TEST_MCP_JSON = changedFixture;
    const second = await jiraMod.runCheck({ force: true, ticketId: verifyTicketId });
    const m2 = JSON.parse(fs.readFileSync(verifyManifestPath, 'utf8'));
    if (m2.jiraSync?.stale === true && (m2.jiraSync.pendingChanges || []).some((c) => c.type === 'AC_UPDATED')) {
      pass('Fixture field change sets jiraSync.stale');
    } else {
      fail('Fixture field change did not set stale / AC_UPDATED');
    }

    process.env.BROMPTON_TEST_MCP_JSON = path.join(WORKSPACE, 'scripts', 'fixtures', 'jira-mcp-invalid.json');
    fs.writeFileSync(process.env.BROMPTON_TEST_MCP_JSON, '{not-json');
    const bad = await jiraMod.runCheck({ force: true, ticketId: verifyTicketId });
    if (bad.errors?.length && bad.checkedCount === 0) {
      pass('Invalid MCP fixture returns errors and checks zero tickets');
    } else {
      fail('Invalid MCP fixture should fail without checking tickets');
    }
  } catch (err) {
    fail(`Jira MCP integration test: ${err.message}`);
  } finally {
    if (priorEnv === undefined) delete process.env.BROMPTON_TEST_MCP_JSON;
    else process.env.BROMPTON_TEST_MCP_JSON = priorEnv;
    try {
      fs.rmSync(verifyTicketDir, { recursive: true, force: true });
      fs.rmSync(path.join(WORKSPACE, 'scripts', 'fixtures', 'jira-mcp-invalid.json'), { force: true });
    } catch {
      // ignore
    }
    if (priorSchedule != null) {
      fs.writeFileSync(path.join(workDir, '_jira-schedule.json'), priorSchedule);
    }
  }
}

await runJiraSyncTests();

console.log('');
if (failures > 0) {
  console.error(`Verification failed with ${failures} error(s).`);
  process.exit(1);
} else {
  console.log('All workspace verification checks passed.');
}
