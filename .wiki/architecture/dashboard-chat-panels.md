---
category: architecture
repos:
  - workspace
verifiedCommit: []
verifiedOn: 2026-11-14
status: current
tickets:
  - "[[DASH-2]]"
aliases:
  - Chat panels
---
# Dashboard chat panels

The Agent Office view of the local dashboard can run Claude Code chats in floating panels, so the developer can talk to an agent, approve its tool calls and watch its Brommie without leaving the dashboard. The panels came from `DASH-2` (plan and decisions in `.scratch/work/DASH-2/plan.md`). Citations are to `brompton-workspace` `main` @ `665918d` plus the Phase 7 branch `workflow/dash-2-hardening`. Line numbers are on that branch.

## What runs a chat

A chat is one session of the Claude Agent SDK, the library form of Claude Code, which `dashboard/chat-engine.mjs:64-95` drives in streaming-input mode (`sdk.query` at line 69). The SDK and its 351 MB Claude Code binary live in the opt-in package `dashboard/chat-engine/`, installed by `npm run chat:install`. The workspace `yarn install` and CI never download it (decision E10). Until it is installed, the service refuses chats and names the command (`NOT_INSTALLED`, `chat-engine.mjs:18`).

`dashboard/chat-service.mjs` owns the chats. `createChatService()` (line 341) starts, resumes, messages, interrupts and stops them. It holds pending approvals and keeps each chat's last 3,000 events (`EVENT_LOG_LIMIT`, line 21) so a page can catch up after a reconnect. Each logged tool input keeps at most 20,000 characters per string (`clipInput()`), while the approval keeps the full input the engine runs. A stopped chat is dropped 10 minutes after it stops (`DEFAULT_STOPPED_TTL_MS`), and History still reads its session from disk. `mapSdkMessage()` (line 229) turns each SDK message into a small event: text deltas, tool use, tool results capped at 20,000 characters, approvals, questions, todos, subagent steps and the result.

`dashboard/chat-routes.mjs` serves `/api/chats`. It has one server-sent event stream for every chat (line 136) and JSON POSTs for commands (lines 114, 183, 190). `server.mjs:1827` mounts the routes behind the same `checkRequest()` as the rest of the dashboard.

```mermaid
flowchart LR
  Page["chat-panels.js<br/>(panels, tray, bubbles)"] -- "POST /api/chats/... (token, JSON)" --> Routes["chat-routes.mjs"]
  Routes --> Service["chat-service.mjs<br/>(chats, approvals, event log)"]
  Service --> Engine["chat-engine.mjs<br/>(Agent SDK query)"]
  Engine --> CC["Claude Code binary<br/>cwd = workspace"]
  CC -- "hooks from .claude/settings.json" --> Guards["guard-shell, guard-scope,<br/>guard-mcp, agent-telemetry"]
  Guards -- "telemetry by SDK session id" --> Office["Office Brommies"]
  Service -- "SSE /api/chats/stream" --> Page
```

## Safety model

A panel chat is an ordinary IDE chat. Nothing in this feature loosens a guard.

- **Same hooks**: `buildEngineOptions()` (`chat-service.mjs:142`) loads `settingSources: ['user', 'project', 'local']` (line 150), so the four hooks in `.claude/settings.json` run on every tool call. `chatEnv()` (line 126) strips `BROMPTON_RUN_MODE`, `BROMPTON_TICKET` and the `CLAUDECODE*` variables (`STRIPPED_ENV`, line 124) and sets `CLAUDE_CODE_GIT_BASH_PATH`. Without Git Bash the hooks would fail closed, so `chatStartBlocker()` (line 208) refuses chats and says why (E12).
- **Profiles only restrict**: the page sends a profile id, never engine options. `validateProfile()` (line 89) refuses `allowedTools`, `bypassPermissions`, `auto` and `acceptEdits`. The live switcher allows only Ask and Plan (`SWITCH_PERMISSION_MODES`, line 41). Scout turns off the four write tools but leaves Bash on, and its description says so.
- **Approvals**: every tool call that Claude Code asks about parks in the service until the panel or the Brommie bubble answers it. Fifteen minutes without an answer counts as a deny (`DEFAULT_APPROVAL_TIMEOUT_MS`, line 20). `requestRisk()` (`public/office/chat-model.js:609`) runs on the server and tags shell, outside-workspace and guard-asked requests. The server refuses allow-for-session on outside-workspace and guard-asked requests, whatever the page sends.
- **Allow for this chat never persists**: `sessionRules()` (`chat-service.mjs:29`, used at line 651) keeps only the SDK's `addRules` allow suggestions and pins each to `destination: 'session'`. Before Phase 7 the suggestions passed through unchanged. One could name `localSettings` or `projectSettings` and write a lasting rule for every later chat, or be a `setMode` change.
- **Request checks**: `dashboard/request-guard.mjs` requires a loopback Host on every request. Each POST also needs a loopback Origin when one is sent, a JSON body and the per-launch token. Since Phase 7, `/api/chats*` also requires a loopback peer address (`isLoopbackPeer()`, line 23, applied at line 45), because a dashboard bound to a LAN address with `HOST` would otherwise let another machine forge the Host header, read the token from `/` and run chats. `public/api-token.js` compares parsed origins before it signs a request, so a URL such as `http://127.0.0.1:4321.evil.example/` does not get the token.
- **Page text is never markup**: `renderMarkdown()` (`public/office/chat-markdown.js:46`) escapes first and allows only http, https, mailto and relative links (`safeHref()`, line 12). Every other model text reaches the page through `textContent` or `escapeHtml`.

