# DASH-5 plan: Agent Office as the daily tool

> **Status**: Plan written on 2026-11-24 from the sparring discussion `.scratch/work/_discussions/2026-11-24-agent-office-daily-driver/notes.md`. Nothing built. Next: Phases 1, 2 and the Phase 6 mockup start together in three parallel sessions.

> **Related**: `DASH-1` (Office view), `DASH-2` (chat panels), `DASH-3` (task profiles), `DASH-4` (plan limits). Brief section 5 lists the phases taken over from them.

## How to use this plan across sessions
1. Open `brief.md` for the why, and this file for the work. The discussion's `notes.md` holds each decision with the developer's own words.
2. The chat reads **Session log** (bottom), takes a phase whose status is `todo` and whose **Needs** are `done`, and works only on that phase's checklist.
3. Every phase ends shippable: Red-Green tests and mutants on the changed logic lines (`AGENTS.md` §2 rule 4), `npm test` green, a live check in the browser pane, a PR on a `workflow/dash-5-<phase>` branch, then one new line in **Session log** and the phase status flipped to `done`.
4. **Parallel start**: Phase 1 (`chat-service.mjs`, `scripts/hooks/`), Phase 2 (`dashboard/public/office/office-*.js`, robot pod visibility) and the Phase 6 mockup (`.scratch/work/DASH-5/mockup/` only) touch different files and may run at the same time in separate sessions. Everything else runs after them, one at a time, because Phases 3, 4, 5 and 7 all touch `chat-service.mjs` or `chat-panels.js`.

## What the developer asked for (2026-11-24)
- Stop going back to Claude Desktop: panel chats must ask "more awarely", as Desktop auto mode does.
- Every daily skill has a working profile, and agents are never "blind" from access bottlenecks.
- Subagent panels show while subagents work; agents delegate where they should, on Sonnet 5.5 at medium.
- An agent can open its own panel to show a diagram or an explanation.
- The Office opens smoothly without a refresh, Brommies show the real work, and it "should look cool when i open and use this in my office".
- Better than Claude Desktop, not only a replacement.

## Phases

### Phase 1: Desktop-level permissions, profiles and delegation (status: `merged` in PR #98; open: the History count UI, live Skill-allow check; Needs: none; parallel start)
Decisions: D1, D2, D3, D4, D9 (discussion Q2, Q11, Q13, Q16, Q8).
- [ ] **Read first**: `scripts/hooks/guard-shell.mjs` and its tests, `dashboard/chat-service.mjs` profiles (`:150-390`), `makeCanUseTool`, `chatEnv`, and `.scratch/work/DASH-3/sdk-notes.md` §1, §9, §11.
- [ ] **Hook parity (D1)**: guard-shell gives a panel chat the same explicit `allow` it gives an IDE chat; remove the `BROMPTON_CHAT_PANEL` `{}` branch (`guard-shell.mjs:186-188`). Check that a hook deny and a hook ask (DevOps shared path) still reach the panel in auto mode, live, as in `probe-auto-mode.mjs`. Update the DASH-3 tests that lock `{}`.
- [ ] **Allow rules (D1)**: panel profiles allow Atlassian read tools, Graphify tools, the workspace subagents in `.claude/agents/` and the Skill tool. guard-mcp's allowlist and every deny stay. `bypassPermissions` and `acceptEdits` stay refused.
- [ ] **Profiles (D2)**: add `bearings`, `daily-update`, `sparring` (DASH-3 Phase 6 shape: scout, write roots `.scratch/work/_discussions/` only, web allowed, `sparring-researcher`), `senior-review` and `ship-workspace`. For each existing and new profile, list what its SKILL.md runs (scripts, `git fetch` per repo, MCP, subagents) and confirm the profile does not block it. `ship-workspace` needs the workspace git and `gh` writes the hooks already allow in IDE chats; check how its run mode maps.
- [ ] **Delegation (D3)**: every profile's appended prompt gets one rule: a search across more than about three files goes to `codebase-navigator` or `Explore`, independent investigations run in parallel, and the matching specialist is used (`blast-radius-auditor` for impact, `colleague-teacher` for explaining, `wiki-cartographer` for the wiki). Each task profile also names its skill's own subagents.
- [ ] **Subagent model (D4)**: in Office chats, every subagent (workspace ones plus built-in `Explore` and `general-purpose`) runs on `claude-sonnet-5-5` at `medium` through the profile's `agents` overrides; `/senior-review`'s `blast-radius-auditor` and `spec-reviewer` keep the lead's model. `.cursor/agents/*.md` stay `model: inherit`.
- [ ] **Prompt counter (D9)**: each approval prompt is counted by tool and reason (hook asks separately) in `.scratch/chat-session-usage.json`; History shows today's count.
- [ ] Tests and mutants on the guard-shell branch, the allow rules, the model override and the counter.
- **Done when**: in the browser pane, a `refine-story` chat runs `cd "<workspace>" && git -C brompton-vsf fetch --all --prune`, an Atlassian read and a `codebase-navigator` launch without a prompt; a scout write to `dashboard/` is still refused; a DevOps shared-path write still asks; a subagent shows Sonnet 5.5 at medium; the counter shows the prompts that did appear. `npm test` green.

