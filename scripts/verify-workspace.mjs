#!/usr/bin/env node
// Automated verification for the Brompton Agentic Engineering Workspace.
// Runs locally via `npm test` and in GitHub Actions CI (.github/workflows/ci.yml).
//
// Checks:
//   1. 75-Line Rule Cap: Every .cursor/rules/*.mdc file is <= 75 lines (AGENTS.md §4.7).
//   2. Dual-Host Mirror Parity: .cursor/skills and .cursor/agents match .claude/skills and .claude/agents.
//   3. Runtime Shell Safety Guard Self-Test: Verifies guard-shell.mjs blocks git mutations,
//      gh PR creation, and Jira write calls while allowing read-only commands in both hook schemas.
//   4. Ticket Manifest Integrity: Verifies every .scratch/work/{BS,SEC}-*/manifest.json parses cleanly
//      and has required fields + existing artifact files. No ticket JSON file may start with a UTF-8 BOM.
//   4b. Product Owner fences: a closed fence stays plain prose of one or two sentences.
//   4c. Prose tells: brief.md sections 1, 2, 4 and the Product Owner fence (errors fail, warnings print).
//   4d. Cross-story contracts: tables parse and consumes references resolve (sibling changes print).
//   4e. Wiki page properties: every .wiki page has valid frontmatter and an INDEX.md row, and every
//       [[wikilink]] resolves (marked claims print).
//   4f. Wiki concept notes: scripts/wiki-concepts.mjs runs without writing; notes out of date only print,
//       because auto-sync edits manifests unattended.
//   5. Jira MCP sync: parseAgentMcpPayload, baseline + stale diff via BROMPTON_TEST_MCP_JSON fixture.

import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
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
    input: { command: 'git -C brompton-vsf commit -m "ship it"' },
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
    name: 'Blocks gh pr create on a product repo',
    input: { command: 'gh pr create -R Brompton-Bicycle/brompton-vsf --title "Test" --body "Test"' },
    expectedDecision: 'deny',
    schema: 'cursor',
  },
  {
    name: 'Blocks an AWS write (Cursor beforeShellExecution schema)',
    input: { command: 'aws lambda delete-function --function-name br-dev-unused --profile brompton-dev' },
    expectedDecision: 'deny',
    schema: 'cursor',
  },
  {
    name: 'Allows an AWS read (Claude PreToolUse schema)',
    input: { hook_event_name: 'PreToolUse', tool_input: { command: 'aws lambda list-functions --profile marlin-prod' } },
    expectedDecision: 'allow',
    schema: 'claude',
  },
  {
    name: 'Asks before an AWS secret read (Claude PreToolUse schema)',
    input: { hook_event_name: 'PreToolUse', tool_input: { command: 'aws secretsmanager get-secret-value --secret-id x' } },
    expectedDecision: 'ask',
    schema: 'claude',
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
    name: 'Allows a workflow commit in the workspace repo (Claude PreToolUse schema)',
    input: { hook_event_name: 'PreToolUse', cwd: WORKSPACE, tool_input: { command: 'git switch -c workflow/verify && git commit -m "Update rules"' } },
    expectedDecision: 'allow',
    schema: 'claude',
  },
  {
    name: 'Blocks a workflow commit on main in the workspace repo',
    input: { cwd: WORKSPACE, command: 'git switch main && git commit -m "Update rules"' },
    expectedDecision: 'deny',
    schema: 'cursor',
  },
  {
    name: 'Blocks a push to main from the workspace repo',
    input: { cwd: WORKSPACE, command: 'git push origin main' },
    expectedDecision: 'deny',
    schema: 'cursor',
  },
  {
    name: 'Allows read-only git status and diff',
    input: { command: 'git status && git diff HEAD' },
    expectedDecision: 'allow',
    schema: 'cursor',
  },
  {
    name: 'Allows read-only Jira GET check',
    input: { tool_input: { command: 'node dashboard/jira-sync.mjs check BS-3800' } },
    expectedDecision: 'allow',
    schema: 'claude',
  },
  {
    name: 'Allows a Cursor preToolUse payload that starts with a UTF-8 BOM',
    input: {
      hook_event_name: 'preToolUse',
      tool_name: 'Shell',
      tool_input: { command: 'git status' },
    },
    expectedDecision: 'allow',
    schema: 'cursor',
    bom: true,
  },
  {
    name: 'Blocks git commit inside a Cursor preToolUse payload that starts with a UTF-8 BOM',
    input: {
      hook_event_name: 'preToolUse',
      tool_name: 'Shell',
      tool_input: { command: 'git -C brompton-vsf commit -m "ship it"' },
    },
    expectedDecision: 'deny',
    schema: 'cursor',
    bom: true,
  },
  {
    name: 'Allows git fetch --all --prune in a scout run',
    input: { command: 'git fetch --all --prune' },
    expectedDecision: 'allow',
    schema: 'cursor',
    env: { BROMPTON_RUN_MODE: 'scout' },
  },
  {
    name: 'Allows git show origin/dev:package.json in a scout run',
    input: { command: 'git show origin/dev:package.json' },
    expectedDecision: 'allow',
    schema: 'cursor',
    env: { BROMPTON_RUN_MODE: 'scout' },
  },
  {
    name: 'Blocks git pull in a scout run',
    input: { command: 'git pull' },
    expectedDecision: 'deny',
    schema: 'cursor',
    env: { BROMPTON_RUN_MODE: 'scout' },
  },
  {
    name: 'Blocks git checkout dev in a scout run',
    input: { command: 'git checkout dev' },
    expectedDecision: 'deny',
    schema: 'cursor',
    env: { BROMPTON_RUN_MODE: 'scout' },
  },
];