Allow-for-session is still offered on plain shell requests, even when the command reaches outside the workspace, because only the SDK's `blockedPath` moves a request to the outside tier. The developer chose on 2026-11-14 to keep it that way (decision E14 in the DASH-2 plan). The hooks still check every command, and the rule lasts only for that chat.

## The page

`public/office/chat-panels.js` draws the panels, the tray, and the dialogs. `public/office/chat-model.js` holds the pure parts that the tests import. `applyEvent()` (line 159) folds events into a transcript. `viewItems()` (line 269) groups read-only tool calls, moves task tools to the todo strip and nests subagent steps under the lead's Agent card. `todoList()` (line 296) builds the task strip. `public/office/chat-bubbles.js:23` pins an approval bubble to the chat's Brommie, or to its tray chip when the Office has no Brommie for it. When Brommies stand close together, `separateBubbles()` in `chat-model.js` keeps the lowest bubble in place and stacks the others above it (or below, near the top of the view), and a moved bubble hides its arrow.

A chat's Brommie is the telemetry agent whose id is the chat's SDK session id. `chatForAgent()` (`chat-model.js:254`) maps a lead or a helper to its chat, so focusing a panel rings its Brommies and clicking a Brommie opens its panel.

## Keyboard and screen readers (Phase 7)

- F6 and Shift+F6 move between the open panels and the tray (`cycleStop()`, `chat-model.js:107`; handler at `chat-panels.js:398-416`). Tabbing into a panel brings it to the front.
- A panel's title is a keyboard handle. Arrow keys move the panel 24 px and Shift with an arrow resizes it (`nudgeRect()`, `chat-model.js:97`). Shift with Left or Right moves a tray chip.
- Closing a panel moves focus to its tray chip, so a keyboard user is not dropped onto the page.
- Each panel has a hidden `role="status"` line (`statusLine()`, `chat-model.js:409`) that says "Working on a reply", "Waiting for your approval: …", "Reply finished" or "Chat stopped". The transcript is not a live region, because a streamed reply would otherwise be read out word by word.
- The slash and `@` menus set `aria-activedescendant` on the text box, so a screen reader follows the highlighted suggestion. Alt+A (oldest approval) and the number keys on approval cards date from Phase 4.

## Performance (Phase 7)

A closed panel has no DOM. A transcript draws only its newest 200 items. The drawn window moves forward in jumps of 100 so that a new message does not redraw every row, and "Show earlier" adds 200 at a time (`windowStart()`, `chat-model.js:435`). Phase 7 measured this in the browser pane with eight synthetic chats of 1,200 events each and three panels open. The JS heap was 36 MB after loading them, and three long panels redrew in about 5 ms. Eight chats streamed a delta every 16 ms for 5 s with no long task. The pane ran at 30 fps both idle and while streaming, so the panels cost no frames there. Phase 3 measured 60 fps on a full-speed window.

Pasted images were checked live in Phase 7. A 2400 px PNG pasted into a new Scout chat on Haiku was shrunk to 1568 px in the page, and the reply read its text back. A JPEG pasted into a follow-up message worked the same way. The event log kept only the image count.

