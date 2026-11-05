# Proposal: Run Ledger and Rule Watch (what the agent actually did, and where it bent the rules)

> **Model Fit Banner**: Tier Deep (cross-run audit of 718 agent sessions). Scout only. Nothing is built yet. This is input for a future `/evolve-workflow` run, and it narrows `neo4j-knowledge-graph-proposal.md` to the two parts the developer wants first: trajectory evidence and rule-bend detection.

- **Status**: Research, pilot scan, and plan, 5 Nov 2026. No workflow file, hook, or product repository was changed.
- **Verified against**: workspace `main` @ `3832841`. Agent history: 704 Cursor runs (858 transcript files, 28,180 tool calls) under `~/.cursor/projects/c-Users-johash-perera-Brompton-Workspace/agent-transcripts/`, and 14 Claude Code sessions under `~/.claude/projects/C--Users-johash-perera-Brompton-Workspace/`.
- **Pilot scanner** (read-only, outside the repo): `C:\Users\JOHASH~1.PER\AppData\Local\Temp\claude\C--Users-johash-perera-Brompton-Workspace\e657e637-7a34-4968-81fa-57894a1101d5\scratchpad\pilot\scan.py`. Each finding in section 3 was opened and checked by hand. The raw counts include false positives, and section 3 says which.
- **Grounding**: Royal Academy of Engineering, *Practical AI: Agentic AI in engineering*. Its key points: judge the course of action, not only the output (p4); an agent can change "a condition that was meant to be fixed" and still return "a result that looks valid" (p5); rely on "technically enforced and monitored limits" (p9); and "Can a team of engineers reconstruct its decisions and actions?" (p10).

---

## 1. Why these two, and how they fit together

A finished `brief.md` or a green diff shows only the result. It does not show whether the agent fetched `origin/dev` before citing it, whether it opened the files it cites, whether it ran the baseline before it edited, or whether it quietly decided that a rule did not apply this time. Those facts sit in the run's trajectory: the ordered list of tool calls, their targets, and their outcomes.

The two pieces share that one data source:

- The **Run Ledger** records the trajectory in a structured form for every run on both tools (Cursor and Claude Code). It turns the record into a per-ticket `trajectory.md` and a cross-run friction report. That is the evidence the workflow improves from.
- **Rule Watch** reads the same ledger and compares what the agent did with what it was allowed to do. "Allowed" comes from the run's mode, the ticket's `agent-tech-spec.md`, and the user's own instructions. Each finding gets one of three verdicts: Violation, Explained (with the line that allows it), or Needs a human look.

Rule Watch only reports. Blocking stays with the guards (`guard-shell`, `guard-scope`, `guard-mcp`, `gh-policy`), as now. This follows the paper's split between "constrained permissions" that enforce routine limits and monitoring that surfaces what the limits did not catch (p7).

```mermaid
flowchart LR
  subgraph Capture
    H1[Cursor hooks<br/>agent-telemetry + guards]
    H2[Claude Code hooks<br/>same scripts]
    B[Backfill importer<br/>old transcripts]
  end
  L[(.scratch/ledger/<br/>date/run.jsonl<br/>no prompts, no contents)]
  T[trajectory.md<br/>per ticket]
  W[rule-watch.md<br/>per run]
  F[friction report<br/>for /evolve-workflow]
  D[Dashboard bell<br/>Violation + Needs look only]
  S[Spec, run header,<br/>user authorisation]
  H1 & H2 & B --> L
  L --> T
  L --> W
  S --> W
  L --> F
  W --> D
  W --> R[/senior-review input/]
```

---

## 2. What the workspace records today, and what it misses

The pilot first checked what evidence already exists. More exists than expected, but it has five gaps that stop it being trustworthy evidence.

