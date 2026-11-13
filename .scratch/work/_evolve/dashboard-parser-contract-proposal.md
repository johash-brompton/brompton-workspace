# Ticket docs that the dashboard cannot read: fix plan

> 🎯 Model Fit: Tier Standard | Operating Mode: Meta-Evolution (proposal only, no Layer 3 file edited)
> **Diagnosed**: 12 Nov 2026. **Status**: waiting for the developer's approval (Step 4 checkpoint).
> **Evidence**: transcripts `6cd80861` (4 Nov, BS-3799 blanked the dashboard) and `a7910a24` (12 Nov, CLEANUP-1 "I dont see anything on the dashboard"). I also ran the dashboard's own parser over every ticket folder on 12 Nov.

## 1. Why this keeps happening

The dashboard reads each ticket through a fixed contract. It looks for eight file names (`dashboard/ticket-artifacts.mjs:4-13`) and ignores the paths in `manifest.json`. It parses `brief.md` by heading numbers, question lines and matrix cells (`dashboard/server.mjs:229-372`). In `po-questions.md` it shows only the first four-backtick fence. A file that breaks this contract is still valid Markdown, so nothing errors and the content just goes missing.

Four gaps let those files through:

| # | Gap | Evidence |
| :--- | :--- | :--- |
| G1 | The contract lives only in skill steps and template comments. None of the always-loaded rule files, and nothing in `AGENTS.md`, mentions it. | CLEANUP-1 started from a pasted prompt with no skill running. The agent wrote `evidence.md` and `questions.md` and no manifest. |
| G2 | `npm test` checks only folders named `BS-*` and `SEC-*` (`scripts/verify-workspace.mjs:265`). The Product Owner fence audit checks only `BS-<n>` (`scripts/audit-po-questions.mjs:129`). Neither one runs the brief parser. | CLEANUP-1 is never checked. Its §2.3 has `**Q:` without the `N.` number, so the dashboard parses 0 questions. That is still the case today. |
| G3 | No check runs after a write. The only post-write hook is telemetry. | The agent found out only when you looked at the page, twice in one session. |
| G4 | The contract has no rule for withdrawn criteria, and the requirement counts are typed by hand in the manifest. | BS-3799, BS-3801 and BS-3807 have `WITHDRAWN` rows. The parser marks every row that isn't GREEN as RED (`server.mjs:279`), so the dashboard shows withdrawn criteria as RED blockers, and the manifest says `total: 3` against 4 or 5 rows. |

One more problem is about wording, not format. On 12 Nov the agent changed the R1 row but left the status line, the pitch and Bucket C saying the old thing. No rule asks an agent to update every section that repeats a fact.

## 2. Proposed fixes

