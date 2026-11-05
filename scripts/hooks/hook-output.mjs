// Answers a permission hook in the schema of whichever host called it.
//
// Claude Code always sends hook_event_name "PreToolUse" (PascalCase) and reads
// hookSpecificOutput. Cursor sends camelCase events (preToolUse,
// beforeMCPExecution, beforeShellExecution) and reads { permission }. A Cursor
// shape is ignored by Claude, so a deny printed in the wrong schema lets the
// call through.
//
// For Claude, "allow" prints {} so the guard only ever narrows: an explicit
// permissionDecision "allow" would skip the developer's own permission prompt.

export function isClaudePayload(payload) {
  return String(payload?.hook_event_name || '') === 'PreToolUse';
}

export function formatDecision(claude, decision, userMessage = '', agentMessage = '') {
  if (claude) {
    if (decision === 'allow') return {};
    const reason = agentMessage && agentMessage !== userMessage ? `${userMessage} ${agentMessage}`.trim() : userMessage || agentMessage;
    return {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: decision,
        permissionDecisionReason: reason,
      },
    };
  }
  const out = { permission: decision };
  if (userMessage) out.user_message = userMessage;
  if (agentMessage) out.agent_message = agentMessage;
  return out;
}