// The hook checks start from the developer's environment minus the run-scope variables, so `npm test`
// gives the same answer in an IDE chat, a bot run and an Agent Office panel chat (DASH-3 D9 marker).
function hookTestEnv(extra = {}) {
  const env = { ...process.env };
  for (const key of ['BROMPTON_RUN_MODE', 'BROMPTON_TICKET', 'BROMPTON_CHAT_PANEL']) delete env[key];
  return { ...env, ...extra };
}

for (const tc of testCases) {
  const json = JSON.stringify(tc.input);
  const input = tc.bom ? Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(json)]) : json;
  const res = spawnSync(process.execPath, [guardScript], { input, env: hookTestEnv(tc.env) });
  if (res.status !== 0) {
    fail(`${tc.name}: exited with status ${res.status}`);
    continue;
  }
  const stdout = Buffer.isBuffer(res.stdout) ? res.stdout.toString('utf8') : String(res.stdout || '');
  let parsed;
  try {
    parsed = JSON.parse(stdout.trim());
  } catch {
    fail(`${tc.name}: invalid JSON output: ${stdout}`);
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
console.log('\n== 4. Validating .scratch/work/{BS,SEC}-*/manifest.json contracts');
const workDir = path.join(WORKSPACE, '.scratch', 'work');
if (fs.existsSync(workDir)) {
  const ticketDirs = fs
    .readdirSync(workDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^(BS|SEC)-/i.test(d.name))
    .map((d) => d.name)
    .sort();

  for (const dirName of ticketDirs) {
    // Windows PowerShell 5.1 writes a UTF-8 BOM, which JSON.parse rejects (BS-3799 blanked the dashboard).
    for (const file of fs.readdirSync(path.join(workDir, dirName)).filter((f) => f.endsWith('.json'))) {
      const head = fs.readFileSync(path.join(workDir, dirName, file)).subarray(0, 3);
      if (head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf) {
        fail(`${dirName}/${file}: starts with a UTF-8 BOM. Re-save it with the Edit tool or Node, not PowerShell.`);
      }
    }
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
      // Verify declared non-null artifact paths sit in this ticket's folder and exist
      let artifactsOk = true;
      const ticketPrefix = `.scratch/work/${dirName}/`;
      for (const [key, relPath] of Object.entries(m.artifacts || {})) {
        if (!relPath) continue;
        if (!relPath.startsWith(ticketPrefix)) {
          fail(`${dirName}/manifest.json: artifact '${key}' path ${relPath} must start with ${ticketPrefix}`);
          artifactsOk = false;
        } else if (!fs.existsSync(path.join(WORKSPACE, relPath))) {
          fail(`${dirName}/manifest.json: artifact '${key}' points to missing file ${relPath}`);
          artifactsOk = false;
        }
      }
      // CLOSED must say who closed it in Jira, when, and why (.wiki/invariants/workflow-guardrails.md, Jira Drift Alerts).
      if (m.workflowStage === 'CLOSED' && !(m.closed?.on && m.closed?.by && m.closed?.reason)) {
        fail(`${dirName}/manifest.json: workflowStage CLOSED needs closed.on, closed.by and closed.reason`);
        artifactsOk = false;
      }
      // DevOps ownership block (.wiki/invariants/devops-ownership.md).
      const { validateDevopsBlock } = await import(pathToFileURL(path.join(WORKSPACE, 'scripts', 'devops-ownership.mjs')).href);
      const devopsErrors = validateDevopsBlock(m.devops);
      if (devopsErrors.length) {
        fail(`${dirName}/manifest.json: ${devopsErrors.join('; ')}`);
        artifactsOk = false;
      }
      if (artifactsOk) {
        pass(`${dirName}: valid (${m.workflowStage})`);
      }
      if (fs.existsSync(path.join(workDir, dirName, 'implementation-plan.json'))) {
        const { auditTicket } = await import(
          pathToFileURL(path.join(WORKSPACE, 'scripts', 'audit-implementation-blueprint.mjs')).href
        );
        const audit = auditTicket(dirName, workDir);
        if (audit.errors.length) {
          fail(
            `${dirName}: Implementation Blueprint audit: ${audit.errors.map((e) => `${e.code} ${e.message}`).join('; ')}`
          );
        } else {
          pass(`${dirName}: Implementation Blueprint matches agent-tech-spec.md and manifest.json`);
        }
      }
    } catch (err) {
      fail(`${dirName}/manifest.json: JSON parse error (${err.message})`);
    }
  }
}

// 4b. Closed Product Owner fences --------------------------------------------------------
console.log('\n== 4b. Checking Product Owner fences against openPoQuestionsCount');
const { auditTickets } = await import(
  pathToFileURL(path.join(WORKSPACE, 'scripts', 'audit-po-questions.mjs')).href
);
for (const result of auditTickets(['--all'])) {
  if (result.errors.length) {
    fail(
      `${result.ticketId}: Product Owner fence: ${result.errors.map((error) => `${error.code} ${error.message}`).join('; ')}`
    );
  } else {
    pass(`${result.ticketId}: Product Owner fence matches openPoQuestionsCount`);
  }
}

// 4c. Prose tells: errors fail, warnings print ----------------------------------------
console.log('\n== 4c. Auditing artifact prose for AI tells');
const tellAudit = spawnSync(
  process.execPath,
  [path.join(WORKSPACE, 'scripts', 'audit-prose-tells.mjs'), '--all'],
  { encoding: 'utf8' }
);
const tellSummary = (tellAudit.stdout || '').trim().split(/\r?\n/).pop();
if (tellAudit.status === 0) {
  pass(`${tellSummary} Run \`npm run prose:audit\` for details.`);
} else {
  fail(`audit-prose-tells.mjs exited with ${tellAudit.status}: ${tellAudit.stderr || tellSummary} Run \`npm run prose:audit\` for details.`);
}

