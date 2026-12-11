---
title: Observability layer for the workflow (Langfuse-style)
status: done
created: 2026-12-11
lastTouched: 2026-12-11
sessions: [local_986276bf-e951-4f4e-865c-f2a1017b4abb]
openQuestions: 0
---

## Summary

**Final idea.** A Langfuse-shaped observability layer for everything done in this workspace, built first as the read-only token ledger that the orchestration and token-budget discussion (`local_5d6e1be3-ab0c-4db8-ad14-c6dd822d3bb0`) needs, with trajectories and rule bends as later readers of the same store. Owned by session `local_986276bf-e951-4f4e-865c-f2a1017b4abb`.

**Decisions and reasons.**
- Q1: token measurement first; trajectories and Rule Watch later.
- Q2: record every Claude Code session run in this workspace. A trace is one job (a ticket or a non-ticket job, else "unassigned"). An orchestrated run is one trace with helpers nested under the orchestrator. Cursor appears as tool calls only, no tokens.
- Q3: order of questions: tokens, then guard denials, then quality scores, then later items.
- Q4: this layer replaces the November Run Ledger's capture and storage design; Rule Watch survives as a later reader; the November file is marked "superseded in part" only through `/evolve-workflow`.
- Q5: a read-only script reads the session files and each session's `subagents/` folder; the live OpenTelemetry feed is a later option for a live pace warning only.
- Q6: one SQLite file under `.scratch/`, a rebuildable cache; the session files stay the source of truth.
- Q8: the database holds numbers and labels only, plus a pointer to the original session file.
- Q9: scores are read from `acDeviations` and `review-findings.md`, never typed; a review counts only if a `/senior-review` run exists, otherwise "not reviewed".
- Q7: a "Usage" view in Dashboard V2, reading the database through a dashboard route.
- Q10: success checks: hand-summed spot-check of three sessions, full load of 391 sessions with the unassigned count shown, and no manual work.

**Left open (small, for the build).**
- Node engines: Node 22 has `node:sqlite` built in but `package.json` says `>=18`; raise the line or add a driver.
- How reliably guard denials appear as records in the session files, and how often `attributionSkill` is filled; check before relying on them.
- Cursor token counts do not exist; revisit only if Cursor starts emitting them.

**Research used.** `research/q5-claude-code-otel.md` (medium confidence: about half the docs page read, settings page not read).

## Idea

