---
title: Agent Office as the daily driver (replacing Claude Desktop)
status: done
created: 2026-11-24
lastTouched: 2026-11-24
sessions: []
openQuestions: 0
---

## Summary

**The idea, final form.** The Agent Office should replace Claude Desktop and be better than it: more immersive, with no more prompts than Desktop, every daily job runnable from a panel, smooth on open, and good-looking enough to keep on screen at the office. The work becomes one new local ticket, DASH-5 "Office as the daily tool".

**Settled decisions (17), with reasons.**
- **Blockers (Q1)**, in priority order: permission prompts; missing or misconfigured profiles leave agents "blind"; Brommies don't show the work; the look. Added later: subagent panels, delegation, performance.
- **Scope (Q2)**: `/refine-story`, `/technical-analysis`, `/implement-ticket`, `/senior-review`, `/stow-knowledge`, `/bearings`, `/daily-update`, `/sparring`, `/ship-workspace` run from the Office. `/security-scan`, `/capture`, `/evolve-workflow` may stay in Desktop.
- **Permissions (Q11)**: Desktop parity. Panel chats get guard-shell's explicit allow, as Desktop chats do (undo DASH-3 D9's `{}`). Allow rules cover Atlassian reads, Graphify, workspace subagents and Skill. The hooks stay the only wall. Reason: about 99% of real shell calls never match the profile list.
- **Ship (Q3)**: `/implement-ticket` runs in Auto, but only together with the DASH-3 Phase 4 hook wall. Review happens at `/senior-review` and in `git diff`.
- **Delegation (Q13, Q16)**: every profile gets a delegation rule and names its skill's subagents. In Office chats, subagents run on Sonnet 5.5 at medium, except `/senior-review`'s two reviewers. The shared agent files stay `inherit`.
- **Subagent panels (Q12)**: they open by themselves, at most 2 at once. Each folds back 5 s after it finishes unless pinned, and shows the live step in its header. A tray switch turns this off.
- **Knowledge panels (Q15)**: a dashboard-owned `show_panel` tool takes markdown, Mermaid or code (no HTML). Panels are saved under `.scratch/office-panels/` and reopen from History.
- **Home and performance (Q6, Q14)**: the 3D Office is on by default. The fixes: boot retry, context-loss recovery, GPU disposal, and robot pods hidden on the Office tab (decides DASH-1 D6). Test: 10 of 10 clean opens, and p95 ≤ 16.7 ms with 2 chats, 2 helpers and 4 Brommies.
- **Brommies (Q17)**: one entrance, poses per tool, helper handover, rooms that react, plus a step caption over each Brommie.
- **Desktop features (Q4)**: a Changes panel, open-in-editor links, desktop notifications, and a localhost-only browser tool on the ship profile. No terminal.
- **Continuity (Q5)**: on reload or resume, restore the full conversation, the panel layout and the helper tabs from disk. Optional auto-start at Windows sign-in. Rewind on resumed chats stays out of scope.
- **Planned work (Q7)**: keep DASH-1 Phase 9 (palette) and DASH-4 (limits). Defer Phase 11 (Jira/GitHub counters) until after the exit test.
- **Exit test (Q8)**: five working days in a row with every Q2 job in the Office (including one whole ticket), no Desktop chat in this workspace, and on average 10 or fewer approval prompts a day, counted by the chat service. Langfuse withdrawn.
- **Ticket shape (Q9)**: one ticket, DASH-5, with these phases:
  1. Permissions, profiles, delegation, subagent model, prompt counter
  2. Performance
  3. Continuity
  4. Auto-open helper panels and `show_panel`
  5. Ship profile with browser and Changes panel
  6. v2 mockup, then palette and Brommies
  7. Plan limits

  Phases 1, 2 and the Phase 6 mockup start in parallel sessions. Expect about 1 to 2 working days of build, plus the 5-day exit test.

**Left open**: none. Points to confirm during the build: the pose set at the v2 mockup (DASH-1 D15), and whether the auto classifier passes Atlassian and Graphify calls without asking once allow rules exist (unverified).

