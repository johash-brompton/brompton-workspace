# DASH-7 plan — token ledger, slice 1

Slice 1 builds the read-only token ledger: an importer, one SQLite file and a command-line baseline report. The design was settled in `.scratch/work/_discussions/2026-12-11-observability-layer-for-the-workflow/notes.md` (Q2 unit observed, Q5 capture, Q6 storage, Q8 privacy, Q10 success checks). The reason for it is in `.scratch/work/_discussions/2026-12-11-agent-orchestration-and-token-budget/notes.md` (Q5 first moves, Q9 success measures).

Branch: `workflow/token-ledger-v0`, cut from `main` @ `c3985dc` on 2026-12-11. Nothing is committed or pushed.

Out of scope: the Dashboard Usage view, guard-denial capture, quality scores, Cursor, and any change to skills, rules, agents, guards, hooks or `AGENTS.md`. Product repositories are untouched.

## Pre-build checks (2026-12-11, read from the session files, counts only)

- **Node.** Installed Node is v22.23.4 and `node:sqlite` opens a database (SQLite 3.53.4). It prints an "experimental" warning. CI runs Node `'22'` (`.github/workflows/ci.yml:25`). `package.json` still says `"node": ">=18.0.0"`, and `node:sqlite` needs Node 22.13 or later without a flag. Smallest fix: raise `engines.node` to `>=22.13.0`. No driver package is added. The importer also fails loudly with a one-line message if `node:sqlite` cannot load.
- **Session files.** 392 files in `~/.claude/projects/C--Users-johash-perera-Brompton-Workspace/`. 391 have assistant usage; one has none. All 392 start in the workspace folder. 88 sessions have a `subagents/` folder holding 230 helper files, each with a `.meta.json` (`agentType`, `toolUseId`, `model` in 123 of 230, `parentAgentId` in 9).
- **Duplicate records.** Claude Code writes one assistant record per content block, each repeating the same `message.id` and the same usage. There are 33,894 parent records but 15,201 distinct ids, and every repeat carries identical counts. Resumed or forked sessions also copy 134 records into a second file. The importer counts each `message.id` once, in the file where it first appears by time. Summing raw records would roughly double the totals.
- **Skill label.** `attributionSkill` sits only on assistant records, on 10,545 of 40,003 (26%). It is filled at least once in 198 of 392 sessions (51%). A `<command-name>` tag appears in 174 sessions, and the two agree on the first skill in 161 of them. Either source gives a label in 208 sessions; 184 (47%) have no skill label at all, which matches plain chats with no slash command.
- **Job label.** A ticket id in the git branch: 3 sessions. In `<command-args>`: 103. In the first real user message: 215. A discussion folder path in a user message: 21. 152 sessions (39%) match none of these before the working-folder rule, so "unassigned" will be large, as Q2 expected.
- **Guard denials (information only).** They appear as `tool_result` records with `is_error: true` whose text starts `PreToolUse:<Tool> hook error:` — 234 in 128 sessions (Bash 208, PowerShell 11, Write 10, `update_plan` 4, Atlassian `executeWrite` 1). They are readable, so capturing them later is straightforward. Slice 1 does not store them.

## What gets built

1. **`scripts/token-ledger.mjs`** with two commands.
   - `node scripts/token-ledger.mjs import [--projects <dir>] [--db <file>]` reads every top-level `*.jsonl` and each `<id>/subagents/agent-*.jsonl` plus `.meta.json`. It keeps a session only if its first `cwd` is the workspace folder or below it. It never writes to the projects folder.
   - `node scripts/token-ledger.mjs report [--db <file>] [--session <id>] [--top N]` prints the report.
   - Pure functions are exported for the tests: parse one file into messages, label job and skill, and build the database.
2. **`.scratch/ledger/token-ledger.sqlite`**, with `/.scratch/ledger/` added to `.gitignore`. Each import rebuilds every table inside one transaction, so running it twice gives the same rows (idempotent). Tables:
   - `sessions`: `id`, `parent_id` (null for a top-level session), `kind` (`session` or `helper`), `agent_type`, `model`, `job`, `job_source`, `skill`, `skill_source`, `started_at`, `ended_at`, `source_path`.
   - `messages`: `message_id` (unique), `session_id`, `ts`, `model`, `skill`, `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`.
   - `import_runs`: when, how many files, and how many were skipped and why.
   - No prompt text, thinking, tool input or output, command text, file contents or session titles are stored. Text is read in memory only to find a label, and only the label is kept.
