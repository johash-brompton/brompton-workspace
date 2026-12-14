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