### Phase 2: Office performance and reliable start (status: `merged` in PR #100; p95 target not yet shown with live chats; Needs: none; parallel start)
Decisions: D5 (discussion Q6, Q14). Takes over the performance items of DASH-1 Phase 7 and decides DASH-1 D6.
- [ ] **3D on by default**: the Office tab opens with the scene on; the Off button stays (`localStorage` key `office-3d` keeps an explicit choice).
- [ ] **Retry a failed boot**: reset `booting` on failure (`office-view.js:856-857`), retry with a short back-off, remove a half-built renderer from the DOM, and show the error only after the retries fail.
- [ ] **Context loss**: handle `webglcontextlost` and `webglcontextrestored` on the Office canvas; rebuild the scene without a page reload.
- [ ] **Dispose**: call `stop()` and free renderer, textures, environment map and shadow map when the Office is left for good; toggling 3D off keeps the fast resume.
- [ ] **One renderer on the Office tab**: hide the robot pods while the Office tab is active (DASH-1 D6), so their WebGL renderers stop.
- [ ] **Measure**: `?officeBench=1&bots=4` with 2 chat panels and 2 helper panels streaming, before and after; record median and p95 in this log. If p95 is over 16.7 ms, look at the 8 `RectAreaLight` panels and the glass blur next (brief R5), one change at a time.
- [ ] Tests for the retry, context-loss and dispose paths (fake renderer), and mutants on those lines.
- **Done when**: 10 of 10 opens of the Office tab render correctly with no refresh, including one with a forced boot failure and one with a forced context loss; p95 frame time ≤ 16.7 ms on the developer's laptop with 2 chats, 2 helpers and 4 Brommies. `npm test` green.

### Phase 3: Chats keep their state (status: `todo`; Needs: Phase 1)
Decisions: D6 (discussion Q5).
- [ ] On reload or resume, the panel shows the whole conversation from the SDK session on disk, not only live turns.
- [ ] Open panels and their positions are saved in this browser and restored on reload.
- [ ] Helper tabs are rebuilt from the saved session's `task_*` messages.
- [ ] Optional start at Windows sign-in: a documented, opt-in startup entry for `npm run dashboard`; off unless the developer turns it on.
- [ ] A test that fails loudly when the pinned SDK's session file shape changes.
- Out of scope: rewind for messages of a chat resumed from History.
- **Done when**: reloading the page with two live chats and one finished helper restores both panels where they were, every earlier message, and the helper tab. `npm test` green.

### Phase 4: Helper panels open by themselves, and `show_panel` (status: `todo`; Needs: Phase 1)
Decisions: D7, D8 (discussion Q12, Q15).
- [ ] **Auto-open (D7)**: a subagent's panel opens beside its lead's panel when it starts; at most 2 open per screen, more stay as tabs; each folds back to its tab 5 s after it finishes unless pinned; until the SDK's summary arrives the header shows the live step ("Reading chat-service.mjs"); a tray switch turns auto-open off (on by default).
- [ ] **`show_panel` (D8)**: an in-process tool (`createSdkMcpServer`) on every panel chat taking a title and content of kind `markdown`, `mermaid` or `code`; no HTML or script. The Office opens a floating panel joined to that chat like a helper tab. Each panel is saved under `.scratch/office-panels/` and reopens from History. That folder is not git-ignored yet (checked 2026-11-24; only `/.scratch/chat-session-usage.json` is, `.gitignore:29`), so add it to `.gitignore` in this phase.
- [ ] Mermaid rendered from a pinned, vendored copy served like Three.js; the content is treated as text, never as HTML.
- [ ] Mockup first for the knowledge panel and the auto-open layout, and a yes from the developer before building.
- **Done when**: a `/teach-me` chat that starts two subagents shows both helper panels open beside it, and asking it to explain a flow opens a Mermaid diagram panel that survives a reload. Frame budget from Phase 2 still holds. `npm test` green.