## Context, hook output and rewind (Phase 8)

Phase 8 added the three "later" features. Each one comes from the Agent SDK itself, checked against the pinned 0.3.323 and a live probe (`.scratch/work/DASH-2/later-tier-sdk.md`). Line numbers in this section are on the branch `workflow/dash-2-later-tier`, cut from `main` @ `68d2bfa`.

**Context ring.** After every reply, `refreshContext()` (`chat-service.mjs:587`) asks the engine for `getContextUsage({ detail: 'summary' })` (`chat-engine.mjs:83`). That mode answers from the last response and local estimates in about 20 ms, with no extra API call. `contextSummary()` (`chat-model.js:846`) slims the answer into groups: this conversation (the only part that grows), instructions and memory, tools, skills and agents, the compaction reserve, and tools not loaded yet. Every token the SDK counts as used lands in exactly one group, so the groups add up to the total. The SDK's own count of "attachments" overlaps the setup groups, so the conversation's "reminders and listings" row is worked out as what is left, not read. The ring in the panel header turns yellow from 50% and red from 85%, and a banner shows from 85% (`CONTEXT_LEVELS`, `chat-model.js:809`; thresholds chosen by the developer on 2026-11-14). Clicking it opens the breakdown, then insights from `contextInsights()` (`chat-model.js:950`): what the last reply added, the average per reply, and the replies left before compaction (yellow at 20 or fewer). It also says when setup outweighs the conversation and names the biggest memory file, names the tool whose output fills the conversation most, gives the cache share of the last reply's input, and lists the compactions so far. A `compact_boundary` message (`chat-service.mjs:291`) adds a note to the transcript.

**Hook output.** Every chat runs with `includeHookEvents: true` (`chat-service.mjs:175`). The live probe showed this covers the command hooks loaded from `.claude/settings.json`, which the docs leave open. `mapSdkMessage()` keeps only `PreToolUse`, `PostToolUse` and `PostToolUseFailure` responses (line 285). `hookSaid()` (`chat-model.js:995`) reads a hook's JSON (`permissionDecision` and its reason, `decision: 'block'`, `systemMessage`, `additionalContext`) or, for a blocking exit code 2, its stderr. A hook that says nothing is dropped, which leaves out `agent-telemetry` (it prints `{}`) and a guard's bare allow. The card shows the text word for word under a tag: Hook denied, Hook asked, Hook blocked, Hook allowed, Hook said or Hook failed. This only reads what hooks print, and no hook, matcher or setting changed.

> [!unverified] A hook message carries no `tool_use_id`, so `hookTarget()` (`chat-model.js:1025`) gives it to the oldest still-running card with that tool name. Two parallel calls of the same tool could swap their hook text. The probe and the live check each had one call per tool. (2026-11-14)

**Rewind.** Every chat runs with `enableFileCheckpointing: true` (`chat-service.mjs:177`), and each message sent from a panel carries a uuid the service makes (line 641) and passes to the SDK. A ↶ button beside your own messages shows while the chat is idle. It opens a dialog that says what goes (your messages, replies and tool calls after that point) and offers **Conversation only** or **Conversation and files**. The files option lists the files and line counts from a dry run (`POST /api/chats/:id/rewind/preview`, `rewindPreview()`, line 759) and is off when the dry run finds nothing to restore. Nothing on disk changes until you press the button, and the button says whether files are restored. `rewind()` (line 799) moves files only when the request says `files: true` exactly. It runs a second dry run, then the real `rewindFiles`, so a file rewind that cannot run changes nothing at all. Then it closes the chat's query and opens a new one with `resume` and `resumeSessionAt` set to the transcript entry just before the message. `resumePoint()` (line 779) reads that entry from the session on disk and falls back to the one tracked when the message was sent. Rewinding to a chat's first message starts it afresh. Each query carries a generation (`openEngine()`, line 576), so the closed query ending does not stop the chat. The message text goes back into the box. Rewind is refused while a reply is running.

Only Write, Edit and NotebookEdit changes are tracked. Anything Bash changed, and edits made by subagents, stay as they are, and the dialog says so.

## Known limits

- Rewind is offered only on messages sent in this panel. Earlier messages of a chat resumed from History carry no uuid here, and their file history was not recorded by this chat.
- Pasted images are not put back in the box after a rewind; the dialog says so.
- The insights' replies-left figure assumes later replies grow the context at the average rate so far.
