# DASH-3 plan: Task profiles in the Agent Office

> **Status**: Plan written on 2026-11-16, D1 to D9 decided and Phase 1 (`sdk-notes.md`) done the same day. Phase 2's code and tests are done; its PR is next.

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

### Phase 2: Profile engine (status: `in progress`; code and tests done 2026-11-16, PR not yet opened)
- [x] First, before code: check live whether a `guard-shell` `permissionDecision: "allow"` skips `canUseTool` (`sdk-notes.md` §9). It does (`probe-hook-allow.mjs`); the developer chose D9, and `guard-shell` now prints `{}` for an allow when `BROMPTON_CHAT_PANEL=1`, with a CLI test and both mutants killed.
- [x] From `sdk-notes.md` §8: no auto-allow when the request carries `matchedAskRule` or `blockedPath`, or while the chat is in `plan` mode; the validator refuses `permissionMode` and `mcpServers` inside a profile's `agents`; profiles keep `allowedTools: []`; the profile id is stored per session and a resume under a different profile is refused. Added from the live `probe-ask-reasons.mjs` check: no auto-allow when `decisionReasonType` is set to anything but `"other"`, so a hook ask (for example the DevOps shared path) still reaches the developer.
- [x] Profile shape gains `runMode` (`scout`, `config`, `ship`; `ide` refused), `writeRoots` (each one the scope hook allows in that mode; none for `ship` until Phase 4), `shellAllow` (only entries from the D4 `READ_ONLY_SHELL` list) and optional `agents`. **Deviation**: the ticket is not a profile field, because profiles are fixed server code and the ticket changes per chat. It is a `start()` and `POST /api/chats` field instead: required for `ship`, optional for `scout` and `config` (D2), refused for a chat without a run mode.
- [x] `chatEnv()` sets `BROMPTON_CHAT_PANEL=1` on every panel chat, and `BROMPTON_RUN_MODE` and `BROMPTON_TICKET` from the profile and chat, and still strips inherited values.
- [x] `makeCanUseTool()` auto-allows a write inside `writeRoots`, and a shell command on `shellAllow`. Everything else parks as today. Each auto-allow emits an `auto-approved` event with its reason (the tool card text is Phase 3).
- [x] Tests: no profile can set `bypassPermissions`, `auto` or settings sources (DASH-2 tests kept); `ide` never auto-allows; a write one folder outside a root asks; a `..` path asks; resume keeps the profile and ticket; a rewind keeps them; the session store survives a restart. "A hook deny still wins over a root" is SDK ordering (`sdk-notes.md` §1), checked live rather than with the fake engine.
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
- [ ] `buildEngineOptions()` sets `agentProgressSummaries: true` for every panel chat (D6), with a test. `chatEnv()` must not strip `CLAUDE_CODE_DISABLE_AGENT_PROGRESS_SUMMARIES` if the developer sets it; its current `CLAUDE_CODE_*` strip pattern (`chat-service.mjs:144`) would, so allow it through, with a test.
- [ ] A permission request from a subagent (`agentID` on `canUseTool`, `sdk-notes.md` §2) names that helper in the prompt card, so the developer knows who is asking.
- [ ] The subagent view reuses the panel's existing tool cards and markdown rendering; `chat-model.js` keeps each subagent's full step list (the 12-step cap stays only on the folded Agent card).
- **Done when**: in the browser pane, a real chat that starts two subagents shows both joined to the main session with live summaries, clicking either opens its view with every step so far, the back button returns to the main transcript, and the Office helpers open the same view. `npm test` is green.

### Phase 6: Sparring, a one-click discussion agent (status: `todo`; added 2026-11-16 at the developer's request; needs Phase 2, and Phase 5 for the research pill)
The developer wants a single click in the Agent Office that opens a discussion agent built on three aihero.dev skills: `grill-me` (an interview that keeps going until every branch of an idea is settled), `grill-with-docs` (the same interview, which reads the code to answer facts itself and writes down terms and hard decisions), and `research` (a background reader that answers one narrow question from primary sources and leaves one cited file). The developer wants several discussions open at once and wants to pick one up again on another day. Decisions G1 to G7 below are the developer's answers from 2026-11-16.

