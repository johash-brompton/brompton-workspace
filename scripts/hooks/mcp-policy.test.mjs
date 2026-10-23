import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { decideScope } from './guard-scope.mjs';
import { assessMcpCall, bareToolName } from './mcp-policy.mjs';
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
