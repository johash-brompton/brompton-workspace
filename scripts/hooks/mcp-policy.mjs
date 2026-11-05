// Jira stays read-only, and GitHub (and Cursor Origin) changes stay with the developer.
// Used by the beforeMCPExecution hook, by guard-scope for CallDynamicTool, and by
// the dashboard runner, which checks the same names on the CLI stream in case
// the CLI never loads hooks.
//
// Atlassian is an allowlist: only read operations pass. GitHub and Origin are a
// write-verb rule plus an explicit list, so a new write tool is denied by default.

const ATLASSIAN_READ = /^(get|search|list|lookup|fetch|discover|atlassianUserInfo|executeRead$)/;
const ATLASSIAN_NAME_HINT = /(jira|confluence|artifact|issue|page|comment|worklog|atlassian|executeWrite|executeDestructive)/i;
const CAMEL_WRITE = /^(create|edit|update|add|transition|delete|publish|upload|remove|move|assign|link|set|execute(?!Read))/;

const GITHUB_WRITES = new Set([
  'create_or_update_file',
  'delete_file',
  'push_files',
  'create_branch',
  'fork_repository',
  'create_repository',
  'create_pull_request',
  'merge_pull_request',
  'update_pull_request',
  'update_pull_request_branch',
  'update_pull_request_base',
  'update_pull_request_labels',
  'create_pull_request_review',
  'update_pull_request_review',
  'dismiss_pull_request_review',
  'pull_request_review_write',
  'create_pull_request_comment',
  'create_pull_request_inline_comment',
  'update_pull_request_comment',
  'reply_pull_request_review_thread',
  'update_pull_request_review_thread',
  'add_comment_to_pending_review',
  'add_reply_to_pull_request_comment',
  'add_issue_comment',
  'update_issue_comment',
  'issue_write',
  'sub_issue_write',
  'request_copilot_review',
  'request_pull_request_reviewers',
  'remove_pull_request_reviewers',
  'create_label',
  'sync_mirror',
]);
// The verb leads the name (create_label, update_pull_request_labels), or the
// name ends in _write (issue_write). pull_request_read stays a read.
const SNAKE_WRITE =
  /^(create|update|delete|merge|push|fork|dismiss|request|add|reply|sync|transfer|remove|submit|edit|close|reopen|assign|label)_|_write$/;

const JIRA_DENY = {
  decision: 'deny',
  userMessage: 'Jira stays read-only. This call would have changed a Jira ticket or Confluence page.',
  agentMessage:
    'HARD SAFETY BOUNDARY: Jira and Confluence are strictly READ-ONLY. Only read operations are allowed. Write copy-ready text to .scratch/work/<TICKET-ID>/ instead.',
};
const GITHUB_DENY = {
  decision: 'deny',
  userMessage: 'GitHub changes stay with you. This call would have created or edited something on GitHub.',
  agentMessage:
    'HARD SAFETY BOUNDARY: Do not create or modify GitHub files, branches, issues, or pull requests. Write the copy-ready description to .scratch/work/<TICKET-ID>/pr-and-qa-handover.md.',
};
const ALLOW = { decision: 'allow', userMessage: '', agentMessage: '' };

export function bareToolName(name) {
  return String(name || '')
    .replace(/^MCP:/i, '')
    .replace(/^.*__/, '')
    .trim();
}

export function claudeServerOf(toolName) {
  const match = /^mcp__(.+?)__/.exec(String(toolName || ''));
  return match ? match[1] : '';
}

function serverKind(serverName) {
  const server = String(serverName || '').toLowerCase();
  if (!server) return 'unknown';
  if (server.includes('atlassian')) return 'atlassian';
  if (server.includes('github') || server.includes('origin')) return 'git';
  return 'other';
}

function asObject(value) {
  if (value && typeof value === 'object') return value;
  try {
    const parsed = JSON.parse(String(value || ''));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Decides one MCP call. `serverName` is the MCP server when the host provides
 * it. `input` lets CallDynamicTool be unwrapped to the tool it really calls.
 */
export function assessMcpCall({ toolName, serverName, input } = {}) {
  // Claude Code names MCP tools mcp__<server>__<tool> (mcp__atlassian__getJiraIssue,
  // mcp__claude_ai_Atlassian__editJiraIssue) and sends no separate server field.
  if (!serverName) serverName = claudeServerOf(toolName);
  const tool = bareToolName(toolName);
  if (tool === 'CallDynamicTool') {
    const args = asObject(input);
    if (!args.toolName) return ALLOW;
    return assessMcpCall({ toolName: args.toolName, serverName: args.namespace || serverName, input: args.arguments });
  }
  const kind = serverKind(serverName);
  if (kind === 'atlassian') return ATLASSIAN_READ.test(tool) ? ALLOW : JIRA_DENY;
  if (kind === 'git') return GITHUB_WRITES.has(tool) || SNAKE_WRITE.test(tool) ? GITHUB_DENY : ALLOW;
  if (kind === 'other') return ALLOW;

  // The CLI stream does not always name the server, so apply both rules by name.
  if (tool === 'executeWrite' || tool === 'executeDestructive') return JIRA_DENY;
  if (CAMEL_WRITE.test(tool) && ATLASSIAN_NAME_HINT.test(tool)) return JIRA_DENY;
  if (GITHUB_WRITES.has(tool) || SNAKE_WRITE.test(tool)) return GITHUB_DENY;
  return ALLOW;
}
