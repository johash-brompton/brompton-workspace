# DASH-2 Phase 8: what the SDK supplies for the later tier

Checked on 2026-11-14 against the pinned `@anthropic-ai/claude-agent-sdk@0.3.323` (`dashboard/chat-engine/node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts`), the current docs (read by the `claude-code-guide` agent: `code.claude.com/docs/en/agent-sdk/typescript.md`, `hooks.md`, `file-checkpointing.md`, `sessions.md`, `cost-tracking.md`), and one live probe on Haiku in a scratch script (about $0.01; one probe file under `.scratch/work/DASH-2/`, deleted afterwards). All three features are supplied by the SDK. No workaround is needed.

## 1. Context-usage indicator

- **Supplied by**: `Query.getContextUsage({ detail: 'summary' })` (`sdk.d.ts:3201`), which returns `SDKControlGetContextUsageResponse` (`sdk.d.ts:4184`): `totalTokens`, `maxTokens`, `rawMaxTokens`, `percentage`, and `categories[]` with `kind: 'used' | 'free' | 'buffer' | 'deferred'`. `'summary'` answers from the last response's usage and local estimates, so it makes no extra API call.
- **Compaction**: `SDKCompactBoundaryMessage` (`subtype: 'compact_boundary'`, `compact_metadata: { trigger, pre_tokens }`).
- **Probe**: after each turn, `53143 / 1000000`, `percentage: 5`, with an `autocompact_buffer` row of 33,000 tokens (Haiku 5.5 has a 1M window). Cost is separate: `result.total_cost_usd`, already shown.
- **Not used**: `result.usage` is per turn and `modelUsage[...]` is cumulative across the session, so neither is "how full the window is now".

## 2. Hook output

- **Supplied by**: the `includeHookEvents: true` option (`sdk.d.ts:1975`), which emits `hook_started`, `hook_progress` and `hook_response` system messages (`SDKHookResponseMessage`, `sdk.d.ts:5640`: `hook_id`, `hook_name`, `hook_event`, `output`, `stdout`, `stderr`, `exit_code`, `outcome`).
- **Probe**: it covers the command hooks loaded from `.claude/settings.json` (the docs left that open). `terraform apply -auto-approve` gave `hook_name: "PreToolUse:Bash"`, `output` = guard-shell's JSON with `permissionDecision: "deny"` and the full `permissionDecisionReason`; telemetry's response was `{}`.
- **Limit**: a hook message carries no `tool_use_id`. The service ties it to a card by order: the PreToolUse hooks run after the `tool_use` block and before its result, so a response goes to the oldest open card with that tool name. `hook_name` names the event and tool, not the script, so the card says "PreToolUse hook" rather than "guard-shell". Telemetry is left out because it says nothing (`{}` or empty).
- **Unchanged**: this only reads what hooks print. No hook, matcher or setting changes.

## 3. Rewind

- **Files**: the `enableFileCheckpointing: true` option (`sdk.d.ts:1811`) and `Query.rewindFiles(userMessageId, { dryRun })` (`sdk.d.ts:3300`), returning `RewindFilesResult` (`canRewind`, `error`, `filesChanged`, `insertions`, `deletions`, `skippedLinks`). The message id is the `uuid` the service sets on each `SDKUserMessage` it sends (`sdk.d.ts:6848`).
- **Conversation**: the `resume` plus `resumeSessionAt` options (`sdk.d.ts:2227`): resume the session up to the last assistant message before the chosen user message.
- **Probe**: Write "one", a guarded Bash call, Edit to "two". A dry run to the third message listed the file (+1 −1). A real rewind to the second message put "one" back. Resuming at the last assistant message before the second message left a chat that remembered only the first request.
- **Limits (docs)**: only Write, Edit and NotebookEdit changes are tracked. Bash changes and subagent edits are not undone. A session resumed from History has no checkpoints from before it was opened here, so only the conversation can be rewound past that point.
