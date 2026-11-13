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

// A guard that got no payload, or one it cannot parse, does not know which schema to
// answer in, and a JSON answer in the wrong schema lets the call through. Exit 2 blocks
// in Claude Code (stderr becomes the reason) and in Cursor (exit 2, and failClosed).
export function blockUnreadablePayload(guard) {
  process.stderr.write(
    `Brompton ${guard} could not read the hook payload, so this tool call was blocked. Retry the call; if it keeps failing, check the hook setup with npm test.\n`
  );
  process.exit(2);
}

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
