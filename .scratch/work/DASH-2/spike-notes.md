# DASH-2 Phase 1: Claude Agent SDK spike notes

> **Date**: 2026-11-13 to 2026-11-14 | **Verified Codebase**: `brompton-workspace` `main` @ `5e80330`
> **SDK tested**: `@anthropic-ai/claude-agent-sdk@0.3.323`, bundled Claude Code `2.1.323`, Node `v22.23.4`, Windows 11 (win32-x64)
> **Where**: a scratch folder outside the workspace (the session scratchpad, `sdk-spike/`, scripts `s1-init.mjs` to `s4-stream.mjs`). Nothing was added to `dashboard/` or `package.json`. Two probe files the spike wrote under `.scratch/work/DASH-2/_spike/` were deleted afterwards.
> **Docs read first**: https://code.claude.com/docs/en/agent-sdk/ (overview, typescript, permissions, user-input, sessions, slash-commands, skills, hooks, streaming-vs-single-mode), plus the type definitions in the installed `sdk.d.ts`.

## Verdict (E1)

**Recommendation: GO on the Claude Agent SDK, with five conditions** (listed after the table). Every must-have feature the plan depends on worked on this machine with real evidence. The only failure found was the hooks failing closed because the SDK could not find Git Bash. That is safe and has a one-line fix. One question is not technical and needs the developer's decision: whether the SDK can use the developer's own Claude login for a personal local tool (condition 1).

**Decided by the developer on 2026-11-14**: the SDK (E1), on their own login (E9). The run API fallback was not designed, because nothing failed that would call for it (see "Fallback, if no-go").

## Answers

| # | Question | Answer | Evidence |
| :--- | :--- | :--- | :--- |
| 1 | Installs and runs on this Windows machine? | **Yes** | `npm install` in a scratch folder brought in 112 packages. The first reply (`pong`) came back in about 5 s, and the init message arrived after 5.6 s on a cold start and 1.0 to 1.4 s on later starts. |
| 1b | Uses the existing Claude login, with no new key? | **Yes, technically. Policy is unclear** | `ANTHROPIC_API_KEY` was unset in the parent and removed from the child env. The init message reported `apiKeySource: none`, and the run succeeded on the developer's subscription login. See condition 1 for the policy question. |
| 2 | Permission callback fires for an Edit/Write and for a Bash call, can allow or deny, and can be answered later from another process? | **Yes, with one difference** | `canUseTool` fired for `Write` and for `AskUserQuestion`. The script parked each request in a map keyed by `requestId`. A separate `curl` process answered over a local HTTP call 3 s later, the promise resolved, and the tool ran (`[9.0s] canUseTool Write … [12.1s] answer arrived from curl: allow … File created`). Deny returns `{ behavior: 'deny', message }`, and the model carried on to the next step. **Difference**: the CLI approves commands it judges safe without calling `canUseTool` (`echo spike-ok`, `node -e "console.log(41+1)"`, `git status`). No allow rules are set in `~/.claude/settings.json`, so this is the CLI's own read-only classifier, the same behaviour as a Desktop chat. |
| 2b | Can the question tool be answered? | **Yes** | `AskUserQuestion` arrives through `canUseTool`. Returning `updatedInput: { questions, answers: { "<question text>": "Blue" } }` gave the model "you chose Blue". |
| 3 | Does `.claude/settings.json` load, so the four hooks run, including a guard denial? | **Yes, once Git Bash is found** | With `settingSources` left at its default, the hooks ran. Their commands need bash. In the first three runs the CLI could not find Git Bash (this machine has Git under `%LOCALAPPDATA%\Programs\Git`, not `Program Files`), so every PreToolUse hook **failed closed** and blocked every tool call: *"blocking because Git Bash wasn't found, so only exit code 0 or 2 counts as this hook's verdict"*. With `CLAUDE_CODE_GIT_BASH_PATH` set, `guard-shell.mjs` blocked a `git commit --dry-run` on `main`: *"Blocked by Brompton Safety Guard: workspace commits go on a workflow/<slug> branch, never on main …"*. Run directly, the guard also denies `terraform apply` and allows `git -c … status`. |
| 3b | Does `agent-telemetry` still send events, with the SDK session as the source? | **Yes** | The telemetry debug log shows `SessionStart`, `UserPromptSubmit`, `PreToolUse` and `PostToolUse` posted to the dashboard (`POST status 202`). Each carries `conversation=924e1c85-…`, which is **the SDK's own `session_id`**, so Phase 5 can link a panel to its Brommie by that id with no extra mapping. |
| 4 | Do slash commands and the workspace skills appear and run? | **Yes** | The init message listed 86 slash commands and 51 skills, including `bearings`, `refine-story`, `technical-analysis` and `triage-bug`. `supportedCommands()` returned 82 entries with names and descriptions, which is enough for the slash menu. Sending `/bearings` as a message started the skill: it read `.scratch/work/` and `.wiki/INDEX.md` and started a background task. |
| 5 | List this workspace's past sessions, read their messages, resume one? | **Yes** | `listSessions({ dir })` returned five sessions in 118 ms with `sessionId`, `summary`, `customTitle`, `firstPrompt`, `gitBranch`, `cwd`, `lastModified` and `fileSize`. `includeProgrammatic: false` hides SDK-started sessions, as a Desktop picker does. `getSessionMessages(id)` returned the transcript. `resume: <id>` on the "pong" session answered "pong", so the context carried over. **Gap for E5**: the list does not say whether a session is live elsewhere. It included *this* Desktop session, which was live at the time. |
| 6a | Can a turn be interrupted? | **Yes** | `q.interrupt()` 12 s into `/bearings` resolved at once. The turn ended with `result/error_during_execution`, and the next message in the same chat ran normally ("continued"). |
| 6b | Are subagent messages identifiable and nested under their parent? | **Yes** | The subagent's own messages carry `parent_tool_use_id` (the lead's `Agent` tool call) and `agent_id`. `system/task_started`, `task_progress`, `task_updated` and `task_notification` messages give the start, progress text and completion of each subagent and background task, keyed by `task_id` and `tool_use_id`. |
| 6c | Streaming text? | **Yes** | With `includePartialMessages: true`, the reply arrived as 35 `content_block_delta` events (first one at 4.1 s on Haiku). |
| 7 | Processes per chat, and a native dependency? | **One CLI process per chat; a large prebuilt binary, nothing compiled** | `tasklist` showed one extra `claude.exe` per live query (two in one sample), and the count dropped back once the query closed. The SDK has no node-gyp build. It installs a **351 MB** prebuilt `claude.exe` as a per-platform optional dependency (`@anthropic-ai/claude-agent-sdk-win32-x64`), plus `@anthropic-ai/sdk` (23 MB). |