(Confirmed by the developer with "yes" on 2026-12-11, draft 2: revised after reading the orchestration discussion's ledger notes.) The developer read how Langfuse works: SDK events go to an API, are buffered in S3 and a queue, merged by a worker, and stored in ClickHouse for a UI that shows traces, token cost and scores. They want the same kind of observability layer for this workspace's agent workflow: record what each agent run actually did (tool calls, tokens, cost, outcomes), keep it somewhere queryable, and look at it to improve the workflow. This is the "ledger" that the orchestration and token-budget discussion (session `local_5d6e1be3-ab0c-4db8-ad14-c6dd822d3bb0`) depends on: there it is a read-only token ledger that proves whether pinning models, scoping tools and trimming the initial load saved tokens. This discussion owns its design; the other one only needs its three measures.

## Open questions

| Q | Title | Depends on | Settled by |
| :-- | :-- | :-- | :-- |
| ~~Q1~~ | ~~Confirm the idea restatement~~ (settled 2026-12-11) | none | Developer |
| ~~Q2~~ | ~~Unit observed~~ (settled 2026-12-11) | Q1 | Developer |
| ~~Q3~~ | ~~Questions answered first~~ (settled 2026-12-11) | Q1 | Developer |
| ~~Q4~~ | ~~Relationship to the November proposal~~ (settled 2026-12-11) | Q2, Q3 | Developer |
| ~~Q5~~ | ~~Capture method~~ (settled 2026-12-11) | Q4 | Facts (research) then Developer |
| ~~Q6~~ | ~~Storage~~ (settled 2026-12-11) | Q5 | Developer |
| ~~Q7~~ | ~~Viewer~~ (settled 2026-12-11) | Q6 | Developer |
| ~~Q8~~ | ~~Privacy~~ (settled 2026-12-11) | Q5 | Developer |
| ~~Q9~~ | ~~Scores: where they come from~~ (settled 2026-12-11) | Q4 | Developer |
| ~~Q10~~ | ~~How we know the layer works~~ (settled 2026-12-11) | Q3 | Developer |

## Settled

**Q1 — Confirm the idea.** Asked to confirm: a Langfuse-shaped observability layer that serves first as the read-only token ledger the orchestration discussion needs, and can later also record trajectories and rule bends. Developer answered "yes" on 2026-12-11. Confirmed reading: the restatement under `## Idea` (draft 2) stands. Token measurement is the first job; trajectories and Rule Watch are later extensions.

**Q2 — Unit observed.** I proposed trace = one ticket, observation = one skill run, nested subagents and tool calls, scores on the ticket. Developer answered "Yes + orchestration runs. Basically everything i do inside this directory and workflow." That widened the scope, so I restated it and the developer answered "yes" on 2026-12-11. Confirmed reading: (1) every Claude Code session whose working folder is this workspace is recorded, including chats that run no skill; sessions started in other folders (`Fold`, scratch) are not; (2) trace = one job: a ticket, or a non-ticket job such as a discussion folder, a `DASH-n` plan or a workspace chore; a session with no job goes to an "unassigned" trace; (3) an orchestrated run is one trace, the orchestrator session is the parent observation and each helper nests under it with its own tokens; (4) Cursor runs appear as tool-call records only, no tokens or cost, because Cursor transcripts hold no token counts; (5) review findings and acceptance-criteria deviations attach to the ticket's trace as scores. Accepted limit: the capture step (Q5) must supply the job and skill label for each run, and "unassigned" may be large at first.

**Q3 — Questions answered first.** I proposed an order; developer answered "yes" on 2026-12-11. Confirmed reading, in this order: (1) tokens: fixed load per fresh session, and tokens per stage per skill per job; (2) guard denials: which command, which target, and what happened next; (3) quality scores: review findings and acceptance-criteria deviations per ticket; (4) later: rule bends beyond denials, and tool-call failure patterns. Accepted limit: Rule Watch and the replay views from the November proposal wait until steps 1 to 3 work.

**Q4 — The November proposal.** I proposed that this layer replaces the proposal's capture and storage design, Rule Watch survives as a later reader of the same store, and the November file is marked "superseded in part" only through `/evolve-workflow`. Developer answered "yes" on 2026-12-11, after I stated the trade-off (a clean replacement avoids two competing designs but drops the four-phase plan and the Cursor backfill importer, which would be redone here). Confirmed reading as proposed. Nothing from the proposal is built, so nothing migrates. Its pilot findings (5 November data gaps, 16 guard false positives) stay as evidence.

**Q9 — Where the quality scores come from.** I proposed that the layer reads scores from files and never accepts a hand-typed score: acceptance-criteria deviations from `acDeviations` in `manifest.json`, review blockers from `review-findings.md`; a review counts only if a `/senior-review` run exists for that ticket in the recorded sessions, a clean review then scores 0 blockers, and a ticket with no review run shows "not reviewed", not 0. Developer answered "yes" on 2026-12-11. Confirmed reading as proposed. Accepted limit: scores exist only once a ticket has a review run, so early tickets may show few.

**Q5 — Capture.** Three ways were offered: A read the session files, B Claude Code's OpenTelemetry export, C extend the hooks. Developer asked how A works and what "helper tokens missing" meant; I checked: helper work is stored in separate files `<session-id>/subagents/agent-*.jsonl` with a `.meta.json` (helper type, description, model, launching tool call), 106 session folders have them, and the file opened had 19 replies with token counts. Developer answered "yes" on 2026-12-11 to: A alone for now. Confirmed reading: a read-only script reads each parent session file and its `subagents/` folder, labels job and skill from the branch and command tags, and sums tokens; nothing is switched on; no prompt text is kept. B (the live OpenTelemetry feed) stays a later option for a live pace warning only. Accepted limits: it reads after the fact; chats with no skill land in "unassigned"; Cursor runs carry no tokens; guard denials are read from hook-error records in the session files (not yet checked how reliably).

**Q6 — Storage.** Options: A plain files, B one SQLite file, C self-hosted Langfuse (six containers plus a loader). I recommended B treated as a rebuildable cache, with the trade-off that the viewer is built here instead of getting Langfuse's UI. Developer answered "B." on 2026-12-11. Confirmed reading: one SQLite file in a git-ignored folder under `.scratch/`; the session files stay the source of truth, so the database can be deleted and rebuilt at any time (this cache reading came with my recommendation and was not separately contested). Open detail for the build, not a decision yet: Node 22 has `node:sqlite` built in but `package.json` says `node >=18`, so either the engines line is raised or a driver package is added. Accepted limit: no Langfuse UI; the viewer is built here (Q7).

**Q8 — Privacy.** Developer found the first wording too hard, so I re-explained in plain words, then they answered "yes" on 2026-12-11. Confirmed reading: the database stores only numbers and labels: session id, helper id and type, model, timestamps, token counts, job id, skill, ticket id, tool names with success or failure, and for each guard denial the rule that fired plus the target path. It does not store prompt text, replies, tool input or output, full command text, or session titles. Each row keeps the path to its original session file so the full record can be opened by hand. Accepted limit: the database alone cannot show the exact command behind a denial; the session file does.

**Q7 — Viewer.** I recommended a report file first and the dashboard later. Developer answered "I want a view in dashboard v2." I restated it concretely and the developer answered "yes" on 2026-12-11. Confirmed reading: a new "Usage" view in Dashboard V2 next to Galaxy, Office and PRs, reading the SQLite file through a dashboard route. First version shows, in Q3 order: (1) tokens per skill and per job against the before-change baseline; (2) fixed load of a fresh session; (3) guard denials by rule, target and count. Later: quality scores per ticket and the run-replay screen (Galaxy plan phase W4). No separate report file in the first version. Build order: database filled from the 391 past sessions first, then the view.

**Q10 — How we know the layer works.** I proposed three checks; developer answered "yes" on 2026-12-11. Confirmed reading: (1) spot-check: for three hand-picked sessions, one with helpers, the Usage view's totals equal a hand sum of their token counts; (2) full load: all 391 past sessions and their helper files load without errors, and the view shows how many ended up "unassigned"; (3) no manual work: the Usage view answers the three first-version questions with nothing run by hand. If check 1 fails, nothing built on top is trusted until it is fixed.

## Facts found

- `.scratch/work/_workflow/agent-trajectory-and-rule-watch-proposal.md` (214 lines, written 2026-11-05 @ main 3832841) already proposes a Run Ledger (per-run JSONL, no prompts or contents) plus Rule Watch, with phases 1 to 4 and a friction report for `/evolve-workflow`. Neither `.scratch/ledger/` nor any `run-ledger` or `rule-watch` script exists today @ main c3985dc.
- `scripts/hooks/agent-telemetry.mjs:1-40` @ c3985dc posts a structural summary (tool, short path, command summary) to the local dashboard on port 4321 with a 500 ms timeout. It never forwards prompt text, thinking, tool output or file contents, and it does not persist anything.
- `.claude/settings.json` @ c3985dc now wires guard-shell, guard-scope, guard-mcp and agent-telemetry for Claude Code. The November proposal listed that as a gap; it is closed (also recorded in memory 2026-11-08).
- Langfuse comparison (this chat, repo @ 7960405): SDK call, then API, then S3 raw file, then queue, then worker merge by entity id, then batched ClickHouse insert; Postgres holds config; scores written back through the same path.
- Related session: `local_5d6e1be3-ab0c-4db8-ad14-c6dd822d3bb0` ("/sparring We have a good workflow"), discussion `.scratch/work/_discussions/2026-12-11-agent-orchestration-and-token-budget/notes.md`. That is where the developer discussed the workflow improvements. Its notes name this session as the owner of the ledger design.
- What "ledger" means in that session (its notes.md lines 19, 29, 63, 65, 77, 102, 111, 112): a **read-only token ledger**, built alongside the cuts to prove savings. It reads the 391 Claude Code session files in `~/.claude/projects/C--Users-johash-perera-Brompton-Workspace/` (2026-11-06 to 2026-12-11), whose assistant messages carry a `usage` block (`input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`), so a before-change baseline per skill exists without new runs. It must supply three measures: fixed load per fresh session (about 81,000 tokens of overhead measured 2026-12-11), tokens per ticket stage per skill against that baseline, and no rise in review findings or acceptance-criteria deviations (a change stays only if it cuts its target by at least 10%). It must also log every guard denial (Q10 rule: two denials on one target means stop and report) and feed the later tuning of `maxTurns`, the pace warning and the three-helper cap. It covers Claude Code only, because Cursor transcripts hold no token counts. It does not exist yet.
- The November Run Ledger (`agent-trajectory-and-rule-watch-proposal.md`) is a different emphasis: tool-call trajectories and rule bends, no token counts. The two ledgers overlap on capture and storage but answer different questions.
- Score sources (this session, @ main c3985dc): acceptance-criteria deviations are a list `acDeviations` in each ticket's `manifest.json` (empty `[]` in `.scratch/work/BS-4038/manifest.json:61`). Review findings are in `<ticket>/review-findings.md`, which `/senior-review` writes only when the verdict holds a blocker (`.scratch/work/_templates/review-findings.template.md:1-15`), with a `Verdict` line giving blocker and nit counts. Six such files exist today. A clean review leaves no file.
- Claude Code OpenTelemetry export (`research/q5-claude-code-otel.md`, medium confidence: the researcher read about half the doc page and not the settings page): metrics, logs/events and beta traces exist (`CLAUDE_CODE_ENABLE_TELEMETRY=1`; traces also need `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`). Token usage (input, output, cacheRead, cacheCreation) and cost are per API request. Events carry `session.id`; subagent events carry `agent_id` and `parent_agent_id`. `tool_result` has tool name, success and duration; tool input, prompt text and tool output are off by default. Works in the CLI and the Desktop Code tab (variables must be in settings, not the shell profile). Cursor emission: not documented.
- Helper storage (checked 2026-12-11): `~/.claude/projects/…/<session-id>/subagents/agent-*.jsonl` plus `agent-*.meta.json` (`agentType`, `description`, `model`, `toolUseId`, `spawnDepth`); 106 of the 391 session folders have a `subagents/` folder.
- Session file fields (one 1,819-line file, `~/.claude/projects/C--Users-johash-perera-Brompton-Workspace/f4b3987b-0b4f-4636-b718-71181e871fb2.jsonl`, checked 2026-12-11): records carry `cwd`, `gitBranch`, `entrypoint`, `effort`, `isSidechain`, `attributionSkill`, `customTitle`, and user messages hold `<command-name>/refine-story</command-name>` tags. So a skill label and a ticket id (from the branch or the command text) can often be read from history. Not checked: how helper (subagent) work is stored (this file had 0 sidechain records), and how often `attributionSkill` is filled.

## Next question

Q10: how we will know the layer works.