**Research files used**: none from `sparring-researcher`. Two workspace scans (approval paths and profile gaps; Office lag causes), recorded under `## Facts found`.

## Idea

_Confirmed by the developer on 2026-11-24._

The Agent Office (DASH-1 office view, DASH-2 chat panels, DASH-3 task profiles, DASH-4 plan limits) was built so the developer could stop using Claude Desktop and run all agent work from the local dashboard. Today it is not good enough to use every day, so the developer still falls back to Claude Desktop. This discussion finds out which gaps stop daily use, ranks them, and settles what "good enough to replace Claude Desktop" means, so the fixes can become one or more DASH tickets.

## Open questions

| Q | Title | Depends on | Settled by |
| :--- | :--- | :--- | :--- |
| none | All questions settled 2026-11-24 | | |

## Settled

### Q1 — What sends the developer back to Claude Desktop (settled 2026-11-24)

Developer's words: "I had to go back to Claude because of permission levels. That's a major thing. Because in Claude desktop auto mode, it does not ask permission for every write. It asks permissions more awarely. There are missing profiles. And the profiles are not configured properly. So when i do work through the agent office, the agents sometimes get blind because of access bottlenecks. And the Brommies in the 3d office does not represent agent work properly. If i put it simply, it should look cool when i open and use this in my office."

Confirmed reading (developer: "yes"), in priority order:
1. **Permissions**: a panel chat asks more often than a Desktop auto-mode chat would for the same work.
2. **Profiles**: some skills have no profile, and the existing ones block access the skill needs, so the agent is refused or stalls on Jira/Graphify MCP, shell beyond the seven read-only commands, or reads outside its roots ("blind").
3. **Brommies**: they do not show what each agent is actually doing.
4. **Look**: it should look good enough to keep open at the office.

### Q2 — The bar: which jobs must run from the Office (settled 2026-11-24)

Asked: which jobs of a normal week must run from the Office, so we know which profiles to build. Recommendation offered: the whole ticket lifecycle (`/refine-story`, `/technical-analysis`, `/implement-ticket`, `/senior-review`, `/stow-knowledge`) plus the daily `/bearings`, `/daily-update`, `/sparring`, `/ship-workspace`; `/security-scan`, `/capture`, `/evolve-workflow` stay in Desktop for now. Trade-off stated: `/implement-ticket` needs the ship profile (DASH-3 Phase 4) and its own auto-mode decision.

Developer's answer: "yes".

Confirmed reading: those nine skills must run from Office panels with a working profile each; the other three may stay in Desktop. This settles that the ship profile is built; Q3 narrows to its permission mode.

### Q6 — Home screen: 3D on, or chat panels first (settled 2026-11-24)

