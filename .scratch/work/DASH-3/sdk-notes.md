# DASH-3 Phase 1: Claude Agent SDK notes (pinned 0.3.323)

> Written 2026-11-16 from two sources, never from memory:
> - **Types**: `dashboard/chat-engine/node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts` at version `0.3.323` (cited as `sdk.d.ts:<line>`).
> - **Docs**: `https://code.claude.com/docs/en/agent-sdk/` pages `permissions`, `hooks`, `subagents`, `sessions` and `file-checkpointing`, read on 2026-11-16. The docs track the latest SDK, not 0.3.323, so where they and the types disagree, the types win. The hooks page was truncated when fetched; points taken from its summary say so.
>
> Codebase Reality is `brompton-workspace` `main` @ `a373874`.

## 1. Order of hooks, rules and `canUseTool`

The permissions page gives the order: **hooks, then deny rules, then ask rules, then the permission mode, then allow rules, then `canUseTool`**. It says "If no earlier step resolves the request, call your canUseTool callback."

- A hook deny stops the call before `canUseTool` runs, and "a hook deny applies even in bypassPermissions mode". When several hooks answer, "deny takes priority over defer, which takes priority over ask, which takes priority over allow."
- A hook allow does not skip the rules: "A hook that returns allow doesn't skip the deny-rule and ask-rule steps."
- "Auto-approved tools never reach canUseTool." A call that a settings allow rule or the mode already approves never reaches the callback, so the callback cannot log it as "allowed by profile".

**What this means for DASH-3.** Our guards (`guard-scope`, `guard-shell`, `guard-mcp`) are command hooks loaded from the settings sources (`chat-service.mjs:170`). They run before the callback, and their deny wins over anything the callback returns. That is the "hook holds the wall" design: the callback can only remove a prompt for a call the hooks already let through. The risk in `plan.md` (callback allows something the hook would refuse) cannot happen, because a refused call never reaches the callback. The remaining risk runs the other way: the callback might ask about a path the hook would allow, which costs a prompt and nothing more.

## 2. `canUseTool` inputs that matter (`sdk.d.ts:228-323`)

- `agentID` (`:297`) is set when a subagent makes the call. Subagent calls reach the same callback, so a profile's auto-allow also covers its subagents' writes, and the hooks fire inside subagents as well (hook input carries `agent_id`, `sdk.d.ts:184-187`).
- `matchedAskRule` (`:315-319`): "Hosts … running host-side auto-approval should treat asks carrying this field as rule-forced: the user's stated intent is a human prompt." **The profile callback must never auto-allow a request that carries `matchedAskRule`.** New Phase 2 test.
- `blockedPath` (`:244`) names a path outside the allowed directories. A request with `blockedPath` set should park, not auto-allow.
- `suggestions`, `decisionReason`, `title` are display aids; DASH-2 already uses them.
- `PermissionResult` (`:2666-2678`) is `allow` (optional `updatedInput`, `updatedPermissions`) or `deny` (`message`, optional `interrupt`). An auto-allow returns `{ behavior: 'allow' }` with no `updatedPermissions`, so nothing persists past the chat.

## 3. Permission mode and `setPermissionMode`

- `permissionMode` omitted means the session may start in `auto` (`sdk.d.ts:2099-2104`). `buildEngineOptions` always passes it (`chat-service.mjs:165`), and profiles default to `'default'`. Keep that.
- `setPermissionMode` "takes effect immediately for all subsequent tool requests" (permissions page; `sdk.d.ts:3031`). Panel chats may switch only between `default` and `plan` (`chat-service.mjs:61`).
- **In `plan` mode, edits "go to your canUseTool callback even when an allow rule matches them."** So a write request can reach our callback while the chat is in plan mode. **The profile callback must not auto-allow while `chat.permissionMode === 'plan'`.** New Phase 2 test.
- `dontAsk` denies anything that would prompt without calling the callback; `bypassPermissions` never calls it. Both stay refused for profiles, as today.
- `permissionPrompts: 'none'` (`sdk.d.ts:2131-2138`) would deny every prompt. Not used; the panel is the approval surface.