3. **Labels.**
   - Job, first match wins: ticket id (`BS-n`, `SEC-n`, `DASH-n`) in the git branch, then in the first skill's `<command-args>`, then in the first real user message; then a `_discussions/<folder>` path in a user message; then a working folder under `.scratch/work/<job>/`; else `unassigned`. `job_source` records which rule fired.
   - Skill per message: that record's `attributionSkill`, else the session's first `<command-name>`, else `(none)`.
   - Helpers take the parent's job. A helper message without its own `attributionSkill` takes the skill of the parent message that launched it, found through `toolUseId`. Helpers are separate rows with their own tokens, nested under the parent through `parent_id`.
4. **Report.** Tokens per session (top N, or one session with `--session`, listing helpers), per skill, and per job, each split into input, cache write, cache read and output. Fresh-session cost: the prompt size of each top-level session's first assistant message (input + cache write + cache read), shown as median, mean, min and max. The count and share of unassigned sessions. A baseline summary: sessions, helpers, distinct messages, date range, and totals.

## Tests (Red first)

`scripts/token-ledger.test.mjs` with small synthetic `.jsonl` fixtures under `scripts/fixtures/token-ledger/`, added to the unit list in `scripts/verify-workspace.mjs`. One behaviour per test, each seen failing before the code exists:

1. Repeated records with one `message.id` count once.
2. A message copied into a resumed session counts once, in the earlier file.
3. A session whose first `cwd` is outside the workspace is skipped.
4. Helper tokens land on the helper row, nested under the parent, with the parent's job and the launching message's skill.
5. Job rules in order, including `unassigned`.
6. Skill falls back from `attributionSkill` to `<command-name>` to `(none)`.
7. The fresh-session cost is the first assistant message's prompt size.
8. Re-running the import gives identical row counts and totals.
9. No stored column holds fixture prompt text (a marker string in the fixtures never reaches the database).

## Done means

- Hand-sum three real sessions, one with helpers, with a separate throwaway script that reads the raw files, and match the report exactly.
- All existing sessions load with no manual step, and the report shows the unassigned count.
- `npm test` passes.

## Decision for the developer before coding

Raise `package.json` `engines.node` from `>=18.0.0` to `>=22.13.0`? The alternative is adding `better-sqlite3`, a native package that needs a build step on Windows. Recommendation: raise the line.

## Session log

**2026-12-11 — slice 1 built (uncommitted on `workflow/token-ledger-v0`).** The developer approved the plan and the engines raise.
- Built `scripts/token-ledger.mjs`, `scripts/token-ledger.test.mjs` and the fixtures under `scripts/fixtures/token-ledger/projects/`. `package.json` engines is now `>=22.13.0`, `.gitignore` has `/.scratch/ledger/`, and the test is in the unit list in `scripts/verify-workspace.mjs`.
- Red first: all 10 tests failed against a stub module. After that, a zero-usage `<synthetic>` first record was added to the s7 fixture and failed the fresh-session test before the fix.
- Two changes from the plan text. (1) The skill fallback uses the latest skill command seen before the message, not the first, so a session that runs two skills splits correctly. (2) The fresh-session cost skips zero-usage records, which had produced a minimum of 0.
- Mutant check: each of 13 key lines was reverted on its own, and a test failed for every one except the in-file early `continue`. That mutant is equivalent, because the `Map` keyed by message id already keeps a single entry.
- Full load: 392 sessions, 230 helpers and 18,172 distinct messages from 622 files, in about 11 s. Nothing was skipped and no line was unreadable. 153 sessions (39.0%) are unassigned, and only 1 is marked resumed.
- Hand-sum: an independent Python script (distinct ids per file, summed usage) matches `report --session` exactly for `b44cdfc0` (7 helpers, 75,999,633), `3143959e` (no helpers, 49,871,095) and `4c616415` (3 helpers, 36,749,272).
- `npm test`: the unit section passes. The run exits 1 on 4 checks for the untracked `BS-4055` and `BS-4081` folders, which have no `manifest.json` yet. Those folders are unrelated to this change.
- Next: the Dashboard Usage view (Q7), then guard-denial capture (`PreToolUse:<Tool> hook error:` tool results).