### Other things the spike surfaced

- **The permission prompt text is ours to write.** The docs and types describe `title`, `displayName` and `description` fields on `canUseTool`. In this version they arrived `undefined` for `Write` and `AskUserQuestion`, and `decisionReason` was empty too. The Brommie bubble (E3) therefore builds its one-line action from `toolName` and `input`. It does get `suggestions`, which back an "allow for the session" button.
- **The child inherits the dashboard's environment.** The spike ran from inside a Desktop chat, whose `CLAUDE_CODE_*` variables would have leaked into the SDK child, so the scripts stripped them. If the dashboard is ever started from an agent shell, the chat service should do the same.
- **Cost per turn.** The first `pong` turn on the default model (Opus) cost $0.44, mostly the fixed context: 51 skills, 30 tools, CLAUDE.md and the MCP list. Small Sonnet turns cost $0.16 to $0.23, and a short Haiku reply cost under $0.01. Panels should show the model, and the default model is worth a decision (Phase 6 switcher).
- **Extra controls exist for the should-have tier.** `supportedModels()`, `setModel()`, `setPermissionMode()` and `getContextUsage()` (percentage, categories, auto-compact threshold) all responded. The later-tier context indicator is cheap.
- **Version drift.** The SDK bundles its own CLI (`2.1.323`), while Desktop ran `2.1.321` and the global `claude` is `2.1.318`. Panel chats follow the SDK's version, not Desktop's.

## Conditions for GO

1. **Login policy (developer decision).** The quickstart says Anthropic does not let third-party developers offer claude.ai login or rate limits in products built on the SDK. This dashboard is a personal local tool, not a product offered to others, and the docs neither allow nor forbid that case. The developer decides whether to use their own login (as the spike did) or an API key. If the dashboard is ever shared with the team, it needs an API key.
2. **The chat service must find Git Bash or refuse to start chats.** Resolve bash the way `dashboard/claude-cli.mjs` resolves `claude`, set `CLAUDE_CODE_GIT_BASH_PATH`, and fail loudly with a clear message when it is missing. Without it the guards fail closed, which is safe but leaves every tool blocked.
3. **Dependency footprint.** Adding the SDK to the workspace `package.json` brings a 351 MB binary to every `npm install`. One alternative: install with optional dependencies omitted and point `pathToClaudeCodeExecutable` at the installed `claude.exe`. That keeps one CLI on the machine but ties panels to whichever version is installed. Decide in Phase 2.
4. **E5 needs its own liveness check.** `listSessions` has no "live" flag. The dashboard's session model already knows which sessions are live from telemetry, and it uses the same session id, so the same-session rule can read it there.
5. **Telemetry linking uses the SDK `session_id`** (verified). Phase 5's "link the chat's session id to the telemetry session id" is an identity.

## Fallback, if no-go

Not designed in detail, because nothing failed that would call for it. In outline: keep `agent-runner.mjs` and add `--permission-prompt-tool` pointing at a small local MCP server that parks requests the same way. It costs more because streaming partials, interrupt, subagent nesting, session listing and slash discovery would all be rebuilt from stream-json parsing and transcript files. The SDK provides each of those directly.

## Next step

The developer reads these notes and decides E1 and condition 1. If the answer is go, Phase 2 starts: `dashboard/chat-service.mjs` with an injected engine, following the decisions recorded above.