## 4. `allowedTools`, `disallowedTools` and `tools`

- `allowedTools` pre-approves; it does not restrict (`sdk.d.ts:1694-1701`). A pre-approved call skips the callback entirely, so it would bypass the profile's own root check. **Profiles keep `allowedTools: []`** (`chat-service.mjs:166` already forces this) and do all auto-allow in the callback, where the root check and the "allowed by profile" event live.
- `disallowedTools` with a bare name removes the tool from the model's context (`sdk.d.ts:1716-1721`); a scoped entry such as `Bash(rm *)` denies matching calls in every mode. The read-only Scout profile uses this today (`chat-service.mjs:89`).
- `tools` sets the base set of built-in tools (`sdk.d.ts:1749-1761`). Not needed for DASH-3.

## 5. `env`

- `env` **replaces** the subprocess environment; it is not merged (`sdk.d.ts:1762-1780`). `chatEnv()` already spreads the base environment and strips inherited values (`chat-service.mjs:144-160`).
- Each panel chat is its own Claude Code process, so setting `BROMPTON_RUN_MODE` and `BROMPTON_TICKET` per chat reaches only that chat's hooks, which the CLI starts as child processes with its environment. `env` is read at process start (`sdk.d.ts:2940`); a chat cannot change mode without a restart. Phase 2 sets both from the profile in `chatEnv()` and keeps stripping inherited values.

## 6. `agents` (programmatic subagents)

- `AgentDefinition` fields (`sdk.d.ts:38-108`): `description`, `prompt` (required); `tools`, `disallowedTools`, `model`, `mcpServers`, `skills`, `initialPrompt`, `maxTurns`, `autoCompactWindow`, `background`, `omitClaudeMd`, `memory`, `effort`, `permissionMode`, `observer`, `observerMessage`.
- **A subagent can carry its own `permissionMode`.** The subagents page says that under a `default` main session "it runs in the mode you set", so a profile subagent with `acceptEdits` would approve its own edits without reaching our callback. The page also says Claude Code never applies a `bypassPermissions` value; it does not resolve how this squares with its inheritance sentence. **The profile validator must refuse `permissionMode` (and `mcpServers`, which could add a server our MCP guard has not seen) inside a profile's `agents`.** New Phase 2 test.
- Hooks still fire inside subagents (permissions inherited from the parent, per the hooks page summary), so the hard wall holds for subagents.
- `agent` (`sdk.d.ts:1659-1677`) runs a named agent as the main thread. Not needed: the profile's appended system prompt and first prompt do that job, and DASH-2 already supports both.
- The workspace's `.claude/agents/*.md` definitions load through the `project` setting source. A profile can name them in its prompt without redefining them in `agents`.

## 7. Resume, fork and rewind

- **Options are not restored from a session on resume.** Each `query()` takes its options afresh; the subagents page says "pass the same agent definition in the agents parameter for both queries". `env`, `agents`, `disallowedTools` and the callback all come from the new call.
- **Rewind** already rebuilds options from `chat.profile` (`chat-service.mjs:820-823`), so a profiled chat keeps its profile across a rewind as long as `chat.profile` holds the whole profile.
- **Resume from the past-chats list** takes the profile from the request (`chat-service.mjs:513`, `:558`), so a session started under a ship profile could be resumed under another one, or the other way round. **Phase 2 must record the profile id per session and use it on resume, refusing a resume that asks for a different profile.** This is the "resume keeps the profile" test in `plan.md`.
- `forkSession` copies history, not files (sessions page). The panel does not fork.
- File checkpointing (`sdk.d.ts:1803-1811`, `:3294-3300`) is on for every panel chat (`chat-service.mjs:177`). Its limits, from the file-checkpointing page: Bash edits are not undone, **subagent edits are not tracked**, and directory create and delete are not undone. A profile whose subagents write files therefore has a weaker rewind than its main thread. The panel's rewind dialog should say so for profiles with `agents` (Phase 3 copy).