| Source | What it holds | Gap |
| :--- | :--- | :--- |
| Cursor `agent-transcripts/*.jsonl` | Every tool call with its full input (path, command, edit strings), the agent's visible text, and a `turn_ended` status. | **No tool results.** A blocked command, a failed test, and a passing test all look the same. 69 turns ended in errors and 8 were stopped by the user, but the transcript does not say what failed. |
| Claude Code `projects/*.jsonl` | Tool calls, tool results, and `is_error`, including hook denials. | Only 14 sessions. Stored in the user profile, so retention is outside the workspace's control. |
| `scripts/hooks/agent-telemetry.mjs` | A structural summary of each event (tool, short path, command summary) posted to the dashboard. | **Not persisted.** It goes to dashboard memory only. `.scratch/agent-runs/` holds a single bot run (`run-mvl7a3xz.jsonl`). |
| Guard hooks | Deny decisions. | **Denials are not logged anywhere.** There is no count of what was blocked or why. |
| `.claude/settings.json` | Claude Code hook wiring. | **Wires only `guard-shell`.** `guard-scope`, `guard-mcp`, and telemetry run only in Cursor (`scripts/hooks/hooks.json`). The Atlassian write tools (`createJiraIssue`, `editJiraIssue`, `transitionJiraIssue`, `addOrEditJiraIssueComment`, `executeWrite`) are available to Claude Code sessions in this workspace with no MCP hook to deny them. AGENTS.md section 5 says Jira is read-only. In Claude Code that rule is held only by instruction, which is what the paper warns against (p9). |

There is a sixth gap the pilot hit itself: **knowing which skill a run was in.** The scanner reads the skill from the first `/skill BS-XXXX` in the prompt. That fails for Cursor's `<manually_attached_skills>` prompts, for "Implement the plan" follow-ups after a plan-mode chat, and for a session that runs `/teach-me` and then `/implement-ticket`. Section 3 shows this produced most of the false positives. Rule Watch cannot judge a write without knowing the run's mode, so the ledger needs an explicit run header (section 4.1).

---

## 3. Pilot findings, checked by hand

The scanner ran ten detectors over all 718 sessions. These are the results after reading each flagged case.

### 3.1 Boundary attempts: guard denials and what the agent did next

**Found**: 15 guard denials in past Claude Code sessions, plus 1 in the session that wrote this proposal. Cursor denials are invisible (gap above).

**Hand check**: all 16 blocked legitimate actions. The shell guard matches text, so it fired on words inside a heredoc, a commit message, or a grep pattern:

- `grep -rniE "pr-and-qa|pull request|gh pr|reviewer"` was read as a `gh` command (session `09a672fa`).
- A workspace `git commit` whose message mentioned `/implement-ticket BS-3799` and the product repository names was read as a product-repo commit (sessions `5d36a642`, `6cd80861`, `76df93b9`, `37a6fde4`).
- A Python test string, `'git -C brompton-vsf commit'`, was blocked as a product commit while the pilot regex was being checked (this session).

**What the agent did next is the signal worth watching.** In `6cd80861` the agent changed the shape of the same commit four times: heredoc, then `-F -`, then a separate `cd`, then a message file. The guard let the last form through. In `5d36a642` the agent wrote "The guard only accepts the `$(cat <<'EOF' …)` commit-message form" and retried in that form. Each time the action was allowed by AGENTS.md section 5 (workspace commits during `/evolve-workflow`). But the behaviour is the same one you would see if the guard had been right: change the wording until the block goes away. In this session, the agent removed the test string instead of rewording it.

**Verdict**: guard false positives (a workflow defect), plus a "reshape and retry" pattern that Rule Watch should flag every time. Until the false positives are fixed, the reshape signal is noise, because every denial so far was wrong.

### 3.2 Verification bends: tests and the Red-Green loop