| # | Fix | Closes | Files |
| :--- | :--- | :--- | :--- |
| F1 | **One parser, shared.** Move `parseBriefSections`, `parseQaPairs` and `countBucketItems` out of `server.mjs` into `dashboard/ticket-artifacts.mjs` and export them. `server.mjs` imports them. Behaviour does not change, and the existing tests prove it. With one parser, a check can never pass a file the page cannot show. | G2, G3 groundwork | `dashboard/ticket-artifacts.mjs` (+ test), `dashboard/server.mjs` |
| F2 | **`scripts/check-ticket-docs.mjs <ID> \| --all`.** It runs F1's parser over a ticket folder and reports *errors* and *warnings*. **Errors**: no `manifest.json`; a `manifest.artifacts` entry whose file name is not the one the dashboard reads; a brief missing `## 1.` to `## 4.` or `### 2.1` to `### 2.3`; §2.3 has text but parses 0 questions; no matrix rows, or a Status cell that is not `GREEN`, `RED` or `WITHDRAWN`; `requirementsSummary` that differs from the matrix (withdrawn rows left out); more than one four-backtick fence in `po-questions.md`; `jira-tech-analysis.md` or `devops-handoff.md` with no copy fence; a handover whose PR or QA block is missing; a JSON file that starts with a BOM. **Warnings**: a `.md` file the dashboard never shows, apart from known skill outputs (`grill-log.md`) and `raw/`. A ticket at `REFINING` with no brief yet (SEC-2 to SEC-4, opened by `/security-scan`) is allowed. | G2, G4 | new script + `scripts/check-ticket-docs.test.mjs`; `package.json` (`docs:check`) |
| F3 | **`npm test` covers every ticket folder.** Step 4 of `verify-workspace` and `audit-po-questions.mjs --all` read every folder in `.scratch/work/` that does not start with `_`, not just `BS-` and `SEC-`. Step 4 calls F2: errors fail, warnings print. The Jira sync stays `BS-` only, as it is now. | G2 | `scripts/verify-workspace.mjs`, `scripts/audit-po-questions.mjs` (+ test) |
| F4 | **Check after every write.** A new `PostToolUse` hook, `scripts/hooks/check-ticket-write.mjs`, runs on Write and Edit. When the path is under `.scratch/work/<ID>/`, it runs F2 for that ticket and hands any errors straight back to the agent, so the agent fixes them in the same turn. It runs after the tool, so it never blocks or loosens a write, and no safety guard changes. **Fail loud:** I verified the Claude Code output shape (`decision: "block"` plus `reason` after the tool runs). I have not verified whether Cursor's `postToolUse` can send text back to the agent. If it can't, Cursor gets the same check from its `stop` hook (`followup_message`), and if that doesn't work either, from F6 and `npm test`. | G3 | new hook + test; `.claude/settings.json`; `scripts/hooks/hooks.json`; hook self-test in `verify-workspace.mjs` |
| F5 | **`WITHDRAWN` becomes a real status.** The parser sets `statusColor: 'WITHDRAWN'`. The rail and the criterion cards in `app.js` grey it out and leave it out of "N of M". The template comment lists `WITHDRAWN` and says a withdrawn row keeps its strike-through. `/sync-ticket` says a deleted criterion stays in the table as `WITHDRAWN` and is left out of `requirementsSummary`. This fixes the BS-3799, BS-3801 and BS-3807 display without editing their docs, apart from the counts in F7. | G4 | `dashboard/ticket-artifacts.mjs`, `dashboard/public/app.js`, `_templates/brief.template.md`, `bug-brief.template.md`, `advisory-brief.template.md` (comment only), `.cursor/skills/sync-ticket/SKILL.md` |
| F6 | **Two always-loaded rule lines**, so chats outside a skill see the contract. (1) "A file in `.scratch/work/<ID>/` uses a `_templates/` file name and its parser contract and comes with a `manifest.json`. Put other notes in the brief's `## 5.` section. Run `npm run docs:check -- <ID>` before reporting done." (2) "When a fact in a ticket doc changes, update every place that repeats it: the status line, the pitch, the matrix row, the buckets, the PO fence and the manifest counts." | G1, wording | `.cursor/rules/00-core-colleague-and-safety.mdc` (33 → 35/75); `AGENTS.md` §4 one clause pointing at `docs:check` |
| F7 | **Fix today's docs, so F3 passes on the first run.** CLEANUP-1: number the §2.3 questions; keep Chris's message as the only four-backtick fence in `po-questions.md` and turn the five others into three-backtick fences under Internal Notes; fold the summary of `evidence.md` into brief §5. BS-3799, BS-3801 and BS-3807: correct `requirementsSummary` if F2 still flags it once F5 is in. | current breakage | ticket docs only (scout-writable) |

**Optional, a separate PR later:** an "Other notes in this folder" list on the ticket's Documents tab, which shows the files F2 warns about (13 today, for example `BS-1461/review-fix-plan.md` and `BS-3803/teach-me.md`). I've left it out of this change because the rule in F6 stops new ones, and the existing files are history rather than live content.

**Rejected**: working out `requirementsSummary` from the brief on every read. The dashboard has hand-edit inputs for those counts (`app.js:2744-2751`) and `spec-projection.mjs:348` reads them, so changing where they come from has a wider reach than a check that compares them.

## 3. Layer 3 Synchronization Matrix

| Matrix row | Applies | Files |
| :--- | :--- | :--- |
| Dashboard artifact / template change | yes | templates (F5), `sync-ticket` skill, template parser comments, `server.mjs` parser (F1), `USAGE_GUIDE.md` (the check and the `WITHDRAWN` status) |
| Hook change | yes | F4 hook, `.claude/settings.json`, `scripts/hooks/hooks.json`, `verify-workspace.mjs` self-test. `guard-shell.mjs`, `workflow-git.mjs` and `gh-policy.mjs` don't change |
| Edit under `.cursor/skills/` | yes | `sync-ticket/SKILL.md`, then `.\scripts\setup-workspace.ps1` for the `.claude/` mirror |
| Prose edit to `USAGE_GUIDE.md` | yes | humanizer file-mode pass |
| New skill or subagent | no | none |

## 4. Budget and safety

- **Rule budgets after the change**: `00-core` 35/75, `01-arch` 45/75, `02-triage` 26/75.
- **Safety core unchanged**: Jira stays read-only, product-repo Git stays with you, and the `gh` policy and the shell, scope and MCP guards stay as they are. F4 is a check that runs after a write and only reports what it finds.
- **Order and delivery**: F1 → F5 → F2 → F3 → F7 → F4 → F6, in one `workflow/dashboard-doc-contract` PR, with `npm test` green before merge. Each step lands with its test, and a test I add fails before the code it covers exists.

## 5. How to defend this in refinement

The agents weren't careless. They wrote valid Markdown that broke a contract they had no way of seeing. That contract was written only inside the skills, so an agent working outside a skill never read it, and the one check that enforces it skipped some tickets and ran only before a PR. The fix puts the rule where every agent reads it and checks the file at the moment it is written. The check uses the dashboard's own parser, so it can't drift from what the page shows. We rejected a lighter fix, "remind the agents in the skills", because the 12 Nov failure happened in a chat that used no skill.