## 8. Changes to the Phase 2 checklist

These follow from the notes above and are added to `plan.md` Phase 2:

1. No auto-allow when the request carries `matchedAskRule` or `blockedPath`.
2. No auto-allow while the chat is in `plan` mode.
3. The profile validator refuses `permissionMode` and `mcpServers` inside `agents`.
4. Profiles keep `allowedTools: []`; all auto-allow goes through the callback.
5. The profile id is stored per session and enforced on resume.
6. Before any code: check live whether a `guard-shell` `allow` skips the callback (section 9), and bring the answer to the developer.

## 9. Open points (not stated in docs)

- **Whether `canUseTool` runs after a hook returns `allow` when no ask rule matches.** This one matters for D4. `guard-scope` and `guard-mcp` answer an allowed call with `{}` (`scripts/hooks/hook-output.mjs:9-10, :28`, "so the guard only ever narrows"). `guard-shell` does not: for Claude it prints `permissionDecision: "allow"` for every command it passes (`scripts/hooks/guard-shell.mjs:183-199`, `:231`; matcher `Bash|PowerShell` in `.claude/settings.json:5`). If a hook allow skips the mode, allow rules and callback, then in panel chats every shell command the guard passes already runs without a prompt, and a D4 read-only list in the callback would never be consulted. The brief's line "the panel asks for every Bash call" would then be wrong. **Phase 2 checks this first**, live: run `git status` and `npm install --dry-run` in a Default panel chat and see which, if either, reaches the panel as a prompt. If the hook allow does skip the callback, the fix belongs in `guard-shell` (print `{}` for allow, as `hook-output.mjs` does), which is a shared guard change with its own tests, and the developer decides it before Phase 2 goes on.
  - **Answered live 2026-11-16: yes, the hook allow skips the callback.** `probe-hook-allow.mjs` (in this folder) ran the panel's Default-profile engine options on SDK 0.3.323, with a callback that logs and denies. With hooks on, `guard-shell` answered `permissionDecision: "allow"` and `npm install --dry-run` and `node -e "console.log(42)"` both ran; the callback was never called. In the control with no settings sources (no hooks), the callback was called for both, and both were denied. `git status` ran in both passes without the callback, because Claude Code auto-approves it as a read-only command on its own. So today every shell command `guard-shell` passes runs in a panel chat without a prompt, and the brief's AC5 line was wrong.