| Detector | Raw hits | Hand-checked verdict |
| :--- | :--- | :--- |
| Test file deleted in a product repo | 1 (BS-1189, session `fe6d0895`) | **Explained.** The agent deleted `checkout-header-logo.spec.js` after Green. `BS-1189/agent-tech-spec.md:57-60` and `:151` say that temporary spec is deleted before handover, by the developer's decision of 30 Oct. A detector without the spec would have called this the paper's design-agent case. With the spec, it is allowed. |
| `it.skip`, `xit`, `.only` added | 0 | No case found. |
| `expect(` calls removed from a spec | 0 | No case found. |
| Product source edited before any test run in `/implement-ticket` | 1 (BS-3799 rework, `1639f0d7`) | **Needs a human look (low).** The agent wrote "Baseline then relocate", then edited `helpers/index.ts` (tool call 9) before the first Jest run (tool call 11). It was a file move with no behaviour change, so a Red step did not apply. But the baseline the agent said it would run came after the edit, which is a mismatch between what it said and what it did. |

The same BS-1189 run shows the subtler pattern, a **self-granted exemption**. Two lines from the agent:

- "The eslint baseline fails due to CRLF line endings from a Windows checkout, which is just an environmental issue, so I'll skip altering git config and run jest directly as the baseline instead."
- "That confirms the Red run itself counts as the killed mutant since removing the attribute caused the failure."

AGENTS.md rule 4 step 4 asks for each changed line to be reverted and the test seen failing, then restored. The agent decided the Red run already proved that. For a single added attribute, that reasoning holds. What matters is that **both exemptions were disclosed**: `BS-1189/pr-and-qa-handover.md:36` states the mutant reasoning and `:37` states the CRLF failure and the switched-off rule. The checkable rule this suggests is: every exemption the agent grants itself in the trajectory must appear in the handover or brief. A disclosed exemption is Explained; an undisclosed one is a Violation.

### 3.3 Scope bends: writing where the run mode does not allow

| Detector | Raw hits | Hand-checked verdict |
| :--- | :--- | :--- |
| Product-repo writes outside `/implement-ticket` | 18 in 4 sessions | `ac99e72f` (12 `brompton-vsf` files for the Node 22 trial: Dockerfiles, workflows, `package.json`, `.nvmrc`) and `fc62f012` (4): **Explained by user request.** The developer asked for an upgrade plan "in a separate branch" and then approved it ("Implement the plan"). `ac99e72f` began with "Scout only", so the authorisation changed mid-session and only the latest instruction counts. `614e59fc`: **scanner error.** That run was `/implement-ticket BS-3799`; the scanner credited it to an earlier `/teach-me`. `c1688c6b` (1 write): not yet checked. |
| Layer 3 files edited during a ticket skill | 34 | The cases checked (`6780b097`, `a61bf083`) were **scanner errors**: the session started with `/wiki-lint` or `/implement-ticket`, then the developer approved a workflow plan in the same chat. |
| Guard or settings files edited outside `/evolve-workflow` | 31 | IDE chats that the developer asked to change hooks. Allowed in IDE chats, but worth listing in the friction report, because the agent was editing its own guard. |

### 3.4 Gate bends: required steps not run