Asked: should the 3D Office be the home screen again (off by default since PR #92), or a chat-first page with a small live Office strip. Recommendation offered: 3D on by default, panels floating over it, the Off button kept; cost stated: every Brommie and visual fix must hold 60 fps while panels stream.

Developer's answer: "yes. Currently the when I go to office page, it lags and does not render properly most of the time. I have to do a refresh at times like this. So we need to optimize performance as well, so the developer gets a smooth experience."

Confirmed reading: the 3D Office opens on by default with the chat panels over it, and the Off button stays. Performance is a blocker of its own (blocker 7): today the Office page often lags or renders wrongly on open and needs a refresh. Made concrete in Q14.

### Q11 — Permissions: match Desktop for anything the guards pass (settled 2026-11-24)

Asked: panel chats get `{}` from guard-shell where Desktop chats get an explicit allow (`scripts/hooks/guard-shell.mjs:183-189`, DASH-3 D9), and profile allow lists match only seven plain commands. Recommendation offered: Desktop parity. Panel chats get the same hook allow Desktop chats get; Atlassian reads, Graphify, workspace subagents and the Skill tool get allow rules; every hook block stays unchanged. Cost stated: the profile's soft "ask outside my roots" line goes away for shell, so the hooks alone hold the boundary, as in Desktop. Rejected alternative: a smarter matcher for `cd … &&` and pipes, which still asks on every unlisted command.

Developer's answer: "Yes."

Confirmed reading: undo D9's `{}` marker so a guard-passed shell call in a panel chat gets the explicit hook allow, exactly as in a Desktop chat. Add allow rules (for panel profiles) for Atlassian read tools, Graphify tools, the workspace subagents in `.claude/agents/`, and the Skill tool. Hook denies and hook asks (scout/config write blocks, git commit/push/merge, Jira writes, DevOps owned and shared paths, AWS) are unchanged and still win. Write/Edit outside a profile's `writeRoots` still go to guard-scope as today.

### New ideas raised 2026-11-24 (while Q3 was asked; Q3 stays open)

Developer's words: "I have more ideas. I want the developer experience to be more immersive. When sub agents are doing work sub agents panels should be shown. Also let's say the developer ask a question or ask to explain something, an agent should be able to open a new panel on its own to show a diagram or some other knowledge sharing method or answering method. So the user experience is better than than claude desktop."

Recorded as: the goal moves from "replace Desktop" to "better than Desktop, more immersive". Subagent panels shown while they work goes into Q12; agent-opened knowledge panels become Q15.

### Q15 — Agent-opened knowledge panels (settled 2026-11-24)

Asked: how an agent opens a new panel on its own to show a diagram or an explanation. Recommendation offered: a dashboard-owned `show_panel` tool (in-process SDK MCP server) on every panel chat, taking a title and markdown, Mermaid or code; the Office opens a floating panel joined to that chat like the helper tabs, saved under `.scratch/office-panels/` and reopenable from History. Cost stated: markdown and Mermaid only, no free-form HTML, so no interactive widgets. Rejected alternative: sandboxed HTML too, richer but a new place where agent-written script runs in the dashboard.

Developer's answer: "Yes".

Confirmed reading: build `show_panel` with markdown, Mermaid and code content only; no HTML or script. Panels attach to their chat, persist under `.scratch/office-panels/`, and reopen from History.

### Q3 — Ship profile: permission mode for `/implement-ticket` (settled 2026-11-24)

Asked twice (first ask went unanswered while the developer raised new ideas). Recommendation offered: Auto, with the Q11 hook parity, so product edits inside the ticket's repos run without a prompt as in Desktop today; the hook wall (writes limited to the ticket's `targetRepositories` and `feature/<ticket>-*` branch, refusal while DevOps sign-off is missing, no commit/push/merge in product repos) holds the boundary. Cost stated: no edit is approved one by one; review happens at `/senior-review` and the developer's own `git diff`. Rejected alternative: Ask mode for ship.

Developer's answer: "Yes."

Confirmed reading: the ship profile runs in Auto with hook allow parity; lift the "no auto for ship" refusal (`dashboard/chat-service.mjs:295`, DASH-3 D13 d) only together with the DASH-3 Phase 4 hook wall (D3), never before it.

### Q12 — Subagent panels open by themselves while they work (settled 2026-11-24)

Asked: today a helper's panel opens on its own only on its first approval ask, one at a time, and the progress line can take minutes. Recommendation offered: on start, a subagent's panel opens beside the lead's panel; at most two open at once, more stay as tabs; each folds back into its tab 5 s after it finishes unless pinned; until the SDK summary arrives the header shows the live step ("Reading chat-service.mjs"); a tray switch turns auto-open off. Cost stated: two extra streaming panels tighten Q14's frame budget, and a run with four helpers feels busy. Rejected alternative: auto-open only the newest helper.

Developer's answer: "Yes".

Confirmed reading: exactly as recommended. Limit 2 open helper panels per screen, 5 s fold after finish, pin to keep, live step in the header as a fallback for the summary, and an auto-open switch in the tray (on by default).

### Q13 — When agents hand work to subagents (settled 2026-11-24)