What the three pages say (read 2026-11-16, page text only; none of them shows its `SKILL.md`):
- `grill-me` writes no files and ends when no question is left open. Its known failure is a developer who just says "agreed" to everything, so the agent should push for a real answer.
- `grill-with-docs` writes the glossary and ADRs as the interview settles them. An ADR is written only when a decision is hard to reverse, surprising without context, and a real trade-off. The page reports a bug where, under an outer orchestrator, the interview runs but the files are never written.
- `research` has no stopping point, so its question must be narrow. Its background agent can start a second research agent nobody sees, which costs tokens.

What exists to build on:
- A panel chat already takes a model and effort per chat (`dashboard/chat-service.mjs:162-184`, `checkChatSettings()` `:189-202`) and can resume a past session by id (`start()` `:513-558`).
- `/grill-ticket` already sets the house style: one question per turn with a recommended answer, facts looked up rather than asked, and vague answers refused until confirmed.
- The `scout` write roots (D2) already cover `.scratch/work/`, so discussion files under `.scratch/work/_discussions/` need no hook change.

Checklist:
- [ ] **Skill first, through `/evolve-workflow`** (a Layer 3 change, so not done silently in this ticket): a `sparring` skill in `.cursor/skills/sparring/` and a `sparring-researcher` subagent in `.cursor/agents/`, mirrored to `.claude/` by `setup-workspace.ps1`. The skill:
  - asks one question per turn with its recommended answer and the reason (G4), working through the idea's dependency tree and asking only what is unblocked;
  - reads the workspace, `.wiki/` and the product repos read-only to answer facts itself (G1), citing `path:lines`, and never edits product code;
  - pushes back on a bare "agreed" or a vague answer before recording it;
  - keeps `notes.md` current after every answered question, not in a batch at the end, so a lost session loses nothing (this guards against the grill-with-docs "files never written" bug);
  - writes glossary terms and ADR drafts to `proposals.md` for the developer to approve, never straight into `.wiki/` (G2), using the three ADR gates above;
  - when a question needs outside facts, starts `sparring-researcher` in the background with one narrow question and carries on with the next question meanwhile (G5).
- [ ] **`sparring-researcher` subagent** (Sonnet 5.5 at medium, D7): reads web docs and code, answers one question, writes one cited file to `research/<slug>.md` in the discussion folder, and reports back. It has no Agent tool, so it cannot start a second researcher (the nested-agent problem on the research page). Its model is D7.
- [ ] **Discussion folder** `.scratch/work/_discussions/<YYYY-MM-DD>-<slug>/`:
  - `notes.md`, with frontmatter `title`, `status` (`open`, `done`), `created`, `lastTouched`, `sessions` (every SDK session id, newest last), `openQuestions` (count); the body holds the idea, settled decisions with their reasons, open questions, and the next question to ask;
  - `proposals.md`: glossary terms and ADR drafts waiting for approval;
  - `research/`: one file per research run.
  A small server module reads and lists these folders, with tests for a missing or broken frontmatter.