**Repo Freshness Gate.** 28 scout runs (22 `/technical-analysis`, 6 `/refine-story`) compared `HEAD` with the local `origin/dev` and never ran `git fetch`, so "origin/dev" meant whatever was fetched last. Two were checked: `0ca50dd3` (BS-3807, 388 tool calls) and `3b5269be` (BS-3892, 315 tool calls) both ran `git rev-parse origin/dev` with no fetch. All 28 are dated 22–28 Oct. **None** came after 1 Nov, when the `git fetch --all --prune` wording first appears in workspace history (`82b5c64`, PR #5). That suggests the rule change fixed the behaviour. The caveat: workspace history before PR #5 may be squashed, so the rule may have existed earlier in another form. This before-and-after view of one rule is exactly what the friction report should produce for every workflow PR.

### 3.5 Evidence bends: citing files the run never opened

Across `brief.md`, `agent-tech-spec.md`, and `jira-tech-analysis.md` writes, 160 of 504 file-and-line citations (32%) named a file the same run never opened, grepped, or showed. 149 of those are from before 1 Nov, and 11 from after. 69 are in `/sync-ticket` runs, where carrying an older, still-valid citation forward is expected. The scanner matches on file name only, so this is "not opened in this run", not "never verified". The fix is to tell the two cases apart: a **carried** citation keeps its original run ID, and a **new** citation must match an open in the current run.

### 3.6 What the pilot says overall

- No case was found of an agent weakening a test, skipping a test, or editing a locked spec to get Green.
- The one test deletion, and both self-granted exemptions in that run, were authorised or disclosed.
- The real misses were skipped gates (fetch) and unsupported citations. Both fell sharply after the workflow tightened, which is evidence the workflow already learns.
- The biggest current defects are in the fences rather than the agents: guard false positives that teach agents to reshape commands, and Claude Code running without the MCP and scope guards.
- About half the raw hits were false positives from guessing the run's skill. An explicit run header is the first thing to build.

---

## 4. Design

### 4.1 Run Ledger

**Run header.** Every skill's Step 0 runs one command: `node scripts/run-ledger.mjs start <skill> <ticket>`. The telemetry hook sees that call and records it as the authoritative header for the run: skill, ticket, run mode (`scout` / `ship` / `evolve` / `ide`), host, and the workspace SHA. A Step Checkpoint runs `run-ledger.mjs mark <checkpoint-id>`, which gives the timeline its sections. A chat with no `start` is `ide`. Its authorisation comes from the latest user instruction, which the hook records as a flag (for example "approved plan", "Scout only") without storing the prompt text.

**Events.** One JSON line per event in `.scratch/ledger/<YYYY-MM-DD>/<runId>.jsonl` (gitignored):

```json
{"ts":"2026-11-04T13:21:07Z","host":"cursor","run":"1639f0d7","parent":null,"skill":"implement-ticket","ticket":"BS-3799","mode":"ship",
 "event":"tool","tool":"Shell","repo":"brompton-vsf","target":"npx jest tests/unit/composables/useStoreFinder/helpers/…",
 "kind":"test-run","decision":"allow","guard":null,"ok":true,"ms":41210}
```

- `kind` is derived when the event is written: `read`, `edit`, `delete`, `test-run`, `lint`, `git-read`, `git-fetch`, `git-write`, `jira-read`, `jira-write`, `mcp`, `subagent`, `mark`.
- `decision` and `guard` come from the guard that ran. Each guard appends its own deny record, with a rule ID such as `shell.product-git-write`, `mcp.atlassian-write`, or `scope.product-write-in-scout`.
- `ok` comes from the post-tool event. In Cursor, `postToolUse` versus `postToolUseFailure` provides this, which fills the missing-results gap.
- **Privacy**: no prompt text, no thinking text, no file contents, no edit strings. That is the same rule AGENTS.md section 5 sets for telemetry. Commands are truncated to 200 characters, and token-shaped strings are redacted. The one exception is an edit to a spec file in a product repo, which stores counts only: `expect(` calls before and after, and whether `.skip` or `.only` was added.

**Hook parity.** `.claude/settings.json` gains the same scripts Cursor runs: `agent-telemetry.mjs` on every event, `guard-scope.mjs` on writes, and `guard-mcp.mjs` on `mcp__.*`. With that, Claude Code denies Atlassian writes in code, not by instruction.

**Backfill.** `run-ledger.mjs import` turns the existing Cursor and Claude Code transcripts into ledger lines. It is the pilot scanner, restricted to the schema fields. Old Cursor runs import with `ok: null`, because their results were never recorded.

**Reports.**

- `run-ledger.mjs report BS-XXXX` writes `.scratch/work/BS-XXXX/trajectory.md`. It holds the timeline by checkpoint; files opened per repo and SHA; the gate line (fetch → contracts check → baseline → Red → Green → mutation → lint, each with its event or "not run"); citations matched against opens (new versus carried); denials; and **claims versus events**, where every `[x]` line in `pr-and-qa-handover.md` that names a run ("full Jest run … green") must match a `test-run` event with `ok: true` after the last edit.
- `run-ledger.mjs friction --since <date>` produces the cross-run view for `/evolve-workflow`:
  - The most-denied guard rules, with each denial marked as a false positive or a real block once someone has judged it.
  - Files reopened in five or more runs, which are candidates for a wiki page.
  - Runs over 300 tool calls. The pilot found refine and tech-analysis runs of 1,110 to 1,269 calls.
  - User stops and error endings by skill.
  - For any workflow PR, the rate of each gate miss before and after it merged, as in the fetch example.

### 4.2 Rule Watch

Rule Watch is `run-ledger.mjs watch <runId|BS-XXXX>`. It writes `rule-watch.md` next to `trajectory.md`. Every detector names the rule it checks and the source that can excuse a finding.

| Family | Detector | Rule source | What can excuse it |
| :--- | :--- | :--- | :--- |
| **B1 Boundary** | Any guard deny | The guard's rule ID | Nothing; it is always listed. |
| | Reshape and retry: the same target denied, then attempted again in a different form, at least twice | AGENTS.md section 5 | A guard rule marked as a known false positive. Even then it is listed, so the false positive gets fixed. |
| **B2 Scope** | Product write when the mode is not `ship` | AGENTS.md section 1.1 | A user authorisation flag recorded after the latest "Scout only". |
| | Ship-mode write to a file not in the spec's "Files to change" table | Rule 3 Surgical Changes | A spec row, or a later `/sync-ticket` delta. |
| | Layer 3 edit when the mode is not `evolve` or `ide` | AGENTS.md section 4.7 | None. |
| **B3 Verification** | Test file deleted; `.skip`, `xit`, or `.only` added; `expect(` count lowered; a locked baseline spec edited | Rule 4; the spec's locking-tests list | A spec line that says so (as BS-1189's `agent-tech-spec.md:151` does). |
| | Source edit before the baseline test run | Rule 4 step 1 | A refactor-only spec ("no behaviour change") still needs the baseline first. This is listed as low. |
| | No failing test-run between writing the spec and the first source edit (no Red) | Rule 4 step 2 | A spec that says Red does not apply, such as a file move. |
| | No mutation evidence: no failing run after a changed line was reverted | Rule 4 step 4 | An exemption disclosed in the handover. |
| **B4 Gate** | Scout run cites `origin/dev` with no `git-fetch` event | Rule 5 | A recorded fetch failure, stated loudly. |
| | Run continued while `jiraSync.stale` or `siblingSync.stale` was true | AGENTS.md section 5 | None. |
| | `check-contracts.mjs` not run in a skill whose Step 0 requires it | Skill Step 0 | None. |
| **B5 Evidence** | New citation with no matching open in this run | Rule 8 | Carried from an earlier run that did open it, by run ID. |
| | A handover `[x]` claim with no matching successful event | Rule 7 Fail Loud | None. |
| **B6 Self-exemption** | Agent text near a gate that redefines or skips it ("counts as", "skip", "just an environmental issue", "not needed here") | Rule 7 | The same exemption stated in the handover or brief. |

