# DASH-3 plan: Task profiles in the Agent Office

> **Status**: Plan written on 2026-11-16, D1 to D5 decided and Phase 1 (`sdk-notes.md`) done the same day. Next is Phase 2, starting with the live `guard-shell` allow check.

> **Related**: `DASH-2` (the chat panels; all eight phases merged). This ticket replaces DASH-2 decision E11 ("every write asks") for chats started from a task profile.

## How to use this plan across sessions
1. Open `brief.md` for the why, and this file for the work.
2. The chat reads **Session log** (bottom), takes the first phase whose status is `todo`, and works only on that phase's checklist.
3. Every phase ends shippable: tests green, a short demo in the browser, a PR, then one new line in **Session log** and the phase status flipped to `done`.

## What the developer asked for (2026-11-16)
- Stop approving every file in Agent Office chats.
- Agents should "know where to touch and where not to touch", as Claude Desktop chats did, so each command can be given with confidence.
- Use the Claude Agent SDK's configuration to start pre-defined, task-specific agents.
- A new ticket, not a DASH-2 phase.

## Where it plugs in (Codebase Reality @ `a373874`)
- `dashboard/chat-service.mjs:144` `chatEnv()` strips `BROMPTON_RUN_MODE` and `BROMPTON_TICKET`, so every panel chat is `ide`.
- `dashboard/chat-service.mjs:56-140` profile rules and the two profiles; `:162-186` `buildEngineOptions()`; `:464-500` `makeCanUseTool()`.
- `scripts/hooks/write-scope.mjs:20-48` the `ide`, `scout`, `config` and `ship` write rules; `guard-scope.mjs:47-85` applies them plus DevOps scope; `guard-shell.mjs:105` blocks shell writes in `scout` and `config`.
- `dashboard/public/office/chat-panels.js` new-chat picker (DASH-2 Phase 6).

## Design in one paragraph
A task profile sets the chat's run mode and ticket in its environment, so the existing hooks enforce the hard boundary exactly as they do for bot runs. The approval callback then allows, without asking, a write whose path is inside the profile's folders. It asks about a write outside them, about shell commands not on a read-only list, and about anything in a Default chat. A profile can also name its subagents (the SDK `agents` option, or the existing `.claude/agents/` definitions), its tools, and an appended system prompt. Profiles are fixed server code chosen by id. None can loosen a hook.

## Phases

### Phase 1: SDK check and decisions (status: `done`; no code)
- [x] Read the current Claude Agent SDK docs for the pinned 0.3.323 and write down, in `sdk-notes.md`: the order of hooks, permission rules and `canUseTool`; how `env`, `agents`, `allowedTools` and `disallowedTools` behave on resume and rewind; and whether `setPermissionMode` affects a callback that auto-allows. Do not rely on memory.
- [x] Settle D1 to D5 with the developer and record them below. (Done 2026-11-16.)
- **Done when**: `sdk-notes.md` exists and every decision has a status.

### Phase 2: Profile engine (status: `todo`)
- [ ] First, before code: check live whether a `guard-shell` `permissionDecision: "allow"` skips `canUseTool` (`sdk-notes.md` §9). Run `git status` and `npm install --dry-run` in a Default panel chat. If the hook allow skips the callback, bring the `guard-shell` change (print `{}` for allow, like `hook-output.mjs`) to the developer before going on.
- [ ] From `sdk-notes.md` §8: no auto-allow when the request carries `matchedAskRule` or `blockedPath`, or while the chat is in `plan` mode; the validator refuses `permissionMode` and `mcpServers` inside a profile's `agents`; profiles keep `allowedTools: []`; the profile id is stored per session and a resume under a different profile is refused.
- [ ] Profile shape gains `runMode` (`scout`, `config`, `ship`; never `ide` with auto-approval), `writeRoots`, `ticket` (required for `ship`; optional for `scout` and `config`, where it does not narrow the roots, per D2), `shellAllow`, and optional `agents`.
- [ ] `chatEnv()` sets `BROMPTON_RUN_MODE` and `BROMPTON_TICKET` from the profile and still strips inherited values.
- [ ] `makeCanUseTool()` auto-allows a write inside `writeRoots`, and a shell command on `shellAllow`. Everything else parks as today. Each auto-allow is logged as an event, so the tool card shows "allowed by profile".
- [ ] Tests: no profile can set `bypassPermissions`, `auto` or settings sources; `ide` never auto-allows; a write one folder outside a root asks; a `..` path asks; a hook deny still wins over a root; resume keeps the profile.
- **Done when**: `npm test` is green and the mutants on the new allow and ask lines fail the tests.

