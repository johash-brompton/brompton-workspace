# DASH-2 plan: Chat panels in the Agent Office

> **Status**: Phase 6 done and merged on 2026-11-14 (PR #80, approved by the developer): Default and Scout profiles, the model, effort and mode switcher with plan approval, the task strip, `@` mentions, pasted images and nested subagent steps. Next: Phase 7, hardening, review and docs.
> **Where the work happens**: the workspace repo (`dashboard/`), in IDE chats on a `workflow/dash-2-<phase>` branch cut from an up-to-date `main`, one PR per phase, `npm test` green before merge (AGENTS.md §5). This is not `/implement-ticket` work. A phase's PR waits for the developer's approval before merging, as in `DASH-1`.
> **Related**: `DASH-1` (the Office; its Phase 10 gives a session the entrance, lifecycle and General room that panels attach to). The two tickets can run in parallel; Phase 5 here needs `DASH-1` Phase 6, which is merged.
> **Verified Codebase**: `brompton-workspace` `main` @ `5e80330` (2026-11-13)

## How to use this plan across sessions

1. Open a new chat, say "Continue DASH-2", and point it at this file and `brief.md`.
2. The chat reads **Session log** (bottom), takes the first phase whose status is `todo`, and works only on that phase's checklist.
3. Every phase ends shippable: tests green, a short demo in the browser, a PR, then one new line in **Session log** and the phase status flipped to `done`.
4. Open decisions sit in **Decisions**. A phase that needs one stops and asks.
5. Visual work (Phases 3 and 4) starts with a small mockup and a yes from the developer.

## What the developer asked for (2026-11-13)

- The full Claude Code experience in an overlay, as a polished chat UI, not a terminal.
- Approvals through a bubble on the Brommie.
- A new chat by default, with access to previous sessions like in Claude.
- Any number of panels, opened and closed freely. Focusing a panel highlights its Brommie and that Brommie's helpers.
- Closing a panel hides it and the chat keeps running, with an explicit Stop.
- Tiers: **must have** (streaming markdown, tool cards with diffs, permission approval, inline questions, interrupt, slash and skill menu, history and resume); **should have** (model, effort and permission-mode switcher, plan mode, todo list, `@` mentions, pasted images, nested subagents); **later** (context-usage indicator, hook output, rewind).

## Where it plugs in (Codebase Reality @ `5e80330`)

| What | Where | Why it matters here |
| :--- | :--- | :--- |
| Run API | `dashboard/server.mjs:1714-1790` (`/api/runs`, `/message`, `/stop`, `/park`, `/authorise`) | Headless runs with resume and ship grants. The chat service sits beside it and does not replace it. |
| Runner | `dashboard/agent-runner.mjs:211-212` (`--resume`, `--model`), `claude-cli.mjs` (`--permission-mode`, stream-json) | The fallback engine if the SDK fails the spike. |
| Request checks | `dashboard/request-guard.mjs` | Loopback host, origin and token on mutating calls. A WebSocket upgrade is not covered. |
| Hooks | `.claude/settings.json`: `guard-shell`, `guard-scope`, `guard-mcp`, `agent-telemetry` | Apply to any Claude Code session here, so a panel chat is guarded like a Desktop chat, and telemetry drives the Brommie. |
| Session model | `dashboard/session-model.mjs`, `public/office/office-agents.js` (`castAgents`, hover card, click-to-follow) | The Brommie and helpers a panel focuses. |
| Office tokens and robot menu | `dashboard/public/office/office.css`, `public/robot-pod.js` | The look the panels and bubbles follow. |

## Phases

### Phase 1: SDK spike (status: `done`; no UI, no merge to `main` except the notes)
Goal: a written go or no-go on the Claude Agent SDK, so nothing else is built on an unchecked assumption.
- [x] Read the SDK's current documentation first (use the `claude-code-guide` agent); do not rely on memory.
- [x] In a scratch folder, not in `dashboard/`, answer each of these with a short script or a log line:
  - Does it install and run on this Windows machine, and does it use the developer's existing Claude login with no new key?
  - Does the permission callback fire for an Edit and for a Bash call, can it allow or deny, and can the answer arrive later from another process?
  - Does `.claude/settings.json` load so the four hooks run, including a guard denial, and does `agent-telemetry` still send events with the SDK session as the source?
  - Do slash commands and the workspace skills (`/refine-story`, `/bearings`) appear and run?
  - Can it list this workspace's past sessions, read their messages, and resume one?
  - Can a turn be interrupted, and are subagent messages identifiable and nested under their parent?
  - How many processes does one chat use, and does it add a native dependency to the dashboard?
- [x] Write `.scratch/work/DASH-2/spike-notes.md`: each question with a yes, no or partial, the evidence, and a go or no-go (E1).
- [x] If no-go, write the fallback design: the run API plus a permission-prompt tool, with the cost difference. (Not needed: the notes say go. The fallback is outlined only.)
- **Done when**: the developer has read the notes and decided E1.

### Phase 2: Chat service (status: `done`)
Goal: a server module that runs chats and streams their events, with the safety checks in place.
- [x] `dashboard/chat-service.mjs`: start a chat (new or resume), send a message, interrupt, stop, list live chats, and stream events (assistant text, tool use and result, approval request, question, todo update, subagent events, result). The engine is injected, so tests use a fake.
- [x] Chats run with the workspace as `cwd` and `BROMPTON_RUN_MODE` unset, so they are ordinary IDE chats under the existing hooks. No new run mode, and no code path that loosens a guard.
- [x] Find Git Bash once at startup (as `claude-cli.mjs` finds `claude`) and pass `CLAUDE_CODE_GIT_BASH_PATH` to every chat. If it is missing, refuse to start chats and say why (E12). Test both cases.
- [x] Accept a profile on start (E11): model, permission mode, allowed and disallowed tools, appended system prompt. Ship only "Default" now; a test proves a profile cannot remove the settings hooks or switch to `bypassPermissions`.
- [x] Transport (E4): server-sent events for events and POST for commands, the same as the rest of the dashboard, so `request-guard.mjs` already covers it. If a WebSocket is chosen instead, check origin and token on the upgrade.
- [x] Approvals: the service holds a pending request until the panel or the Brommie bubble answers, with a timeout that denies. A hidden chat keeps its pending request.
- [x] History: list sessions for this workspace, search by text, read one, and resume. Same-session rule: starting or opening a session that is already live focuses it (E5).
- [x] Soft limit on live chats (E7), shown with a count.
- [x] Tests: `dashboard/chat-service.test.mjs` with a fake engine (event order, interrupt, deny on timeout, hidden chat keeps its approval, same-session focus, soft limit, request checks including a forged origin and a missing token). Add to `npm test`.
- **Done when**: a script can start a chat, stream a reply, request and answer an approval, interrupt and resume it, and every mutating call is rejected without the token.
- **Built**: `chat-service.mjs` (service, SDK message mapping, profile rules), `chat-engine.mjs` (SDK adapter, lazy load), `chat-routes.mjs` (`/api/chats`, `/stream`, `/history`, `/:id/message|interrupt|stop|hide|show`, `/:id/approvals/:requestId`, `/:id/events`), wired into `server.mjs` behind `checkRequest()`. The API takes a profile by id only, so callers cannot pass engine options. `npm run chat:install` installs the engine.

### Phase 3: Panels and the must-have chat (status: `done`, merged in PR #74)
Goal: floating glass panels over the Office (E13), with the must-have tier working.
- [x] Mockup in `mockup/chat-panels.html`. The first version, a docked column with tabs, was not approved. The second, floating glass panels with a tray, was approved on 2026-11-14.
- [x] `dashboard/public/office/chat-panels.js`: open, close, drag, resize, focus and reorder panels (tray chips drag to reorder); closing hides and keeps the chat running; Stop is a separate control; New chat opens a draft panel.
- [x] Streaming markdown, tool calls as cards with diffs for edits, a composer with interrupt, a slash and skill menu, and the history list with search and resume.
- [x] Follows the dashboard tokens in both themes. The tray sits bottom right, clear of the caption and the room switcher. Measured 60 fps with two glass panels open while a reply streamed (p50 16.7 ms, p99 17.0 ms). A ◐ tray button and `prefers-reduced-transparency` switch to solid panels.
- [x] Tests for the pure pieces: `dashboard/chat-panels.test.mjs` (panel state, markdown safety, transcript folding, diffs, slash menu, history grouping, the skills list), in `npm test`.
- **Done when**: you can open three panels, chat in two, close one while it works, reopen it from history, and the Office keeps 60 fps.
- **Built**: `chat-model.js` (pure panel set, transcript, tool cards, diff, slash menu, history), `chat-markdown.js` (escape first, safe links only), `chat-panels.js` and `chat-panels.css`, `GET /api/chats/commands` (workspace skills from `.claude/skills/*/SKILL.md`), and `historyEvents()` so resumed chats show the developer's earlier prompts. A minimal approval card (Allow once, Deny) and a minimal question card stop a chat stalling until Phase 4.

### Phase 4: Approvals and questions (status: `done`, merged in PR #76)
Goal: approving and answering from the panel or from the Brommie.
- [x] Mockup in `mockup/approvals.html`. The first version sent risky requests to the panel; the developer asked for every request to be answerable from the bubble with the exact action shown, and approved the second version on 2026-11-14.
- [x] Panel dialogs for allow once, allow for the session and deny; the agent's questions answered inline.
- [x] Brommie bubble (E3): every request can be answered from the bubble, which shows the exact action: the file and line count for a read or edit, the whole command for a shell call, the full path with an Outside workspace tag, and a guard's reason word for word. Allow once and Deny on the bubble; Allow for this chat only in the panel. A single question with options answers from the bubble; anything larger opens the panel.
- [x] A hidden chat that needs approval still shows its bubble and the amber lamp (`DASH-1` Phase 10 keeps a waiting Brommie at its desk).
- [x] Keyboard: every approval can be answered without a mouse.
- [x] Tests: risk tiers choose the tag and whether allow-for-session is offered (E3 changed: every tier answers on the bubble), a denied answer reaches the engine, a timeout denies.
- **Done when**: a real edit asks, the bubble shows the action, Allow runs it, Deny stops it, and a shell command opens the panel.
- **Built**: `requestRisk()` and friends in `chat-model.js` (tiers plain, shell, outside, guard, other; the full target; the change size; the reason; `canSession`), computed by `chat-service.mjs` on every approval event, so the server refuses allow-session for outside-workspace and guard-asked requests whatever the page sends. `chat-bubbles.js` (one bubble per waiting chat, pinned to its Brommie, falling back to its tray chip), `office-anchors.js` (where a Brommie's head is on screen), the amber lamp through a `chat-waiting` window event in `office-view.js`, and new panel dialogs with a countdown, a deny note, numbered options and an Other answer. Keys: Alt+A jumps to the oldest request; 1, 2, 3 in the panel; Y, N, O and the option numbers on the bubble. `server.mjs` now gives panel chats `BROMPTON_DASHBOARD_PORT`, so a dashboard on any port sees its own chats' Brommies.
- **Done-when result**: met, with one change. A shell command now answers on the bubble (E3 as decided). No live shell request could be raised, because `guard-shell.mjs` answers `allow` for every command it does not deny (lines 157 and 190), and Claude Code takes a hook's allow as approval. Bash therefore asks only when a guard says ask, which shows as the Guard asked tier. The shell bubble is covered by unit tests and the mockup.

### Phase 5: Office link (status: `done`, merged in PR #78)
Goal: panels and Brommies find each other.
- [x] Link the chat's SDK session id to the telemetry session id (the spike says how); a panel knows its lead Brommie and helpers.
- [x] Focusing a panel highlights its Brommie and its helpers; clicking a Brommie focuses its panel (replacing the robot menu for chats that have a panel).
- [x] The Office layout makes room for the panels without covering rooms. Changed by E13: there is no docked side, so a followed Brommie is placed in the widest strip the open panels leave. The floating robot pods are unchanged (`DASH-1` D6 is still open).
- [x] Tests: the link survives resume, helpers follow their lead, highlight clears on blur.
- **Done when**: with two chats open, focusing each highlights the right Brommies.
- **Built**: each transcript keeps `sessionIds`, every session id the chat has carried (the one it resumed, seeded from the server summary, and each `init` or `result` id since), so the link holds whether or not the engine keeps the id on resume. `chatForAgent()` in `chat-model.js` maps a lead or a helper to its chat; `highlightFor()` in `office-agents.js` picks the lead and helpers to ring. The panels send `chat-focus` (the front panel while you work in the panels; a press anywhere else clears it), and the Office draws a ground ring in the role colour under those Brommies, pulsing on the lead. A Brommie click sends `office-agent-click` first; a chat with a panel opens it and the robot menu is skipped, otherwise the menu opens as before. A ⌖ Locate button in the panel header follows the chat's Brommie (`office-follow-agent`), or says it has none yet. `freeCentreX()` in `office-anchors.js` and a `followShift` option in `office-controls.js` keep a followed Brommie clear of the open panels.
- **Done-when result**: met. Two live chats on the default model (one with an Explore subagent): each chat's Brommie appeared under its own SDK session id, and focusing panel A or B ringed only that chat's Brommie; a press on the floor cleared it. The real subagent finished before it could be sampled, so the helper ring was checked by feeding a helper with chat A's session id as its parent: focusing A ringed the lead and the helper, focusing B ringed only B. Closing panel B and clicking its Brommie reopened and focused B with no robot menu; Locate followed A's Brommie into the strip left of the panels. About $1.30 in all.

### Phase 6: Should-have tier (status: `done`, merged in PR #80)
- [x] Chat profiles (E11): agreed with the developer on 2026-11-14 (Default and a read-only Scout; no profile pre-approves a tool). A picker on the new-chat screen shows what each profile allows.
- [x] Model, effort and permission-mode switcher, and plan mode.
- [x] The todo list for the current task.
- [x] `@` file mentions and pasted images.
- [x] Subagent activity nested under the lead in the panel, matching the helpers in the Office.
- **Done when**: each item works in a real chat and has a test for its pure part.
- **Built**: `CHAT_PROFILES.scout` (Write, Edit, MultiEdit and NotebookEdit switched off, plus a read-only system note) and `profileSummary()` for the picker; `validateProfile` now refuses any `allowedTools` and the `acceptEdits` mode. `checkChatSettings()` and `configure()` change a live chat's model (`setModel`), effort (`applyFlagSettings({ effortLevel })`) and mode (`setPermissionMode`, Ask or Plan only) through `POST /api/chats/:id/settings`; a start takes the same three. An approved `ExitPlanMode` request puts the chat back in Ask mode, so every write after the plan still asks; the panel shows the plan as markdown with Approve and Keep planning. `todoList()` builds the strip from `TodoWrite` or from `TaskCreate`/`TaskUpdate`, and `chatEnv` sets `CLAUDE_CODE_ENABLE_TODO_TOOLS` because a headless session leaves those tools out otherwise. `GET /api/chats/files` (`git ls-files` of the workspace and each `brompton-*` checkout, cached a minute) feeds the `@` menu, which inserts a workspace-relative `@path`. Pasted PNG, JPEG, GIF and WebP images are shrunk in the page to 1568 px and at most 1,000,000 base64 characters, at most four per message; the server checks the same limits and the event log keeps only the count. `viewItems()` nests a subagent's tool calls and its words under the lead's Agent card.
- **Done-when result**: met, except the live image send. A Plan-mode chat on Sonnet at low effort took an `@` mention, showed its plan card (and the plan on the Brommie bubble), returned to Ask on approval, and asked before its Write (allowed once, file checked, then deleted). A Scout chat built a two-task list that the strip followed to 1/2, nested its Explore subagent's Grep under the Agent card, and marked the Write as blocked; no file was written. A live effort change updated the chip. A pasted 2400 px image was shrunk to 1568 px in the page, but the account's 5-hour limit was reached before a chat could be sent an image, so that path is covered by tests only. About $0.90 in all.

### Phase 7: Hardening, review and docs (status: `todo`)
- [ ] Accessibility: keyboard reach for every control, an `aria-live` region for streaming status, focus order across panels.
- [ ] Security review of the whole feature: origin and token on every route, no path from page text to a shell, no secret in logs or transcripts, the guards unchanged (`/senior-review`-style self-check).
- [ ] Performance: eight live chats, long transcripts, a memory check; dispose of hidden panels' DOM.
- [ ] Docs: `.wiki/architecture/dashboard-chat-panels.md` with frontmatter and citations, an `INDEX.md` row, a `LOG.md` entry, and the `USAGE_GUIDE.md` dashboard section with a humanizer pass.
- [ ] Move the "later" tier (context-usage indicator, hook output, rewind) to a follow-up if still wanted.
- **Done when**: the docs are merged and the developer uses the panels as their default way to chat.

## Decisions

| ID | Question | Recommendation | Status |
| :--- | :--- | :--- | :--- |
| E1 | Which engine: the Claude Agent SDK or the existing run API with a permission-prompt tool? | The SDK. The spike passed every question, with five conditions in `spike-notes.md`: the login policy, finding Git Bash, the 351 MB binary, a liveness check for E5, and linking by session id. | decided by the developer, 2026-11-14: the SDK |
| E9 | Which login do panel chats use? | The developer's own login for this personal local tool, as in the spike. Switch to an API key if the dashboard is ever shared. The SDK docs forbid offering claude.ai login in third-party products and say nothing about personal tools. | decided by the developer, 2026-11-14: own login |
| E11 | Chat profiles: should a panel chat start from a named, task-specific setup? | Yes. A profile can only add restrictions and never loosens the shared guards. | decided by the developer, 2026-11-14: Default and a read-only Scout first; every write asks, so no profile may pre-approve a tool (`allowedTools`) and `acceptEdits` is not offered. Quick and Deep profiles were not chosen; the switcher covers the model and effort. |
| E12 | How do panel chats run the guard hooks? | Exactly as every other host does: the `.claude/settings.json` command hooks, unchanged. The chat service finds Git Bash at startup and sets `CLAUDE_CODE_GIT_BASH_PATH`, and refuses to start chats with a clear message if it cannot. No in-process copy of the guards replaces them. | decided by the developer, 2026-11-14 |
| E10 | How is the SDK's CLI binary supplied? | An opt-in sub-package, `dashboard/chat-engine/`, pins `@anthropic-ai/claude-agent-sdk@0.3.323` with its bundled binary and a lock file. `npm run chat:install` installs it; the workspace `yarn install` and CI never download it. Without it the service refuses chats and names the command. | decided by the developer, 2026-11-14: opt-in sub-package |
| E2 | What does closing a panel do? | Hide it and keep the chat running; Stop is separate; a hidden chat that needs approval still shows its bubble. | decided by the developer, 2026-11-13 |
| E3 | Which approvals may be answered from the Brommie bubble? | All of them, with the exact action on the bubble: the whole shell command, the full path, and any guard reason word for word, with a risk tag (Shell, Outside workspace, Guard asked). Allow once and Deny only; Allow for this chat stays in the panel. | decided by the developer, 2026-11-14: every request on the bubble, showing what it does (a panel-only rule for risky requests was rejected) |
| E4 | Transport: server-sent events plus POST, or a WebSocket? | Events plus POST, because `request-guard.mjs` already covers it and the rest of the dashboard uses it. | built in Phase 2: SSE plus POST, no WebSocket |
| E5 | What if a session is already open elsewhere? | Focus the existing panel; if it is live in Claude Desktop, show a notice and do not start a second writer. | built in Phase 2: focus here; refuse (409) when telemetry shows the session active in the last 30 minutes |
| E6 | Where do panel chats run? | The workspace root, as ordinary IDE chats under the existing hooks. Product repositories stay human-controlled by the guards. | decided in principle, 2026-11-13 |
| E7 | Soft limit on live chats? | A setting with a default of six, a visible count and a warning, not a hard stop. | built in Phase 2: `DASHBOARD_CHAT_SOFT_LIMIT`, default 6; `start` returns `live` and `overLimit` |
| E8 | Chat panels and the chat overlay on other views? | Office only at first. Reuse the module on other views later if wanted. | open |
| E13 | Docked column or floating panels? | Floating glass panels over the Office, which replaces Phase 3's "no floating clutter over the floor" line. A tray holds New chat, History, a chip per chat and the count. Panels drag aside to uncover the floor; glass falls back to solid on request. | decided by the developer, 2026-11-14: floating glass |

## Risks

- **SDK fit.** The spike may find missing features, a native dependency or a login problem. Mitigation: Phase 1 first, with the run API fallback priced up front.
- **Drift from Claude Code.** A custom UI has to follow new features. Mitigation: use the SDK's own events and permission model rather than parsing text, and keep the "later" tier genuinely later.
- **Security surface.** A chat that can edit the workspace is only safe behind the loopback, origin and token checks. Mitigation: Phase 2 tests and a Phase 7 review.
- **Reflex approvals.** A small bubble invites clicking. Mitigation: the exact action text, a risk tag on shell, outside-workspace and guard-asked requests, and no Allow for this chat on the bubble (E3).
- **Cost and processes.** Each live chat is an agent process. Mitigation: a visible count and a soft limit (E7).
- **Frame budget.** Streaming text in panels beside a 3D scene. Mitigation: the Office keeps its default tier; panels never re-render the canvas.

## Session log

| Date | Phase | What happened | PR | Notes for the next session |
| :--- | :--- | :--- | :--- | :--- |
| 2026-11-13 | plan | Plan written after a design chat. Decisions: full chat UI (not a terminal), approvals through a Brommie bubble, new chat by default with resumable history, any number of panels, closing hides and Stop is separate, tier split accepted. No code. | none | Start Phase 1, the SDK spike, in a scratch folder. Read the SDK docs first. Do not build UI before the go or no-go. |
| 2026-11-14 | 1 | Spike of `@anthropic-ai/claude-agent-sdk@0.3.323` in a scratch folder. These all worked: install, the existing login, an async `canUseTool` answered from another process, `AskUserQuestion`, settings hooks with a guard denial, telemetry keyed by the SDK session id, 51 skills and `/bearings`, list, read and resume of sessions, interrupt, subagent nesting, and streaming. The hooks fail closed until `CLAUDE_CODE_GIT_BASH_PATH` is set. Notes in `spike-notes.md` recommend go with five conditions. | this PR | Developer chose the SDK (E1) on their own login (E9), 2026-11-14. Also decided: chat profiles in principle (E11), and the hooks stay as they are, with the bash path set (E12). Phase 2 on `workflow/dash-2-chat-service`: resolve Git Bash first and fail loudly, decide E10, then build `chat-service.mjs` with a fake engine. |
| 2026-11-14 | 2 | Chat service built on `workflow/dash-2-chat-service`: `chat-service.mjs`, `chat-engine.mjs`, `chat-routes.mjs`, wired into `server.mjs`; 22 tests with a fake engine in `chat-service.test.mjs` (added to `npm test`), and five mutants on the safety lines all fail them. Live smoke on Haiku through the service: streamed `pong`, a Write approval denied, an interrupt, and a resume that recalled `pong` (about $0.02, no file written). On the running dashboard, a POST with no token, a forged origin or a rebinding Host gets 403, and text/plain gets 415. E10 decided: opt-in sub-package. | this PR | Phase 3 starts with a mockup. Facts it needs: the SDK sends `init` on every turn (ignore repeats); a missing or wrong `cwd` surfaces as a misleading "native binary failed to launch" error; the page's `api-token.js` signs every POST, so token tests must come from outside the page; `listSessions` includes SDK-started chats, so panel chats appear in history. |
| 2026-11-14 | 3 | Mockup v1 (docked column) rejected; v2 (floating glass panels, tray bottom right) approved (E13). Built the panels: draft, stream, tool cards with diffs, approval card, close-while-waiting and reopen, interrupt, Stop, history search and resume with earlier prompts, slash menu from the workspace skills. Live smoke on the default model: pong, a Write and an Edit allowed from the panel (file checked on disk, then deleted), a 250-word markdown reply with a table, interrupt, stop, resume; under $1 in all. 60 fps with two glass panels while streaming. The chat layer sits above the robot pods (z 58). `npm test` green. Developer approved and PR #74 was squash-merged the same day. | #74 | Phase 4: replace the minimal approval card with allow-for-session, keyboard answers and the Brommie bubble. Known gaps: after a page reload a resumed chat shows only its live turns (the earlier history is fetched once, on resume); panel positions are not saved across reloads; subagent tool calls are hidden until Phase 6. |
| 2026-11-14 | 6 | Developer approved Phase 6; PR #80 squash-merged after both CI checks passed. | #80 | Phase 7 starts with accessibility and the security review. Carry over: a live image send is still untested; Scout leaves Bash on; light theme not checked; overlapping bubbles (Phase 4). |
| 2026-11-14 | 6 | Should-have tier built on `workflow/dash-2-should-have` after the developer picked the profiles (E11). 18 new tests (81 in the two chat files); mutants that drop the allowedTools refusal, keep Plan mode after approval, offer acceptEdits on the switcher, log image data, show task tools in the transcript, or count a subagent's tasks as the lead's each fail them. Live checks in the browser pane (see Phase 6). `npm test` green. | this PR | Waiting for the developer's approval to merge. Open items: (1) a live image send is untested because the account hit its 5-hour limit; (2) Scout leaves Bash on, so a shell command could still write (its description says so); (3) the browser pane once stalled `/api/` requests on a cold load until a reload, which looks like the pane's connection limit rather than the dashboard; (4) light theme not checked live. |
| 2026-11-14 | 5 | Developer approved Phase 5; PR #78 squash-merged. | #78 | Phase 6 starts by agreeing the first chat profiles (E11) with the developer before building the picker. Phase 5's open items still stand. |
| 2026-11-14 | 5 | Office link built on `workflow/dash-2-office-link`: session-id list per chat, rings for the focused chat's lead and helpers, Brommie click opens its panel, Locate with a follow shift clear of the panels. 4 new tests (64 across the chat and Office files); mutants that ring every helper, ignore a helper's parent, or forget the resumed id each fail them. Live check in the browser pane with two chats (see Phase 5). `npm test` green. | this PR | Waiting for the developer's approval to merge. Open items: (1) a finished IDE chat's Brommie leaves the Office after a short while, so a panel of a finished chat has nothing to ring until its next turn (Locate says so); (2) the rings are thin at the overview zoom on a small window; (3) the floating robot pod still sits over the bottom-left floor (`DASH-1` D6); (4) light theme not checked live. |
| 2026-11-14 | 4 | Mockup v1 (risky requests open the panel) changed at the developer's request: every request answers on the bubble with the exact action (E3 decided). Built risk tiers in the shared model (server and page), panel dialogs, Brommie bubbles pinned to the Brommie, the amber lamp for hidden chats, and keyboard answers. 13 new tests (50 in the two chat files); mutants that allow-session everywhere or skip the outside check both fail them. Live smoke on the default model: an in-workspace Write denied by keyboard with a note (the agent took the note), then allowed with Y on the bubble (file checked, then deleted); an outside-workspace Write with the panel hidden showed on the Brommie with its tray badge and lamp, and N denied it (no file); a one-question AskUserQuestion answered with key 2 on the bubble. About $1.50 in all. `npm test` green. Developer approved and PR #76 was squash-merged the same day. | #76 | Phase 5 starts from `office-anchors.js`: panels already find their lead Brommie by session id. Open items: (1) `guard-shell.mjs` auto-allows shell commands it does not deny, so panel and Desktop chats never prompt for Bash; that is a guard decision for the developer, not a Phase 5 task. (2) Light theme for the new dialog and bubble was not checked live. (3) Several bubbles can overlap when Brommies stand close together (Phase 7). |