### Phase 5: Ship profile, browser and Desktop features (status: `todo`; Needs: Phases 1 and 3)
Decisions: D10, D11 (discussion Q3, Q4). Takes over DASH-3 Phase 4 and D13 d.
- [ ] **Hook wall first (DASH-3 D3)**: `write-scope.mjs` limits `ship` to `BROMPTON_TICKET`'s `targetRepositories`; `ship` without a readable ticket is denied; the `feature/<ticket>-*` branch check; a refusal while `devops.owned` is true and `approvedBy` is empty. Read `agent-runner.mjs` and its tests first; the bot runner's `ship` runs must keep passing.
- [ ] **`implement-ticket` profile in Auto (D10)**: lift the ship refusal at `chat-service.mjs:295` only in the same PR as the hook wall.
- [ ] **Browser (D11)**: choose and pin one local browser MCP server for the ship profile only, with a guard rule that allows `localhost` and `127.0.0.1` URLs and denies every other host. Record the choice as a decision before building. Until then, Step 5b records SKIPPED.
- [ ] **Changes panel**: every file the chat touched, with its diff, from the tool results the service already keeps.
- [ ] **Open in editor**: a link on every file path in panels and tool cards.
- [ ] **Notifications**: a desktop notification when a chat waits for the developer or finishes, with a tray switch.
- **Done when**: an `/implement-ticket` chat on a real ticket edits only its target repository without prompts, is refused a write elsewhere, cannot commit, runs the local smoke in its browser tool, and the Changes panel lists every edited file. `npm test` green.

### Phase 6: Office v2 look and Brommies that show the work (status: `todo`; Needs: Phase 2 for the build; the mockup is a parallel start)
Decisions: D12 (discussion Q7, Q17). Takes over DASH-1 Phases 8, 9, 10, 12 and 13; their checklists in `.scratch/work/DASH-1/plan.md:166-225` are the detailed steps.
- [x] **Mockup (approved 2026-11-24; D13, D14, D15 confirmed; files in `.scratch/work/DASH-5/mockup/`)**, DASH-1 Phase 8: palette, entrance, General room, Security Lab, the pose set (read, write, run, search, rest) and the handover, plus the Brommie step caption. A yes from the developer before any app code; DASH-1 D13, D14 and D15 are confirmed here.
- [x] **Palette and restyle (DASH-1 Phase 9)**: built on `workflow/dash-5-phase-6`, awaiting the developer's yes to push.
- [ ] **One entrance, no idle Brommie, General room (DASH-1 Phase 10)**.
- [ ] **Stations, poses per tool, rooms that react (DASH-1 Phase 12)**: poses change the shared `robot-companion.js`, so the robot pods change too; run the robot tests and the draw-call budget.
- [ ] **Helper handover (DASH-1 Phase 13)**.
- [ ] **Step caption**: a short caption over each Brommie with its current step, the same text as the Phase 4 helper header.
- Deferred: DASH-1 Phase 11 (Jira and GitHub counters) until after the exit test.
- **Done when**: the DASH-1 done-when lines for Phases 9, 10, 12 and 13 hold, and the Phase 2 frame budget still holds with every pose in use.

### Phase 7: Plan limits in the tray (status: `todo`; Needs: Phase 1)
- [ ] Run `.scratch/work/DASH-4/plan.md` Phases 1 to 4 as written; that plan stays the checklist and its session log records the work.
- **Done when**: DASH-4's done-when lines hold.

### Phase 8: Docs and the exit test (status: `todo`; Needs: Phases 1 to 7)
- [ ] Update `.wiki/architecture/dashboard-chat-panels.md`, write the Office page DASH-1 Phase 7 planned, `.wiki/LOG.md` and `USAGE_GUIDE.md` item 9. Mark DASH-3 D9 as replaced by D1.
- [ ] Accessibility and the WebGL-failure fallback from DASH-1 Phase 7.
- [ ] **Exit test (D9)**: five working days in a row; every Q2 job runs from the Office, including one whole ticket from `/refine-story` to `/stow-knowledge`; no Claude Desktop chat opened in this workspace; on average 10 or fewer approval prompts a day, hook asks counted separately. One failed day restarts the count. Record each day in the session log.
- **Done when**: the five days pass. Then DASH-1 Phase 11 may be picked up.