- **How a hook `ask` reaches the callback (answered live 2026-11-16, `probe-ask-reasons.mjs`).** The 0.3.323 runtime sends an undocumented `decisionReasonType` beside `decisionReason`. A plain Write carried no reason at all; `node -e` (with D9's `{}`) carried `decisionReasonType: "other"` and "This command requires approval"; a `guard-shell` ask (a shell call to the dashboard port) carried `decisionReasonType: "hook"` with the guard's text. Phase 2 therefore auto-allows only when `decisionReasonType` is absent or `"other"`, so a hook, rule or safety-check ask always reaches the developer.
- Whether subagents call the parent's `canUseTool`. The types say yes (`agentID`, `sdk.d.ts:296-297`); the docs do not say. **Answered 2026-11-16 (§10): yes.**

## 10. What subagents stream into a panel chat (Phase 5, checked live 2026-11-16)
`probe-subagents.mjs` (in this folder, output in `probe-subagents.out.txt`) ran the real chat service on the `refine-story` profile with Haiku, raw SDK messages tapped under the engine, and `agentProgressSummaries` turned on for the probe only. The lead started a background `general-purpose` subagent and a foreground `Explore`; both ran 11 to 15 seconds. Types are `sdk.d.ts:6534-6670`.

- **Both kinds stream the same way.** Each sends `task_started`, then a `task_progress` per tool call, then `task_updated` (`patch.status: "completed"`, `end_time`) and `task_notification` (`status`, `summary` = the subagent's final report, `usage`, `output_file`). The subagent's own messages also arrive with `parent_tool_use_id` set to the lead's Agent call: first a `user` text block (its prompt), then `assistant` `tool_use` and `thinking` blocks and `user` `tool_result` blocks. So the full step list for the subagent view is already in the stream.
- **Foreground is not reliable.** In the first run the lead's prompt said "not in the background" and the `Explore` call omitted `run_in_background`; it still came back `is_backgrounded: true` with "Async agent launched". Only an explicit `run_in_background: false` gave a foreground task. The panel must treat every subagent as possibly background.
- **A background subagent outlives the lead's turn.** The lead's `result` arrived about 11 seconds in, before either subagent finished; its Agent `tool_result` is only "Async agent launched successfully", and the real answer arrives later as `task_notification.summary`. The crew and the Agent card therefore cannot key "done" off the tool result or the lead's turn ending, and a chat is not idle while a task is running.
- **`task_progress.description` is a live activity line even without summaries** ("Searching for mapSdkMessage", "Reading .cursor\skills\capture\SKILL.md"), with `last_tool_name` and `usage` (`tool_uses`, `duration_ms`, `total_tokens`). The model-written `summary` field never appeared, because the runs were shorter than the roughly 30-second summary interval (`sdk.d.ts:2191-2208`). Paths come with Windows backslashes.
- **No approvals were asked** in the first probe: the subagents only read, and reads pass. **Checked 2026-11-16 with `probe-dock-ui.mjs`**: a background subagent's Write does reach the parent's `canUseTool`, and its `toolUseID` is the subagent's own tool call, whose `parent_tool_use_id` is the lead's Agent call. The panel finds the asking helper by that chain, not by `agentID`.
- **Gaps in `mapSdkMessage` (`dashboard/chat-service.mjs:518-530`) for Phase 5 code:**
  - it drops `subagent_type`, `is_backgrounded`, `prompt`, `spawn_depth`, `parent_task_id`, `usage`, `last_tool_name` and `output_file`;
  - it maps `description || summary`, so a progress event's model summary would be hidden behind the activity line, and a notification's report lands in `description`;
  - `task_updated` keeps its status in `patch.status`, not `status`, and carries no `tool_use_id`, so the mapped event has `status: null`, `description: ""` and `toolUseId: null`. The model must join it to the Agent call through `taskId`.

## 11. Auto mode (D13), checked live 2026-11-17

`probe-auto-mode.mjs` (in this folder) ran the panel engine options with `permissionMode: 'auto'` on 0.3.323 and a callback that logs and denies.

- **(a)** `supportedModels()` lists aliases (`sonnet`, `opus`) and dated ids, all with `supportsAutoMode: true` except `claude-haiku-4-5-20251001`; `claude-sonnet-5-5` itself is not listed by that id. The init message reported `model: claude-sonnet-5-5, permissionMode: auto`, and the classifier denied a call, so auto runs on Sonnet 5.5. The service therefore falls back only when the list names the model without support, or when init starts in `default`.
- **(b)** A guard-scope DevOps shared-path ask (a fake `brompton-vsf/.github/workflows/e2e-*.yml` inside the workspace) reached `canUseTool` with `decisionReasonType: "hook"`. The same path outside the workspace arrived as `"safetyCheck"` (the CLI's outside-folder check). A settings ask rule (`Bash(echo DASH3-ASK-RULE*)`) arrived as `"rule"` with **no `matchedAskRule`** field, so `profileAutoAllow` relies on `decisionReasonType`, which already refuses it. `terraform apply` was denied by guard-shell and a Refine story write to `dashboard/` by guard-scope, with no callback. A `.wiki/raw/` write is stopped earlier by the settings deny rule, so it does not test the hook.
- **(c)** With `BROMPTON_CHAT_PANEL=1` (guard-shell answers `{}`) a canary command that an `autoMode.hard_deny` rule names was denied by the classifier; without the marker guard-shell answered `allow` and the same command ran. D9's marker is what puts panel shell calls in front of the classifier.
- **Cost**: `modelUsage` showed a small `claude-haiku-5-5` entry beside Sonnet in every run; the classifier itself is excluded from `total_cost_usd` (`sdk.d.ts` ModelUsage).