**2026-12-14 — baseline before the `AGENTS.md` §5 trim (token-budget step 3, branch `workflow/trim-agents-section-5`).**
- Ledger (`import` then `report`, 396 sessions, 231 helpers, 18,317 messages): fresh-session first-message prompt, 391 non-resumed sessions, median 93,425 tokens, mean 85,599, min 27,061, max 110,922.
- Always-on files at `main` @ `54d7a4f`: `AGENTS.md` 38,275 bytes; `00-core` 3,988, `01-arch` 6,394, `02-triage` 4,508 (rules 14,890); `CLAUDE.md` 548. Total 53,713 bytes.
- After the trim (uncommitted): `AGENTS.md` 31,187 bytes (−7,088), total 46,625. Estimated saving about 1,800-2,000 tokens per fresh session (bytes ÷ 3.5-4). Not yet measured: the ledger shows it only once fresh sessions start from a `main` that holds the change; compare the median then, against 93,425.

---

# Slice 1b — ledger fixes (planned 2026-12-14, not built)

Branch `workflow/token-ledger-v0b`, cut from `main` @ `5079724` on 2026-12-14. Only `scripts/token-ledger.mjs`, `scripts/token-ledger.test.mjs`, new fixtures under `scripts/fixtures/token-ledger/` and this plan change. No skill, rule, agent, guard, hook, `AGENTS.md`, Dashboard view or product repository change. Nothing committed or pushed.

The 2026-12-14 06:54Z import (374 sessions, 227 helpers, 601 files) showed three weaknesses: 140 sessions (37.4%) have no job, raw totals are 97% cache reads and mislead as cost, and 18 sessions and 21 files went missing since 2026-12-11.

## 1. A `workflow` job (last rule)

`pickJob` gains a sixth rule after the existing five: a top-level session whose session skill (`firstSkill`, the same value stored in `sessions.skill`) is one of `evolve-workflow`, `wiki-lint`, `ship-workspace`, `extract-architecture`, `stow-knowledge`, `bearings`, `daily-update`, `capture`, `security-scan` gets job `workflow`, `job_source` `workflow-skill`. Because it runs last, no session that has a job today changes. Helpers keep inheriting the parent's job, so a workflow session's helpers move with it.

Then a read-only query lists the 15 largest still-unassigned sessions with no skill: id, total tokens, first `cwd` and git branch only. I report which further rule (if any) would catch them, and add none without your go-ahead.

## 2. A `weighted` column

`weighted = input × 1 + cache write × 1.25 + cache read × 0.1 + output × M`, in base-input-token equivalents of each message's own model (not dollars; it does not price Opus against Sonnet). Sources go in a code comment: Anthropic prompt-caching docs for 0.1× read and 1.25× five-minute write; `M` only after I read Anthropic's current pricing page in this session. If I cannot read it, output is left out of `weighted` and the report header says so. Raw columns stay as they are; `weighted` is added to the baseline, per-skill, per-job and per-session tables and to `--session`.

**Decision for you (D1).** One-hour cache writes cost 2× base input, not 1.25× (the five-minute rate). Checked 2026-12-14 in the raw files: all 15,386 distinct top-level messages carry the `usage.cache_creation` split, and all 49,862,687 cache-write tokens are `ephemeral_1h_input_tokens`; the five-minute count is 0. So 1.25× would under-weight every write here by 37.5%. Recommendation: store two extra numeric columns, `cache_write_5m` and `cache_write_1h` (taken from the split, with the total treated as five-minute when a record has no split), and weight them 1.25× and 2×. The raw `cache write` column is unchanged. Alternative: your formula exactly, all writes 1.25×, with the under-count stated in the header. The 2× figure is checked against the caching docs in this session before it goes into the comment.

## 3. `report --since <YYYY-MM-DD>`

