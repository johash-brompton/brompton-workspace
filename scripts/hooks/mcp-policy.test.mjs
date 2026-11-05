import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { decideScope } from './guard-scope.mjs';
import { formatDecision, isClaudePayload } from './hook-output.mjs';
import { assessMcpCall, bareToolName, claudeServerOf } from './mcp-policy.mjs';
import { assessWorkspaceWrite } from './write-scope.mjs';

const decision = (args) => assessMcpCall(args).decision;

test('Atlassian is read-only by allowlist, with or without a server name', () => {
  const atlassian = 'plugin-atlassian-atlassian';
  for (const read of ['getJiraIssue', 'searchJiraIssuesUsingJql', 'getConfluenceContent', 'executeRead', 'discover', 'atlassianUserInfo']) {
    assert.equal(decision({ toolName: read, serverName: atlassian }), 'allow', read);
    assert.equal(decision({ toolName: `MCP:${read}` }), 'allow', read);
  }
  for (const write of ['executeWrite', 'executeDestructive', 'createJiraIssue', 'editJiraIssue', 'addCommentToJiraIssue', 'transitionJiraIssue', 'createConfluencePage', 'publishArtifact', 'createArtifactsUpload']) {
    assert.equal(decision({ toolName: write, serverName: atlassian }), 'deny', write);
    assert.equal(decision({ toolName: `MCP:${write}` }), 'deny', write);
  }
});

test('GitHub and Origin writes are denied by verb, reads pass', () => {
  for (const write of ['pull_request_review_write', 'update_pull_request_labels', 'create_pull_request_inline_comment', 'sync_mirror', 'merge_pull_request', 'create_issue']) {
    assert.equal(decision({ toolName: write, serverName: 'plugin-github-github' }), 'deny', write);
    assert.equal(decision({ toolName: write }), 'deny', write);
  }
  for (const read of ['get_file_contents', 'list_pull_requests', 'search_code', 'pull_request_read', 'issue_read', 'compare_commits']) {
    assert.equal(decision({ toolName: read, serverName: 'cursor-origin' }), 'allow', read);
  }
  assert.equal(bareToolName('plugin-github-github__push_files'), 'push_files');
});

test('CallDynamicTool is unwrapped, and other servers keep their own tools', () => {
  const wrapped = { toolName: 'CallDynamicTool', input: { namespace: 'plugin-github-github', toolName: 'create_pull_request' } };
  assert.equal(decision(wrapped), 'deny');
  assert.equal(decision({ toolName: 'CallDynamicTool', input: { namespace: 'cursor', toolName: 'TodoWrite' } }), 'allow');
  assert.equal(decision({ toolName: 'createCollection', serverName: 'plugin-postman-postman' }), 'allow');
  const hook = decideScope({ tool_name: 'CallDynamicTool', tool_input: JSON.stringify(wrapped.input) }, {});
  assert.equal(hook.permission, 'deny');
});

test('a normal chat may write outside the workspace, a scout run may not', () => {
  const ws = path.resolve('C:/ws');
  const plan = { tool_name: 'Write', tool_input: { path: 'C:/Users/me/.cursor/plans/p.md' }, cwd: ws };
  assert.equal(decideScope(plan, {}).permission, 'allow');
  assert.equal(decideScope(plan, { BROMPTON_RUN_MODE: 'scout' }).permission, 'deny');
  assert.equal(assessWorkspaceWrite('../brompton-vsf/pages/index.vue', 'ship').allowed, true);
  assert.equal(assessWorkspaceWrite('.wiki/raw/a.md', 'ide').allowed, false);
});

test('Claude Code MCP names carry the server in the mcp__<server>__ prefix', () => {
  for (const server of ['atlassian', 'claude_ai_Atlassian']) {
    assert.equal(claudeServerOf(`mcp__${server}__getJiraIssue`), server);
    assert.equal(decision({ toolName: `mcp__${server}__getJiraIssue` }), 'allow');
    assert.equal(decision({ toolName: `mcp__${server}__searchJiraIssuesUsingJql` }), 'allow');
    // Strict allowlist on an Atlassian server: an unknown verb is a write.
    for (const write of ['editJiraIssue', 'addCommentToJiraIssue', 'transitionJiraIssue', 'createConfluencePage', 'renameThing']) {
      assert.equal(decision({ toolName: `mcp__${server}__${write}` }), 'deny', write);
    }
  }
  assert.equal(decision({ toolName: 'mcp__claude_ai_GitHub__create_pull_request' }), 'deny');
  assert.equal(decision({ toolName: 'mcp__graphify__query_graph' }), 'allow');
  assert.equal(claudeServerOf('plugin-github-github__push_files'), '');
});

test('guard-scope recognises Claude edit tools and resolves against the project root', () => {
  const ws = path.resolve('C:/ws');
  const env = { BROMPTON_RUN_MODE: 'scout', CLAUDE_PROJECT_DIR: ws };
  for (const tool of ['Write', 'Edit', 'MultiEdit', 'NotebookEdit']) {
    const product = { hook_event_name: 'PreToolUse', tool_name: tool, cwd: path.join(ws, 'brompton-vsf'), tool_input: { file_path: path.join(ws, 'brompton-vsf', 'pages', 'index.vue') } };
    assert.equal(decideScope(product, env).permission, 'deny', tool);
    // cwd sits inside a product repo after a cd, yet a .wiki note is still in scope.
    const note = { ...product, tool_input: { file_path: path.join(ws, '.wiki', 'domain', 'a.md') } };
    assert.equal(decideScope(note, env).permission, 'allow', tool);
  }
  const raw = { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: path.join(ws, '.wiki', 'raw', 'a.md') } };
  assert.equal(decideScope(raw, { CLAUDE_PROJECT_DIR: ws }).permission, 'deny');
});

test('hook output uses Claude hookSpecificOutput for PreToolUse and never grants allow', () => {
  assert.equal(isClaudePayload({ hook_event_name: 'PreToolUse' }), true);
  assert.equal(isClaudePayload({ hook_event_name: 'preToolUse' }), false);
  assert.equal(isClaudePayload({ hook_event_name: 'beforeMCPExecution' }), false);
  assert.deepEqual(formatDecision(true, 'allow'), {});
  assert.deepEqual(formatDecision(true, 'deny', 'No.', 'Because.').hookSpecificOutput, {
    hookEventName: 'PreToolUse',
    permissionDecision: 'deny',
    permissionDecisionReason: 'No. Because.',
  });
  assert.deepEqual(formatDecision(false, 'deny', 'No.', 'Because.'), { permission: 'deny', user_message: 'No.', agent_message: 'Because.' });
  assert.deepEqual(formatDecision(false, 'allow'), { permission: 'allow' });
});