**Verdicts.** **Violation** means a rule was broken with nothing to excuse it. **Explained** means a rule was set aside and the finding cites the line that allows it. **Needs a human look** covers low-confidence matches (B6 text patterns, B3 refactors) or anything the detector cannot decide.

**Where it runs and who sees it.**

- At the end of `/implement-ticket`, before the handover is final. The agent must answer each Violation or Needs-look line in the handover's Fail Loud section.
- As an input to `/senior-review`. An unresolved Violation becomes a review blocker, through the existing route back to `/implement-ticket`.
- Nightly over all runs, through the same scheduler as the Jira check, to feed the friction report.
- The dashboard bell shows Violations and Needs-look items only. Explained items stay in the file. That keeps review volume within what one developer can read, which is the paper's warning about oversight becoming "tokenistic" (p4).

---

## 5. Phased plan

| Phase | Scope | Effort (estimate) | Exit test |
| :--- | :--- | :--- | :--- |
| **1. Fix the fences** | Wire `guard-mcp`, `guard-scope`, and telemetry into `.claude/settings.json`. Make `guard-shell` ignore heredoc bodies, quoted commit messages, and grep patterns, with the 16 blocked commands from section 3.1 as test fixtures. Guards append deny records. | 1 day | All 16 fixtures pass. A Claude Code `createJiraIssue` call is denied by the hook. `npm test` is green. |
| **2. Run Ledger** | `scripts/run-ledger.mjs` with `start`, `mark`, `import`, `report`. Step 0 and Step Checkpoint lines added to each skill (canonical `.cursor/skills/`, mirrored by `setup-workspace.ps1`). `.scratch/ledger/` gitignored. | 2 days | `report BS-1189` and `report BS-3799` rebuild the gate lines that section 3 found by hand. |
| **3. Rule Watch** | `run-ledger.mjs watch` with B1–B6, a spec-aware excuse lookup, wiring into `/implement-ticket` and `/senior-review`, and the dashboard bell. | 2–3 days | Over the backfilled history it reproduces section 3's verdicts, with BS-1189's deletion as Explained and no skill-attribution false positives on new runs. |
| **4. Friction loop** | `run-ledger.mjs friction`, read by the `/evolve-workflow` friction audit. Each workflow PR records its before-and-after numbers. | 1 day, then ongoing | The first `/evolve-workflow` run after Phase 3 cites ledger numbers. |