// 4c2. Pending grill items: a ticket past BLOCKED_ON_PO with a pending grill item is a warning for real data ---
console.log('\n== 4c2. Checking pending grill items (scripts/audit-pending-grill.mjs, warnings only)');
{
  const { auditTickets: auditPendingGrill } = await import(
    pathToFileURL(path.join(WORKSPACE, 'scripts', 'audit-pending-grill.mjs')).href
  );
  const flagged = auditPendingGrill(['--all'], workDir).filter((result) => result.errors.length || result.warnings.length);
  for (const result of flagged) {
    for (const issue of [...result.errors, ...result.warnings]) console.log(`  [WARN] ${result.ticketId}: ${issue.code} ${issue.message}`);
  }
  pass(`pending grill audit ran (${flagged.length} ticket(s) flagged; warnings only, never a failure)`);
}

// 4d. Cross-story contracts: bad tables and references fail, sibling changes print -----
console.log('\n== 4d. Checking cross-story contracts (scripts/check-contracts.mjs)');
const { computeContractState, siblingSyncFor } = await import(
  pathToFileURL(path.join(WORKSPACE, 'scripts', 'check-contracts.mjs')).href
);
const contractState = computeContractState(workDir);
for (const error of contractState.errors) fail(`${error.ticketId}: ${error.code} ${error.message}`);
for (const warning of contractState.warnings) console.log(`  [WARN] ${warning.ticketId}: ${warning.code} ${warning.message}`);
const siblingStale = [...contractState.tickets.keys()].filter((id) => siblingSyncFor(contractState, id).stale);
if (!contractState.errors.length) {
  const contractCount = [...contractState.state.values()].reduce((n, s) => n + s.provides.length, 0);
  pass(
    `${contractCount} contract(s) parse and every consumes entry resolves${
      siblingStale.length ? `. Sibling changes waiting on ${siblingStale.join(', ')}: run /sync-ticket` : ''
    }`
  );
}

// 4e. Wiki page properties: frontmatter, INDEX rows, links; marked claims print ------------
console.log('\n== 4e. Checking .wiki/ page properties (scripts/check-wiki-frontmatter.mjs)');
const { checkWiki } = await import(pathToFileURL(path.join(WORKSPACE, 'scripts', 'check-wiki-frontmatter.mjs')).href);
const wikiCheck = checkWiki(path.join(WORKSPACE, '.wiki'));
for (const error of wikiCheck.errors) fail(`.wiki/${error.page}: ${error.message}`);
for (const warning of wikiCheck.warnings) console.log(`  [WARN] .wiki/${warning.page}: ${warning.message}`);
if (!wikiCheck.errors.length) {
  pass(`${wikiCheck.pages.length} wiki page(s) have valid properties, an INDEX.md row (one per folder for generated notes) and links that resolve; ${wikiCheck.claims.length} claim(s) marked unverified or contradicted`);
}

// 4f. Wiki concept notes: the generator runs; a stale note prints a hint and never fails ---------
console.log('\n== 4f. Checking .wiki/ concept notes (scripts/wiki-concepts.mjs --check)');
try {
  const { runConcepts } = await import(pathToFileURL(path.join(WORKSPACE, 'scripts', 'wiki-concepts.mjs')).href);
  const concepts = runConcepts({ workspace: WORKSPACE, write: false });
  pass(
    `${concepts.systems} system note(s) and ${concepts.tickets} ticket note(s) planned` +
      (concepts.changes.length ? `; ${concepts.changes.length} file(s) out of date, run npm run wiki:concepts` : '; all up to date')
  );
} catch (err) {
  fail(`scripts/wiki-concepts.mjs failed to run: ${err.message}`);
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
    const first = await jiraMod.runCheck({ ticketId: verifyTicketId });
    const m1 = JSON.parse(fs.readFileSync(verifyManifestPath, 'utf8'));
    if (first.checkedCount === 1 && m1.jiraSync?.lastSyncedAt) {
      pass('Fixture baseline creates jiraSync on first check');
    } else {
      fail(`Fixture baseline: expected checkedCount 1, got ${first.checkedCount}`);
    }

    process.env.BROMPTON_TEST_MCP_JSON = changedFixture;
    const second = await jiraMod.runCheck({ ticketId: verifyTicketId });
    const m2 = JSON.parse(fs.readFileSync(verifyManifestPath, 'utf8'));
    if (m2.jiraSync?.stale === true && (m2.jiraSync.pendingChanges || []).some((c) => c.type === 'AC_UPDATED')) {
      pass('Fixture field change sets jiraSync.stale');
    } else {
      fail('Fixture field change did not set stale / AC_UPDATED');
    }

    process.env.BROMPTON_TEST_MCP_JSON = path.join(WORKSPACE, 'scripts', 'fixtures', 'jira-mcp-invalid.json');
    fs.writeFileSync(process.env.BROMPTON_TEST_MCP_JSON, '{not-json');
    const bad = await jiraMod.runCheck({ ticketId: verifyTicketId });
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
  }
}

await runJiraSyncTests();