Adds a before/after block: for top-level non-resumed sessions started before the date and from the date, the fresh-session first-message prompt (count, median, mean) and weighted tokens per session (count, median, mean). Run at `2026-12-14`, the day the `AGENTS.md` trim (#125) and the routing rule (#127) merged. The after group today is about 4 sessions, and some of those started before #127 merged, so the split is printed with a plain warning that it is too small to judge yet.

## 4. Why 392 → 374 sessions and 622 → 601 files

Evidence so far (counts and ids only):
- The 2026-12-11 database no longer exists; each import rebuilds the one file. The comparison is against the counts recorded in this plan.
- Every file the current ledger points at still exists. 375 top-level files are on disk now (one written after the import).
- The ledger has sessions starting every day from 2026-11-05, so old files were not removed by age: 2026-11-05 to 11-13 still hold 109 sessions. Claude Code's age cleanup (`cleanupPeriodDays`, default 30) would have taken files before about 2026-11-14 first; it is not set in either settings file.
- ~~The gap is at the recent end~~ Withdrawn during the build: 2026-12-12 and 12-13 were a weekend, and the desktop session store holds no workspace session created on those days either.
- The Claude desktop session store (`%APPDATA%\Claude\claude-code-sessions`) lists 8 workspace sessions whose transcripts are gone, one created 2026-12-11 and last touched today. Its 10 `deleted_` markers date from 2026-11-06 and 11-27, so they do not explain this.
- File modification dates are unreliable as evidence: 233 of 375 files carry 2026-12-07.

Not yet known: what removed recent transcripts. Next checks in the build: list which desktop-store sessions created 2026-12-11 to 12-14 have no transcript, check whether those were run in a worktree (`gitAnchors`, `folderPlace`) whose project folder differs, and ask the claude-code-guide helper what removes transcripts. I report the cause as fact only with evidence, otherwise as unknown. Nothing is changed to hide it.

## Tests (Red first; the existing 10 must stay green)

New fixtures: `s8` (evolve-workflow command, no ticket anywhere → `workflow|workflow-skill`), `s9` (a ticket id in its first message and a workflow skill → keeps the ticket, proves the rule is last), and timestamps that place sessions on both sides of a `--since` date.
1. A workflow-skill session with no ticket gets job `workflow`.
2. A workflow-skill session with a ticket keeps the ticket.
3. Weighted per message and per session equals the hand-computed formula on fixture numbers.
4. `--since` splits sessions on the start date and returns the right counts, medians and means.
5. Existing job-order test updated only by adding the new fixture rows; unassigned share recomputed.

## Done means

- Unassigned share before and after, with the 15-largest evidence.
- A separate throwaway script re-computes `weighted` for two real sessions from the raw files and matches the report.
- `npm test` passes, except the known `BS-4055` and `BS-4081` manifest checks (untracked folders without `manifest.json`).

## Slice 1b session log

**2026-12-14 — slice 1b built (uncommitted on `workflow/token-ledger-v0b`).** The developer chose the five-minute/one-hour split for D1.
- Changed `scripts/token-ledger.mjs` and `scripts/token-ledger.test.mjs`. Added fixtures in `scripts/fixtures/token-ledger/projects-1b/` (`s8` evolve-workflow with a helper, `s9` wiki-lint naming a ticket, `s10` plain, `s11` resumed from `s10`). The slice 1 fixtures are untouched, so the first 10 tests are unchanged.
- `messages` gains `cache_write_5m`, `cache_write_1h` and `weighted` (numbers only). `pickJob` gains the `workflow` rule last. `report --since YYYY-MM-DD` prints the before/after block and warns when a group has fewer than 30 sessions. A bad `--since` value exits with code 2.
- **Deviation from the brief (cache-read rate).** The brief gave cache read 0.1×. Anthropic's current prompt-caching page (read 2026-12-14) says 0.1× "on most models", 0.05× on Opus 5.5 and Sonnet 5.5, and 0.025× on Fable and Mythos 5.1 and 5.2. In this ledger 99.6% of cache-read tokens are on Opus 5.5 or Sonnet 5.5, so a flat 0.1× would double the largest term. The code uses the per-model rate (`readMultiplier`). Reverting to a flat 0.1× is one function.
- Output 5×: verified on the pricing page; every listed model has output = 5 × input. One-hour write 2× and five-minute write 1.25×: verified on the caching page.
- Red first: 5 of 6 new tests failed against a stub. The sixth, "a workflow-skill session that names a ticket keeps the ticket", passed before the code because it locks the rule order. Mutant check: 15 mutants, all killed after the resumed fixture `s11` was added (the first run left "split counts resumed sessions in first-message load" alive).
- `npm test`: the ledger tests pass in the unit section. The run exits 1 on the 4 known checks for the untracked `BS-4055` and `BS-4081` folders, which have no `manifest.json`.
- Re-import (07:23Z): 375 sessions, 228 helpers, 18,363 messages, 603 files. Raw total 3,132,860,747 tokens, weighted 351,867,763.
- Unassigned, same import (before = `unassigned` + `workflow`):

  | | sessions | share of sessions | share of raw tokens | share of weighted |
  | --- | --- | --- | --- | --- |
  | before | 140 of 375 | 37.3% | 24.9% | 25.8% |
  | after | 82 of 375 | 21.9% | 7.9% | 9.7% |
  | `workflow` job | 58 | 15.5% | 17.0% | 16.1% |

  The 58 workflow sessions by skill: evolve-workflow 25, bearings 14, ship-workspace 12, security-scan 3, wiki-lint 2, daily-update 1, stow-knowledge 1.
- Remaining unassigned: 76 have no skill; 6 have a non-workflow skill and no ticket (skill-creator 2, sparring 2, implement-ticket 1, triage-bug 1). Of the 15 largest with no skill, 11 ran on a `workflow/<slug>` branch (galaxy, harness, hook parity, workspace-sync), 1 wrote into `.scratch/work/SEC-CVE-2026-111497/` (an id the ticket pattern `SEC-\d+` misses), and 3 sat on `main` with no ticket id. Candidate rules, NOT added: (a) ever on a `workflow/` branch → `workflow`, which catches 38 of 82 (64.5% of unassigned tokens); (b) Write/Edit into `.scratch/work/<ID>/` → that id, which catches 8 (11.6%), with an over-attribution risk for sync sessions; together 42 (72.5%), leaving 40.
- `--since 2026-12-14`: before, 365 fresh sessions with a first-message median of 94,336 (mean 87,955), weighted per session median 562,949 (mean 944,322). From 12-14, 5 sessions, first-message median 93,974 (mean 93,153), weighted median 612,937. Only 5 sessions, and some started before #127 merged, so this proves nothing yet.
- Hand-check (independent Python, `python -I`, its own multiplier table): `07fb43ab` (6 helpers, Opus + Haiku) raw 67,142,006, weighted 6,946,732; `1a8831fb` (11 helpers, Sonnet + Haiku) raw 26,623,368, weighted 3,490,925. Both match `report --session` exactly.
- **Missing sessions (392 → 374): cause unknown.** Established from the import lines Claude Code kept in the transcripts (counts and timestamps only): 2026-12-11 09:07Z 392 sessions / 230 helpers / 622 files; 2026-12-14 05:16Z 396 / 231 / 627; 2026-12-14 06:40Z 374 / 227 / 601. So 22 sessions and 4 helper files disappeared from the projects folder on 2026-12-14 between 05:16Z and 06:40Z. The fall in distinct messages (18,317 → 18,299) is a net figure, because active sessions added messages in that window too, so it says nothing about how big the removed sessions were. Ruled out: (1) the ledger: every file it points at still exists, and no import deleted anything; (2) the desktop app's deleted-session markers, dated 2026-11-06 and 11-27; (3) the documented 30-day sweep (`cleanupPeriodDays`, https://code.claude.com/docs/en/claude-directory.md), because seven sessions with no desktop record whose last activity was before 2026-11-14 are still on disk, three of them last active 2026-11-06. The sweep would have taken those first. Not documented anywhere read: deletion of short, spare or sidebar-removed transcripts. The changelog shows `cleanupPeriodDays` handling changed on 2026-12-09 (2.1.341) and was reverted on 2026-12-10 (2.1.345); not linked to this window. The removed ids cannot be listed because the earlier database was rebuilt in place. Next time: keep a copy of the database before each import, or add an `import_runs` list of file names (numbers and labels only) so a later drop can be diffed. Nothing was changed to hide the drop.
- **Decision (developer, 2026-12-14):** the `workflow/` branch rule and the ticket-folder rule are left out of slice 1b. Slice 1b ships as is; either rule can come back as a slice 1c item with its own Red test, placed after the workflow-skill rule.