## Decisions

| ID | Question | Decision | Status |
| :--- | :--- | :--- | :--- |
| D1 | How do panel chats handle what the hooks pass? | Desktop parity: explicit hook allow, as in IDE chats; allow rules for Atlassian reads, Graphify, workspace subagents and Skill; hooks are the only wall. Replaces DASH-3 D9. | decided by the developer, 2026-11-24 (Q11) |
| D2 | Which skills must run from the Office? | `/refine-story`, `/technical-analysis`, `/implement-ticket`, `/senior-review`, `/stow-knowledge`, `/bearings`, `/daily-update`, `/sparring`, `/ship-workspace`. `/security-scan`, `/capture`, `/evolve-workflow` may stay in Desktop. | decided by the developer, 2026-11-24 (Q2) |
| D3 | When do agents delegate? | A delegation rule in every profile's appended prompt, and each task profile names its skill's subagents. | decided by the developer, 2026-11-24 (Q13) |
| D4 | Which model do subagents use? | Office chats only: `claude-sonnet-5-5` at `medium`, except `/senior-review`'s two reviewers, which keep the lead's model; shared agent files stay `inherit`. | decided by the developer, 2026-11-24 (Q16) |
| D5 | Home screen and performance | 3D on by default with the Off button; boot retry, context-loss rebuild, disposal, robot pods hidden on the Office tab (decides DASH-1 D6); test 10/10 clean opens and p95 ≤ 16.7 ms. | decided by the developer, 2026-11-24 (Q6, Q14) |
| D6 | Continuity | Full history and helper tabs from disk, saved panel layout, opt-in start at sign-in; rewind on resumed chats out of scope. | decided by the developer, 2026-11-24 (Q5) |
| D7 | Helper panels | Open on start, at most 2, fold 5 s after finish unless pinned, live step header, tray switch. | decided by the developer, 2026-11-24 (Q12) |
| D8 | Knowledge panels | `show_panel` with markdown, Mermaid or code only; no HTML; saved under `.scratch/office-panels/`. | decided by the developer, 2026-11-24 (Q15) |
| D9 | Exit test | Five working days, every D2 job in the Office including one whole ticket, no Desktop chat, ≤ 10 approval prompts a day on average. No Langfuse. | decided by the developer, 2026-11-24 (Q8) |
| D10 | Ship profile mode | Auto, only together with the DASH-3 D3 hook wall. | decided by the developer, 2026-11-24 (Q3) |
| D11 | Desktop features | Changes panel, open-in-editor links, notifications, a localhost-only browser on the ship profile; no terminal. Which browser server: open, decided in Phase 5. | decided by the developer, 2026-11-24 (Q4); server choice open |
| D12 | Planned Office work | Keep DASH-1 Phases 8, 9, 10, 12, 13 and DASH-4; defer DASH-1 Phase 11 until after the exit test. | decided by the developer, 2026-11-24 (Q7, Q17) |

## Risks
- **The hooks become the only wall for panel chats (D1).** Mitigation: a hook deny and a hook ask still win in auto mode, checked live in Phase 1; the ADR draft in the discussion's `proposals.md` records the trade-off.
- **guard-shell is shared by every host.** Removing the panel branch must not change IDE or bot runs. Mitigation: the guard-shell tests for each run mode stay green, and the change only removes a panel-specific branch.
- **Auto for ship (D10).** Product code changes without per-edit approval. Mitigation: the hook wall lands in the same PR, the agent cannot commit or push, and review happens at `/senior-review` and in the developer's `git diff`.
- **SDK session files (D6).** Their shape can change on an SDK upgrade. Mitigation: the version is pinned, and a test fails loudly on a shape change.
- **More subagents cost more (D3).** Mitigation: Sonnet 5.5 at medium for subagents (D4) and the per-chat cost already shown (DASH-3 D14).
- **Frame budget with more panels and poses (D7, D12).** Mitigation: the Phase 2 bench is rerun at the end of Phases 4 and 6.
- **Three reviews at once.** The parallel start lands three PRs together. Mitigation: each PR stays inside its own files and phase.

## Session log