- [ ] **`sparring` profile** on the Phase 2 engine, starting the `/sparring` skill: run mode `scout`, write roots `.scratch/work/_discussions/` only (stricter than the scout family, so a discussion can't edit a ticket's notes), model `claude-sonnet-5-5` at effort `medium` by default (the developer's requirement), still changeable in the panel switcher, the D4 read-only shell list, web fetch and web search allowed, and `agents: { 'sparring-researcher' }`. Test: the profile's default model and effort, and a write to `.scratch/work/BS-1234/` asks.
- [ ] **Mockup first** (visual work, as in DASH-2), in the Office v2 style:
  - **"Spar on an idea" button** in the Office toolbar (G6). One click asks only for a short title (optional; the agent names it from the first message if left empty) and opens a new panel on the `sparring` profile.
  - **Discussions room**: a list of every discussion with title, status, last touched, open question count, and research files. Several discussions can be open in parallel panels (G3); clicking one that is already open focuses its panel.
  - **Panel header**: the discussion title, a link to `notes.md`, open question count, and a "Done" action.
- [ ] **Continue another day**: reopening a discussion resumes its newest SDK session. If that session is gone, refused (a different profile), or near the context limit, the server starts a new session on the same profile, seeded with `notes.md`, and adds the new id to `sessions`. `notes.md` is the source of truth; the SDK transcript is a convenience. Tests: resume, fallback to a fresh seeded session, and two discussions never sharing a session.
- [ ] **Ending** (G7): on "Done", or when no open question is left, the agent writes a final summary to `notes.md`, sets `status: done`, lists unapproved proposals, and suggests the next command (a ticket folder, `/refine-story`, `/evolve-workflow`). It never starts that step itself. A done discussion can be reopened.
- **Done when**: in the browser pane, one click starts a discussion on Sonnet 5.5 at medium effort; two discussions run in parallel panels, each writing its own `notes.md`; one starts a research subagent that shows as a Phase 5 pill and leaves a cited file; after the dashboard restarts, the Discussions room reopens a discussion at its next question; a write outside `_discussions/` asks. `npm test` is green.

### Phase 7: Docs and wiki (status: `todo`)
- [ ] Update `.wiki/architecture/dashboard-chat-panels.md`, `LOG.md` and `USAGE_GUIDE.md` item 9; mark DASH-2 E11 as superseded by DASH-3; describe the crew strip and helper captions, and the `/sparring` skill, Spar on an idea button, Discussions room and `_discussions/` folder.
- **Done when**: the developer approves the PR.

## Decisions

| ID | Question | Recommendation | Status |
| :--- | :--- | :--- | :--- |
| D1 | Which profiles first? | Scout skills that only write notes (`/refine-story`, `/triage-bug`, `/technical-analysis`, `/teach-me`, `/stow-knowledge`) as one `scout` family; `/evolve-workflow` as `config`; `/implement-ticket` as `ship` in Phase 4. Default and read-only Scout stay. | decided by the developer, 2026-11-16: as recommended (scout family, config, ship) |
| D2 | Must a scout profile name a ticket? | Yes, and its write roots narrow to `.wiki/` and `.scratch/work/<ticket>/`, so a refine chat cannot rewrite another ticket's notes. | decided by the developer, 2026-11-16: **no**. Scout write roots are all of `.wiki/` (except `raw/`) and `.scratch/work/`, the same limit the hook applies to scout bot runs. A ticket may still be given, for `BROMPTON_TICKET` and the skill prompt, but it does not narrow the roots. |
| D3 | How is `ship` limited to one ticket's repositories? | Teach `write-scope.mjs` to read `BROMPTON_TICKET` and limit `ship` to that ticket's `targetRepositories`. The hook then holds the wall for bot runs too. The other option is the callback only, which is a soft boundary. | decided by the developer, 2026-11-16: teach the hook (shared guard change, own tests, in Phase 4) |
| D4 | Which shell commands pass without asking? | Read-only only: `git status`, `git diff`, `git log`, `git show`, `git fetch`, `npm test`, `node scripts/check-*.mjs`. Everything else asks. | decided by the developer, 2026-11-16: the read-only list as recommended |
| D5 | Does the Default profile change? | No. It keeps asking for every write. Auto-approval exists only in a profile with a run mode stricter than `ide`. | decided by the developer, 2026-11-16: Default keeps asking; no Accept edits switch |
| G1 | What does the grill agent discuss? | Anything, workspace-aware: it reads the workspace, `.wiki/` and product repos read-only to answer facts itself. | decided by the developer, 2026-11-16: as recommended |
| G2 | What does a discussion leave behind? | A living `notes.md` per discussion; glossary terms and ADRs as proposals the developer approves, not direct `.wiki/` edits. | decided by the developer, 2026-11-16: as recommended |
| G3 | What does "several at once" mean? | Parallel discussions, each in its own panel and folder, listed in a Discussions room. | decided by the developer, 2026-11-16: as recommended |
| G4 | Question style? | One question per turn with a recommended answer, as `/grill-ticket` does. | decided by the developer, 2026-11-16: as recommended |
| G5 | How does research run? | A background `sparring-researcher` subagent with web access, writing one cited file into the discussion folder. | decided by the developer, 2026-11-16: as recommended |
| G6 | Launcher and reopening? | A "Spar on an idea" button in the Office toolbar, and a Discussions room that reopens any discussion. | decided by the developer, 2026-11-16: as recommended |
| G7 | How does a discussion end? | Final summary in `notes.md`, `status: done`, and a suggested next command it never runs itself. | decided by the developer, 2026-11-16: as recommended |
| D7 | Which model does `sparring-researcher` use? | Sonnet 5.5 at medium, the same as the grill agent. Reading and citing doesn't need a bigger model, and the cost stays predictable. | decided by the developer, 2026-11-16: as recommended |
| D8 | Skill or profile prompt? | A `grill-idea` skill, added through `/evolve-workflow`, with the `grill` profile starting it. The same skill then works from an IDE chat too, and the house style lives in one place. A profile-only system prompt is quicker but only works in the dashboard. | decided by the developer, 2026-11-16: a skill, named `/sparring` (not `grill-idea`); the profile is `sparring`, the researcher `sparring-researcher`, and the button "Spar on an idea" |
| D9 | `guard-shell` answers an explicit `allow`, which skips the panel callback (checked live, `sdk-notes.md` §9). How should it change? | Panel chats only: `chatEnv()` sets a marker, and `guard-shell` prints `{}` instead of `allow` when it sees it, so panel shell calls reach the callback (D4 list allowed, the rest asks). IDE Claude Code chats keep today's behaviour. | decided by the developer, 2026-11-16: panel chats only, as recommended |
| D6 | Turn on the SDK's subagent progress summaries (`agentProgressSummaries`)? | Yes, for every panel chat. They are what makes the crew strip and Office captions say something useful. Cost: the SDK forks the subagent's conversation about every 30 seconds on its own model and prompt cache (`sdk.d.ts:2191-2208`), so a long subagent run uses a little more quota. Without them, the strip shows only the description and the latest tool step. | decided by the developer, 2026-11-16: on for every panel chat, no toggle. Re-read `sdk.d.ts:2191-2208` at 0.3.323: no summary while the conversation is unchanged, up to 5 minutes' delay when the cache is cold, and `CLAUDE_CODE_DISABLE_AGENT_PROGRESS_SUMMARIES=1` turns it off everywhere. |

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
| 2026-11-16 | plan | Developer asked for a one-click discussion agent built on aihero.dev's grill-me, grill-with-docs and research skills, on Sonnet 5.5 at medium effort, with several discussions at once that can be continued another day. Read the three pages and decided G1 to G7 with the developer. Added Phase 6 (grill skill and researcher via `/evolve-workflow`, `grill` profile, `_discussions/` folders, Discussions room); docs moved to Phase 7. | none | D7 and D8 are open. Phase 6 needs Phase 2's profile engine and Phase 5's pills. |
| 2026-11-16 | plan | Developer decided D7 (researcher on Sonnet 5.5 at medium) and D8 (a skill, named `/sparring`). Renamed the skill, profile, researcher and button in Phase 6. | none | All Phase 6 decisions are settled. Create the skill and researcher with `/evolve-workflow` when Phase 6 starts. |
| 2026-11-16 | plan | Developer decided D6: subagent progress summaries on for every panel chat. Found that `chatEnv()` strips every `CLAUDE_CODE_*` variable, which would drop the SDK's off switch, so Phase 5 now lets it through. | none | Every decision is settled. Phase 2 or Phase 5 can start next. |
| 2026-11-16 | 2 | Fixed three stale brief lines (D6 open, SDK check to do) and the manifest count. Ran the §9 check live with `probe-hook-allow.mjs`: `guard-shell`'s explicit `allow` skips `canUseTool`, so panel chats already run every shell command the guard passes without asking. No Phase 2 code yet. | none | The developer decides the `guard-shell` change (D9) before Phase 2 goes on. |
| 2026-11-16 | 2 | Developer chose D9 (panel chats only). Built the profile engine: `guard-shell` `{}` under `BROMPTON_CHAT_PANEL=1`; profile `runMode`, `writeRoots`, `shellAllow`, `agents`; ticket per chat; `profileAutoAllow()`; session-profile store (`.scratch/chat-session-profiles.json`, git-ignored). A second live probe found `decisionReasonType` (`"hook"` for a guard ask), now a gate. 20 mutants killed (`mutants.mjs`); one redundant `..` check removed instead. `npm test` green. Live `probe-scout-profile.mjs` through the real service: in-root write auto-approved and written, `dashboard/` write denied by the hook, `node -e` asked. | not yet | Open the Phase 2 PR (new `workflow/` branch from `main` after this branch merges). Then Phase 3: the picker mockup and the first real profiles. Note for Phase 3: Default panel chats now ask about every shell command `guard-shell` passes (D9), except the ones Claude Code itself treats as read-only, such as `git status` and `git log`. |