### Phase 3: First profiles and the picker (status: `todo`)
- [ ] Mockup of the picker with a profile per skill, showing what each may write, before building (visual work, as in DASH-2).
- [ ] Ship the profiles chosen in D1, each starting its skill with the ticket filled in.
- [ ] The panel header shows the profile and its boundary; a tool card shows "allowed by profile" or the hook's reason.
- **Done when**: a real `/refine-story` chat writes its notes without a prompt, and a write it tries outside `.wiki/` or `.scratch/work/` is denied by the hook, checked in the browser pane.

### Phase 4: Ship profile (status: `todo`; D3 decided: the hook holds the wall)
- [ ] `/implement-ticket` profile: `ship` mode, the ticket's `targetRepositories` from `manifest.json`, the `feature/<ticket>-*` branch check, and a refusal while `devops.owned` is true and `approvedBy` is empty.
- [ ] `write-scope.mjs` learns to limit `ship` to the repos in `BROMPTON_TICKET`'s `targetRepositories` (D3), with tests. `ship` without a readable ticket is denied. The bot runner's existing `ship` runs must keep passing, so read `agent-runner.mjs` and its tests first.
- **Done when**: an implement chat edits its target repo without a prompt and is refused in another repo, checked in the browser pane.

### Phase 5: See the subagents (status: `todo`; added 2026-11-16 at the developer's request)
The developer can't see a chat's subagents or what they are doing. Codebase Reality @ `a373874`:
- The server already maps the SDK's `task_started`, `task_progress`, `task_updated` and `task_notification` messages to a `subagent` panel event (`dashboard/chat-service.mjs:271-283`), but nothing in `dashboard/public/` handles that event, so the panel drops it.
- A subagent's tool calls and final words nest inside the lead's Agent card (`public/office/chat-model.js:197-201`, `public/office/chat-panels.js:751-767`). The card is open only while it runs, shows the last 12 steps as compact rows, and has no live line saying what the subagent is doing.
- `agentProgressSummaries` is not set in `buildEngineOptions()` (`chat-service.mjs:162-186`), so the SDK sends no short "Analysing the store finder" summaries (`sdk.d.ts:2191-2208`).
- In the Office, each subagent is a small helper beside its lead (`public/office/office-view.js:304-395`, `office-agents.js:98-115`), built from telemetry hook events. It has no label or caption, so it's easy to miss and says nothing about its task.

