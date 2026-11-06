import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  CLAUDE_DENIED_TOOLS,
  CLAUDE_READ_TOOLS,
  atlassianServerConfig,
  buildClaudeReadArgs,
  claudeAtlassianIsReady,
  resolveClaudeLaunch,
  writeAtlassianMcpConfig,
} from './claude-cli.mjs';
import { jiraEngineOrder, parseAgentMcpPayload, parseEngine } from './jira-sync.mjs';

function valuesAfter(args, flag) {
  const start = args.indexOf(flag) + 1;
  const out = [];
  for (let i = start; i < args.length && !String(args[i]).startsWith('--'); i += 1) out.push(args[i]);
  return out;
}

test('the Claude read run has no built-in tools and only Atlassian read tools', () => {
  const args = buildClaudeReadArgs({ model: 'haiku', mcpConfigPath: '/tmp/mcp.json' });
  assert.deepEqual(valuesAfter(args, '--tools'), ['']);
  assert.equal(args[args.indexOf('--permission-mode') + 1], 'dontAsk');
  assert.ok(args.includes('--strict-mcp-config'));
  assert.equal(args[args.indexOf('--mcp-config') + 1], '/tmp/mcp.json');
  assert.deepEqual(valuesAfter(args, '--allowedTools'), CLAUDE_READ_TOOLS);
  assert.deepEqual(valuesAfter(args, '--disallowedTools'), CLAUDE_DENIED_TOOLS);
  for (const tool of CLAUDE_READ_TOOLS) assert.doesNotMatch(tool, /write|destructive|edit|create|add|transition/i);
  assert.equal(args[args.indexOf('--model') + 1], 'haiku');
});

test('an empty Claude model leaves --model off', () => {
  assert.equal(buildClaudeReadArgs({ model: '', mcpConfigPath: 'x' }).includes('--model'), false);
});

test('claude mcp list readiness needs the Atlassian line to say Connected', () => {
  assert.equal(
    claudeAtlassianIsReady('atlassian: https://mcp.atlassian.com/v2/mcp (HTTP) - ✔ Connected'),
    true
  );
  assert.equal(
    claudeAtlassianIsReady('atlassian: https://mcp.atlassian.com/v2/mcp (HTTP) - ! Needs authentication'),
    false
  );
  assert.equal(claudeAtlassianIsReady('graphify: graphify-mcp.exe - ✔ Connected'), false);
});

test('a .cmd shim goes through cmd.exe with an empty argument kept as ""', { skip: process.platform !== 'win32' }, () => {
  const launch = resolveClaudeLaunch('C:\\npm\\claude.cmd', ['--tools', '', '-p']);
  assert.equal(launch.mode, 'cmd');
  assert.match(launch.args[3], /--tools "" -p$/);
  assert.equal(resolveClaudeLaunch('C:\\bin\\claude.exe', ['-p']).mode, 'direct');
});

test('the MCP config reuses the workspace Atlassian entry and only that server', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-mcp-'));
  try {
    const server = { type: 'http', url: 'https://example.test/mcp' };
    fs.writeFileSync(
      path.join(dir, '.mcp.json'),
      JSON.stringify({ mcpServers: { graphify: { command: 'g' }, atlassian: server } })
    );
    assert.deepEqual(atlassianServerConfig(dir), server);
    const mcp = writeAtlassianMcpConfig(dir);
    assert.deepEqual(JSON.parse(fs.readFileSync(mcp.file, 'utf8')), { mcpServers: { atlassian: server } });
    mcp.cleanup();
    assert.equal(fs.existsSync(mcp.file), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('engine order: auto tries Cursor then Claude, explicit engines use one', () => {
  const both = { agentBin: 'agent', claudeBin: 'claude' };
  assert.deepEqual(jiraEngineOrder({ ...both, engine: 'auto' }), ['cursor', 'claude']);
  assert.deepEqual(jiraEngineOrder({ ...both, engine: 'claude' }), ['claude']);
  assert.deepEqual(jiraEngineOrder({ ...both, engine: 'cursor' }), ['cursor']);
  assert.deepEqual(jiraEngineOrder({ agentBin: null, claudeBin: 'claude', engine: 'auto' }), ['claude']);
  assert.deepEqual(jiraEngineOrder({ agentBin: null, claudeBin: null, engine: 'auto' }), []);
  assert.equal(parseEngine('Claude'), 'claude');
  assert.equal(parseEngine('something'), 'auto');
});

test('a Claude is_error result fails with its reason instead of a parse error', () => {
  const out = JSON.stringify({ type: 'result', is_error: true, result: 'Not logged in · Please run /login' });
  assert.throws(() => parseAgentMcpPayload(out), /Claude CLI run failed: Not logged in/);
});

test('a Claude success envelope parses like the Cursor one', () => {
  const payload = {
    cloudId: 'abc',
    tickets: {
      'BS-1': {
        issueUpdated: '2026-11-05T08:29:59.482+0000',
        summary: 'S',
        description: null,
        acceptanceCriteria: 'AC',
        storyNotes: null,
        comments: [],
      },
    },
    epics: {},
  };
  const out = JSON.stringify({ type: 'result', is_error: false, result: JSON.stringify(payload) });
  assert.equal(parseAgentMcpPayload(out).tickets['BS-1'].issueUpdated, payload.tickets['BS-1'].issueUpdated);
});