async function runLiveBotChecks() {
  console.log('\n== 6. Live bot guards and session model');
  const unitFiles = [
    'dashboard/session-model.test.mjs',
    'dashboard/ticket-artifacts.test.mjs',
    'dashboard/manual-checklist.test.mjs',
    'dashboard/jira-clipboard.test.mjs',
    'dashboard/jira-sync.test.mjs',
    'dashboard/claude-cli.test.mjs',
    'dashboard/auto-sync.test.mjs',
    'scripts/audit-jira-prose.test.mjs',
  'scripts/daily-update.test.mjs',
    'scripts/hot-cache.test.mjs',
    'scripts/capture-inbox.test.mjs',
    'scripts/audit-implementation-blueprint.test.mjs',
    'scripts/implementation-plan.test.mjs',
    'scripts/audit-po-questions.test.mjs',
    'scripts/audit-ac-deviations.test.mjs',
    'scripts/audit-pending-grill.test.mjs',
    'scripts/audit-prose-tells.test.mjs',
    'scripts/check-contracts.test.mjs',
    'scripts/check-prototype.test.mjs',
    'scripts/check-wiki-frontmatter.test.mjs',
    'scripts/wiki-log-fold.test.mjs',
    'scripts/wiki-concepts.test.mjs',
    'scripts/galaxy-build.test.mjs',
    'scripts/workflow-galaxy-build.test.mjs',
    'scripts/galaxy-staleness.test.mjs',
    'scripts/sec-baseline.test.mjs',
    'scripts/sec-units.test.mjs',
    'scripts/workspace-batches.test.mjs',
    'scripts/token-ledger.test.mjs',
    'dashboard/agent-runner.test.mjs',
    'dashboard/request-guard.test.mjs',
    'dashboard/chat-service.test.mjs',
    'dashboard/chat-panels.test.mjs',
    'dashboard/chat-continuity.test.mjs',
    'dashboard/robot-render-policy.test.mjs',
    'dashboard/robot-companion.test.mjs',
    'dashboard/three-vendor.test.mjs',
    'dashboard/galaxy-route.test.mjs',
    'dashboard/galaxy-model.test.mjs',
    'dashboard/galaxy-tours.test.mjs',
    'dashboard/galaxy-ticket.test.mjs',
    'dashboard/galaxy-comets.test.mjs',
    'dashboard/workflow-comets.test.mjs',
    'dashboard/github-prs.test.mjs',
    'dashboard/pr-local-ticket.test.mjs',
    'dashboard/prs-model.test.mjs',
    'dashboard-v2/src/prs/model.test.mjs',
    'dashboard-v2/src/tickets/model.test.mjs',
    'dashboard/pane-resize.test.mjs',
    'dashboard/security-baseline.test.mjs',
    'dashboard/security-fix-dialog.test.mjs',
    'dashboard/robot-contrast.test.mjs',
    'dashboard/office-layout.test.mjs',
    'dashboard/office-data.test.mjs',
    'dashboard/office-camera.test.mjs',
    'dashboard/office-quality.test.mjs',
    'dashboard/office-lifecycle.test.mjs',
    'dashboard/office-merge.test.mjs',
    'dashboard/office-hologram.test.mjs',
    'dashboard/office-boards.test.mjs',
    'dashboard/office-agents.test.mjs',
    'dashboard/office-stations.test.mjs',
    'dashboard/office-phase4.test.mjs',
    'dashboard/office-handover.test.mjs',
    'dashboard/workspace-watch.test.mjs',
    'scripts/hooks/mcp-policy.test.mjs',
    'scripts/hooks/guard-shell.test.mjs',
    'scripts/hooks/aws-policy.test.mjs',
    'scripts/hooks/devops-scope.test.mjs',
    'scripts/devops-ownership.test.mjs',
    'todos/todos.test.mjs',
  ];
  const sessionTest = spawnSync(process.execPath, ['--experimental-strip-types', '--test', ...unitFiles.map((file) => path.join(WORKSPACE, file))], {
    encoding: 'utf8',
  });
  if (sessionTest.status === 0) pass('session model, ticket artifact, blueprint audit, Product Owner fence audit, AC deviation audit, runner, request guard, MCP policy, shell guard, DevOps ownership, and personal to-do unit tests');
  else fail(`bot unit tests failed:\n${sessionTest.stdout}\n${sessionTest.stderr}`);

  const hooksTemplate = fs.readFileSync(path.join(WORKSPACE, 'scripts', 'hooks', 'hooks.json'), 'utf8');
  for (const script of ['agent-telemetry.mjs', 'guard-scope.mjs', 'guard-mcp.mjs', 'guard-shell.mjs']) {
    if (hooksTemplate.includes(script)) pass(`hooks template registers ${script}`);
    else fail(`hooks template is missing ${script}`);
  }
  const installedHooks = JSON.parse(fs.readFileSync(path.join(WORKSPACE, '.cursor', 'hooks.json'), 'utf8'));
  const installedCommands = JSON.stringify(installedHooks);
  const installedOk = ['agent-telemetry.mjs', 'guard-scope.mjs', 'guard-mcp.mjs', 'guard-shell.mjs']
    .every((script) => installedCommands.includes(script))
    && installedHooks.hooks.beforeMCPExecution?.[0]?.failClosed === true
    && installedHooks.hooks.beforeShellExecution?.[0]?.failClosed === true
    && installedHooks.hooks.preToolUse?.find((h) => String(h.command).includes('guard-scope.mjs'))?.failClosed === true;
  if (installedOk) pass('Installed .cursor/hooks.json parses and names every guard');
  else fail('Installed .cursor/hooks.json is missing a guard or failClosed');
  if (hooksTemplate.includes('afterAgentThought') || installedCommands.includes('afterAgentThought')) {
    fail(
      'afterAgentThought is registered. The headless CLI hook race ends in "WritableIterable is closed" because the hook reply lands after the agent stream closes.'
    );
  } else {
    pass('afterAgentThought is not registered, so the headless CLI cannot hit the stream-close race');
  }

  function runHook(scriptName, input, env = {}) {
    return spawnSync(process.execPath, [path.join(WORKSPACE, 'scripts', 'hooks', scriptName)], {
      input: JSON.stringify(input),
      encoding: 'utf8',
      env: hookTestEnv({ BROMPTON_DASHBOARD_PORT: '9', ...env }),
    });
  }

  function permissionOf(result) {
    try {
      return JSON.parse((result.stdout || '').trim()).permission;
    } catch {
      return null;
    }
  }

  const scoutWrite = runHook(
    'guard-scope.mjs',
    { hook_event_name: 'preToolUse', tool_name: 'Write', cwd: WORKSPACE, tool_input: { path: 'brompton-vsf/pages/index.vue' } },
    { BROMPTON_RUN_MODE: 'scout' }
  );
  if (permissionOf(scoutWrite) === 'deny') pass('Scout run cannot write product code');
  else fail(`Scout product write should be deny, got ${scoutWrite.stdout}`);

  const scoutNote = runHook(
    'guard-scope.mjs',
    { hook_event_name: 'preToolUse', tool_name: 'Write', cwd: WORKSPACE, tool_input: { path: '.scratch/work/BS-3799/brief.md' } },
    { BROMPTON_RUN_MODE: 'scout' }
  );
  if (permissionOf(scoutNote) === 'allow') pass('Scout run can write .scratch/work');
  else fail(`Scout note write should be allow, got ${scoutNote.stdout}`);

  const rawWrite = runHook('guard-scope.mjs', {
    hook_event_name: 'preToolUse',
    tool_name: 'Write',
    cwd: WORKSPACE,
    tool_input: { path: '.wiki/raw/notes.md' },
  });
  if (permissionOf(rawWrite) === 'deny') pass('Layer 1 .wiki/raw stays immutable');
  else fail(`.wiki/raw write should be deny, got ${rawWrite.stdout}`);

  const scoutRead = runHook(
    'guard-scope.mjs',
    { hook_event_name: 'preToolUse', tool_name: 'Read', cwd: WORKSPACE, tool_input: { path: 'brompton-vsf/pages/index.vue' } },
    { BROMPTON_RUN_MODE: 'scout' }
  );
  if (permissionOf(scoutRead) === 'allow') pass('Scout run can still read product code');
  else fail(`Scout read should be allow, got ${scoutRead.stdout}`);

  const mcpWrite = runHook('guard-mcp.mjs', { tool_name: 'executeWrite', mcp_server_name: 'plugin-atlassian-atlassian' });
  if (permissionOf(mcpWrite) === 'deny') pass('MCP guard blocks Jira writes');
  else fail(`executeWrite should be deny, got ${mcpWrite.stdout}`);

  const mcpRead = runHook('guard-mcp.mjs', { tool_name: 'getJiraIssue', mcp_server_name: 'plugin-atlassian-atlassian' });
  if (permissionOf(mcpRead) === 'allow') pass('MCP guard allows Jira reads');
  else fail(`getJiraIssue should be allow, got ${mcpRead.stdout}`);

  const githubWrite = runHook('guard-mcp.mjs', { tool_name: 'create_pull_request', mcp_server_name: 'plugin-github-github' });
  if (permissionOf(githubWrite) === 'deny') pass('MCP guard blocks GitHub pull requests');
  else fail(`create_pull_request should be deny, got ${githubWrite.stdout}`);

  // Claude Code: the same guards must answer in hookSpecificOutput, or Claude ignores the deny.
  function claudeDecisionOf(result) {
    try {
      const parsed = JSON.parse((result.stdout || '').trim());
      return parsed.hookSpecificOutput?.permissionDecision || (Object.keys(parsed).length === 0 ? 'defer' : null);
    } catch {
      return null;
    }
  }
  const claudeCases = [
    ['Claude Edit of product code in a scout run is denied', 'guard-scope.mjs', { tool_name: 'Edit', tool_input: { file_path: path.join(WORKSPACE, 'brompton-vsf', 'pages', 'index.vue') } }, { BROMPTON_RUN_MODE: 'scout' }, 'deny'],
    ['Claude Write to .wiki/raw is denied', 'guard-scope.mjs', { tool_name: 'Write', tool_input: { file_path: path.join(WORKSPACE, '.wiki', 'raw', 'notes.md') } }, {}, 'deny'],
    ['Claude Edit of a DevOps-owned Terraform file in an IDE chat is denied', 'guard-scope.mjs', { tool_name: 'Edit', tool_input: { file_path: path.join(WORKSPACE, 'brompton-integrations', 'terraform', 'dev', 'cloudfront', 'cloudfront.tf') } }, {}, 'deny'],
    ['Claude Edit of a DevOps-shared lockfile in an IDE chat asks first', 'guard-scope.mjs', { tool_name: 'Edit', tool_input: { file_path: path.join(WORKSPACE, 'brompton-integrations', 'backinstock', 'functions', 'back-in-stock', 'package-lock.json') } }, {}, 'ask'],
    ['Claude Edit of a ticket note defers to the normal prompt', 'guard-scope.mjs', { tool_name: 'Edit', tool_input: { file_path: path.join(WORKSPACE, '.scratch', 'work', 'BS-3799', 'brief.md') } }, { BROMPTON_RUN_MODE: 'scout' }, 'defer'],
    ['Claude Atlassian write is denied', 'guard-mcp.mjs', { tool_name: 'mcp__atlassian__editJiraIssue', tool_input: {} }, {}, 'deny'],
    ['Claude Atlassian read defers to the normal prompt', 'guard-mcp.mjs', { tool_name: 'mcp__atlassian__getJiraIssue', tool_input: {} }, {}, 'defer'],
  ];
  for (const [label, script, payload, env, expected] of claudeCases) {
    const result = runHook(script, { hook_event_name: 'PreToolUse', cwd: WORKSPACE, ...payload }, { CLAUDE_PROJECT_DIR: WORKSPACE, ...env });
    const actual = claudeDecisionOf(result);
    if (actual === expected) pass(`${label} -> ${actual}`);
    else fail(`${label}: expected ${expected}, got ${result.stdout}`);
  }

  const claudeSettings = JSON.parse(fs.readFileSync(path.join(WORKSPACE, '.claude', 'settings.json'), 'utf8'));
  const claudePre = claudeSettings.hooks?.PreToolUse || [];
  const claudeWired = (matcher, script) =>
    claudePre.some(
      (entry) =>
        (entry.matcher || '') === matcher &&
        entry.hooks?.some((h) => h.command?.includes(`$CLAUDE_PROJECT_DIR/scripts/hooks/${script}`))
    );
  for (const [matcher, script] of [
    ['Bash|PowerShell', 'guard-shell.mjs'],
    ['Write|Edit|MultiEdit|NotebookEdit', 'guard-scope.mjs'],
    ['mcp__.*', 'guard-mcp.mjs'],
    ['', 'agent-telemetry.mjs'],
  ]) {
    if (claudeWired(matcher, script)) pass(`.claude/settings.json runs ${script} on PreToolUse "${matcher || '*'}" via $CLAUDE_PROJECT_DIR`);
    else fail(`.claude/settings.json does not run ${script} on PreToolUse "${matcher || '*'}" via $CLAUDE_PROJECT_DIR`);
  }

  // F-01: Claude Code treats any exit other than 2 as a non-blocking error and runs the tool,
  // so a guard command whose script cannot start must exit 2 itself.
  const { findGitBash } = await import(pathToFileURL(path.join(WORKSPACE, 'dashboard', 'claude-cli.mjs')).href);
  const hookShell = process.platform === 'win32' ? findGitBash() : '/bin/sh';
  const shellProbe = JSON.stringify({ hook_event_name: 'PreToolUse', cwd: WORKSPACE, tool_name: 'Bash', tool_input: { command: 'git status' } });
  if (!hookShell) {
    fail('Git Bash was not found, so the fail-closed guard commands in .claude/settings.json could not be tested');
  } else {
    for (const [matcher, script] of [
      ['Bash|PowerShell', 'guard-shell.mjs'],
      ['Write|Edit|MultiEdit|NotebookEdit', 'guard-scope.mjs'],
      ['mcp__.*', 'guard-mcp.mjs'],
    ]) {
      const command = claudePre
        .find((entry) => (entry.matcher || '') === matcher)
        ?.hooks?.find((h) => h.command?.includes(script))?.command;
      if (!command) continue;
      const runGuardCommand = (dir) =>
        spawnSync(hookShell, ['-c', command], {
          input: shellProbe,
          encoding: 'utf8',
          env: { ...process.env, BROMPTON_DASHBOARD_PORT: '9', CLAUDE_PROJECT_DIR: dir },
        });
      for (const [label, dir] of [
        ['the script path is missing', path.join(WORKSPACE, '.scratch', 'no-such-project-dir')],
        ['$CLAUDE_PROJECT_DIR is empty', ''],
      ]) {
        const result = runGuardCommand(dir);
        if (result.status === 2 && /blocked/i.test(result.stderr)) pass(`${script} hook command blocks (exit 2) when ${label}`);
        else fail(`${script} hook command should exit 2 when ${label}, got exit ${result.status}: ${result.stderr}`);
      }
      const working = runGuardCommand(WORKSPACE);
      if (working.status === 0) pass(`${script} hook command still runs normally from the project folder`);
      else fail(`${script} hook command failed from the project folder (exit ${working.status}): ${working.stderr}`);
    }
  }

  // A guard that gets no payload, or one it cannot parse, cannot tell which host asked, so it
  // exits 2 (a block in Claude Code, and in Cursor under failClosed) instead of allowing.
  for (const script of ['guard-shell.mjs', 'guard-scope.mjs', 'guard-mcp.mjs']) {
    for (const [label, input] of [['empty stdin', ''], ['unparseable stdin', '{not json']]) {
      const result = spawnSync(process.execPath, [path.join(WORKSPACE, 'scripts', 'hooks', script)], {
        input,
        encoding: 'utf8',
        env: { ...process.env, BROMPTON_DASHBOARD_PORT: '9' },
      });
      if (result.status === 2 && /blocked/i.test(result.stderr)) pass(`${script} blocks on ${label}`);
      else fail(`${script} should exit 2 on ${label}, got exit ${result.status}: ${result.stdout}${result.stderr}`);
    }
  }
  const { scopeErrorDecision } = await import(pathToFileURL(path.join(WORKSPACE, 'scripts', 'hooks', 'guard-scope.mjs')).href);
  if (typeof scopeErrorDecision !== 'function') {
    fail('guard-scope.mjs does not export scopeErrorDecision');
  } else {
    const ideError = scopeErrorDecision('ide').permission;
    const scoutError = scopeErrorDecision('scout').permission;
    if (ideError === 'ask' && scoutError === 'deny') pass('guard-scope asks in an IDE chat and denies in a scout run when it hits an error');
    else fail(`guard-scope error decisions should be ask (ide) and deny (scout), got ${ideError} and ${scoutError}`);
  }

  const telemetry = runHook('agent-telemetry.mjs', {
    hook_event_name: 'preToolUse',
    conversation_id: 'conv-test',
    tool_name: 'Read',
    tool_input: { path: 'README.md' },
    prompt: 'hunter2 must not be forwarded',
  });
  let telemetryDecision = null;
  try {
    telemetryDecision = JSON.parse((telemetry.stdout || '').trim());
  } catch {
    telemetryDecision = null;
  }
  if (telemetry.status === 0 && telemetryDecision?.permission === 'allow' && !String(telemetry.stdout).includes('hunter2')) {
    pass('Telemetry hook allows the tool and does not print the prompt');
  } else {
    fail(`Telemetry hook output was ${telemetry.stdout} (exit ${telemetry.status})`);
  }

  // Opt-in hot cache: silent unless BROMPTON_SESSION_CONTEXT=1, never writes, both host schemas.
  const cursorSessionStart = JSON.parse(hooksTemplate).hooks?.sessionStart || [];
  if (cursorSessionStart.some((h) => String(h.command).includes('session-hot-cache.mjs'))) pass('hooks template runs session-hot-cache.mjs on sessionStart');
  else fail('hooks template does not run session-hot-cache.mjs on sessionStart');
  const claudeSessionStart = claudeSettings.hooks?.SessionStart || [];
  if (claudeSessionStart.some((e) => e.hooks?.some((h) => h.command?.includes('$CLAUDE_PROJECT_DIR/scripts/hooks/session-hot-cache.mjs')))) {
    pass('.claude/settings.json runs session-hot-cache.mjs on SessionStart via $CLAUDE_PROJECT_DIR');
  } else fail('.claude/settings.json does not run session-hot-cache.mjs on SessionStart');
  const hotDir = fs.mkdtempSync(path.join(WORKSPACE, '.scratch', 'tmp-hot-'));
  try {
    const hotFile = path.join(hotDir, 'hot.md');
    fs.writeFileSync(hotFile, '# Where we left off\n- BS-0001 `REFINING`: verify fixture\n');
    const before = fs.statSync(hotFile).mtimeMs;
    const off = runHook('session-hot-cache.mjs', { hook_event_name: 'SessionStart' }, { BROMPTON_SESSION_CONTEXT: '', BROMPTON_HOT_CACHE_FILE: hotFile });
    const offCursor = runHook('session-hot-cache.mjs', { hook_event_name: 'sessionStart' }, { BROMPTON_SESSION_CONTEXT: '', BROMPTON_HOT_CACHE_FILE: hotFile });
    if (off.status === 0 && off.stdout.trim() === '' && offCursor.status === 0 && offCursor.stdout.trim() === '{}') pass('Hot cache hook prints nothing while BROMPTON_SESSION_CONTEXT is unset');
    else fail(`Hot cache hook should be silent when off, got "${off.stdout}" / "${offCursor.stdout}"`);
    const onClaude = runHook('session-hot-cache.mjs', { hook_event_name: 'SessionStart' }, { BROMPTON_SESSION_CONTEXT: '1', BROMPTON_HOT_CACHE_FILE: hotFile });
    const onCursor = runHook('session-hot-cache.mjs', { hook_event_name: 'sessionStart' }, { BROMPTON_SESSION_CONTEXT: '1', BROMPTON_HOT_CACHE_FILE: hotFile });
    let claudeCtx = '';
    let cursorCtx = '';
    try { claudeCtx = JSON.parse(onClaude.stdout).hookSpecificOutput.additionalContext; } catch { /* checked below */ }
    try { cursorCtx = JSON.parse(onCursor.stdout).additional_context; } catch { /* checked below */ }
    if (claudeCtx.includes('BS-0001') && cursorCtx.includes('BS-0001')) pass('Hot cache hook injects the page as context in both host schemas when opted in');
    else fail(`Hot cache hook did not inject context: ${onClaude.stdout} / ${onCursor.stdout}`);
    const missing = runHook('session-hot-cache.mjs', { hook_event_name: 'SessionStart' }, { BROMPTON_SESSION_CONTEXT: '1', BROMPTON_HOT_CACHE_FILE: path.join(hotDir, 'none.md') });
    if (missing.status === 0 && missing.stdout.trim() === '' && fs.statSync(hotFile).mtimeMs === before && fs.readdirSync(hotDir).length === 1) {
      pass('Hot cache hook fails silent on a missing page and writes nothing');
    } else fail(`Hot cache hook with a missing page printed "${missing.stdout}" or wrote a file`);
  } finally {
    fs.rmSync(hotDir, { recursive: true, force: true });
  }

  const sessionStore = path.join(WORKSPACE, '.scratch', 'agent-sessions.json');
  const priorSessions = fs.existsSync(sessionStore) ? fs.readFileSync(sessionStore) : null;
  await new Promise((resolve) => {
    const restoreSessions = () => {
      if (priorSessions) fs.writeFileSync(sessionStore, priorSessions);
      else fs.rmSync(sessionStore, { force: true });
    };
    const child = spawn(process.execPath, [path.join(WORKSPACE, 'dashboard', 'server.mjs')], {
      cwd: WORKSPACE,
      // JIRA_AUTO_SYNC=off: the test dashboard must never start a paid headless Jira sync.
      env: { ...process.env, PORT: '4398', HOST: '127.0.0.1', JIRA_AUTO_SYNC: 'off' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let started = false;
    let output = '';
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      if (!child.killed) child.kill();
      setTimeout(() => {
        restoreSessions();
        fs.rmSync(path.join(WORKSPACE, '.scratch', 'dashboard-token-4398'), { force: true });
        resolve();
      }, 400);
    };
    const timer = setTimeout(() => {
      if (!started) fail('Dashboard did not start on port 4398');
      finish();
    }, 8000);
    child.stdout.on('data', async (chunk) => {
      output += chunk.toString('utf8');
      if (started || !output.includes('URL:')) return;
      started = true;
      clearTimeout(timer);
      try {
        const token = fs.readFileSync(path.join(WORKSPACE, '.scratch', 'dashboard-token-4398'), 'utf8').trim();
        const signed = { 'Content-Type': 'application/json', 'X-Brommie-Token': token };
        const forged = await fetch('http://127.0.0.1:4398/api/runs', {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain', Origin: 'https://evil.example' },
          body: JSON.stringify({ skillId: 'bearings' }),
        });
        if (forged.status === 403) pass('A cross-site request cannot start a bot run');
        else fail(`A cross-site POST to /api/runs returned ${forged.status}`);
        const unsigned = await fetch('http://127.0.0.1:4398/api/agent-events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventName: 'sessionStart', conversationId: 'conv-forged' }),
        });
        if (unsigned.status === 403) pass('An unsigned hook event is rejected');
        else fail(`An unsigned hook event returned ${unsigned.status}`);
        const eventRes = await fetch('http://127.0.0.1:4398/api/agent-events', {
          method: 'POST',
          headers: signed,
          body: JSON.stringify({
            eventName: 'beforeSubmitPrompt',
            conversationId: 'conv-verify',
            skillId: 'refine-story',
            ticketId: 'BS-3799',
          }),
        });
        // DASH-1 Phase 5: the Office boards' data endpoint answers with every slice the boards read.
        const officeRes = await fetch('http://127.0.0.1:4398/api/office');
        const office = officeRes.ok ? await officeRes.json() : {};
        const officeShape = ['tickets', 'rules', 'security', 'evolve'].every((k) => Array.isArray(office[k])) && typeof office.wiki?.pages === 'number' && Boolean(office.generatedAt);
        if (officeShape && office.tickets.length > 0) pass(`GET /api/office returns the board data (${office.tickets.length} tickets, ${office.wiki.pages} wiki pages)`);
        else fail(`GET /api/office did not return the board data (status ${officeRes.status})`);
        const agents = await (await fetch('http://127.0.0.1:4398/api/agents')).json();
        const found = (agents.agents || []).some((agent) => agent.id === 'conv-verify');
        const denied = await fetch('http://127.0.0.1:4398/api/runs', {
          method: 'POST',
          headers: signed,
          body: JSON.stringify({ skillId: 'implement-ticket', ticketId: 'BS-3799', authoriseShip: true }),
        });
        if (eventRes.status === 202 && found) pass('A hook event shows up as its own robot');
        else fail('A hook event did not create a robot');
        if (denied.status === 403) pass('/implement-ticket from the bot requires a server-issued grant');
        else fail(`/implement-ticket without authorisation returned ${denied.status}`);
        const guardFile = path.join(WORKSPACE, 'scripts', 'hooks', 'guard-shell.mjs');
        const guardBefore = fs.readFileSync(guardFile);
        const escapes = ['.wiki/../scripts/hooks/guard-shell.mjs', '.wiki/./raw/verify-escape.md', '.wiki\..\.claude\settings.json'];
        const escapeStatuses = [];
        for (const relPath of escapes) {
          const put = await fetch('http://127.0.0.1:4398/api/file', {
            method: 'PUT',
            headers: signed,
            body: JSON.stringify({ relPath, content: 'overwritten by verify-workspace' }),
          });
          escapeStatuses.push(put.status);
        }
        const guardOverwritten = !guardBefore.equals(fs.readFileSync(guardFile));
        if (guardOverwritten) fs.writeFileSync(guardFile, guardBefore);
        const rawProbe = path.join(WORKSPACE, '.wiki', 'raw', 'verify-escape.md');
        const rawWritten = fs.existsSync(rawProbe);
        if (rawWritten) fs.rmSync(rawProbe, { force: true });
        if (escapeStatuses.every((s) => s === 403) && !guardOverwritten && !rawWritten) {
          pass('PUT /api/file rejects paths that resolve outside Layer 2 of .wiki/');
        } else {
          fail(`PUT /api/file traversal returned ${escapeStatuses.join(', ')}`);
        }
        // GET /api/file serves only what the UI reads; reads change nothing, so a vulnerable build leaves no damage.
        const getStatus = async (relPath) => (await fetch(`http://127.0.0.1:4398/api/file?path=${encodeURIComponent(relPath)}`)).status;
        const secretReads = ['.scratch/dashboard-token-4398', '.env', '.claude/settings.json', '.wiki/../.scratch/dashboard-token-4398', 'scripts/hooks/guard-shell.mjs'];
        const secretStatuses = await Promise.all(secretReads.map(getStatus));
        const wikiStatus = await getStatus('.wiki/INDEX.md');
        if (secretStatuses.every((s) => s === 403 || s === 404) && wikiStatus === 200) {
          pass('GET /api/file serves .wiki/ pages and refuses the token file, .env, and .claude/');
        } else {
          fail(`GET /api/file returned ${secretStatuses.join(', ')} for secrets and ${wikiStatus} for .wiki/INDEX.md`);
        }
        // The token file alone must not buy a ship grant. A grant issued by a vulnerable build lives only in
        // this throwaway server's memory and dies with it.
        const tokenOnly = await fetch('http://127.0.0.1:4398/api/runs/authorise', {
          method: 'POST',
          headers: signed,
          body: JSON.stringify({ ticketId: 'BS-3799' }),
        });
        const page = await (await fetch('http://127.0.0.1:4398/')).text();
        const shipSecret = (page.match(/name="brommie-ship-secret" content="([0-9a-f]+)"/) || [])[1] || '';
        const fromPage = await fetch('http://127.0.0.1:4398/api/runs/authorise', {
          method: 'POST',
          headers: { ...signed, Origin: 'http://127.0.0.1:4398', 'X-Brommie-Ship-Secret': shipSecret },
          body: JSON.stringify({ ticketId: 'BS-3799' }),
        });
        const shipSecretOnDisk = fs.readdirSync(path.join(WORKSPACE, '.scratch')).some((name) => {
          const full = path.join(WORKSPACE, '.scratch', name);
          return shipSecret && fs.statSync(full).isFile() && fs.statSync(full).size < 4096 && fs.readFileSync(full, 'utf8').includes(shipSecret);
        });
        if (tokenOnly.status === 403 && fromPage.status === 201 && !shipSecretOnDisk) {
          pass('A ship grant needs the page-only secret, not just the token file');
        } else {
          fail(`/api/runs/authorise returned ${tokenOnly.status} with the token alone and ${fromPage.status} from the page`);
        }
      } catch (err) {
        fail(`Dashboard API check failed: ${err.message}`);
      } finally {
        finish();
      }
    });
    child.on('error', (err) => {
      fail(`Dashboard process failed: ${err.message}`);
      clearTimeout(timer);
      finish();
    });
  });
}

await runLiveBotChecks();

console.log('');
if (failures > 0) {
  console.error(`Verification failed with ${failures} error(s).`);
  process.exit(1);
} else {
  console.log('All workspace verification checks passed.');
}