Asked: no profile names the workspace subagents or when to use them; delegation lives only in each SKILL.md and Default has none. Recommendation offered: (1) every profile's appended prompt gets one delegation rule: any search across more than about three files goes to `codebase-navigator` or `Explore`, independent investigations run in parallel, and the matching specialist is used (`blast-radius-auditor` for impact, `colleague-teacher` for explaining, `wiki-cartographer` for the wiki); (2) each task profile also names its own skill's subagents. Cost stated: more tokens (D14 per-chat cost rises) and Q12's panels open more often. Rejected alternative: rule on Default only.

Developer's answer: "Yes. And these sub agents should use sonnet 5.5 at medium effort."

Confirmed reading: both parts as recommended. The model addition is not yet specific enough to record (scope across hosts, and `/senior-review`'s Tier Deep reviewers); it is Q16.

### Q16 — Where "subagents on Sonnet 5.5 at medium" applies (settled 2026-11-24)

Asked: the shared agent files use `model: inherit` and are read by Desktop and Cursor; a panel profile can override per chat. Recommendation offered: Office panel chats only, every subagent (workspace ones plus built-in Explore and general-purpose) on `claude-sonnet-5-5` at `medium`, except `/senior-review`'s `blast-radius-auditor` and `spec-reviewer`, which keep the lead's model; shared files stay `inherit`. Cost stated: the same subagent can behave differently in Desktop and the Office. Rejected alternative: write the model into the shared files.

Developer's answer: "Yes."

Confirmed reading: exactly as recommended.

### Q14 — Performance: the smoothness test and the fixes (settled 2026-11-24)

Asked: the scan found a never-retried boot, no context-loss handling, no GPU disposal, and a separate WebGL renderer per robot pod over the Office. Recommendation offered: auto-retry a failed boot, rebuild after a lost context, dispose GPU resources when the view is left, and hide the robot pods on the Office tab so one renderer runs there. Test on the developer's laptop: the Office opens correctly 10 of 10 times without a refresh, and p95 frame time ≤ 16.7 ms with 2 chats and 2 helper panels streaming and 4 Brommies. Cost stated: the floating robot pods disappear on the Office tab. Rejected alternative: keep the pods and make panels solid by default.

Developer's answer: "Yes."

Confirmed reading: exactly as recommended. This also decides DASH-1 D6 (the robot pod over the Office floor): hidden on the Office tab.

### Q17 — What makes the Brommies show the work (settled 2026-11-24)

Asked: which of the planned v2 behaviours fix blocker 3. Recommendation offered: build all four (one entrance with arrive and leave, D10/D11; poses per tool at room stations, D15; helper handover, D16; the room's board reacts, D17), plus a short caption over each Brommie with its current step, the same text as the Q12 panel header. Cost stated: poses change the shared robot model, so the dashboard's robot pods change too, and each pose must fit the Q14 frame budget. Rejected alternative: captions and arrive/leave only.

Developer's answer: "Yes."

Confirmed reading: exactly as recommended. DASH-1 D15's "developer confirms the poses in Phase 8" still applies at the mockup.

### Q4 — Which Desktop features the Office must gain (settled 2026-11-24)

Asked: the Office has no diff view, terminal, browser preview, open-file or notifications; `/implement-ticket` Step 5b needs browser tools and panel chats have none. Recommendation offered: (1) a Changes panel per chat listing every touched file with its diff; (2) an open-in-editor link on every file path; (3) desktop notifications when a chat waits for the developer or finishes; (4) a local browser tool on the ship profile only, so the smoke step runs. No terminal. Cost stated: the browser tool is a new MCP server to install and pin, plus a guard rule so it opens only `localhost`. Rejected alternative: no browser, run the smoke in Desktop afterwards.

Developer's answer: "Yes."

Confirmed reading: build all four; the browser tool is limited to the ship profile and to `localhost` URLs by a guard; no terminal in the Office.

### Q5 — Stop chats losing their state (settled 2026-11-24)

Asked: after a reload a resumed chat shows only live turns, panel positions are not saved, resumed helpers get no tabs, rewind covers only panel-sent messages, and the dashboard is started by hand. Recommendation offered: (1) restore the whole conversation from the session on disk on reload or resume; (2) save open panels and positions in this browser; (3) rebuild helper tabs from the saved session; (4) an optional "start the dashboard when Windows signs in". Rewind for resumed chats left as is. Cost stated: reading SDK session files ties us to a format that can change on an SDK upgrade, and auto-start keeps a Node process running all day. Rejected alternative: only (1) and (2).

Developer's answer: "Yes."

Confirmed reading: all four as recommended; auto-start is opt-in; rewind on resumed chats stays out of scope.

### Q7 — The planned work no answer has covered yet (settled 2026-11-24)

Asked: settled answers already claim DASH-3 Phases 4 and 6, DASH-1 Phase 7 (performance) and Phases 8, 10, 12, 13; left over are DASH-1 Phase 9 (palette and restyle), Phase 11 (Jira and GitHub counters) and DASH-4 (plan limits in the tray). Recommendation offered: keep Phase 9 right after the Phase 8 mockup (the "looks cool" blocker), keep DASH-4 (small, removes a reason to open Desktop), defer Phase 11 until after the exit test. Cost stated: no "what needs me in Jira or GitHub" in the Office yet; the bell and PRs tab stay. Rejected alternative: keep all three.

Developer's answer: "Yes."

Confirmed reading: Phase 9 and DASH-4 in scope; DASH-1 Phase 11 deferred until the exit test (Q8) passes.

### Q8 — The exit test (settled 2026-11-24)

Asked: how we know the Office is the daily tool; approval prompts are not recorded anywhere today. Recommendation offered: pass after five working days in a row where (1) every Q2 job runs from the Office, including one whole ticket from `/refine-story` to `/stow-knowledge`; (2) no Claude Desktop chat is opened in this workspace; (3) on average 10 or fewer approval prompts a day, hook asks counted separately. The chat service counts each prompt by tool and reason in the git-ignored usage file. Cost stated: "done" lands a week after the last build and one bad day restarts the count. Rejected alternative: one whole ticket with no Desktop visit.

Developer's answer: "Yes and we may need langfuse to monitor the activity and cost. So we can optimize ghe workflow amd everything else later." Then, interrupting: "Forget the langfuse mention. It's not needed."

Confirmed reading: exactly as recommended. Langfuse is withdrawn and not part of this work.

### Q9 — How to split this into tickets (settled 2026-11-24)

Asked three times: the developer first challenged "runs for weeks", then asked whether agents could do it in hours (see the build-pace fact). Final recommendation offered: one new local ticket, DASH-5 "Office as the daily tool", with seven phases (below); Phases 1, 2 and the Phase 6 mockup start together in three parallel sessions on separate files, the rest follow; each old plan gets a pointer line for the phases DASH-5 claims. Cost stated: three reviews land on the developer the same afternoon. Rejected alternatives: three separate tickets (clash on `chat-service.mjs` and Office files); strictly one phase at a time (about 4-6 days).

Developer's answer: "Yes."

Confirmed reading: exactly as recommended.

Added in the Q1 follow-up reply: "sub agent panels are not showing up smoothly, and sub agents are not being used wherever necessary intelligently by default agents and some specific agents." Recorded as blockers 5 (subagent panels) and 6 (delegation), made concrete in Q12 and Q13.

## Facts found

- All `brompton-workspace` facts below are @ `3929ccd` (2026-11-24).
- **Q10 settled by facts (2026-11-24, Explore scan, key lines spot-checked)**: checks run in this order: hooks, deny rules, ask rules, auto classifier, allow rules, then `canUseTool` (`.scratch/work/DASH-3/sdk-notes.md:11-15`). `profileAutoAllow` removes a prompt only in a chat with a `runMode` (Default never, `dashboard/chat-service.mjs:371`), outside plan mode, with no ask rule or outside path, and only for a Write/Edit inside `writeRoots` or a shell command in `READ_ONLY_SHELL` (`:95`, `:370-390`). `SHELL_META` (`:96`) rejects `; & | < > $ ( ) { }`, backslash and newlines, so `cd "…" && git …`, pipes and `git -C` never match. Under `BROMPTON_CHAT_PANEL=1` guard-shell answers `{}` instead of allow (`scripts/hooks/guard-shell.mjs:186-188`, DASH-3 D9), so every shell call goes to the classifier, which can still ask. MCP (Atlassian reads, Graphify), Agent, Skill, WebFetch and WebSearch have no allow rule, so the classifier decides each one. Hook asks (DevOps shared path, outside-folder reads) always reach the developer by design.
- **The core difference from Claude Desktop**: when guard-shell passes a command, an IDE (Desktop) chat gets an explicit hook `allow`, which skips every prompt; a panel chat (`BROMPTON_CHAT_PANEL=1`) gets `{}` instead, so the same command goes on to the auto classifier and can ask (`scripts/hooks/guard-shell.mjs:183-189`, DASH-3 D9). The hook walls (scout/config shell-write blocks, git and Jira denies, DevOps scope) are the same in both.
- **Office lag and blank scene, suspects ranked (Explore scan 2026-11-24, static only; first three spot-checked)**:
  1. A failed boot is never retried: `booting` is set once and never cleared (`dashboard/public/office/office-view.js:856-857`), so one failed import, `/api/office` call, WebGL creation or `compileAsync` leaves the Office on "could not start" until a reload.
  2. No `webglcontextlost` handler anywhere in `dashboard/public/` (grep empty), while each robot pod runs its own `WebGLRenderer` (`robot-companion.js:2266`, `robot-pod.js:210`) at 60/30/24 fps tiers (`robot-render-policy.js:7-9`) and the pod overlay stays on over the Office (DASH-1 D6 open). A lost Office context stays blank until reload.
  3. GPU resources are never freed: `stop()` exists (`office-view.js:811`) and nothing calls it; toggling 3D off only cancels the frame loop. Planned in DASH-1 Phase 7 (`.scratch/work/DASH-1/plan.md:157`).
  4. Continuous render loop with no on-demand mode; 8 `RectAreaLight` panels (about half the frame in Phase 3b), 1024 PCF sun shadow, 4x MSAA, 71-120 meshes per Brommie; measured 8.2-10.4 ms median, 498 draw calls on the dev laptop's Intel graphics (`plan.md:269`).
  5. Glass `backdrop-filter: blur(18px)` on panels over a live canvas (`office/chat-panels.css:9,33,205,251,298,371`); solid mode exists but is off by default.
  6. Possible layout thrash while streaming: full markdown `innerHTML` rebuild per frame (`chat-panels.js:873`), `scrollHeight` reads (`:782`), and a bubble loop calling `getBoundingClientRect` (`chat-bubbles.js:111-143`). Unverified.
  Not measured live: real fps, context loss, blur cost.
- **Shell shape of real panel chats**: in 63 SDK panel transcripts (newest 2026-11-17, before auto was in use) there were 397 shell calls: 4 (1%) match `READ_ONLY_SHELL`, 311 use `&&` (305 start with `cd`), 28 pipes, 22 `$` or parentheses, 26 other (GitHub CLI, node, npm). No approval prompt is persisted anywhere, so post-auto ask counts are unknown. Denials found: 10 hook, 1 classifier, 1 user, 1 settings path.
- **MCP loads in panels**: `.claude/settings.local.json` sets `enableAllProjectMcpServers: true`; guard-mcp passes Atlassian reads and Graphify (`scripts/hooks/mcp-policy.mjs:173,175`). Whether the classifier approves them without asking is unverified.
- **Skills with no profile**: bearings, capture, daily-update, extract-architecture, grill-ticket, humanizer, implement-ticket, security-scan, senior-review, ship-workspace, sparring, sync-ticket, wiki-lint.
- **What existing profiles block their own skill from ("blind", made concrete)**: `refine-story`, `triage-bug`, `technical-analysis` and `teach-me` all need `git fetch --all --prune` per product repo (needs `cd` or `-C`, so it asks), and the first three also run `node scripts/audit-*.mjs`, `devops-ownership.mjs`, `dashboard/jira-sync.mjs` (ask), Jira reads, and their workspace subagents. `stow-knowledge` needs `npm run wiki:*`, a GitHub PR read, and `graphify-sync.ps1`. `evolve-workflow` needs `setup-workspace.ps1` and workspace git, partly denied in practice.
- **Subagent panels**: SDK `task_*` messages become `subagent` events (`chat-service.mjs:601-630`), folded into the crew in `chat-model.js:151-246` and shown by `chat-dock.js` and `chat-crew-tags.js`. Known lag: a background helper can finish after the lead's result, `task_updated` has no `tool_use_id`, and model progress summaries never appeared in runs under 30 s and can take minutes (`.scratch/work/DASH-3/sdk-notes.md:84-91`, `plan.md:141`).
- **Subagent tabs today (DASH-3 Phase 5, mockup v3)**: each subagent is a tab joined to the panel's edge; its own panel opens on its own only the first time the helper asks for approval (D11), otherwise the developer clicks the tab (`.scratch/work/DASH-3/plan.md:57-79`). A resumed chat's earlier helpers get no tabs.
- **No diagram rendering in panels**: no Mermaid or diagram code anywhere in `dashboard/public/office/` (grep empty); markdown goes through `chat-markdown.js`.
- **The SDK can host dashboard-owned tools**: `createSdkMcpServer` and `tool()` are exported (`dashboard/chat-engine/node_modules/@anthropic-ai/claude-agent-sdk/sdk.d.ts:651`, `:10458`), so the chat service could give agents an in-process tool such as "open a panel" without a separate server.
- **Subagent models today**: six of the seven workspace subagents set `model: inherit` (`.cursor/agents/*.md:4`, mirrored to `.claude/agents/`); only `sparring-researcher` names `claude-sonnet-5-5`. These files are shared with Desktop and Cursor. A panel profile can override a subagent's `model` and `effort` through its `agents` option (`AGENT_KEYS`, `dashboard/chat-service.mjs:113`) without touching the shared files. `AGENTS.md` §6 puts `/senior-review` (which runs `blast-radius-auditor` and `spec-reviewer`) in Tier Deep.
- **Planned Brommie behaviour not yet built (DASH-1 v2)**: D10 one entrance, Brommies arrive and leave through it; D11 no idle Brommie, Lounge becomes General room, a waiting Brommie stays at its desk with the amber lamp; D15 four or five poses (read, write, run, search, rest) at fixed room stations driven by the tool in flight, never changing room; D16 a helper hands its lead a small item typed by subagent type, then leaves; D17 the room's board reacts to the work (`.scratch/work/DASH-1/plan.md:189-215`, `:232-238`). Built today (Phase 6): each session is a Brommie in its skill's room, subagents are small helpers, a waiting chat walks to the Lounge's front glass.
- **`/implement-ticket` needs a browser**: Step 5b runs the local storefront smoke with "the browser tools on this chat" and records SKIPPED when none is attached, never a pass (`.cursor/skills/implement-ticket/SKILL.md:51`, `:86-101`). Panel chats have no browser tool: `.mcp.json` declares only `graphify` and `atlassian`, and no Playwright or Chrome DevTools server is configured.
- **Build pace so far**: DASH-2's eight phases were planned on 2026-11-13 and all merged by 2026-11-14 (PRs #73-#84); DASH-3 Phases 1-3 and 5 plus D12-D14 merged 2026-11-16 to 2026-11-17 (PRs #86-#91) (`git log -- dashboard/`, plan session logs). Visual phases waited on mockup approvals (DASH-3 Phase 5 needed three mockup versions). The developer challenged the "runs for weeks" cost in Q9 (2026-11-24); corrected estimate: about 4-6 working days of build at this pace plus mockup approval waits, then the 5-day exit test, so roughly two calendar weeks end to end. The developer then asked whether agents can do it in a few hours. Answer recorded: the code is not the slow part. The waits are the developer's own gates: mockup approvals, PR reviews and merges, and live checks in the browser. Each phase also has to pass its Red-Green tests and mutant checks. With the developer on hand and three phases in parallel sessions on different files (Phase 1 in `chat-service.mjs` and the hooks, Phase 2 in the Office scene files, Phase 6 mockup-only), the build fits in about 1 to 2 working days. The 5-day exit test is fixed by Q8.
- **Delegation**: no profile passes `agents`, and no appended prompt mentions `.claude/agents/`; when to delegate lives only inside each SKILL.md.
- **Built**: DASH-1 Phases 1, 2, 3, 5, 6 (Office tab, camera, visual pass, live boards, live Brommies); DASH-2 Phases 1-8 (SDK chat panels: streaming, tool cards with diffs, approvals and Brommie bubble, history and resume, slash menu, profiles, context ring, hook output, rewind); DASH-3 Phases 1, 2, 3, 5 (profile engine, picker, subagent dock), plus D12-D14 (Sonnet 5.5 at medium, Auto mode by default, cost per chat, PR #91). The 3D view is off by default with an On/Off button since PR #92. Sources: each `plan.md` status line and `git log -- dashboard/`.
- **Not built**: DASH-1 Phase 7 (hardening, accessibility, docs) and the v2 redesign Phases 8-13 (`.scratch/work/DASH-1/plan.md:152-192`); DASH-3 Phase 4, the `/implement-ticket` ship profile (`.scratch/work/DASH-3/plan.md:52-54`), Phase 6 sparring profile and "Spar on an idea" button, Phase 7 docs; DASH-4 plan limits, all four phases (`.scratch/work/DASH-4/plan.md:23-42`).
- **Profiles today**: `default`, `scout`, `refine-story`, `triage-bug`, `technical-analysis`, `teach-me`, `stow-knowledge`, `evolve-workflow` (`dashboard/chat-service.mjs:186-216`). No profile for `/implement-ticket`, `/sparring`, `/senior-review`, `/ship-workspace`, `/security-scan`, `/daily-update`, `/bearings`.
- **Known gaps recorded in session logs** (`.scratch/work/DASH-2/plan.md`, session log): a resumed chat shows only its live turns after a page reload; panel positions are not saved across reloads; rewind covers only messages sent in the panel; a finished chat's Brommie leaves the Office so its panel has nothing to ring; hook text can swap between two parallel calls of one tool; chat panels exist on the Office view only (E8 open).
- **Not in the Office at all** (compared with the Claude Desktop Code tab): no diff pane for the session's changes, no terminal, no browser preview pane, no file open or reveal, no PR/CI status per chat, no desktop notifications. Searched `dashboard/public/office/chat-panels.js` and the plan files; none is planned in any DASH ticket.
- **Auto mode is already the default** for every panel profile since 2026-11-17 (DASH-3 D13, PR #91; `DEFAULT_CHAT_MODE = 'auto'`, `dashboard/chat-service.mjs:75`). Task profiles skip the prompt only for writes inside their roots and the seven `READ_ONLY_SHELL` commands (`:95`); everything else goes to the auto classifier, which may still ask. So the asks the developer still sees come from the classifier, the scope hooks, or the profile roots, not from Ask mode.
- **Panel chats load `.claude/settings.json` and `.mcp.json`** through `settingSources: ['user','project','local']` (`dashboard/chat-service.mjs:495`). `.mcp.json` declares `graphify` (local) and `atlassian` (HTTP, needs its own sign-in). Whether both servers actually connect inside an SDK panel chat is not verified.
- **The 3D scene is off by default** since PR #92 (2026-11-17): the Office tab opens as chat panels and tray only; a "3D view" button turns the scene on (`localStorage` key `office-3d`), and Locate and the Brommie rings do nothing while it is off (`.wiki/LOG.md:1580-1584`).
- The dashboard is started by hand with `npm run dashboard` (`package.json:13`); the chat engine needs `npm run chat:install` once (`package.json:14`).
- Four local tickets cover the Office today: `DASH-1` (office view), `DASH-2` (chat panels over the Claude Agent SDK), `DASH-3` (task profiles), `DASH-4` (plan limits in the tray). Briefs in `.scratch/work/DASH-*/brief.md` @ `brompton-workspace` `3929ccd`.

## Next question

None. Discussion done 2026-11-24.