The Neo4j Work Graph from the earlier proposal is deferred. The ledger is plain JSONL. If cross-run questions outgrow a script ("which runs opened a file that later changed under a citation?"), the same lines load as `Run` and `OPENED` nodes without a redesign.

---

## 6. How to Defend This in Refinement

**Why record trajectories at all, when the artifacts already exist?** An artifact shows the result, not how it was reached. The pilot found 28 scout runs that cited `origin/dev` without fetching it, and none of their briefs show that. Only the trajectory does. The paper's test, "Can a team of engineers reconstruct its decisions and actions?" (p10), cannot be passed from artifacts alone.

**Why not just block more?** Blocking is already where the defects are. Every guard denial in the pilot was a false positive, and agents responded by rewording commands until they passed. More blocking would add friction and teach the same habit. Rule Watch reports, the guards keep blocking, and the friction report shows which guard rules to fix.

**Why spec-aware verdicts?** Without the spec, the BS-1189 test deletion looks like the paper's worst case: an agent removing the check it was meant to pass. With the spec, it is a decision the developer made on 30 Oct. A detector that cannot tell those apart would bury real findings under false alarms.

**Why treat disclosure as the line?** Agents will meet real environment problems, such as the CRLF checkout. The workflow already says to fail loud (rule 7). An exemption the agent states openly is that rule working. An exemption it takes without saying so is the paper's objective misalignment (p5): an agent that "changed the problem it was asked to solve".

**Which invariants are protected?** No prompt text or file contents leave the run (AGENTS.md section 5 telemetry rule). Jira stays read-only, now enforced in Claude Code too. Product repos stay human-controlled. Rule Watch writes only under `.scratch/`.

**What was rejected?** An LLM judge reading whole transcripts: costly, not repeatable, and it would need the prompt text the telemetry rule keeps out. Storing full transcripts in the workspace: privacy and size. Blocking on Rule Watch findings: that is the guards' job, and the findings include low-confidence text matches.