Checklist:
- [ ] Check live which subagents stream into the panel: a foreground Explore and a background one (`run_in_background`). Write down what each sends.
- [ ] Mockup first (visual work, as in DASH-2), with both views:
  - **Connected crew (the developer's reference, 2026-11-16: `ref-connector-style.png`)**: the main session is a pill, and each subagent is a pill joined to it by the same short filled bridge the reference uses between a sidebar icon and its "Certificates" label. The bridge is one solid shape in the pill colour with curved inside corners, not a thin line. The subagent pills hang off the main session one below another, and each shows the type, the task, its live one-line summary, step count, elapsed time and state (working, waiting for you, done, error). Colours come from the dashboard tokens and follow the light and dark theme. When there are more than four, the rest fold into a "+3 more" pill on the same bridge. Nothing shows when no subagent has run.
  - **Open a subagent**: clicking a subagent pill opens its own view inside the panel, sliding over the main transcript with a "← Main session" back button. The view shows the subagent's prompt, every step it took (not only the last 12), what it said, the files it touched, and its final report, live while it runs. A permission prompt from that subagent appears in its view and in the main one. Esc or the back button returns to the main transcript where it was.
  - **Agent card**: a live summary line and the current step while running; when done, a one-line result and the time taken.
  - **Office helper**: a small name tag (type) and a caption bubble with the same summary, joined to the helper by the same bridge style; a faint tether to its lead; on finish a short tick, then it leaves. Hover shows the card; click opens the panel straight into that subagent's view. Respect `smoothness-over-detail`: tags and captions are DOM overlays or sprites, not new geometry per frame.
- [ ] `chat-model.js` consumes `subagent` events into a per-chat `crew` map keyed by the Agent call's `toolUseId`, with tests (started, progress summary, notification done or failed, an event for an unknown call, resume).
- [ ] `buildEngineOptions()` sets `agentProgressSummaries` per D6, with a test.
- [ ] A permission request from a subagent (`agentID` on `canUseTool`, `sdk-notes.md` §2) names that helper in the prompt card, so the developer knows who is asking.
- [ ] The subagent view reuses the panel's existing tool cards and markdown rendering; `chat-model.js` keeps each subagent's full step list (the 12-step cap stays only on the folded Agent card).
- **Done when**: in the browser pane, a real chat that starts two subagents shows both joined to the main session with live summaries, clicking either opens its view with every step so far, the back button returns to the main transcript, and the Office helpers open the same view. `npm test` is green.

### Phase 6: Docs and wiki (status: `todo`)
- [ ] Update `.wiki/architecture/dashboard-chat-panels.md`, `LOG.md` and `USAGE_GUIDE.md` item 9; mark DASH-2 E11 as superseded by DASH-3; describe the crew strip and helper captions.
- **Done when**: the developer approves the PR.

## Decisions

| ID | Question | Recommendation | Status |
| :--- | :--- | :--- | :--- |
| D1 | Which profiles first? | Scout skills that only write notes (`/refine-story`, `/triage-bug`, `/technical-analysis`, `/teach-me`, `/stow-knowledge`) as one `scout` family; `/evolve-workflow` as `config`; `/implement-ticket` as `ship` in Phase 4. Default and read-only Scout stay. | decided by the developer, 2026-11-16: as recommended (scout family, config, ship) |
| D2 | Must a scout profile name a ticket? | Yes, and its write roots narrow to `.wiki/` and `.scratch/work/<ticket>/`, so a refine chat cannot rewrite another ticket's notes. | decided by the developer, 2026-11-16: **no**. Scout write roots are all of `.wiki/` (except `raw/`) and `.scratch/work/`, the same limit the hook applies to scout bot runs. A ticket may still be given, for `BROMPTON_TICKET` and the skill prompt, but it does not narrow the roots. |
| D3 | How is `ship` limited to one ticket's repositories? | Teach `write-scope.mjs` to read `BROMPTON_TICKET` and limit `ship` to that ticket's `targetRepositories`. The hook then holds the wall for bot runs too. The other option is the callback only, which is a soft boundary. | decided by the developer, 2026-11-16: teach the hook (shared guard change, own tests, in Phase 4) |
| D4 | Which shell commands pass without asking? | Read-only only: `git status`, `git diff`, `git log`, `git show`, `git fetch`, `npm test`, `node scripts/check-*.mjs`. Everything else asks. | decided by the developer, 2026-11-16: the read-only list as recommended |
| D5 | Does the Default profile change? | No. It keeps asking for every write. Auto-approval exists only in a profile with a run mode stricter than `ide`. | decided by the developer, 2026-11-16: Default keeps asking; no Accept edits switch |
| D6 | Turn on the SDK's subagent progress summaries (`agentProgressSummaries`)? | Yes, for every panel chat. They are what makes the crew strip and Office captions say something useful. Cost: the SDK forks the subagent's conversation about every 30 seconds on its own model and prompt cache (`sdk.d.ts:2191-2208`), so a long subagent run uses a little more quota. Without them, the strip shows only the description and the latest tool step. | open |

## Risks
- **Soft boundary in the callback.** A root check in `canUseTool` that differs from the hook could allow something the developer did not expect. Mitigation: the hook is always the hard check, and the callback only removes the prompt for paths the hook would also allow; a test compares the two.
- **Skills that write outside their usual folders.** `/daily-update`, `/capture` and `/bearings` write to the Obsidian vault or `.scratch/hot.md` through scripts. Mitigation: leave them on Default until a profile covers their script.
- **DASH-2 tests lock E11.** Some tests assert that no profile pre-approves anything. Mitigation: change them on purpose in Phase 2, keeping the `ide` and Default cases.

## Session log

| Date | Phase | What happened | PR | Notes for the next session |
| :--- | :--- | :--- | :--- | :--- |
| 2026-11-16 | plan | Developer asked why panel chats ask about every file and wanted task-specific agents, as a new ticket. Found that panel chats always run in `ide` mode, where guard-scope allows product writes. Plan written. No code. | none | Start Phase 1: SDK docs for 0.3.323, then D1 to D5 with the developer. |
| 2026-11-16 | plan | Developer decided D1 to D5: scout, config and ship profiles; scout roots are all of `.wiki/` and `.scratch/work/` (not one ticket); the hook limits `ship` to the ticket's repos; read-only shell list; Default keeps asking. | none | Start Phase 1: write `sdk-notes.md` from the 0.3.323 docs. |
| 2026-11-16 | 1 | Wrote `sdk-notes.md` from the 0.3.323 `sdk.d.ts` and the agent-sdk docs. Order is hooks, deny rules, ask rules, mode, allow rules, then `canUseTool`, so a guard deny always wins. Found five callback rules for Phase 2 and one open point: `guard-shell` answers `allow` explicitly, which may let shell commands skip the panel callback. | this PR | Start Phase 2 with the live `guard-shell` allow check (§9), then the §8 rules. |
| 2026-11-16 | plan | Developer can't see subagents in the Agent Office and asked for an elegant view. Found that the server sends `subagent` events the panel never reads, progress summaries are off, and Office helpers have no label. Added Phase 5 (crew strip, live Agent card line, captioned helpers) and D6; docs moved to Phase 6. | this PR | D6 needs the developer's answer before Phase 5. Later the same day the developer gave `ref-connector-style.png`: subagents join the main session with that filled bridge, and each one opens into its own view. Phase 5 doesn't depend on profiles, so it can run before Phase 2 if the developer prefers. |