| Date | Phase | What happened | PR | Notes for the next session |
| :--- | :--- | :--- | :--- | :--- |
| 2026-11-24 | 1 | Built on `workflow/dash-5-phase-1` (local commit, not pushed, no PR yet). guard-shell gives panel chats the same explicit allow as IDE chats and `chatEnv` drops `BROMPTON_CHAT_PANEL`; `profileAutoAllow` passes Atlassian reads, Graphify, workspace subagents and Skill; five new profiles (`bearings`, `daily-update` in config mode because it writes `.scratch/tmp-daily-update*.json`, `sparring`, `senior-review`, `ship-workspace` in config mode with no write root); delegation rule in every profile; `buildEngineOptions` now overrides every subagent to `claude-sonnet-5-5` at `medium` (reviewers keep the lead's model); prompt counter in `.scratch/chat-session-usage.json` under `_prompts`, exposed as `status().promptsToday`. Red-Green: 7 new tests, 22 of 22 mutants killed (`mutants-phase1.mjs`). `npm test`: only the 4 BS-4037/BS-4081 failures remain. Live check on `dashboard-preview`: a Refine story chat ran the `cd … && git -C brompton-vsf fetch --all --prune`, an Atlassian `getJiraIssue` and a `codebase-navigator` launch with 0 prompts; the `dashboard/` write was refused by the scout hook; a Default chat's DevOps shared-path write still asked (counted as 1 hook ask); with the lead on Haiku, two new subagents ran on Sonnet 5.5. | none | **Open**: History's count is only in `status().promptsToday` (the UI lives in `chat-panels.js`, Phase 3/4 territory). Effort `medium` for subagents is set in options but not visible in transcripts. Phase 1 has no check yet for the Skill allow rule live. Not tested live: the classifier on MCP calls beyond Atlassian read and the new profiles' own skills. |
| 2026-11-24 | 2 | Built on `workflow/dash-5-phase-2` (worktree `.claude/worktrees/dash-5-phase-2`, commit `da8212d`, squash-merged as PR #100 on 2026-11-24). 3D on by default (`office-3d` = `0` is the only Off); boot retried 3 times (0.4 s, 1.2 s back-off) with the half-built renderer removed, error only after the last try, fresh try on the next tab visit or the 3D button; `webglcontextlost` cancelled, loop paused, environment map and sun shadow redrawn on restore, full rebuild after 5 s without a restore; `office.dispose()` on page unload frees geometry, materials, textures, environment, shadow maps, renderer and canvas (3D Off still only stops the loop); robot pods hidden while the scene is on screen (`office-scene-state` event, `podsShown`). New pure `office-lifecycle.js` plus 12 tests; Red against a stub (10 fail), Green, 33 of 33 mutants killed (`mutants-phase2.mjs`). `npm test` green in the worktree (the BS-4037 and BS-4081 failures do not exist there, their folders are untracked). **Live (browser pane, dashboard from the worktree)**: 10 of 10 opens render (2.0 to 3.0 s each, 328 to 415 draw calls); a forced boot failure on tries 1 and 2 recovers on try 3 with one canvas; three failures show the error and no canvas, and the next visit retries; a forced context loss (`WEBGL_lose_context`) restores and draws again, and a loss with no restore rebuilds on a fresh canvas after 5 s. **Frame time** (GPU-synced `__office.measure`, `?officeBench=1&bots=4&robotBench=4`, median / p95 ms): before 10.5 to 11.2 / 11.8 to 12.6 on a quiet machine; later the same unchanged code read 14.4 to 15.4 / 15.5 to 23, so the laptop was loaded by other sessions. After: 14.5 to 14.9 / 16.0 to 16.5 in the same loaded period, so no frame-cost change from this phase. Without the 8 `RectAreaLight` panels the scene measured 6 to 10 ms median (about 5 ms is the panels). | none | **Not met**: p95 ≤ 16.7 ms with 2 chats and 2 helpers streaming. The pane caps `requestAnimationFrame` at 30 Hz, so the numbers are the GPU-synced `measure()`, not rAF; real chat panels were not streaming (no live chats here), so glass-blur cost is unmeasured; hiding the pods did not change `measure()` (it times only the Office's own batches). p95 sits at the edge (16.0 to 16.5, spikes to 23 under load). Next, one change at a time: the 8 panels (about 5 ms), then glass blur. Not tested live: a boot failure after the renderer exists (only before, plus unit tests for the cleanup). Cost: while the scene is on, a pod's controls menu cannot open from a Brommie click in the Office (the pod layer is hidden). Developer to run the 2-chat, 2-helper bench on the laptop. **Follow-up measure (same day, quiet machine, no live chats possible: the chat engine is not installed in the worktree)**: with 4 Brommies and 4 synthetic glass panels (backdrop blur 18 px, text rebuilt every 60 ms) over the scene, `measure()` read median 2.8 to 3.3 / p95 3.7 to 4.7 ms with blur, 2.6 / 3.2 without, so blur shows no cost in this metric (which leaves out compositor time) and the earlier 10 to 15 ms readings were machine load from other sessions. Still to confirm with real chats on the laptop. |
| 2026-11-24 | 6 (step 1: palette) | Built on `workflow/dash-5-phase-6` (local commit, not pushed). Warm-grey base in both themes (`PAL` in `office-scene.js`); Brompton Blue (`OFFICE_ACCENT`, `officeRole`) is the one accent: a Brommie wears it and keeps only its role prop as the role mark, focus ring, map dots, holograms, spill lights, screen bars and chips are blue, door plates and map doors are neutral; no Office file reads `ROLES[..].accent` any more (the pods keep theirs). State colours only on state: DevOps note no longer violet, Security LEDs red for P0 else blue or grey, brass and leaf muted. Contrast: `INK.muted` and the DevOps label on paper failed 4.5:1 and were fixed (`INK`, `PAPER_INK`, `SCREEN_BG` in `office-displays.js`). New `office-palette.test.mjs` (4 tests): Red on all 4 behaviours before the change, Green after, 8 of 8 mutants killed. Robot, office and contrast tests green; `npm test` shows only the 4 BS-4037/BS-4081 failures. **Frame** (`?officeBench=1&bots=4&robotBench=4`, GPU-synced `measure`, median / p95 ms, A/B against a clean `origin/main` copy on another port, pane hidden and machine loaded): main 9.4 to 9.7 / 10.6 to 13.4 at 594 draw calls; branch 8.1 to 9.2 / 9.8 to 12.9 at 594. Earlier quiet-machine reading on main: 3.6 / 4.0 to 4.7 at 646 draw calls with a live standby Brommie. Draw calls unchanged. | none | **Open**: p95 is not under 16.7 ms in every reading on this loaded laptop (main and branch alike), and the pane was hidden, so rAF was not measured. A one-frame NaN in the map dots appeared once while the pane was hidden at boot (Brommie not yet placed); it did not repeat. Step 2: one entrance, no idle Brommie, General room. |
| 2026-11-24 | 6 (step 1: palette) | Built on `workflow/dash-5-phase-6` (local commit, not pushed). Warm-grey base in both themes (`PAL` in `office-scene.js`); Brompton Blue (`OFFICE_ACCENT`, `officeRole`) is the one accent: a Brommie wears it and keeps only its role prop as the role mark, focus ring, map dots, holograms, spill lights, screen bars and chips are blue, door plates and map doors are neutral; no Office file reads `ROLES[..].accent` any more (the pods keep theirs). State colours only on state: DevOps note no longer violet, Security LEDs red for P0 else blue or grey, brass and leaf muted. Contrast: `INK.muted` and the DevOps label on paper failed 4.5:1 and were fixed (`INK`, `PAPER_INK`, `SCREEN_BG` in `office-displays.js`). New `office-palette.test.mjs` (4 tests): Red on all 4 behaviours before the change, Green after, 8 of 8 mutants killed. Robot, office and contrast tests green; `npm test` shows only the 4 BS-4037/BS-4081 failures. **Frame** (`?officeBench=1&bots=4&robotBench=4`, GPU-synced `measure`, median / p95 ms, A/B against a clean `origin/main` copy on another port, pane hidden and machine loaded): main 9.4 to 9.7 / 10.6 to 13.4 at 594 draw calls; branch 8.1 to 9.2 / 9.8 to 12.9 at 594. Earlier quiet-machine reading on main: 3.6 / 4.0 to 4.7 at 646 draw calls with a live standby Brommie. Draw calls unchanged. | none | **Open**: p95 is not under 16.7 ms in every reading on this loaded laptop (main and branch alike), and the pane was hidden, so rAF was not measured. A one-frame NaN in the map dots appeared once while the pane was hidden at boot (Brommie not yet placed); it did not repeat. Step 2: one entrance, no idle Brommie, General room. |
| 2026-11-24 | plan | Ticket created from the sparring discussion (17 questions settled; `notes.md` in `_discussions/2026-11-24-agent-office-daily-driver/`). Brief, plan and manifest written; pointer lines added to DASH-1, DASH-3 and DASH-4 plans. No code. | none | Start Phases 1, 2 and the Phase 6 mockup in three parallel sessions, each on its own `workflow/dash-5-<phase>` branch. Phase 1 reads guard-shell and its tests first. |
